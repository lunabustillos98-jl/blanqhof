@echo off
REM Este script activa el inicio automático de BLANHOF al encender el PC
REM Crea un acceso directo en la carpeta Startup de Windows

setlocal enabledelayedexpansion

echo.
echo ======== ACTIVANDO INICIO AUTOMATICO ========
echo.

REM Obtiene la ruta de la carpeta Startup
set "startupFolder=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"

REM Ruta del script que se ejecutará
set "batFile=%~dp0INICIO-BLANHOF.bat"

REM Crea el acceso directo usando PowerShell (compatible con Windows)
powershell -Command ^
  "$WshShell = New-Object -ComObject WScript.Shell; " ^
  "$Shortcut = $WshShell.CreateShortcut('%startupFolder%\BLANHOF-INICIO-AUTOMATICO.lnk'); " ^
  "$Shortcut.TargetPath = '%batFile%'; " ^
  "$Shortcut.WindowStyle = 1; " ^
  "$Shortcut.Description = 'Inicia automáticamente BLANHOF al encender el PC'; " ^
  "$Shortcut.Save()"

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ✅ ÉXITO: Inicio automático activado correctamente!
    echo.
    echo Se ha creado un acceso directo en:
    echo "%startupFolder%"
    echo.
    echo La próxima vez que reinicies el PC, BLANHOF se iniciará automáticamente.
    echo.
    echo NOTA: Puedes desactivar el inicio automático eliminando el acceso directo
    echo "BLANHOF-INICIO-AUTOMATICO.lnk" de la carpeta Startup.
    echo.
) else (
    echo.
    echo ❌ ERROR: No se pudo crear el acceso directo.
    echo Por favor, intenta ejecutar este script como administrador.
    echo.
)

pause > nul
