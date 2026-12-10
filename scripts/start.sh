#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

docker build -t pm .
docker rm -f pm >/dev/null 2>&1 || true
docker run -d --name pm -p 127.0.0.1:8000:8000 -v pm-data:/app/data --env-file .env pm >/dev/null

echo "Running at http://localhost:8000"
