# Scripts

- `start.sh`, `stop.sh` - Mac and Linux
- `start.ps1`, `stop.ps1` - Windows; if scripts are blocked, run `powershell -ExecutionPolicy Bypass -File scripts/start.ps1`

Start checks that `.env` exists, builds the `pm` image, replaces any existing `pm` container, and serves the app at http://localhost:8000, reachable only from this machine. It waits until the app answers, and shows its log if it does not within about 30 seconds. The project root `.env` is passed at run time and is not in the image. Stop stops and removes the container, if there is one. The database is on the `pm-data` volume, so boards survive both; `docker volume rm pm-data` resets them.
