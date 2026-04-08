@echo off
REM Inicia BLANHOF completo: backend + frontend + plc_lectura + opcional plc_ready

cd /d %~dp0

echo ========== INICIANDO BLANHOF ==========

echo 1) Iniciando backend...
start "BLANHOF Backend" cmd /k "cd /d %~dp0\backend && npm install && npm start"

timeout /t 5 /nobreak > nul

echo 2) Iniciando lector PLC (plc_lectura.py)...
start "BLANHOF PLC Leedor automatico" cmd /k "cd /d %~dp0 && python plc_lectura.py"

echo 3) Iniciando monitor de usuario (plc_ready.py)...
start "BLANHOF PLC Ready Interactivo" cmd /k "cd /d %~dp0 && python plc_ready.py"

echo 4) Iniciando frontend (servidor de desarrollo)...
start "BLANHOF Frontend" cmd /k "cd /d %~dp0\frontend && npm install && npm run dev"

echo 5) Abriendo aplicacion en navegador local...
timeout /t 5 /nobreak > nul
start "" http://localhost:5173

echo.
echo ✅ BLANHOF INICIADO.
echo   - Backend en http://localhost:3001
echo   - FrontEnd en http://localhost:5173
echo   - PLC (Lectura Automatica) en ejecucion paralela.
echo   - PLC (Manual consola) en ejecucion paralela.
echo.
echo Puedes minimizar o cerrar esta consola gris.
pause > nul
