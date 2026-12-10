"""Clean trademark-data.csv for import into Supabase.

- Date columns: real dates -> YYYY-MM-DD. Any non-date text (e.g. "Abandoned",
  "Not known") is moved into `remarks` as "<Column>: <text>" so nothing is lost.
- `status` is derived from the "Reg. Dt." column (text like "Registered",
  "Abandoned", "Opposed"; a date there means "Registered").

Usage:  python scripts/clean_trademarks.py
Output: trademarks_clean.csv  (original file is not modified)
"""
import csv
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "trademark-data.csv"
OUT = ROOT / "trademarks_clean.csv"

# CSV header -> (db column, kind)
COLUMNS = [
    ("Number", "serial_no", "int"),
    ("Client", "client", "text"),
    ("Mark", "mark", "text"),
    ("Class", "class", "int"),
    ("Filing date", "filing_date", "date"),
    ("Py date", "priority_date", "date"),
    ("Appl. No.", "application_no", "text"),
    ("Sh. Cause Dt.", "show_cause_date", "date"),
    ("Response dt.", "response_date", "date"),
    ("P-A Filed", "pa_filed_date", "date"),
    ("Acc. date", "acceptance_date", "date"),
    ("Publ. Dt.", "publication_date", "date"),
    ("TMJ No.", "tmj_no", "text"),
    ("TM 11 Dt.", "tm11_date", "date"),
    ("Reg. Dt.", "registration_date", "date"),
    ("Device", "device", "text"),
    ("Renewd Upto", "renewed_upto", "date"),
    ("Remarks", "remarks", "text"),
    ("Status", "status", "text"),
]

EMPTY = {"", "-", "n-a", "n/a"}
DATE_RE = re.compile(r"^\D?(\d{1,2})-+(\d{1,2})-*(\d{4}|\d{2})$")  # tolerates p27-08-2013, 11-04--2017, 25-092026


def parse_date(raw):
    """Return (iso_date or None, leftover_text or None)."""
    text = raw.strip()
    if text.lower() in EMPTY:
        return None, None
    first, _, rest = text.partition("\n")
    m = DATE_RE.match(first.strip())
    if not m:
        return None, text.replace("\n", " ")
    d, mo, y = int(m[1]), int(m[2]), m[3]
    y = int(y) + 2000 if len(y) == 2 else int(y)
    if not (1 <= d <= 31 and 1 <= mo <= 12 and 1950 <= y <= 2100):
        return None, text
    leftover = rest.strip().replace("\n", " ") or None
    return f"{y:04d}-{mo:02d}-{d:02d}", leftover


def main():
    with open(SRC, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))

    out_rows, moved = [], 0
    for r in rows:
        out, notes = {}, []
        for src, col, kind in COLUMNS:
            val = (r.get(src) or "").strip()
            if kind == "date":
                iso, extra = parse_date(val)
                out[col] = iso or ""
                if extra:
                    notes.append(f"{src}: {extra}")
                    moved += 1
            elif kind == "int":
                out[col] = val if val.isdigit() else ""
                if val and not val.isdigit():
                    notes.append(f"{src}: {val}")
            else:
                out[col] = "" if val.lower() in EMPTY else val.replace("\n", " ")

        reg_raw = (r.get("Reg. Dt.") or "").strip()
        if not out["status"]:
            if out["registration_date"]:
                out["status"] = "Registered"
            elif reg_raw and reg_raw.lower() not in EMPTY:
                out["status"] = reg_raw.replace("\n", " ")

        out["remarks"] = " | ".join(filter(None, [out["remarks"], *notes]))
        out_rows.append(out)

    with open(OUT, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=[c for _, c, _ in COLUMNS])
        w.writeheader()
        w.writerows(out_rows)

    print(f"Wrote {len(out_rows)} rows to {OUT.name}; moved {moved} non-date values into remarks.")


if __name__ == "__main__":
    main()
