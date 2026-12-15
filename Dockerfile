FROM python:3.11-slim

WORKDIR /app
COPY . /app

ENV SGR_ENV=production \
    PORT=8765 \
    SGR_DB_PATH=/data/sgr_server.sqlite3

RUN mkdir -p /data
VOLUME ["/data"]

EXPOSE 8765
CMD ["python3", "server/sgr_backend_server.py"]
