"""Journal upload jobs (rows in `journal_uploads`): claim one, process it, record the result.

Shared by the Vercel function (one upload per request) and the local worker (polling).
Claims are guarded on status, so two processors can never run the same upload.
"""
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Callable

from .pipeline import JournalError, process_journal

BUCKET = "journals"
# A 'processing' upload untouched for this long is treated as crashed and may be retried.
STALE_AFTER = timedelta(minutes=10)


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def claim(sb, upload_id: str):
    """Move one upload to 'processing' if it's queued, failed, or stuck. Returns the row or None."""
    stale = (datetime.now(timezone.utc) - STALE_AFTER).isoformat()
    claimed = (sb.table("journal_uploads")
               .update({"status": "processing", "started_at": now(), "finished_at": None, "message": "Starting…"})
               .eq("id", upload_id)
               .or_(f"status.in.(queued,failed),and(status.eq.processing,started_at.lt.{stale})")
               .execute().data)
    return claimed[0] if claimed else None


def claim_next(sb):
    """Claim the oldest queued upload (local worker). Returns the row or None."""
    queued = (sb.table("journal_uploads").select("id").eq("status", "queued")
              .order("created_at").limit(1).execute().data)
    if not queued:
        return None
    claimed = (sb.table("journal_uploads")
               .update({"status": "processing", "started_at": now(), "message": "Starting…"})
               .eq("id", queued[0]["id"]).eq("status", "queued").execute().data)
    return claimed[0] if claimed else None


def run(sb, job, log: Callable[[str], None] = print) -> dict:
    """Process a claimed upload. Marks it done or failed; returns the stats or raises."""
    def progress(msg: str):
        log(f"[{job['file_name']}] {msg}")
        sb.table("journal_uploads").update({"message": msg[:500]}).eq("id", job["id"]).execute()

    try:
        with tempfile.TemporaryDirectory() as tmp:
            pdf = Path(tmp) / "journal.pdf"
            progress("Downloading PDF…")
            pdf.write_bytes(sb.storage.from_(BUCKET).download(job["file_path"]))
            result = process_journal(str(pdf), job["file_name"], log=progress)
    except Exception as e:
        msg = str(e) if isinstance(e, JournalError) else f"Processing failed: {e}"
        sb.table("journal_uploads").update({
            "status": "failed", "finished_at": now(), "message": msg[:500],
        }).eq("id", job["id"]).execute()
        raise

    journal_id = result.pop("journal_id")
    sb.table("journal_uploads").update({
        "status": "done",
        "finished_at": now(),
        "journal_id": journal_id,
        "stats": result,
        "message": f"Journal No.{result['journal_no']}: {result['entries']:,} entries, {result['matches']:,} matches",
    }).eq("id", job["id"]).execute()
    return result
