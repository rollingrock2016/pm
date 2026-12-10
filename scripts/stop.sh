#!/usr/bin/env bash
set -euo pipefail

docker stop pm >/dev/null
docker rm pm >/dev/null

echo "Stopped"
