"""Load a Trade Marks Journal PDF into Supabase and match it against client trademarks.

Usage (from the api folder):
    .venv\\Scripts\\python load_journal.py ..\\gov-data.pdf

Uploads from the web app are processed by worker.py, which calls process_journal().

Safe to re-run: entries and match scores are upserted, and matches the lawyer has
already reviewed are kept. Pending matches that no longer qualify are removed.
"""
import argparse
import time
from datetime import date
from typing import Callable

from app.db import get_supabase
from app.journal_parser import parse_journal
from app.matcher import THRESHOLD, find_matches

BATCH = 500


class JournalError(Exception):
    """The PDF could not be processed as a Trade Marks Journal."""


def _iso(d: date | None):
    return d.isoformat() if d else None


def _batches(rows, n=BATCH):
    for i in range(0, len(rows), n):
        yield rows[i:i + n]


def fetch_all(query_fn, page=1000):
    rows, start = [], 0
    while True:
        chunk = query_fn().range(start, start + page - 1).execute().data
        rows += chunk
        if len(chunk) < page:
            return rows
        start += page


def process_journal(pdf_path: str, file_name: str, threshold: int = THRESHOLD,
                    log: Callable[[str], None] = print) -> dict:
    """Parse the PDF, save journal + entries, run matching, save matches. Returns stats."""
    sb = get_supabase()

    log("Reading PDF…")
    t = time.time()
    meta, entries, problems = parse_journal(pdf_path)
    if not meta.journal_no:
        raise JournalError("Could not read the journal number from the PDF header. Is this a Trade Marks Journal?")
    if not entries:
        raise JournalError("No advertised applications were found in this PDF.")
    log(f"Parsed journal No.{meta.journal_no} ({meta.journal_date}): {len(entries)} entries, "
        f"{len(problems)} unparsed blocks, {time.time() - t:.0f}s")

    journal = sb.table("journals").upsert({
        "journal_no": meta.journal_no,
        "journal_date": _iso(meta.journal_date),
        "publication_date": _iso(meta.publication_date),
        "opposition_deadline": _iso(meta.opposition_deadline),
        "file_name": file_name,
        "page_count": meta.page_count,
        "entry_count": len(entries),
    }, on_conflict="journal_no").execute().data[0]
    journal_id = journal["id"]

    log(f"Saving {len(entries)} journal entries…")
    entry_rows = [{
        "journal_id": journal_id, "application_no": e.application_no, "mark": e.mark,
        "class": e.cls, "classes": e.classes, "goods": e.goods, "applicant": e.applicant,
        "filing_date": _iso(e.filing_date), "agent": e.agent, "disclaimer": e.disclaimer,
        "page_no": e.page_no,
    } for e in entries]
    for chunk in _batches(entry_rows):
        sb.table("journal_entries").upsert(chunk, on_conflict="journal_id,application_no,class").execute()

    db_entries = fetch_all(lambda: sb.table("journal_entries").select("id,application_no,class")
                           .eq("journal_id", journal_id).order("id"))
    entry_id = {(r["application_no"], r["class"]): r["id"] for r in db_entries}

    trademarks = fetch_all(lambda: sb.table("trademarks")
                           .select("id,mark,class,application_no").order("serial_no"))
    own_appnos = {str(r["application_no"]).strip() for r in trademarks if r["application_no"]}

    log(f"Matching {len(trademarks)} client marks…")
    t = time.time()
    matches = find_matches([r["mark"] or "" for r in trademarks], [r["class"] for r in trademarks],
                           [e.mark for e in entries], [e.classes for e in entries], threshold)
    log(f"Found {len(matches)} matches >= {threshold}% in {time.time() - t:.1f}s.")

    match_rows = []
    for m in matches:
        e = entries[m.entry_idx]
        match_rows.append({
            "trademark_id": trademarks[m.trademark_idx]["id"],
            "journal_entry_id": entry_id[(e.application_no, e.cls)],
            "score": m.score, "spelling_score": m.spelling_score, "sound_score": m.sound_score,
            "contained_score": m.contained_score, "reason": m.reason,
            "class_relation": m.class_relation, "is_own_mark": e.application_no in own_appnos,
        })

    # Remove stale *pending* matches for this journal (reviewed ones are always kept)
    keep = {(r["trademark_id"], r["journal_entry_id"]) for r in match_rows}
    existing = fetch_all(lambda: sb.table("matches")
                         .select("id,trademark_id,journal_entry_id,journal_entries!inner(journal_id)")
                         .eq("journal_entries.journal_id", journal_id).eq("review_status", "pending")
                         .order("id"))
    stale = [r["id"] for r in existing if (r["trademark_id"], r["journal_entry_id"]) not in keep]
    for chunk in _batches(stale, 100):
        sb.table("matches").delete().in_("id", chunk).execute()

    log(f"Saving {len(match_rows)} matches…")
    for chunk in _batches(match_rows):
        sb.table("matches").upsert(chunk, on_conflict="trademark_id,journal_entry_id").execute()

    stats = {
        "journal_no": meta.journal_no,
        "entries": len(entries),
        "unparsed": len(problems),
        "matches": len(match_rows),
        "own_marks": sum(r["is_own_mark"] for r in match_rows),
        "removed_stale": len(stale),
        "opposition_deadline": _iso(meta.opposition_deadline),
    }
    log(f"Done: {stats}")
    return {"journal_id": journal_id, **stats}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pdf")
    ap.add_argument("--threshold", type=int, default=THRESHOLD)
    args = ap.parse_args()
    process_journal(args.pdf, args.pdf.replace("\\", "/").split("/")[-1], args.threshold)


if __name__ == "__main__":
    main()
