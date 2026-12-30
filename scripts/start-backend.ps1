$ErrorActionPreference = "Stop"
$backend = Join-Path $PSScriptRoot "..\backend"
Push-Location $backend
try {
    python -m uvicorn app.main:app --reload
}
finally {
    Pop-Location
}
