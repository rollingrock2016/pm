docker stop pm | Out-Null
if ($LASTEXITCODE -ne 0) { exit 1 }
docker rm pm | Out-Null
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host "Stopped"
