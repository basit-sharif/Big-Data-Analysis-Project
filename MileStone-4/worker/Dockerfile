# Sentify scheduler as a container (Render, Koyeb, Railway, Google Cloud Run, Hugging Face Spaces, a VM...)
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
RUN useradd -m -u 1000 user
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY --chown=user:user config.py db.py storage.py youtube.py worker.py app.py schema.sql ./
USER user
EXPOSE 8000
CMD ["sh", "-c", "uvicorn app:app --host 0.0.0.0 --port ${PORT:-8000}"]
