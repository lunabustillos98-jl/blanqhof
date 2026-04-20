require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const db = require('./database');
const net = require('net');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const app = express();
const PORT = process.env.PORT || 3001;

// Middlewares
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// ============================================
// ENDPOINTS
// ============================================

// Endpoint para recibir datos del PLC (inventariar)
app.post('/api/inventario', (req, res) => {
  const { marca, pesoKg, numTarima, numCaja, numCaseta, cajasEnTarima, pesoTotalTarima } = req.body;

  if (pesoKg === undefined || numTarima === undefined || numCaja === undefined || !numCaseta) {
    return res.status(400).json({ 
      success: false, 
      message: 'Faltan campos obligatorios' 
    });
  }

  // Validar si es un duplicado por rebote del PLC o por cambio asíncrono de variables.
  // Si en los últimos 30 segundos entró una caja con el EXACTAMENTE MISMO PESO, la consideramos duplicada
  // (ignorando cambios en marca, caseta, número de caja o tarima que ocurren cuando el operador mueve las opciones).
  const checkQuery = `
    SELECT id FROM inventario
    WHERE pesoKg = ? 
    AND fechaHora > datetime('now', '-30 seconds', 'localtime')
    ORDER BY fechaHora DESC
    LIMIT 1
  `;

  db.get(checkQuery, [pesoKg], (err, row) => {
    if (err) {
      console.error('Error al consultar duplicados:', err.message);
      return res.status(500).json({ success: false, message: 'Error de base de datos' });
    }

    if (row) {
      return res.json({
        success: true,
        message: 'Registro omitido: misma caja ya registrada',
        id: row.id
      });
    }

    const query = `
      INSERT INTO inventario (marca, pesoKg, numTarima, numCaja, numCaseta, cajasEnTarima, pesoTotalTarima, fechaHora)
      VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime'))
    `;

    db.run(query, [marca, pesoKg, numTarima, numCaja, numCaseta, cajasEnTarima || 0, pesoTotalTarima || 0], function(err) {
      if (err) {
        console.error('Error al insertar registro:', err.message);
        return res.status(500).json({ 
          success: false, 
          message: 'Error al guardar en inventario' 
        });
      }

      const lastId = this.lastID;
      const casetaClean = String(numCaseta).replace(/\D/g, '') || '0';
      const idCaja = `C-C${casetaClean}-${String(lastId).padStart(5, '0')}`;

      db.run('UPDATE inventario SET idCajaDinamico = ? WHERE id = ?', [idCaja, lastId], (uErr) => {
        if (uErr) console.error('Error actualizando idCajaDinamico:', uErr.message);

        // Si la tarima está llena (30 cajas), dar entrada automática a la bodega
        if (cajasEnTarima == 30) {
          const tarimaPad = String(numTarima).padStart(4, '0');
          const shortTime = Date.now().toString().slice(-3);
          const idDinamico = `TRM-${tarimaPad}-C${casetaClean}-${shortTime}`;
          
          const bgQuery = `
            INSERT INTO bodega_movimientos (marca, tipo, cantidad, cantidadTarimas, idDinamico, origen_destino, notas, fechaHora)
            VALUES (?, 'ENTRADA', ?, 1, ?, 'Origen: Línea de Producción', 'Ingreso automático de Producción (Tarima Llena)', datetime('now', 'localtime'))
          `;
          db.run(bgQuery, [marca, cajasEnTarima, idDinamico], (errBg) => {
            if (errBg) {
              console.error('Error al ingresar tarima automática a bodega:', errBg.message);
            } else {
              // VINCULACIÓN DIRECTA: Marcar las últimas 30 cajas de esta caseta/tarima con el ID de la tarima
              const linkQuery = `
                UPDATE inventario 
                SET idTarimaPadre = ? 
                WHERE id IN (
                  SELECT id FROM inventario
                  WHERE (numTarima = ? OR numTarima = ?) 
                    AND (numCaseta = ? OR numCaseta = ?)
                    AND idTarimaPadre IS NULL
                  ORDER BY id DESC LIMIT 30
                )
              `;
              db.run(linkQuery, [idDinamico, numTarima, Number(numTarima), numCaseta, `C${numCaseta}`], (errL) => {
                if (errL) console.error('Error vinculando cajas automáticas:', errL.message);
                res.json({ 
                  success: true, 
                  message: 'Registro inventariado correctamente',
                  id: lastId,
                  idCajaDinamico: idCaja,
                  idTarimaDinamico: idDinamico
                });
              });
            }
          });
        } else {
          res.json({ 
            success: true, 
            message: 'Registro inventariado correctamente',
            id: lastId,
            idCajaDinamico: idCaja
          });
        }
      });
    });
  });
});

// Obtener todos los registros (con filtros opcionales)
app.get('/api/inventario', (req, res) => {
  const { fechaInicio, fechaFin, numTarima, numCaseta } = req.query;
  
  let query = 'SELECT * FROM inventario WHERE 1=1';
  const params = [];

  if (fechaInicio) {
    query += ' AND DATE(fechaHora) >= DATE(?)';
    params.push(fechaInicio);
  }

  if (fechaFin) {
    query += ' AND DATE(fechaHora) <= DATE(?)';
    params.push(fechaFin);
  }

  if (numTarima) {
    query += ' AND numTarima = ?';
    params.push(numTarima);
  }

  if (numCaseta) {
    query += ' AND numCaseta = ?';
    params.push(numCaseta);
  }

  query += ' ORDER BY id DESC';

  db.all(query, params, (err, rows) => {
    if (err) {
      console.error('Error al consultar inventario:', err.message);
      return res.status(500).json({ 
        success: false, 
        message: 'Error al consultar inventario' 
      });
    }

    res.json({ 
      success: true, 
      data: rows 
    });
  });
});

