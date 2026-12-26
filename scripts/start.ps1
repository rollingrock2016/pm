Push-Location "$PSScriptRoot/.."
try {
    if (-not (Test-Path .env)) {
        Write-Host "There is no .env file. Copy .env.example to .env, and add your key."
        exit 1
    }

    docker build -t pm .
    if ($LASTEXITCODE -ne 0) { exit 1 }

    if (docker ps -aq --filter "name=^pm$") { docker rm -f pm | Out-Null }

    docker run -d --name pm -p 127.0.0.1:8000:8000 -v pm-data:/app/data --env-file .env pm | Out-Null
    if ($LASTEXITCODE -ne 0) { exit 1 }

    curl.exe --silent --fail --output NUL --retry 30 --retry-delay 1 --retry-all-errors http://127.0.0.1:8000/api/health
    if ($LASTEXITCODE -ne 0) {
        docker logs pm
        Write-Host "The app did not start. Its log is above."
        exit 1
    }

    Write-Host "Running at http://localhost:8000"
}
finally {
    Pop-Location
}
