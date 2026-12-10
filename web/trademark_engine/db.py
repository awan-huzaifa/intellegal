"""Supabase client for the Python backend.

Uses the service role key, which bypasses Row Level Security. Server-side only:
the Vercel function (env vars set in the Vercel project) and the local scripts
(api/.env). Never expose it to browser code or give it a NEXT_PUBLIC_ name.
"""
import os
from functools import lru_cache
from pathlib import Path

from supabase import Client, create_client

# Local development: read api/.env. On Vercel the variables come from project settings.
try:
    from dotenv import load_dotenv

    load_dotenv(Path(__file__).resolve().parents[2] / "api" / ".env")
except ImportError:
    pass


@lru_cache
def get_supabase() -> Client:
    url = os.getenv("SUPABASE_URL") or os.getenv("NEXT_PUBLIC_SUPABASE_URL")
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key or "YOUR-PROJECT-REF" in url:
        raise RuntimeError(
            "Supabase credentials missing: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY "
            "(api/.env locally, Vercel project settings in production)."
        )
    return create_client(url, key)
