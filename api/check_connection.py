"""Quick check that the Python service can reach Supabase.

Run from the api folder:  .venv\\Scripts\\python check_connection.py
"""
import _engine  # noqa: F401  (puts web/ on the import path)
from trademark_engine.db import get_supabase


def main():
    sb = get_supabase()
    res = sb.table("trademarks").select("id", count="exact").limit(1).execute()
    print(f"Connected to Supabase. trademarks table has {res.count} rows.")

    sample = sb.table("trademarks").select("serial_no, client, mark, class, status").order("serial_no").limit(3).execute()
    for row in sample.data:
        print("  ", row)


if __name__ == "__main__":
    main()