// Obtener resumen por tarimas
app.get('/api/inventario/tarimas', (req, res) => {
  const { fecha } = req.query;
  
  let query = `
    SELECT 
      i.numCaseta,
      i.numTarima,
      COALESCE(NULLIF((SELECT pesoTotalTarima FROM inventario i2 WHERE i2.numTarima = i.numTarima AND i2.numCaseta = i.numCaseta ORDER BY i2.fechaHora DESC LIMIT 1), 0), SUM(i.pesoKg)) as pesoTotal,
      (SELECT cajasEnTarima FROM inventario i2 WHERE i2.numTarima = i.numTarima AND i2.numCaseta = i.numCaseta ORDER BY i2.fechaHora DESC LIMIT 1) as cantidad,
      (SELECT numCaja FROM inventario i2 WHERE i2.numTarima = i.numTarima AND i2.numCaseta = i.numCaseta ORDER BY i2.fechaHora DESC LIMIT 1) as ultimaCaja,
      MAX(i.fechaHora) as horaUltimoRegistro,
      CASE WHEN (SELECT cajasEnTarima FROM inventario i2 WHERE i2.numTarima = i.numTarima AND i2.numCaseta = i.numCaseta ORDER BY i2.fechaHora DESC LIMIT 1) >= 30 THEN 1 ELSE 0 END as tarimaLlena,
      (30 - (SELECT cajasEnTarima FROM inventario i2 WHERE i2.numTarima = i.numTarima AND i2.numCaseta = i.numCaseta ORDER BY i2.fechaHora DESC LIMIT 1)) as cajasRestantes
    FROM inventario i
    WHERE 1=1
  `;
  const params = [];

  if (fecha) {
    query += ' AND DATE(i.fechaHora) = DATE(?)';
    params.push(fecha);
  }

  query += ' GROUP BY i.numCaseta, i.numTarima ORDER BY MAX(i.id) DESC';
  db.all(query, params, (err, rows) => {
    if (err) {
      console.error('Error al consultar tarimas:', err.message);
      return res.status(500).json({ 
        success: false, 
        message: 'Error al consultar tarimas' 
      });
    }

    res.json({ 
      success: true, 
      data: rows 
    });
  });
});

// Obtener detalle de una tarima específica (con cajas)
app.get('/api/inventario/tarimas/:numTarima', (req, res) => {
  const { numTarima } = req.params;
  const { numCaseta, fecha } = req.query;

  let query = 'SELECT * FROM inventario WHERE numTarima = ?';
  const params = [numTarima];

  if (numCaseta) {
    query += ' AND numCaseta = ?';
    params.push(numCaseta);
  }

  if (fecha) {
    query += ' AND DATE(fechaHora) = DATE(?)';
    params.push(fecha);
  }

  query += ' ORDER BY id DESC';

  db.all(query, params, (err, rows) => {
    if (err) {
      console.error('Error al consultar detalle de tarima:', err.message);
      return res.status(500).json({ 
        success: false, 
        message: 'Error al consultar detalle' 
      });
    }

    res.json({ 
      success: true, 
      data: rows 
    });
  });
});

// Obtener detalle individualizado de cajas buscando por ID Dinámico de Bodega
app.get('/api/inventario/cajas/tarima/:idDinamico', (req, res) => {
  const { idDinamico } = req.params;
  
  // LA GRAN MEJORA: Buscar por el ID de Tarima Padre (vínculo directo)
  // FILTRO: No incluir cajas que ya tengan un registro 'SALIDA' en bodega_movimientos
  const query = `
    SELECT id, idCajaDinamico, marca, pesoKg, numCaja, fechaHora, idTarimaPadre
    FROM inventario 
    WHERE idTarimaPadre = ? 
      AND idCajaDinamico NOT IN (
        SELECT idDinamico FROM bodega_movimientos WHERE tipo = 'SALIDA'
      )
    ORDER BY id ASC
  `;
  
  db.all(query, [idDinamico], (err, rows) => {
    if (err) {
      console.error('Error al recuperar cajas por vínculo directo:', err.message);
      return res.status(500).json({ success: false, message: 'Error de BD' });
    }
    
    // Si encontramos cajas vinculadas directamente, las devolvemos de inmediato
    if (rows.length > 0) {
      return res.json({ success: true, data: rows });
    }

    // SI NO HAY VÍNCULO (Datos viejos), intentamos el buscador inteligente como respaldo
    const parts = idDinamico.split('-');
    if (parts.length < 3) return res.json({ success: true, data: [] });

    const rawNumTarima = parts[1];
    const valNumTarima = Number(rawNumTarima);
    const rawNumCaseta = parts[2] || '';
    const valNumCaseta = rawNumCaseta.replace('C', '');
    const altNumCaseta = `C${valNumCaseta}`;

    const queryFallback = `
      SELECT id, idCajaDinamico, marca, pesoKg, numCaja, fechaHora 
      FROM inventario 
      WHERE (numTarima = ? OR numTarima = ?) 
        AND (numCaseta = ? OR numCaseta = ? OR numCaseta = ?)
      ORDER BY id DESC LIMIT 35
    `;

    db.all(queryFallback, [rawNumTarima, valNumTarima, rawNumCaseta, valNumCaseta, altNumCaseta], (errF, rowsF) => {
      if (errF) return res.status(500).json({ success: false, message: 'Error en fallback' });
      res.json({ success: true, data: rowsF.reverse() });
    });
  });
});

// Obtener estadísticas generales
app.get('/api/inventario/estadisticas', (req, res) => {
  const { fecha } = req.query;
  
  let query = `
    SELECT 
      COUNT(*) as totalRegistros,
      SUM(pesoKg) as pesoTotal,
      COUNT(DISTINCT numTarima) as totalTarimas,
      COUNT(DISTINCT numCaseta) as totalCasetas
    FROM inventario
    WHERE 1=1
  `;
  const params = [];

  if (fecha) {
    query += ' AND DATE(fechaHora) = DATE(?)';
    params.push(fecha);
  }

  db.get(query, params, (err, row) => {
    if (err) {
      console.error('Error al consultar estadísticas:', err.message);
      return res.status(500).json({ 
        success: false, 
        message: 'Error al consultar estadísticas' 
      });
    }

    res.json({ 
      success: true, 
      data: row 
    });
  });
});

