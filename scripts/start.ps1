Push-Location "$PSScriptRoot/.."
try {
    docker build -t pm .
    if ($LASTEXITCODE -ne 0) { exit 1 }

    if (docker ps -aq --filter "name=^pm$") { docker rm -f pm | Out-Null }

    docker run -d --name pm -p 127.0.0.1:8000:8000 -v pm-data:/app/data --env-file .env pm | Out-Null
    if ($LASTEXITCODE -ne 0) { exit 1 }

    Write-Host "Running at http://localhost:8000"
}
finally {
    Pop-Location
}
