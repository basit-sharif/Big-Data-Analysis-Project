"""Settings for the worker. Reads worker/.env, then the website's .env (so locally both share one file)."""
from __future__ import annotations

import os
import socket
from pathlib import Path

from dotenv import load_dotenv

HERE = Path(__file__).resolve().parent
load_dotenv(HERE / ".env")
load_dotenv(HERE.parent / "website" / ".env")  # does not override values already set


def env(name: str, default: str = "") -> str:
    return os.environ.get(name, default).strip()


DATABASE_URL = env("DATABASE_URL")
DATABASE_NAME = env("DATABASE_NAME", "sentify_videos")
TOKEN_KEY = env("TOKEN_KEY")

# Same OAuth client as the website (the refresh token only works with the client that issued it)
CLIENT_ID = env("YOUTUBE_CLIENT_ID") or env("AUTH_GOOGLE_ID")
CLIENT_SECRET = env("YOUTUBE_CLIENT_SECRET") or env("AUTH_GOOGLE_SECRET")
# www.googleapis.com also serves YouTube, and resolves on networks where youtube.googleapis.com doesn't
API_BASE = env("YOUTUBE_API_BASE", "https://www.googleapis.com").rstrip("/")

S3_READY = all(env(k) for k in ("S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"))
STORAGE_DRIVER = "local" if env("STORAGE_DRIVER") == "local" else "s3" if env("STORAGE_DRIVER") == "s3" or S3_READY else "local"
LOCAL_STORAGE_DIR = Path(env("LOCAL_STORAGE_DIR") or HERE.parent / "storage").resolve()

POLL_SECONDS = int(env("POLL_SECONDS", "30"))
MAX_ATTEMPTS = int(env("MAX_ATTEMPTS", "4"))
WORKER_NAME = env("WORKER_NAME") or socket.gethostname()[:100]
WORKER_TOKEN = env("WORKER_TOKEN")  # protects /tick in app.py
CHUNK_BYTES = 8 * 1024 * 1024  # YouTube wants resumable chunks in multiples of 256 KB
