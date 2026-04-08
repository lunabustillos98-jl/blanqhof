@echo off
echo ========== INSTALANDO Requisitos para BLANHOF ==========
echo Asegurate de tener ya instalados PYTHON y NODE.JS en esta computadora antes de continuar.
echo.
pause

echo.
echo === 1) Python Packages ===
python -m pip install -r requirements.txt

echo.
echo === 2) Node.js Backend ===
cd /d "%~dp0\backend"
npm install

echo.
echo === 3) Node.js Frontend (opcional si usas la version de produccion ya compilada, pero recomendada) ===
cd /d "%~dp0\frontend"
npm install

echo.
echo === 4) Compilando Frontend final ===
npm run build

echo.
echo ! Todo instalado correctamente ! Presiona cualquier tecla para salir...
pause > nul
