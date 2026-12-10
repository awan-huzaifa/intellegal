"""Supabase client for the Python backend.

Uses the service role key, which bypasses Row Level Security. Only ever use it
server-side (this Python service), never in the Next.js browser code.
"""
import os
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from supabase import Client, create_client

load_dotenv(Path(__file__).resolve().parent.parent / ".env")


@lru_cache
def get_supabase() -> Client:
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key or "YOUR-PROJECT-REF" in url:
        raise RuntimeError(
            "Supabase credentials missing. Copy api/.env.example to api/.env and fill in "
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
        )
    return create_client(url, key)