// Eliminar un registro (opcional)
app.delete('/api/inventario/:id', (req, res) => {
  const { id } = req.params;

  const query = 'DELETE FROM inventario WHERE id = ?';

  db.run(query, [id], function(err) {
    if (err) {
      console.error('Error al eliminar registro:', err.message);
      return res.status(500).json({ 
        success: false, 
        message: 'Error al eliminar registro' 
      });
    }

    if (this.changes === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'Registro no encontrado' 
      });
    }

    res.json({ 
      success: true, 
      message: 'Registro eliminado correctamente' 
    });
  });
});

// Endpoint para imprimir un registro (Caja Individual)
app.post('/api/print/print', (req, res) => {
  const { id } = req.body;
  if (!id) {
    return res.status(400).json({ success: false, message: 'Falta el ID del registro' });
  }

  const query = 'SELECT * FROM inventario WHERE id = ?';
  db.get(query, [id], (err, row) => {
    if (err) {
      console.error('Error al consultar para imprimir:', err.message);
      return res.status(500).json({ success: false, message: 'Error de base de datos' });
    }
    
    if (!row) {
      return res.status(404).json({ success: false, message: 'Registro no encontrado' });
    }

    const fechaData = row.fechaHora ? new Date(row.fechaHora) : new Date();
    const fechaStr = `${String(fechaData.getDate()).padStart(2, '0')}/${String(fechaData.getMonth() + 1).padStart(2, '0')}/${String(fechaData.getFullYear()).slice(-2)}`;
    const horaStr = `${String(fechaData.getHours()).padStart(2, '0')}:${String(fechaData.getMinutes()).padStart(2, '0')}:${String(fechaData.getSeconds()).padStart(2, '0')}`;
    const kilos = Number(row.pesoKg || 0).toFixed(2);
    const marca = row.marca || '';
    const numCaseta = row.numCaseta || '';
    const idCaja = row.idCajaDinamico || `C-C${numCaseta}-${row.id}`;
    
    // El usuario requirió que el código de barras (rayitas) contenga TODO pegado.
    const barcodeData = `${idCaja}${marca}${fechaStr}${kilos}`;

    // Generamos el string ZPL
    // En lugar del string genérico, inyectamos la concatenación completa
    const zpl = `^XA^CI27^PA0,1,1,0^MMT^PW609^LL406^LS0^FT12,52^A0N,32,35^FH\\^CI28^FD${fechaStr}^FS^CI27^FT433,52^A0N,32,35^FH\\^CI28^FD${horaStr}^FS^CI27^FT78,208^A0N,130,127^FH\\^CI28^FD${kilos}^FS^CI27^FT424,208^A0N,130,127^FH\\^CI28^FDKg.^FS^CI27^BY1,3,126^FT153,373^BCN,,Y,N^FH\\^FD>:${barcodeData}^FS^PQ1,0,1,Y^XZ`;

    const printerName = process.env.PRINTER_NAME || 'ZDesigner ZD220';
    const scriptPath = path.join(__dirname, 'print.ps1');

    // Ejecutamos PowerShell pasando el string ZPL directamente como argumento
    execFile('powershell.exe', [
      '-ExecutionPolicy', 'Bypass', 
      '-File', scriptPath, 
      '-PrinterName', printerName, 
      '-ZplString', zpl
    ], (error, stdout, stderr) => {
      if (error || (stdout && stdout.includes('FAILURE'))) {
        console.error('Error al imprimir:', stderr || stdout || error);
        return res.status(500).json({ success: false, message: 'Error al enviar a la impresora Zebra' });
      }
      res.json({ success: true, message: 'Enviado a impresora USB correctamente' });
    });
  });
});
// Endpoint para imprimir una tarima
// Endpoint para imprimir una tarima
app.post('/api/print/printTarima', (req, res) => {
  const tarima = req.body;
  if (!tarima || !tarima.numTarima) {
    return res.status(400).json({ success: false, message: 'Faltan datos de la tarima' });
  }

  const numTarima = tarima.numTarima || 0;
  const numCaseta = tarima.numCaseta || '';

  const printerName = process.env.PRINTER_NAME || 'ZDesigner ZD220';
  const scriptPath = path.join(__dirname, 'print.ps1');

  const executePrint = (barcodeId) => {
    const now = new Date();
    const fecha = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getFullYear()).slice(-2)}`;
    const hora = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const kilos = Number(tarima.pesoTotal || 0).toFixed(2);

    const zpl = `^XA^CI27^PA0,1,1,0^MMT^PW609^LL406^LS0^FT12,52^A0N,32,35^FH\\^CI28^FD${fecha}^FS^CI27^FT433,52^A0N,32,35^FH\\^CI28^FD${hora}^FS^CI27^FT78,215^A0N,130,127^FH\\^CI28^FD${kilos}^FS^CI27^FT424,215^A0N,130,127^FH\\^CI28^FDKg.^FS^CI27^BY1,3,110^FT113,373^BCN,,Y,N^FH\\^FD>:${barcodeId}^FS^PQ1,0,1,Y^XZ`;

    execFile('powershell.exe', [
      '-ExecutionPolicy', 'Bypass', 
      '-File', scriptPath, 
      '-PrinterName', printerName, 
      '-ZplString', zpl
    ], (error, stdout, stderr) => {
      if (error || (stdout && stdout.includes('FAILURE'))) {
        console.error('Error al imprimir Tarima:', stderr || stdout || error);
        return res.status(500).json({ success: false, message: 'Error al enviar tarima a la impresora' });
      }
      res.json({ success: true, message: 'Tarima enviada a impresora USB y registrada.' });
    });
  };

  // Buscar el idDinamico en bodega_movimientos
  const casetaClean = String(numCaseta).replace(/\D/g, '') || '0';
  const tarimaPad = String(numTarima).padStart(4, '0');
  
  const queryBodega = "SELECT idDinamico FROM bodega_movimientos WHERE idDinamico LIKE ? AND tipo = 'ENTRADA' ORDER BY id DESC LIMIT 1";
  const idPattern = `TRM-${tarimaPad}-C${casetaClean}-%`;

  db.get(queryBodega, [idPattern], (err, row) => {
    // Si la tarima ya está en la bodega, usar su ID existente
    if (!err && row && row.idDinamico) {
      executePrint(row.idDinamico);
    } else {
      // Registrar la tarima en bodega SOLO si tiene 30 cajas
      const qMarca = "SELECT marca FROM inventario WHERE numTarima = ? AND numCaseta = ? ORDER BY id DESC LIMIT 1";
      
      db.get(qMarca, [numTarima, numCaseta], (errMarca, rowMarca) => {
        const marca = rowMarca ? rowMarca.marca : 'Desconocida';
        const cantidadCajas = tarima.cantidad || 0;
        
        if (cantidadCajas >= 30) {
          const shortTime = Date.now().toString().slice(-3);
          const newIdDinamico = `TRM-${tarimaPad}-C${casetaClean}-${shortTime}`;
          const notaMensaje = 'Ingreso de Tarima Completa por Impresión';
          
          db.run(insertQuery, [marca, cantidadCajas, newIdDinamico, notaMensaje], function(errIn) {
            if (errIn) {
              console.error("Error al registrar tarima en bodega por impresión:", errIn);
            } else {
              // VINCULACIÓN: Marcar cajas con el ID de tarima
              const linkQuery = `
                UPDATE inventario SET idTarimaPadre = ? 
                WHERE id IN (
                  SELECT id FROM inventario
                  WHERE numTarima = ? AND (numCaseta = ? OR numCaseta = ?)
                  AND idTarimaPadre IS NULL
                  ORDER BY id DESC LIMIT ?
                )
              `;
              db.run(linkQuery, [newIdDinamico, numTarima, numCaseta, `C${numCaseta}`, cantidadCajas], (errL) => {
                if (errL) console.error("Error vinculando cajas por impresión:", errL.message);
              });
            }
            executePrint(newIdDinamico);
          });
        } else {
          // No son 30 cajas, NO INGRESAR A BODEGA
          // Solo se imprime un código de barras básico para control interno
          const kilos = Number(tarima.pesoTotal || 0).toFixed(2);
          const basicBarcode = `${numTarima}/${kilos}`;
          executePrint(basicBarcode);
        }
      });
    }
  });
});

// Inventariar tarima vieja/legada (con generación de ID e impresión física de etiqueta)
app.post('/api/bodega/legado', (req, res) => {
  const { marca, numTarima, numCaseta, pesoTotal, cantidad, notas } = req.body;
  if (!marca || !numTarima || !numCaseta || !pesoTotal) {
    return res.status(400).json({success: false, message: 'Faltan datos obligatorios para tarima legada'});
  }

  const tarimaPad = String(numTarima).padStart(4, '0');
  const casetaClean = String(numCaseta).replace(/\D/g, '') || '0';
  const shortTime = Date.now().toString().slice(-3);
  const newIdDinamico = `TRM-${tarimaPad}-C${casetaClean}-${shortTime}`;
  
  const insertQuery = `
    INSERT INTO bodega_movimientos (marca, tipo, cantidad, cantidadTarimas, idDinamico, origen_destino, notas, fechaHora)
    VALUES (?, 'ENTRADA', ?, 1, ?, 'Ingreso Manual (Tarima Anterior)', ?, datetime('now', 'localtime'))
  `;
  
  db.run(insertQuery, [marca, cantidad || 30, newIdDinamico, notas || 'Re-inventariada'], function(err) {
    if (err) {
      console.error('Error al insertar tarima legada:', err.message);
      return res.status(500).json({success: false, message: 'Error en BD'});
    }
    
    // VINCULACIÓN: Ligar las cajas existentes a este nuevo ID
    const nt = String(numTarima);
    const nc = String(numCaseta).replace('C', '');
    const linkQuery = `
      UPDATE inventario SET idTarimaPadre = ? 
      WHERE id IN (
        SELECT id FROM inventario
        WHERE (numTarima = ? OR numTarima = ?) AND (numCaseta = ? OR numCaseta = ?)
        AND idTarimaPadre IS NULL
        ORDER BY id DESC LIMIT ?
      )
    `;
    db.run(linkQuery, [newIdDinamico, nt, Number(nt), nc, `C${nc}`, cantidad || 30], (errL) => {
      if (errL) console.error('Error vinculando cajas legadas:', errL.message);
    });
    
    const now = new Date();
    const fecha = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getFullYear()).slice(-2)}`;
    const hora = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const kilos = Number(pesoTotal).toFixed(2);
    
    const zpl = `^XA^CI27^PA0,1,1,0^MMT^PW609^LL406^LS0^FT12,52^A0N,32,35^FH\\^CI28^FD${fecha}^FS^CI27^FT433,52^A0N,32,35^FH\\^CI28^FD${hora}^FS^CI27^FT78,215^A0N,130,127^FH\\^CI28^FD${kilos}^FS^CI27^FT424,215^A0N,130,127^FH\\^CI28^FDKg.^FS^CI27^BY1,3,110^FT113,373^BCN,,Y,N^FH\\^FD>:${newIdDinamico}^FS^PQ1,0,1,Y^XZ`;

    const scriptPath = path.join(__dirname, 'print.ps1');
    const printerName = process.env.PRINTER_NAME || 'ZDesigner ZD220';
    
    // execFile is imported at top
    const { execFile } = require('child_process');
    execFile('powershell.exe', [
      '-ExecutionPolicy', 'Bypass', 
      '-File', scriptPath, 
      '-PrinterName', printerName, 
      '-ZplString', zpl
    ], (error, stdout, stderr) => {
      if (error || (stdout && stdout.includes('FAILURE'))) {
        console.error('Error al imprimir tarima legada:', error || stderr);
        return res.json({ success: true, message: 'Tarima registrada, pero falló la impresora.' });
      }
      res.json({ success: true, message: 'Tarima inventariada e impresa correctamente', idDinamico: newIdDinamico });
    });
  });
});

