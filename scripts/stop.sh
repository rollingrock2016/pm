#!/usr/bin/env bash
set -euo pipefail

container=$(docker ps -aq --filter 'name=^pm$')
if [ -n "$container" ]; then
  docker stop pm >/dev/null
  docker rm pm >/dev/null
fi

echo "Stopped"
