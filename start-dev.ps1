# Start both FastAPI Backend (port 8000) and Next.js Frontend (port 3000) in separate PowerShell windows
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

# Clear any stale processes on ports 8000 / 3000 and reset .next cache to prevent ChunkLoadError / missing CSS
8000, 3000 | ForEach-Object {
    Get-NetTCPConnection -LocalPort $_ -ErrorAction SilentlyContinue | ForEach-Object {
        Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue
    }
}
Remove-Item -Recurse -Force "$root\frontend\.next", "$root\frontend\.next-dev" -ErrorAction SilentlyContinue

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location -LiteralPath '$root\backend'; .\.venv\Scripts\uvicorn.exe app.main:app --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location -LiteralPath '$root\frontend'; npm run dev"

Write-Host "Started Backend on http://localhost:8000 and Frontend on http://localhost:3000"
