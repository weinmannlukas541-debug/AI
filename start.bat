@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
title Lui-1 – Eigene KI von Lukas

echo ========================================================
echo   Lui-1 - Eigene KI von Lukas (Windows Starter)
echo ========================================================
echo.

:: 1. Node.js pruefen
where node >nul 2>nul
if errorlevel 1 (
    echo [FEHLER] Node.js wurde nicht gefunden.
    echo Bitte installiere Node.js ^(v20 oder neuer^) von https://nodejs.org/
    pause
    exit /b 1
)

:: 2. Abhaengigkeiten installieren, falls node_modules fehlt
if not exist "node_modules" (
    echo [INFO] Installiere Node-Pakete ^(npm install^)...
    call npm install
    if errorlevel 1 (
        echo [FEHLER] npm install ist fehlgeschlagen.
        pause
        exit /b 1
    )
)

:: 3. Produktions-Build erstellen, falls dist fehlt
if not exist "dist" (
    echo [INFO] Erstelle Frontend-Build ^(npm run build^)...
    call npm run build
    if errorlevel 1 (
        echo [FEHLER] npm run build ist fehlgeschlagen.
        pause
        exit /b 1
    )
)

:: 4. Ollama pruefen / starten
echo [1/3] Pruefe lokalen Ollama-Server ^(http://localhost:11434^)...
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri 'http://localhost:11434/api/tags' -UseBasicParsing -TimeoutSec 2; exit 0 } catch { exit 1 }" >nul 2>nul
if errorlevel 1 (
    where ollama >nul 2>nul
    if errorlevel 1 (
        echo [WARNUNG] Ollama laeuft nicht und wurde nicht im PATH gefunden.
        echo           Bitte starte Ollama manuell mit: ollama serve
    ) else (
        echo [INFO] Starte Ollama in einem neuen Fenster...
        start "Ollama Serve (Lui-1)" cmd /c "ollama serve"
        timeout /t 3 /nobreak >nul
    )
) else (
    echo [OK] Ollama ist bereits aktiv.
)

:: 5. ngrok pruefen / starten
echo [2/3] Pruefe ngrok-Tunnel ^(127.0.0.1:4040^)...
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:4040/api/tunnels' -UseBasicParsing -TimeoutSec 2; exit 0 } catch { exit 1 }" >nul 2>nul
if errorlevel 1 (
    where ngrok >nul 2>nul
    if errorlevel 1 (
        echo [HINWEIS] ngrok wurde nicht im PATH gefunden ^(optional fuer Tunnel-Erkennung^).
    ) else (
        echo [INFO] Starte ngrok Tunnel ^(ngrok http http://localhost:11434^) in einem neuen Fenster...
        start "ngrok Tunnel (Lui-1)" cmd /c "ngrok http http://localhost:11434 --host-header=rewrite"
        timeout /t 3 /nobreak >nul
    )
) else (
    echo [OK] ngrok-Inspektor ist bereits aktiv.
)

:: 6. Lui-1 Server starten
echo [3/3] Starte Lui-1 Plattform auf http://localhost:3000 ...
echo.
set NODE_ENV=production
call npm start

pause
