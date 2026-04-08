# 🏭 Sistema de Inventario PLC - Blanhof

Sistema completo de inventario que registra y gestiona datos provenientes de un PLC (Controlador Lógico Programable). Cada vez que el PLC envía información, el sistema la registra automáticamente en el inventario con toda la información de producción.

## 📋 Características

- ✅ **Registro automático** de datos del PLC en inventario
- 📊 **Dashboard** con estadísticas en tiempo real
- 🔍 **Filtros avanzados** por fecha, tarima y caseta
- 📦 **Gestión de tarimas** con resumen y detalle
- 💾 **Base de datos SQLite** (ligera y sin configuración)
- 🎨 **Interfaz moderna** con Vue.js

## 🗂️ Estructura del Proyecto

```
BLANHOF/
├── backend/          # Servidor Node.js + Express
│   ├── server.js     # Servidor principal con API REST
│   ├── database.js   # Configuración de base de datos SQLite
│   ├── package.json  # Dependencias del backend
│   └── .env          # Variables de entorno
│
└── frontend/         # Aplicación Vue.js
    ├── src/
    │   ├── views/    # Vistas: Home, Inventario, Tarimas
    │   ├── App.vue   # Componente principal
    │   ├── main.js   # Punto de entrada
    │   └── api.js    # Cliente HTTP (axios)
    ├── index.html
    ├── vite.config.js
    └── package.json
```

## 🚀 Instalación y Uso

### Backend

1. Navegar a la carpeta del backend:
```powershell
cd backend
```

2. Instalar dependencias:
```powershell
npm install
```

3. Iniciar el servidor:
```powershell
npm start
```

El servidor estará disponible en `http://localhost:3000`

### Frontend

1. Abrir una nueva terminal y navegar a la carpeta del frontend:
```powershell
cd frontend
```

2. Instalar dependencias:
```powershell
npm install
```

3. Iniciar el servidor de desarrollo:
```powershell
npm run dev
```

La aplicación estará disponible en `http://localhost:5173`

## 📡 API Endpoints

### Registrar datos del PLC (Inventariar)
```
POST /api/inventario
Body: {
  "marca": "MARCA-A",
  "pesoKg": 25.5,
  "numTarima": 1,
  "numCaja": 10,
  "numCaseta": "C1"
}
```

### Obtener inventario completo
```
GET /api/inventario?fechaInicio=2026-01-01&fechaFin=2026-12-31
```

### Obtener resumen por tarimas
```
GET /api/inventario/tarimas?fecha=2026-02-05
```

### Obtener detalle de una tarima
```
GET /api/inventario/tarimas/:numTarima?numCaseta=C1
```

### Obtener estadísticas
```
GET /api/inventario/estadisticas
```

### Eliminar un registro
```
DELETE /api/inventario/:id
```

## 💾 Base de Datos

El sistema utiliza **SQLite** con la siguiente estructura:

```sql
CREATE TABLE inventario (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  marca TEXT,
  fechaHora DATETIME DEFAULT CURRENT_TIMESTAMP,
  pesoKg REAL NOT NULL,
  numTarima INTEGER NOT NULL,
  numCaja INTEGER NOT NULL,
  numCaseta TEXT NOT NULL
)
```

## 🔌 Integración con PLC

Para integrar con tu PLC real, debes hacer peticiones POST al endpoint `/api/inventario` con los datos que el PLC envíe. Ejemplo:

```javascript
// Desde tu sistema PLC o middleware
fetch('http://localhost:3000/api/inventario', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    marca: datosDelPLC.marca,
    pesoKg: datosDelPLC.peso,
    numTarima: datosDelPLC.tarima,
    numCaja: datosDelPLC.caja,
    numCaseta: datosDelPLC.caseta
  })
})
```

## 📱 Vistas de la Aplicación

### 1. Dashboard (Inicio)
- Estadísticas generales (registros, peso total, tarimas, casetas)
- Formulario para simular datos del PLC
- Últimos 10 registros

### 2. Inventario
- Tabla completa con todos los registros
- Filtros por fecha, tarima y caseta
- Resumen de peso total
- Opción para eliminar registros

### 3. Tarimas
- Resumen agrupado por tarima y caseta
- Peso total y cantidad de cajas por tarima
- Vista detallada de cada tarima (modal)

## 🛠️ Tecnologías Utilizadas

**Backend:**
- Node.js
- Express.js
- SQLite3
- CORS
- dotenv

**Frontend:**
- Vue.js 3
- Vue Router
- Axios
- Vite

## 📝 Notas

- El sistema es completamente funcional y listo para usar
- La base de datos se crea automáticamente al iniciar el backend
- No requiere configuración adicional de PostgreSQL o SQL Server
- Ideal para desarrollo y pruebas
- Para producción, puedes migrar fácilmente a PostgreSQL o MySQL

## 🔧 Modo de Desarrollo

Backend con auto-reload:
```powershell
cd backend
npm run dev
```

Frontend con hot-reload:
```powershell
cd frontend
npm run dev
```

## 📦 Compilar para Producción

Frontend:
```powershell
cd frontend
npm run build
```

Los archivos compilados estarán en `frontend/dist/`

---

**Sistema creado para Blanhof - Sistema de Control de Producción PLC**