// ============================================
// BODEGA ENDPOINTS
// ============================================

// Registrar un movimiento en bodega (ENTRADA o SALIDA)
app.post('/api/bodega/movimiento', (req, res) => {
  const { marca, tipo, cantidad, cantidadTarimas, idDinamico, origen_destino, notas } = req.body;

  if (!marca || !tipo || cantidad === undefined) {
    return res.status(400).json({ 
      success: false, 
      message: 'Faltan campos obligatorios' 
    });
  }

  const query = `
    INSERT INTO bodega_movimientos (marca, tipo, cantidad, cantidadTarimas, idDinamico, origen_destino, notas, fechaHora)
    VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime'))
  `;

  db.run(query, [marca, tipo, cantidad, cantidadTarimas || 0, idDinamico || null, origen_destino || '', notas || ''], function(err) {
    if (err) {
      console.error('Error al registrar movimiento en bodega:', err.message);
      return res.status(500).json({ 
        success: false, 
        message: 'Error al registrar movimiento' 
      });
    }

    res.json({ 
      success: true, 
      message: 'Movimiento registrado correctamente',
      id: this.lastID 
    });
  });
});

// Transferir/Armar Nueva Tarima a partir de cajas (de cualquier origen)
app.post('/api/bodega/trasladar-cajas', (req, res) => {
  const { cajasIds, marca, numTarima, numCaseta } = req.body;
  
  if (!cajasIds || cajasIds.length === 0 || !marca || !numTarima || !numCaseta) {
    return res.status(400).json({ success: false, message: 'Faltan datos para armar la tarima.' });
  }

  // Generar ID para la nueva tarima
  const casetaClean = String(numCaseta).replace(/\D/g, '') || '0';
  const tarimaPad = String(numTarima).padStart(4, '0');
  const shortTime = Date.now().toString().slice(-3);
  const nuevoIdDinamico = `TRM-${tarimaPad}-C${casetaClean}-${shortTime}`;
  
  const cantidadTotal = cajasIds.length;
  if (cantidadTotal > 30) {
    return res.status(400).json({ success: false, message: 'No se pueden armar tarimas de más de 30 cajas.' });
  }

  // Función para procesar los descuentos de stock de origen
  const procesarDescuentos = async () => {
    for (const boxId of cajasIds) {
      // 1. Si la caja estaba en una Tarima, descontar 1 de esa tarima
      // Primero buscamos a qué tarima pertenecía en el inventario
      const boxInfo = await new Promise(resolve => {
        db.get("SELECT numTarima, numCaseta FROM inventario WHERE idCajaDinamico = ?", [boxId], (e, r) => resolve(r));
      });

      if (boxInfo) {
        const oTPad = String(boxInfo.numTarima).padStart(4, '0');
        const pattern = `TRM-${oTPad}-C${boxInfo.numCaseta}-%`;
        
        // Buscamos si hay una entrada activa para esa tarima
        const palletEntry = await new Promise(resolve => {
          db.get("SELECT * FROM bodega_movimientos WHERE idDinamico LIKE ? AND tipo = 'ENTRADA' ORDER BY id DESC LIMIT 1", [pattern], (e, r) => resolve(r));
        });

        if (palletEntry) {
          // Verificar que no tenga salida ya
          const hasSalida = await new Promise(resolve => {
             db.get("SELECT id FROM bodega_movimientos WHERE idDinamico = ? AND tipo = 'SALIDA'", [palletEntry.idDinamico], (e, r) => resolve(r));
          });
          
          if (!hasSalida) {
            const nuevaCant = palletEntry.cantidad - 1;
            if (nuevaCant <= 0) {
              await new Promise(resolve => db.run("UPDATE bodega_movimientos SET cantidad = 0, tipo = 'SALIDA', notas = ? WHERE id = ?", [`Vaciada para armar ${nuevoIdDinamico}`, palletEntry.id], resolve));
            } else {
              await new Promise(resolve => db.run("UPDATE bodega_movimientos SET cantidad = ? WHERE id = ?", [nuevaCant, palletEntry.id], resolve));
            }
          }
        }
      }

      // 2. Si la caja estaba como "Caja Suelta" individual en bodega, consumirla (marcar SALIDA)
      await new Promise(resolve => {
        db.run("UPDATE bodega_movimientos SET tipo = 'SALIDA', notas = ? WHERE idDinamico = ? AND tipo = 'ENTRADA'", [`Agrupada en Tarima ${nuevoIdDinamico}`, boxId], resolve);
      });
    }
  };

  procesarDescuentos().then(() => {
    // 3. Crear la nueva Tarima en Bodega
    const insertNew = `
      INSERT INTO bodega_movimientos (marca, tipo, cantidad, cantidadTarimas, idDinamico, origen_destino, notas, fechaHora)
      VALUES (?, 'ENTRADA', ?, 1, ?, 'Ensamblada en Bodega', 'Tarima armada manualmente con cajas seleccionadas', datetime('now', 'localtime'))
    `;
    db.run(insertNew, [marca, cantidadTotal, nuevoIdDinamico], function(err) {
      if (err) return res.status(500).json({ success: false, message: 'Error al crear la nueva tarima.' });

      // 4. Reasignar dueños en tabla Inventario Y VINCULAR AL ID PADRE
      const placeholders = cajasIds.map(() => '?').join(',');
      const updateQuery = `
        UPDATE inventario 
        SET numTarima = ?, numCaseta = ?, idTarimaPadre = ? 
        WHERE idCajaDinamico IN (${placeholders})
      `;
      db.run(updateQuery, [numTarima, numCaseta, nuevoIdDinamico, ...cajasIds], (eUp) => {
        if (eUp) console.error('Error vinculando cajas armadas:', eUp.message);
        res.json({
          success: true,
          message: `¡Tarima ${nuevoIdDinamico} armada exitosamente con ${cantidadTotal} cajas!`,
          idDinamico: nuevoIdDinamico
        });
      });
    });
  }).catch(err => {
    console.error("Error en proceso de armado:", err);
    res.status(500).json({ success: false, message: 'Error interno al procesar el armado.' });
  });
});

