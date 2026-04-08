# Instrucciones de Inicio Rápido

## ⚡ Inicio Rápido (Windows)

### 1️⃣ Instalar Node.js
Si no tienes Node.js instalado, descárgalo de: https://nodejs.org/

### 2️⃣ Iniciar el Backend

Abre PowerShell en la carpeta BLANHOF y ejecuta:

```powershell
cd backend
npm install
npm start
```

Verás un mensaje: "🚀 Servidor corriendo en http://localhost:3000"

### 3️⃣ Iniciar el Frontend

Abre otra ventana de PowerShell en la carpeta BLANHOF y ejecuta:

```powershell
cd frontend
npm install
npm run dev
```

Verás un mensaje con la URL, normalmente: "http://localhost:5173"

### 4️⃣ Abrir en el Navegador

Abre tu navegador y ve a: `http://localhost:5173`

¡Listo! El sistema ya está funcionando.

## 🧪 Probar el Sistema

1. En la página de **Inicio**, usa el formulario para registrar datos simulados del PLC
2. Ve a **Inventario** para ver todos los registros
3. Ve a **Tarimas** para ver el resumen agrupado

## 🔌 Conectar con tu PLC Real

Cuando tu PLC esté listo para enviar datos, debe hacer peticiones POST a:

```
http://localhost:3000/api/inventario
```

Con este formato JSON:
```json
{
  "marca": "MARCA-A",
  "pesoKg": 25.5,
  "numTarima": 1,
  "numCaja": 1,
  "numCaseta": "C1"
}
```

## ❓ Problemas Comunes

**Error: "npm no se reconoce..."**
- Necesitas instalar Node.js primero

**Puerto ya en uso**
- Cambia el puerto en `backend/.env` (PORT=3001)
- O en `frontend/vite.config.js` (server.port)

**No se conecta el frontend con el backend**
- Asegúrate de que ambos servidores estén corriendo
- Verifica que el backend esté en el puerto 3000
