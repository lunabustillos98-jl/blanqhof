<template>
  <div class="log-errores">
    <div class="card">
      <h2>⚠️ Log de Errores</h2>
      <p class="subtitle">Se muestran los errores capturados durante la operación.</p>

      <div class="actions">
        <button @click="descargarLog" class="btn btn-primary">📥 Descargar Log</button>
        <button @click="borrarLog" class="btn btn-secondary">🗑️ Borrar Log</button>
      </div>

      <div class="table-container">
        <table v-if="errores.length > 0">
          <thead>
            <tr>
              <th>Fecha/Hora</th>
              <th>Mensaje</th>
              <th>Fuente</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(error, index) in errores" :key="index">
              <td>{{ formatFecha(error.fecha) }}</td>
              <td>{{ error.mensaje }}</td>
              <td>{{ error.fuente }}</td>
            </tr>
          </tbody>
        </table>
        <div v-else class="loading">No hay errores registrados</div>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'LogErroresView',
  data() {
    return {
      errores: []
    }
  },
  mounted() {
    this.cargarErrores()
  },
  methods: {
    cargarErrores() {
      const log = localStorage.getItem('blanhof_log_errores')
      this.errores = log ? JSON.parse(log) : []
    },
    guardarError(mensaje, fuente = 'Sistema') {
      const log = localStorage.getItem('blanhof_log_errores')
      const errores = log ? JSON.parse(log) : []
      errores.unshift({ fecha: new Date().toISOString(), mensaje, fuente })
      localStorage.setItem('blanhof_log_errores', JSON.stringify(errores.slice(0, 200)))
      this.cargarErrores()
    },
    borrarLog() {
      localStorage.removeItem('blanhof_log_errores')
      this.errores = []
    },
    descargarLog() {
      const archivo = new Blob([JSON.stringify(this.errores, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(archivo)
      const a = document.createElement('a')
      a.href = url
      a.download = `blanhof-log-errores-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
    },
    formatFecha(fecha) {
      return new Date(fecha).toLocaleString('es-ES')
    }
  }
}
</script>

<style scoped>
.card {
  padding: 1.5rem;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 6px 20px rgba(0,0,0,0.08);
  margin-top: 1.2rem;
}

h2 {
  margin-bottom: 0.25rem;
  color: #630d02;
}
.subtitle {
  color: #555;
  margin-bottom: 1rem;
}

.actions {
  margin: 1rem 0;
  display: flex;
  gap: 0.5rem;
}

.table-container {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 0.5rem;
}
thead {
  background: #f7f7f7;
}
th, td {
  border: 1px solid #e7e7e7;
  padding: 0.6rem 0.5rem;
  text-align: left;
}

.loading {
  color: #666;
  margin-top: 0.5rem;
}
</style>