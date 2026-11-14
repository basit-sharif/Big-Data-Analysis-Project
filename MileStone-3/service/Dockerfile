# Sentify analysis service (FastAPI + XLM-RoBERTa) as a container.
# Works on Hugging Face Spaces (Docker SDK, port 7860) and on any host that sets $PORT
# (Railway, Render, Google Cloud Run, a VM).
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HOME=/app/.hf-cache

# Hugging Face Spaces runs containers as user 1000
RUN useradd -m -u 1000 user
WORKDIR /app

# CPU-only PyTorch (about 200 MB instead of about 2 GB for the CUDA build), then the rest
COPY requirements.txt .
RUN pip install torch --index-url https://download.pytorch.org/whl/cpu \
 && pip install -r requirements.txt

RUN mkdir -p "$HF_HOME" && chown -R user:user /app
USER user

# Download the sentiment model while building, so a cold start doesn't have to fetch 1 GB
RUN python -c "from transformers import pipeline; pipeline('sentiment-analysis', model='cardiffnlp/twitter-xlm-roberta-base-sentiment')"

COPY --chown=user:user app.py pipeline.py m1_rules.py ./

EXPOSE 7860
CMD ["sh", "-c", "uvicorn app:app --host 0.0.0.0 --port ${PORT:-7860}"]
