"""Local worker: processes journal PDFs uploaded from the web app, for local development.

In production the Vercel function (web/api/process.py) processes each upload as soon as
it's made, so this isn't needed there. Locally, `npm run dev` doesn't run Python
functions, so uploads wait as 'queued' until this worker picks them up.

Run (from the api folder):
    .venv\\Scripts\\python worker.py
"""
import logging
import time

import _engine  # noqa: F401  (puts web/ on the import path)
from trademark_engine.db import get_supabase
from trademark_engine.jobs import claim_next, run

POLL_SECONDS = 5

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s")
log = logging.getLogger("worker")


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
            run(sb, job, log=log.info)
            log.info("Finished %s", job["file_name"])
        except Exception:
            log.exception("Failed %s", job["file_name"])


if __name__ == "__main__":
    main()
