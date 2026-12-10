"""Load a Trade Marks Journal PDF into Supabase from the command line.

Usage (from the api folder):
    .venv\Scripts\python load_journal.py ..\gov-data.pdf
"""
import argparse

import _engine  # noqa: F401  (puts web/ on the import path)
from trademark_engine.matcher import THRESHOLD
from trademark_engine.pipeline import process_journal


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pdf")
    ap.add_argument("--threshold", type=int, default=THRESHOLD)
    args = ap.parse_args()
    process_journal(args.pdf, args.pdf.replace("\\", "/").split("/")[-1], args.threshold)


if __name__ == "__main__":
    main()
