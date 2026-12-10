"""Makes the shared Python code in web/trademark_engine importable from the api/ scripts.

The processing code lives in web/ so the Vercel function can use it; these local
scripts (worker, loader, checks) import it from there. Import this module first.
"""
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent / "web"
if str(WEB) not in sys.path:
    sys.path.insert(0, str(WEB))
