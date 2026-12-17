FROM python:3.12-slim

WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1

COPY pyproject.toml README.md ./
COPY api ./api
COPY core ./core
COPY rag ./rag
COPY ingestion ./ingestion
COPY xml ./xml
COPY eval ./eval

RUN pip install --no-cache-dir --upgrade pip && pip install --no-cache-dir .

EXPOSE 3020
CMD ["uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "3020"]
