"""Import new-data.csv (client directory) into the `clients` table.

Run once, after supabase/clients.sql:
    .venv\\Scripts\\python import_clients.py           # import
    .venv\\Scripts\\python import_clients.py --check   # only show what would be imported

The CSV file itself is not changed. While reading it:
  - letter divider rows ("B", "C", ...) are skipped
  - duplicate code S043: SYED RASHID HUSSAIN ZAIDI gets S056 (Sabiha Masood keeps S043)
  - values are trimmed; empty cells become NULL. Nationality is kept exactly as written.
Refuses to run if the table already has rows, so it can't create duplicates.
"""
import csv
import re
import sys
from pathlib import Path

import _engine  # noqa: F401  (puts web/ on the import path)
from trademark_engine.db import get_supabase

CSV_PATH = Path(__file__).resolve().parent.parent / "new-data.csv"
CODE_FIXES = {("S043", "syed rashid hussain zaidi"): "S056"}


def read_rows() -> list[dict]:
    rows = []
    with CSV_PATH.open(encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            v = {k: re.sub(r"\s+", " ", (r.get(k) or "")).strip() for k in ("Code", "Name", "Nationality", "Address")}
            if not v["Name"] and re.fullmatch(r"[A-Z]", v["Code"]):
                continue  # letter divider row
            if not v["Code"] or not v["Name"]:
                sys.exit(f"Row without code or name: {r}")
            code = CODE_FIXES.get((v["Code"], v["Name"].lower()), v["Code"])
            rows.append({"code": code, "name": v["Name"],
                         "nationality": v["Nationality"] or None, "address": v["Address"] or None})

    codes = [r["code"] for r in rows]
    dupes = sorted({c for c in codes if codes.count(c) > 1})
    if dupes:
        sys.exit(f"Duplicate codes in the file: {dupes}")
    return rows


def main() -> None:
    rows = read_rows()
    if "--check" in sys.argv:
        print(f"{len(rows)} clients ready to import. First 3: {rows[:3]}")
        return

    sb = get_supabase()
    existing = sb.table("clients").select("id", count="exact", head=True).execute().count or 0
    if existing:
        sys.exit(f"`clients` already has {existing} rows. Not importing again.")

    for i in range(0, len(rows), 500):
        sb.table("clients").insert(rows[i:i + 500]).execute()
    print(f"Imported {len(rows)} clients.")


if __name__ == "__main__":
    main()
