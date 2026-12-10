"""Background worker: processes journal PDFs uploaded from the web app.

Polls the `journal_uploads` table for 'queued' rows, downloads the PDF from the
private 'journals' storage bucket, runs process_journal(), and records the result.

Run (from the api folder) and leave it running:
    .venv\\Scripts\\python worker.py
"""
import logging
import tempfile
import time
import traceback
from datetime import datetime, timezone
from pathlib import Path

from app.db import get_supabase
from load_journal import JournalError, process_journal

POLL_SECONDS = 5
BUCKET = "journals"

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s")
log = logging.getLogger("worker")


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def claim_next(sb):
    """Atomically move the oldest queued upload to 'processing' and return it (or None)."""
    queued = (sb.table("journal_uploads").select("*").eq("status", "queued")
              .order("created_at").limit(1).execute().data)
    if not queued:
        return None
    job = queued[0]
    claimed = (sb.table("journal_uploads")
               .update({"status": "processing", "started_at": now(), "message": "Starting…"})
               .eq("id", job["id"]).eq("status", "queued").execute().data)
    return claimed[0] if claimed else None  # another worker took it


def run_job(sb, job):
    def progress(msg: str):
        log.info("[%s] %s", job["file_name"], msg)
        sb.table("journal_uploads").update({"message": msg[:500]}).eq("id", job["id"]).execute()

    with tempfile.TemporaryDirectory() as tmp:
        pdf = Path(tmp) / "journal.pdf"
        progress("Downloading PDF…")
        pdf.write_bytes(sb.storage.from_(BUCKET).download(job["file_path"]))
        result = process_journal(str(pdf), job["file_name"], log=progress)

    sb.table("journal_uploads").update({
        "status": "done",
        "finished_at": now(),
        "journal_id": result.pop("journal_id"),
        "stats": result,
        "message": f"Journal No.{result['journal_no']}: {result['entries']:,} entries, {result['matches']:,} matches",
    }).eq("id", job["id"]).execute()


def main():
    sb = get_supabase()
    log.info("Worker started; checking for uploads every %ss", POLL_SECONDS)
    while True:
        try:
            job = claim_next(sb)
        except Exception:
            log.exception("Could not check the queue; retrying")
            time.sleep(POLL_SECONDS * 3)
            continue
        if not job:
            time.sleep(POLL_SECONDS)
            continue

        log.info("Processing %s", job["file_name"])
        try:
            run_job(sb, job)
            log.info("Finished %s", job["file_name"])
        except Exception as e:
            log.error("Failed %s\n%s", job["file_name"], traceback.format_exc())
            msg = str(e) if isinstance(e, JournalError) else f"Processing failed: {e}"
            sb.table("journal_uploads").update({
                "status": "failed", "finished_at": now(), "message": msg[:500],
            }).eq("id", job["id"]).execute()


if __name__ == "__main__":
    main()
