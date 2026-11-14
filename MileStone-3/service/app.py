"""Milestone 3 pipeline service: runs Milestone 1 on one YouTube video for the website.

Start it (from MileStone-3/service):
    python3 -m uvicorn app:app --port 8000

Endpoints (all except /health need the X-Service-Token header to match SERVICE_TOKEN):
    GET  /health          is the AI model loaded?
    POST /jobs            {"url": "...", "owner": "user@email", "max_comments": 2000} -> {"job_id": ...}
    GET  /jobs/{job_id}   ?owner=user@email -> status, progress and, when done, the result
"""
from __future__ import annotations

import os
import queue
import re
import threading
import time
import uuid
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

import pipeline

HERE = Path(__file__).resolve().parent
load_dotenv(HERE / ".env")
load_dotenv(HERE.parent.parent / "MileStone-1" / ".env")  # reuse Milestone 1's YouTube API key if not set here

SERVICE_TOKEN = os.environ.get("SERVICE_TOKEN", "")
API_KEY = os.environ.get("YOUTUBE_API_KEY", "")
MAX_COMMENTS = int(os.environ.get("MAX_COMMENTS", "2000"))
JOB_TTL = 3600  # forget finished jobs after an hour

app = FastAPI(title="Milestone 3 pipeline service")


@app.middleware("http")
async def require_token(request, call_next):
    """Every endpoint except /health needs the shared token, checked before anything else."""
    if request.url.path != "/health" and request.headers.get("x-service-token") != SERVICE_TOKEN:
        from fastapi.responses import JSONResponse
        return JSONResponse({"detail": "Bad or missing service token"}, status_code=401)
    return await call_next(request)
jobs: dict[str, dict] = {}
work: "queue.Queue[str]" = queue.Queue()
state = {"model": None, "device": None, "error": None}


def load_model():
    """Milestone 1 Step 3, Cell 2: the same model, on the Mac's GPU if there is one."""
    try:
        import torch
        from transformers import pipeline as hf_pipeline

        device = 0 if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else -1
        state["model"] = hf_pipeline("sentiment-analysis", model="cardiffnlp/twitter-xlm-roberta-base-sentiment", device=device)
        state["device"] = str(device)
    except Exception as e:  # noqa: BLE001
        state["error"] = f"Could not load the AI model: {e}"


def worker():
    while True:
        job_id = work.get()
        job = jobs.get(job_id)
        if not job:
            continue
        while state["model"] is None and state["error"] is None:
            time.sleep(0.5)

        def progress(stage, done, total):
            job.update(status="running", stage=stage, done=done, total=total)

        try:
            if state["error"]:
                raise pipeline.PipelineError(state["error"])
            job["started"] = time.time()
            job["result"] = pipeline.run(job["url"], API_KEY, state["model"], job["max_comments"], progress)
            job.update(status="done", stage="done", finished=time.time())
        except pipeline.PipelineError as e:
            job.update(status="error", error=str(e))
        except Exception as e:  # noqa: BLE001
            job.update(status="error", error=f"Something went wrong while analysing the video ({type(e).__name__}).")
            print(f"job {job_id} failed:", re.sub(r"key=[^&\s\'\"]+", "key=***", repr(e)))  # never log the API key


@app.on_event("startup")
def startup():
    if not SERVICE_TOKEN:
        raise RuntimeError("SERVICE_TOKEN is not set. Add it to MileStone-3/service/.env")
    if not API_KEY:
        raise RuntimeError("YOUTUBE_API_KEY is not set (service/.env or MileStone-1/.env)")
    threading.Thread(target=load_model, daemon=True).start()
    threading.Thread(target=worker, daemon=True).start()


def check(token: str | None):
    if not token or token != SERVICE_TOKEN:
        raise HTTPException(status_code=401, detail="Bad or missing service token")


def tidy():
    now = time.time()
    for k in [k for k, j in jobs.items() if now - j["created"] > JOB_TTL]:
        jobs.pop(k, None)


class JobIn(BaseModel):
    url: str = Field(min_length=5, max_length=500)
    owner: str = Field(min_length=3, max_length=200)
    max_comments: int = Field(default=MAX_COMMENTS, ge=20, le=2000)


@app.get("/health")
def health():
    return {"ok": state["error"] is None, "model_loaded": state["model"] is not None, "device": state["device"],
            "error": state["error"], "queued": work.qsize()}


@app.post("/jobs")
def create_job(body: JobIn, x_service_token: str | None = Header(default=None)):
    check(x_service_token)
    tidy()
    try:
        pipeline.video_id_from_url(body.url)
    except pipeline.PipelineError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    job_id = uuid.uuid4().hex
    jobs[job_id] = {"id": job_id, "url": body.url, "owner": body.owner, "max_comments": body.max_comments,
                    "status": "queued", "stage": "queued", "done": 0, "total": 0, "created": time.time()}
    work.put(job_id)
    return {"job_id": job_id, "position": work.qsize()}


@app.get("/jobs/{job_id}")
def get_job(job_id: str, owner: str, x_service_token: str | None = Header(default=None)):
    check(x_service_token)
    job = jobs.get(job_id)
    if not job or job["owner"] != owner:
        raise HTTPException(status_code=404, detail="Job not found")
    out = {k: job.get(k) for k in ["id", "status", "stage", "done", "total", "error"]}
    if job["status"] == "done":
        out["result"] = job["result"]
    return out
