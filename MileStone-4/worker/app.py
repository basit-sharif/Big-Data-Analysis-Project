"""Sentify scheduler as a small web service, for free hosts that sleep when idle (e.g. Render's free plan).

    uvicorn app:app --host 0.0.0.0 --port $PORT

    GET  /health        is it up, and when did it last check?
    GET|POST /tick      run one check now, in the background. Needs ?token=WORKER_TOKEN
                        (or the X-Worker-Token header). Point a free cron service (cron-job.org)
                        at it every minute: that both wakes the host and publishes anything due.

While the service is awake it also checks on its own every POLL_SECONDS (set RUN_LOOP=0 to turn that off).
"""
from __future__ import annotations

import hmac
import os
import threading
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Header, HTTPException, Query

import config
import worker

state = {"last_run": None, "last_result": None, "last_error": None, "running": False}
lock = threading.Lock()


def run(mode: str) -> bool:
    """Run one check unless one is already running. Returns False if it was busy."""
    if not lock.acquire(blocking=False):
        return False
    state["running"] = True
    try:
        state["last_result"] = worker.run_once(mode)
        state["last_error"] = None
    except Exception as e:  # noqa: BLE001
        state["last_error"] = str(e)
        worker.log(f"check failed: {e}")
    finally:
        state["last_run"] = time.time()
        state["running"] = False
        lock.release()
    return True


def background_loop():
    while True:
        run("loop")
        time.sleep(config.POLL_SECONDS)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if os.environ.get("RUN_LOOP", "1") != "0":
        threading.Thread(target=background_loop, daemon=True).start()
    yield


app = FastAPI(title="Sentify scheduler", lifespan=lifespan)


@app.get("/")
@app.get("/health")
def health():
    return {
        "ok": True,
        "worker": config.WORKER_NAME,
        "storage": config.STORAGE_DRIVER,
        "running": state["running"],
        "last_run_seconds_ago": None if state["last_run"] is None else round(time.time() - state["last_run"]),
        "last_result": state["last_result"],
        "last_error": state["last_error"],
    }


@app.api_route("/tick", methods=["GET", "POST"])
def tick(token: str = Query(default=""), x_worker_token: str = Header(default="")):
    if not config.WORKER_TOKEN:
        raise HTTPException(503, "Set WORKER_TOKEN on the server to use /tick")
    given = token or x_worker_token
    if not hmac.compare_digest(given.encode(), config.WORKER_TOKEN.encode()):
        raise HTTPException(401, "Bad token")
    # Answer straight away (cron services time out after ~30 s); the upload continues in the background
    started = not state["running"] and threading.Thread(target=run, args=("tick",), daemon=True).start() is None
    return {"ok": True, "started": started, "busy": not started}
