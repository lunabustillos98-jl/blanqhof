const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, process.env.DB_PATH || 'database.sqlite');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error al conectar con la base de datos:', err.message);
  } else {
    console.log('Conectado a la base de datos SQLite.');
    initDatabase();
  }
});

function initDatabase() {
  const createTableQuery = `
    CREATE TABLE IF NOT EXISTS inventario (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      marca TEXT,
      fechaHora DATETIME DEFAULT CURRENT_TIMESTAMP,
      pesoKg REAL NOT NULL,
      numTarima INTEGER NOT NULL,
      numCaja INTEGER NOT NULL,
      numCaseta TEXT NOT NULL,
      cajasEnTarima INTEGER DEFAULT 0,
      pesoTotalTarima REAL DEFAULT 0
    )
  `;

  const createBodegaTableQuery = `
    CREATE TABLE IF NOT EXISTS bodega_movimientos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      marca TEXT NOT NULL,
      tipo TEXT NOT NULL, -- 'ENTRADA' o 'SALIDA'
      cantidad INTEGER NOT NULL,
      cantidadTarimas INTEGER DEFAULT 0,
      idDinamico TEXT,
      origen_destino TEXT,
      fechaHora DATETIME DEFAULT CURRENT_TIMESTAMP,
      notas TEXT
    )
  `;

  db.run(createTableQuery, (err) => {
    if (err) {
      console.error('Error al crear la tabla inventario:', err.message);
    } else {
      console.log('Tabla "inventario" lista.');
    }
  });

  db.run(createBodegaTableQuery, (err) => {
    if (err) {
      console.error('Error al crear la tabla bodega_movimientos:', err.message);
    } else {
      console.log('Tabla "bodega_movimientos" lista.');
    }
  });

  db.run('ALTER TABLE bodega_movimientos ADD COLUMN cantidadTarimas INTEGER DEFAULT 0', (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.error('Error (cantidadTarimas):', err.message);
    }
  });

  db.run('ALTER TABLE bodega_movimientos ADD COLUMN idDinamico TEXT', (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.error('Error (idDinamico):', err.message);
    }
  });

  db.run('ALTER TABLE bodega_movimientos ADD COLUMN origen_destino TEXT', (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.error('Error (origen_destino):', err.message);
    }
  });

  db.run('ALTER TABLE inventario ADD COLUMN cajasEnTarima INTEGER DEFAULT 0', (err) => {
    if (err) {
      if (!err.message.includes('duplicate column name')) {
        console.error('Error al actualizar la tabla inventario (cajasEnTarima):', err.message);
      }
    }
  });

  db.run('ALTER TABLE inventario ADD COLUMN pesoTotalTarima REAL DEFAULT 0', (err) => {
    if (err) {
      if (!err.message.includes('duplicate column name')) {
        console.error('Error al actualizar la tabla inventario (pesoTotalTarima):', err.message);
      }
    }
  });

  db.run('ALTER TABLE inventario ADD COLUMN idCajaDinamico TEXT', (err) => {
    if (err) {
      if (!err.message.includes('duplicate column name')) {
        console.error('Error al actualizar la tabla inventario (idCajaDinamico):', err.message);
      }
    }
  });

  db.run('ALTER TABLE inventario ADD COLUMN idTarimaPadre TEXT', (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.error('Error al actualizar la tabla inventario (idTarimaPadre):', err.message);
    }
  });

}

module.exports = db;