// Endpoint de Salida por Escáner
app.post('/api/bodega/salida-escaner', (req, res) => {
  let { idDinamico } = req.body;
  if (!idDinamico) {
    return res.status(400).json({ success: false, message: 'Debe proporcionar el ID de la Tarima o Caja' });
  }

  const originalId = idDinamico;
  
  // NORMALIZACIÓN: Corregir errores de teclado y limpiar espacios
  idDinamico = idDinamico.replace(/'/g, '-').trim();

  // EXTRACCIÓN INTELIGENTE:
  // 1. Buscar patrón de Caja (C-C3-09608...)
  const cajaMatch = idDinamico.match(/(C-C\d+-\d+)/);
  // 2. Buscar patrón de Tarima (TRM-0085-C3-128...)
  const tarimaMatch = idDinamico.match(/(TRM-\d+-C\d+-\d+)/);

  if (cajaMatch) {
    idDinamico = cajaMatch[1];
  } else if (tarimaMatch) {
    idDinamico = tarimaMatch[1];
  }

  console.log(`[Escáner] Original: "${originalId}" -> Procesado: "${idDinamico}"`);

  if (!idDinamico) {
    return res.status(400).json({ success: false, message: 'No se pudo identificar un ID válido de Caja o Tarima en el escaneo' });
  }

  // 1. Verificar si existe la entrada de esa tarima o caja
  const queryEntrada = "SELECT * FROM bodega_movimientos WHERE idDinamico = ? AND tipo = 'ENTRADA'";
  db.get(queryEntrada, [idDinamico], (err, entrada) => {
    if (err) return res.status(500).json({ success: false, message: 'Error al buscar en bodega' });
    
    const procesarSalida = (itemMarca, itemCant, itemTarimas, itemIdDinamico) => {
      // Verificar que no exista ya una salida
      const querySalida = "SELECT id FROM bodega_movimientos WHERE idDinamico = ? AND tipo = 'SALIDA'";
      db.get(querySalida, [itemIdDinamico], (errS, salida) => {
        if (errS) return res.status(500).json({ success: false, message: 'Error de base de datos' });
        if (salida) return res.status(400).json({ success: false, message: 'Este elemento ya fue registrado de salida' });

        const isBox = itemIdDinamico.startsWith('C-');
        const insertSalida = `
          INSERT INTO bodega_movimientos (marca, tipo, cantidad, cantidadTarimas, idDinamico, origen_destino, notas, fechaHora)
          VALUES (?, 'SALIDA', ?, ?, ?, 'Destino: Despacho / Salida', 'Salida por Escáner', datetime('now', 'localtime'))
        `;
        db.run(insertSalida, [itemMarca, itemCant, itemTarimas, itemIdDinamico], function(errInsert) {
          if (errInsert) return res.status(500).json({ success: false, message: 'Error al registrar la salida' });
          res.json({ 
            success: true, 
            message: `Salida de ${isBox ? 'Caja Individual' : 'Tarima'} (${itemIdDinamico}) registrada con ${itemCant} cajas`,
            cantidad: itemCant,
            idDinamico: itemIdDinamico
          });
        });
      });
    };

    if (entrada) {
      if (idDinamico.startsWith('TRM-')) {
        // CALCULAR CANTIDAD RESTANTE REAL (Total - Salidas de cajas hijas)
        const queryRestante = `
          SELECT ? - COUNT(*) as realQty FROM bodega_movimientos s
          JOIN inventario i ON i.idCajaDinamico = s.idDinamico
          WHERE i.idTarimaPadre = ? AND s.tipo = 'SALIDA'
        `;
        return db.get(queryRestante, [entrada.cantidad, idDinamico], (errR, rowR) => {
          const actualCant = rowR ? rowR.realQty : entrada.cantidad;
          procesarSalida(entrada.marca, actualCant, entrada.cantidadTarimas, idDinamico);
        });
      }
      return procesarSalida(entrada.marca, entrada.cantidad, entrada.cantidadTarimas, idDinamico);
    } 

    // AUTO-DESARME: Si no se encontró en bodega y es una CAJA
    if (!entrada && idDinamico.startsWith('C-')) {
      const qCajaInv = "SELECT marca, idTarimaPadre FROM inventario WHERE idCajaDinamico = ?";
      return db.get(qCajaInv, [idDinamico], (errCaja, cajaInv) => {
        if (errCaja || !cajaInv) return res.status(404).json({ success: false, message: 'Caja no encontrada en el sistema' });
        if (!cajaInv.idTarimaPadre) return res.status(400).json({ success: false, message: 'Caja suelta no ingresada a bodega sin tarima padre' });
        
        const tarimaPadre = cajaInv.idTarimaPadre;
        
        // Revisar tarima padre en bodega
        const qTarPadre = "SELECT * FROM bodega_movimientos WHERE idDinamico = ? AND tipo = 'ENTRADA'";
        db.get(qTarPadre, [tarimaPadre], (errTP, tPadre) => {
          if (errTP || !tPadre) return res.status(404).json({ success: false, message: 'Tarima padre no está en la bodega' });
          
          db.get("SELECT id FROM bodega_movimientos WHERE idDinamico = ? AND tipo = 'SALIDA'", [tarimaPadre], (errTS, tSalida) => {
            if (errTS) return res.status(500).json({ success: false, message: 'Error verificando tarima padre' });
            if (tSalida) return res.status(400).json({ success: false, message: 'La Tarima Padre ya fue despachada/desarmada' });
            
            // Simplemente despachamos la caja hija, sin desarmar la tarima principal (Mantenemos la tarima como parcial)
            procesarSalida(tPadre.marca, 1, 0, idDinamico);
          });
        });
      });
    }

    return res.status(404).json({ success: false, message: 'Elemento no encontrado en bodega' });
  });
});

// Desarmar Tarima a Cajas Sueltas (Individuales o Genéricas)
app.post('/api/bodega/desarmar', (req, res) => {
  let { idDinamico } = req.body;
  if (!idDinamico) return res.status(400).json({success: false, message: 'ID Requerido'});

  // Normalizar y extraer solo el patrón TRM
  idDinamico = idDinamico.replace(/'/g, '-').trim();
  const tarimaMatch = idDinamico.match(/(TRM-\d+-C\d+-\d+)/);
  if (tarimaMatch) {
    idDinamico = tarimaMatch[1];
  }

  if (!idDinamico.startsWith('TRM-')) return res.status(400).json({success:false, message: 'Debe escanear una Tarima válida (TRM-...)'});

  const qEntrada = "SELECT * FROM bodega_movimientos WHERE idDinamico = ? AND tipo = 'ENTRADA'";
  db.get(qEntrada, [idDinamico], (err, entrada) => {
    if (err || !entrada) return res.status(404).json({success: false, message: 'Tarima no encontrada en bodega'});

    const qSalida = "SELECT id FROM bodega_movimientos WHERE idDinamico = ? AND tipo = 'SALIDA'";
    db.get(qSalida, [idDinamico], (err, salida) => {
      if (salida) return res.status(400).json({success: false, message: 'La tarima ya tiene registro de salida o fue desarmada antes'});

      const parts = idDinamico.split('-');
      const numTarimaStr = String(Number(parts[1] || '0'));
      const numCasetaStr = (parts[2] || '').replace('C', '');

      const outQuery = `INSERT INTO bodega_movimientos (marca, tipo, cantidad, cantidadTarimas, idDinamico, origen_destino, notas, fechaHora)
                        VALUES (?, 'SALIDA', ?, 1, ?, 'Inter-Bodega', 'Desarme a Cajas Sueltas', datetime('now', 'localtime'))`;

      db.run(outQuery, [entrada.marca, entrada.cantidad, entrada.idDinamico], function(e1) {
        if (e1) return res.status(500).json({success: false, message: 'Error de BD al desarmar tarifa'});

        const qCajas = `SELECT idCajaDinamico FROM inventario WHERE numTarima = ? AND numCaseta = ? AND idCajaDinamico IS NOT NULL ORDER BY id ASC LIMIT 100`;
        db.all(qCajas, [numTarimaStr, numCasetaStr], (err, cajasRows) => {
          if (cajasRows && cajasRows.length > 0) {
            let cQuery = `INSERT INTO bodega_movimientos (marca, tipo, cantidad, cantidadTarimas, idDinamico, origen_destino, notas, fechaHora) VALUES `;
            const cParams = [];
            cajasRows.forEach((r, i) => {
              cQuery += `(?, 'ENTRADA', 1, 0, ?, 'Desarme de Tarima', ?, datetime('now', 'localtime'))`;
              if (i < cajasRows.length - 1) cQuery += ", ";
              cParams.push(entrada.marca, r.idCajaDinamico, `Ex-Tarima ${idDinamico}`);
            });
            db.run(cQuery, cParams, (e2) => {
              if (e2) console.error("Error insertando cajas sueltas:", e2.message);
              return res.json({success: true, message: `Tarima desarmada. Se liberaron ${cajasRows.length} cajas sueltas rastreables para salida.`});
            });
          } else {
             const genQuery = `INSERT INTO bodega_movimientos (marca, tipo, cantidad, cantidadTarimas, idDinamico, origen_destino, notas, fechaHora)
                                    VALUES (?, 'ENTRADA', ?, 0, NULL, 'Desarme de Tarima', ?, datetime('now', 'localtime'))`;
             db.run(genQuery, [entrada.marca, entrada.cantidad, `Ex-Tarima Legada ${idDinamico}`], (e3) => {
                return res.json({success: true, message: `Tarima legada desarmada. Las cajas se re-asignaron a pool de sueltas genéricas.`});
             });
          }
        });
      });
    });
  });
});

// Obtener el stock actual por marca
app.get('/api/bodega/stock', (req, res) => {
  const query = `
    WITH ActivePallets AS (
      SELECT 
        e.marca,
        (e.cantidad - COALESCE((
            SELECT COUNT(*) FROM bodega_movimientos s
            JOIN inventario i ON i.idCajaDinamico = s.idDinamico
            WHERE i.idTarimaPadre = e.idDinamico AND s.tipo = 'SALIDA'
        ), 0)) as realQty
      FROM bodega_movimientos AS e
      WHERE e.tipo = 'ENTRADA' AND e.idDinamico LIKE 'TRM-%'
      AND NOT EXISTS (
        SELECT 1 FROM bodega_movimientos AS s 
        WHERE s.tipo = 'SALIDA' AND s.idDinamico = e.idDinamico
      )
    ),
    SueltasStats AS (
      SELECT 
        marca,
        SUM(CASE WHEN tipo = 'ENTRADA' AND (idDinamico LIKE 'C-%' OR idDinamico IS NULL) THEN cantidad ELSE 0 END) - 
        SUM(CASE WHEN tipo = 'SALIDA' AND (idDinamico LIKE 'C-%' OR idDinamico IS NULL) THEN cantidad ELSE 0 END) as qtySueltas
      FROM bodega_movimientos
      GROUP BY marca
    ),
    Brands AS (
      SELECT marca FROM ActivePallets UNION SELECT marca FROM SueltasStats
    )
    SELECT 
      b.marca,
      COALESCE(SUM(CASE WHEN ap.realQty = 30 THEN 1 ELSE 0 END), 0) as stockTarimasCompletas,
      COALESCE(SUM(CASE WHEN ap.realQty < 30 AND ap.realQty > 0 THEN 1 ELSE 0 END), 0) as stockTarimasIncompletas,
      COALESCE(SUM(ap.realQty), 0) + COALESCE(ss.qtySueltas, 0) as totalCajas
    FROM Brands b
    LEFT JOIN ActivePallets ap ON ap.marca = b.marca
    LEFT JOIN SueltasStats ss ON ss.marca = b.marca
    GROUP BY b.marca
    HAVING stockTarimasCompletas > 0 OR stockTarimasIncompletas > 0 OR totalCajas > 0
  `;

  db.all(query, [], (err, rows) => {
    if (err) {
      console.error('Error al consultar stock:', err.message);
      return res.status(500).json({ 
        success: false, 
        message: 'Error al consultar stock' 
      });
    }

    res.json({ 
      success: true, 
      data: rows 
    });
  });
});

// Obtener el stock detallado (Tarimas individualizadas que siguen en Bodega)
app.get('/api/bodega/stock/detalles', (req, res) => {
  const query = `
    SELECT * FROM (
      SELECT e.*, 
        e.cantidad - COALESCE((
            SELECT COUNT(*) FROM bodega_movimientos s
            JOIN inventario i ON i.idCajaDinamico = s.idDinamico
            WHERE i.idTarimaPadre = e.idDinamico AND s.tipo = 'SALIDA'
        ), 0) as cantidadRestante
      FROM bodega_movimientos AS e
      WHERE tipo = 'ENTRADA' 
      AND e.idDinamico IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM bodega_movimientos AS s 
        WHERE s.tipo = 'SALIDA' AND s.idDinamico = e.idDinamico
      )
    )
    WHERE cantidadRestante > 0
    ORDER BY fechaHora DESC
  `;

  db.all(query, [], (err, rows) => {
    if (err) {
      console.error('Error al consultar detalles de stock:', err.message);
      return res.status(500).json({ success: false, message: 'Error de base de datos' });
    }
    res.json({ success: true, data: rows });
  });
});

// Obtener historial de movimientos
app.get('/api/bodega/movimientos', (req, res) => {
  const { fechaInicio, fechaFin, marca } = req.query;
  
  let query = 'SELECT * FROM bodega_movimientos WHERE 1=1';
  const params = [];

  if (fechaInicio) {
    query += ' AND DATE(fechaHora) >= DATE(?)';
    params.push(fechaInicio);
  }

  if (fechaFin) {
    query += ' AND DATE(fechaHora) <= DATE(?)';
    params.push(fechaFin);
  }

  if (marca) {
    query += ' AND marca = ?';
    params.push(marca);
  }

  query += ' ORDER BY id DESC';

  db.all(query, params, (err, rows) => {
    if (err) {
      console.error('Error al consultar historial de movimientos:', err.message);
      return res.status(500).json({ 
        success: false, 
        message: 'Error al consultar historial' 
      });
    }

    res.json({ 
      success: true, 
      data: rows 
    });
  });
});

// Obtener lista de marcas únicas registradas en producción e inventario
app.get('/api/marcas', (req, res) => {
  const query = `
    SELECT DISTINCT marca FROM (
      SELECT marca FROM inventario
      UNION
      SELECT marca FROM bodega_movimientos
    ) WHERE marca IS NOT NULL AND marca != ''
    ORDER BY marca ASC
  `;

  db.all(query, [], (err, rows) => {
    if (err) {
      console.error('Error al consultar marcas:', err.message);
      return res.status(500).json({ success: false, message: 'Error al obtener marcas' });
    }
    res.json({ success: true, data: rows.map(r => r.marca) });
  });
});

// Eliminar un movimiento de bodega
app.delete('/api/bodega/movimiento/:id', (req, res) => {
  const { id } = req.params;
  const query = "DELETE FROM bodega_movimientos WHERE id = ?";
  
  db.run(query, [id], function(err) {
    if (err) {
      console.error('Error al eliminar movimiento:', err.message);
      return res.status(500).json({ success: false, message: 'Error de base de datos' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ success: false, message: 'Movimiento no encontrado' });
    }
    res.json({ success: true, message: 'Movimiento eliminado correctamente' });
  });
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    success: true, 
    message: 'Servidor funcionando correctamente' 
  });
});

// ============================================
// INICIAR SERVIDOR
// ============================================

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚀 Servidor corriendo en red local en el puerto :${PORT}`);
  console.log(`📊 API disponible en http://localhost:${PORT}/api`);
  console.log(`\nEndpoints disponibles:`);
  console.log(`  POST   /api/inventario              - Registrar nuevo item`);
  console.log(`  GET    /api/inventario              - Obtener todos los registros`);
  console.log(`  GET    /api/inventario/tarimas      - Obtener resumen por tarimas`);
  console.log(`  GET    /api/inventario/tarimas/:id  - Obtener detalle de tarima`);
  console.log(`  GET    /api/inventario/estadisticas - Obtener estadísticas generales`);
  console.log(`  DELETE /api/inventario/:id          - Eliminar registro`);
  console.log(`  POST   /api/print/print             - Imprimir registro en Zebra`);
  console.log(`  POST   /api/print/printTarima       - Imprimir tarima en Zebra`);
});
