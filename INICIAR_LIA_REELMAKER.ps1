
# ==========================================
# LIA-REELMAKER - PIPELINE DE ARRANQUE
# Backend + Frontend + ComfyUI
# ==========================================

$ErrorActionPreference = "Stop"

$Root = "C:\LIA_RECUPERACION\REPOS_GITHUB\lia_reelmaker"
$Python = Join-Path $Root ".venv\Scripts\python.exe"
$Frontend = Join-Path $Root "frontend"

# Configurar la ruta real de ComfyUI
$ComfyBat = ""

function Test-Port {
    param([int]$Port)

    try {
        $client = [System.Net.Sockets.TcpClient]::new()
        $result = $client.BeginConnect("127.0.0.1", $Port, $null, $null)
        $connected = $result.AsyncWaitHandle.WaitOne(500)

        if (-not $connected) {
            $client.Close()
            return $false
        }

        $client.EndConnect($result)
        $client.Close()
        return $true
    }
    catch {
        return $false
    }
}

function Wait-Port {
    param(
        [int]$Port,
        [string]$Name,
        [int]$TimeoutSeconds = 60
    )

    for ($i = 0; $i -lt $TimeoutSeconds; $i++) {
        if (Test-Port $Port) {
            Write-Host "[OK] $Name disponible en puerto $Port" -ForegroundColor Green
            return $true
        }

        Start-Sleep -Seconds 1
    }

    Write-Host "[ERROR] $Name no respondio en el puerto $Port" -ForegroundColor Red
    return $false
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "    LIA-REELMAKER - INICIANDO SISTEMA" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

if (-not (Test-Path $Python)) {
    throw "No se encontro Python en $Python"
}

if (-not (Test-Path $Frontend)) {
    throw "No se encontro la carpeta frontend."
}

# ==========================================
# BACKEND FASTAPI
# ==========================================

if (Test-Port 8000) {
    Write-Host "[OK] Backend ya esta iniciado." -ForegroundColor Green
}
else {
    Write-Host "[...] Iniciando backend..." -ForegroundColor Yellow

    $BackendCommand = "& '$Python' -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload"

    Start-Process powershell.exe -ArgumentList @(
        "-NoExit",
        "-Command",
        $BackendCommand
    ) -WorkingDirectory $Root

    Wait-Port -Port 8000 -Name "Backend" | Out-Null
}

# ==========================================
# FRONTEND REACT / VITE
# ==========================================

if (Test-Port 5173) {
    Write-Host "[OK] Frontend ya esta iniciado." -ForegroundColor Green
}
else {
    Write-Host "[...] Iniciando frontend..." -ForegroundColor Yellow

    Start-Process powershell.exe -ArgumentList @(
        "-NoExit",
        "-Command",
        "npm.cmd run dev -- --host 127.0.0.1"
    ) -WorkingDirectory $Frontend

    Wait-Port -Port 5173 -Name "Frontend" | Out-Null
}

# ==========================================
# COMFYUI
# ==========================================

if (Test-Port 8188) {
    Write-Host "[OK] ComfyUI ya esta iniciado." -ForegroundColor Green
}
else {
    if (-not $ComfyBat) {
        Write-Host "[...] Buscando ComfyUI..." -ForegroundColor Yellow

        $Found = Get-ChildItem "C:\" -Filter "run_nvidia_gpu.bat" -Recurse -File -ErrorAction SilentlyContinue |
            Select-Object -First 1 -ExpandProperty FullName

        if ($Found) {
            $ComfyBat = $Found
            Write-Host "[OK] ComfyUI encontrado: $ComfyBat" -ForegroundColor Green
        }
    }

    if ($ComfyBat -and (Test-Path $ComfyBat)) {
        Write-Host "[...] Iniciando ComfyUI..." -ForegroundColor Yellow

        $ComfyFolder = Split-Path $ComfyBat -Parent

        Start-Process cmd.exe -ArgumentList @(
            "/k",
            "call `"$ComfyBat`""
        ) -WorkingDirectory $ComfyFolder

        Wait-Port -Port 8188 -Name "ComfyUI" -TimeoutSeconds 120 | Out-Null
    }
    else {
        Write-Host "[AVISO] No se encontro ComfyUI." -ForegroundColor Yellow
        Write-Host "Configura la variable ComfyBat con su ruta real."
    }
}

# ==========================================
# RESUMEN
# ==========================================

Write-Host ""
Write-Host "========== ESTADO DE SERVICIOS ==========" -ForegroundColor Cyan

$Services = @(
    @{ Name = "Backend"; Port = 8000 },
    @{ Name = "Frontend"; Port = 5173 },
    @{ Name = "ComfyUI"; Port = 8188 }
)

$AllReady = $true

foreach ($Service in $Services) {
    if (Test-Port $Service.Port) {
        Write-Host "[OK] $($Service.Name) - $($Service.Port)" -ForegroundColor Green
    }
    else {
        Write-Host "[PENDIENTE] $($Service.Name) - $($Service.Port)" -ForegroundColor Red
        $AllReady = $false
    }
}

if ($AllReady) {
    Write-Host ""
    Write-Host "LIA-REELMAKER LISTO!" -ForegroundColor Green
    Start-Process "http://127.0.0.1:5173"
}
else {
    Write-Host ""
    Write-Host "Algunos servicios necesitan revision." -ForegroundColor Yellow
}

Write-Host ""
