$ErrorActionPreference = "Stop"

$COMFY_ROOT = "C:\ComfyUI_windows_portable"
$COMFY_APP = Join-Path $COMFY_ROOT "ComfyUI"
$PYTHON = Join-Path $COMFY_ROOT "python_embeded\python.exe"
$MAIN = Join-Path $COMFY_APP "main.py"

Write-Host ""
Write-Host "LIA-REELMAKER | INICIANDO COMFYUI" -ForegroundColor Cyan
Write-Host "Instalacion: $COMFY_ROOT"

if (-not (Test-Path $PYTHON)) {
    throw "No se encontro Python portable: $PYTHON"
}

if (-not (Test-Path $MAIN)) {
    throw "No se encontro main.py: $MAIN"
}

$connection = Test-NetConnection 127.0.0.1 -Port 8188 -WarningAction SilentlyContinue

if ($connection.TcpTestSucceeded) {
    Write-Host "El puerto 8188 ya esta ocupado. Comprueba si ComfyUI esta ejecutandose." -ForegroundColor Yellow
    exit 0
}

Set-Location $COMFY_APP

Write-Host "Iniciando ComfyUI con perfil de VRAM reducida..." -ForegroundColor Green

& $PYTHON $MAIN --windows-standalone-build --listen 127.0.0.1 --port 8188 --lowvram