# Instrucciones de Inicio Rápido BLANHOF

## 🚀 Inicio Automático (Windows)

1. Asegúrate de tener Node.js instalado (https://nodejs.org/)
2. Haz doble clic en el archivo `INICIO-BLANHOF.bat` en la carpeta BLANHOF
3. El script:
   - Inicia el backend
   - Inicia el frontend
   - Abre el navegador en la URL del sistema

## 🔌 Conectar tu PLC

- El PLC debe enviar datos por HTTP POST a:
  `http://localhost:3000/api/inventario`
- Formato JSON:
  ```json
  {
    "marca": "MARCA-A",
    "pesoKg": 25.5,
    "numTarima": 1,
    "numCaja": 1,
    "numCaseta": "C1"
  }
  ```

## 🧪 Probar el Sistema

- Usa la página de **Inicio** para registrar datos simulados
- Revisa **Registros** y **Tarimas** para ver los registros

## 🔌 Lectura automática desde PLC (opcional)

1. Asegúrate de tener Python instalado.
2. Abre PowerShell en la carpeta BLANHOF.
3. Instala dependencias:
   ```powershell
   python -m pip install requests schedule pymodbus
   ```
4. Ejecuta:
   ```powershell
   python plc_lectura.py
   ```
5. El script leerá datos del PLC Modbus y los enviará al backend (`/api/inventario`) y generará etiqueta Zebra si está disponible.

## ❓ Problemas Comunes

- Si ves "npm no se reconoce...", instala Node.js
- Si el puerto está ocupado, cambia el puerto en `backend/.env` o `frontend/vite.config.js`
- Si el frontend no conecta con el backend, asegúrate que ambos servidores estén corriendo

¡Listo! El sistema se inicia y abre el navegador automáticamente.