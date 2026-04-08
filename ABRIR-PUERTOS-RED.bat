@echo off
setlocal

:: Solicitar privilegios de administrador si no se tienen
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo Solicitando privilegios de administrador...
    powershell -Command "Start-Process '%~dpnx0' -Verb RunAs"
    exit /b
)

echo.
echo =======================================================
echo ABRIR PUERTOS PARA ACCESO DESDE TELEFONOS U OTRAS PC
echo =======================================================
echo.

echo 1. Abriendo puerto 5173 (Frontend)...
netsh advfirewall firewall add rule name="Blanhof Frontend (5173)" dir=in action=allow protocol=TCP localport=5173

echo.
echo 2. Abriendo puerto 3001 (Backend API)...
netsh advfirewall firewall add rule name="Blanhof Backend API (3001)" dir=in action=allow protocol=TCP localport=3001

echo.
echo =======================================================
echo PUERTOS ABIERTOS CON EXITO.
echo Ya puedes acceder desde tu telefono abriendo el navegador
echo e ingresando la IP local de esta computadora seguida de :5173
echo Ejemplo: http://192.168.1.10:5173
echo =======================================================
echo.
pause
