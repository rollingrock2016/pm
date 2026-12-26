if (docker ps -aq --filter "name=^pm$") {
    docker stop pm | Out-Null
    docker rm pm | Out-Null
}
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host "Stopped"
