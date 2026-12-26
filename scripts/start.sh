#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  echo "There is no .env file. Copy .env.example to .env, and add your key."
  exit 1
fi

docker build -t pm .
docker rm -f pm >/dev/null 2>&1 || true
docker run -d --name pm -p 127.0.0.1:8000:8000 -v pm-data:/app/data --env-file .env pm >/dev/null

if ! curl --silent --fail --output /dev/null --retry 30 --retry-delay 1 --retry-all-errors http://127.0.0.1:8000/api/health; then
  docker logs pm
  echo "The app did not start. Its log is above."
  exit 1
fi

echo "Running at http://localhost:8000"
