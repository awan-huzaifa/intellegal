"""Import trademarks_clean.csv into the `trademarks` table.

Run once on a fresh database (after supabase/trademarks.sql):
    .venv\\Scripts\\python import_trademarks.py
Refuses to run if the table already has rows, so it can't create duplicates.
"""
import csv
import sys
from pathlib import Path

import _engine  # noqa: F401  (puts web/ on the import path)
from trademark_engine.db import get_supabase

CSV_PATH = Path(__file__).resolve().parent.parent / "trademarks_clean.csv"
INT_COLS = {"serial_no", "class"}


def main() -> None:
    sb = get_supabase()
    existing = sb.table("trademarks").select("id", count="exact", head=True).execute().count or 0
    if existing:
        sys.exit(f"`trademarks` already has {existing} rows. Not importing again.")

    rows = []
    with CSV_PATH.open(encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            row = {k: (v.strip() or None) for k, v in r.items()}
            for k in INT_COLS:
                row[k] = int(row[k]) if row[k] and row[k].isdigit() else None
            rows.append(row)

    for i in range(0, len(rows), 500):
        sb.table("trademarks").insert(rows[i:i + 500]).execute()
    print(f"Imported {len(rows)} trademarks.")


if __name__ == "__main__":
    main()
