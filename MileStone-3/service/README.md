---
title: Sentify analysis service
emoji: 💬
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
---

# Sentify analysis service

The Python half of [Sentify](../README.md). It fetches a YouTube video's comments, runs the Milestone 1
pipeline on them (cleaning, language detection, XLM-RoBERTa sentiment, insights) and returns the result.
The Next.js website calls it with a shared token; browsers never call it directly.

The block at the top of this file is the configuration Hugging Face Spaces reads when this folder is deployed as a Docker Space.

## Settings (environment variables / Space secrets)

| Name | Required | What it is |
|---|---|---|
| `SERVICE_TOKEN` | yes | Long random string. Must equal `PIPELINE_TOKEN` in the website. |
| `YOUTUBE_API_KEY` | yes | YouTube Data API v3 key. |
| `MAX_COMMENTS` | no | Comments per video (default 2000). |

## Endpoints

- `GET /health`: open, reports whether the model has loaded.
- `POST /jobs`: `{url, owner}` → `{job_id}`. Needs the `X-Service-Token` header.
- `GET /jobs/{id}?owner=…`: progress, and the result when done. Needs the `X-Service-Token` header.

## Run locally

```bash
python3 -m pip install -r requirements.txt
python3 -m uvicorn app:app --port 8000
```

Or with Docker: `docker build -t sentify-service . && docker run -p 7860:7860 --env-file .env sentify-service`
