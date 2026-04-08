<template>
  <div class="tarimas">
    <div class="card">
      <h2>🎯 Resumen por Tarimas</h2>
      
      <div class="filters">
        <div class="form-group">
          <label>Fecha</label>
          <input v-model="fecha" type="date" />
        </div>
        
        <button @click="buscar" class="btn btn-primary">🔍 Buscar</button>
        <button @click="limpiarFecha" class="btn btn-secondary">Ver Todas</button>
      </div>

      <div class="buttons-container">
        <button @click="printRow" :disabled="!tarimaSeleccionada || isPrinting" class="btn btn-action">🖨️ Imprimir Tarima</button>
        <button @click="verDetalle" :disabled="!tarimaSeleccionada" class="btn btn-action">📄 Ver Detalle</button>
        <button @click="downloadExcel" :disabled="!tarimas.length" class="btn btn-action">📊 Exportar a Excel</button>
      </div>

      <div class="table-container">
        <table v-if="tarimas.length > 0">
          <thead>
            <tr>
              <th># Caseta</th>
              <th># Tarima</th>
              <th>Peso Total (kg)</th>
              <th>Cantidad Cajas</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="tarima in tarimas" :key="`${tarima.numCaseta}-${tarima.numTarima}`"
                @click="selectRow(tarima)"
                :class="{ selected: tarimaSeleccionada && tarimaSeleccionada.numCaseta === tarima.numCaseta && tarimaSeleccionada.numTarima === tarima.numTarima }">
              <td>{{ tarima.numCaseta }}</td>
              <td>{{ tarima.numTarima }}</td>
              <td>{{ tarima.pesoTotal.toFixed(2) }}</td>
              <td>{{ tarima.cantidad }}</td>
            </tr>
          </tbody>
        </table>

        <div v-else-if="cargando" class="loading">Cargando tarimas...</div>
        <div v-else class="loading">No se encontraron tarimas</div>
      </div>
    </div>

    <!-- Modal de detalle -->
    <div v-if="showModal" class="modal" @click="cerrarDetalle">
      <div class="modal-content" @click.stop>
        <div class="modal-header">
          <h3>📋 Detalle Tarima #{{ tarimaSeleccionada.numTarima }} - Caseta {{ tarimaSeleccionada.numCaseta }}</h3>
          <button @click="cerrarDetalle" class="btn-close">✖️</button>
        </div>
        
        <div class="modal-body">
          <table v-if="detalleTarima.length > 0">
            <thead>
              <tr>
                <th>ID Sis.</th>
                <th>Cód. Caja</th>
                <th>Marca</th>
                <th>Fecha/Hora</th>
                <th>Peso (kg)</th>
                <th># Caja</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in detalleTarima" :key="item.id">
                <td>{{ item.id }}</td>
                <td><span class="badge-mini">{{ item.idCajaDinamico || 'Sin Asignar' }}</span></td>
                <td>{{ item.marca || '-' }}</td>
                <td>{{ formatFecha(item.fechaHora) }}</td>
                <td>{{ item.pesoKg }}</td>
                <td>{{ item.numCaja }}</td>
              </tr>
            </tbody>
          </table>
          
          <div v-else class="loading">Cargando detalle...</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import api from '../api'
import * as XLSX from 'xlsx'

export default {
  name: 'TarimasView',
  data() {
    return {
      tarimas: [],
      fecha: new Date().toISOString().split('T')[0],
      cargando: false,
      tarimaSeleccionada: null,
      detalleTarima: [],
      showModal: false,
      isPrinting: false
    }
  },
  mounted() {
    this.buscar()
    this.pollingInterval = setInterval(() => {
      this.buscar(true)
    }, 5000)
  },
  beforeUnmount() {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval)
    }
  },
  methods: {
    async buscar(isPolling = false) {
      if (!isPolling) this.cargando = true
      
      try {
        const params = {}
        if (this.fecha) params.fecha = this.fecha
        
        const res = await api.get('/inventario/tarimas', { params })
        this.tarimas = res.data.data
      } catch (error) {
        console.error('Error al buscar tarimas:', error)
      } finally {
        if (!isPolling) this.cargando = false
      }
    },    
    limpiarFecha() {
      this.fecha = ''
      this.buscar()
    },
    
    selectRow(tarima) {
      if (this.tarimaSeleccionada && this.tarimaSeleccionada.numCaseta === tarima.numCaseta && this.tarimaSeleccionada.numTarima === tarima.numTarima) {
        this.tarimaSeleccionada = null
      } else {
        this.tarimaSeleccionada = tarima
      }
    },
    
    async verDetalle() {
      if (!this.tarimaSeleccionada) return
      
      this.detalleTarima = []
      this.showModal = true // we assume the modal opens via native v-if="showModal" OR via `tarimaSeleccionada` like the code has: `v-if="tarimaSeleccionada && showModal"` wait, the code uses `v-if="tarimaSeleccionada"` to open the modal! Let me change that.
      
      try {
        const params = {
          numCaseta: this.tarimaSeleccionada.numCaseta
        }
        if (this.fecha) params.fecha = this.fecha
        
        const res = await api.get(`/inventario/tarimas/${this.tarimaSeleccionada.numTarima}`, { params })
        this.detalleTarima = res.data.data
      } catch (error) {
        console.error('Error al obtener detalle:', error)
        alert('Error al obtener el detalle de la tarima')
      }
    },
    
    cerrarDetalle() {
      // Don't set tarimaSeleccionada to null so we don't lose selection!
      this.detalleTarima = []
      this.showModal = false
    },
    
    formatFecha(fecha) {
      return new Date(fecha).toLocaleString('es-ES')
    },
    downloadExcel() {
      if (!this.tarimas.length) return
      
      // Mapear solo las 4 columnas requeridas
      const datosParaExportar = this.tarimas.map(t => ({
        '# Caseta': t.numCaseta,
        '# Tarima': t.numTarima,
        'Peso Total (kg)': t.pesoTotal ? Number(t.pesoTotal.toFixed(2)) : 0,
        'Cantidad Cajas': t.cantidad
      }))
      
      const ws = XLSX.utils.json_to_sheet(datosParaExportar)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Tarimas')
      
      const now = new Date()
      const yyyy = now.getFullYear()
      const mm = String(now.getMonth() + 1).padStart(2, '0')
      const dd = String(now.getDate()).padStart(2, '0')
      const hh = String(now.getHours()).padStart(2, '0')
      const min = String(now.getMinutes()).padStart(2, '0')
      const sec = String(now.getSeconds()).padStart(2, '0')
      
      const fileName = `resumen_tarimas_${yyyy}-${mm}-${dd}_${hh}-${min}-${sec}.xlsx`
      
      XLSX.writeFile(wb, fileName)
    },
    async printRow() {
      if (!this.tarimaSeleccionada || this.isPrinting) return
      this.isPrinting = true
      try {
        const payload = {
          numCaseta: this.tarimaSeleccionada.numCaseta,
          numTarima: this.tarimaSeleccionada.numTarima,
          pesoTotal: this.tarimaSeleccionada.pesoTotal,
          cantidad: this.tarimaSeleccionada.cantidad
        }
        const res = await api.post('/print/printTarima', payload)
        if (res.data.success) {
          alert('La tarima se ha enviado a impresión.')
        } else {
          alert('Hubo un problema al intentar imprimir la tarima.')
        }
      } catch (error) {
        console.error('Error al imprimir:', error)
        alert('Error al intentar imprimir la tarima.')
      } finally {
        this.isPrinting = false
      }
    }
  }
}
</script>

<style scoped>
h2 {
  color: #630d02;
  margin-bottom: 2rem;
  font-size: 2rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.filters {
  display: flex;
  gap: 1.2rem;
  margin-bottom: 2rem;
  align-items: end;
  flex-wrap: wrap;
}

.table-container {
  overflow-x: auto;
  border-radius: 12px;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05);
}

.buttons-container {
  display: flex;
  flex-wrap: wrap;
  gap: 15px;
  margin-bottom: 20px;
}

.btn-action {
  background-color: #630d02;
  color: white;
  border: none;
  padding: 10px 20px;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.3s, transform 0.2s;
  box-shadow: 0 2px 5px rgba(0,0,0,0.1);
}

.btn-action:hover:not(:disabled) {
  background-color: #4a0901;
  transform: translateY(-2px);
}

.btn-action:disabled {
  background-color: #cccccc;
  color: #888888;
  cursor: not-allowed;
  box-shadow: none;
  transform: none;
}

table tbody tr {
  transition: background-color 0.2s;
  cursor: pointer;
}

table tbody tr:hover {
  background-color: #fceceb;
}

table tbody tr.selected {
  background-color: #f7d5d2;
  border-left: 4px solid #630d02;
}

table tbody tr.selected td:first-child {
  padding-left: 8px; /* Compensate for the border */
}

@media (max-width: 600px) {
  .buttons-container {
    flex-direction: column;
    align-items: stretch;
  }
  .btn-action {
    width: 100%;
  }
}

.modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(5px);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
  animation: fadeIn 0.3s ease;
}

.modal-content {
  background: white;
  border-radius: 20px;
  width: 90%;
  max-width: 1000px;
  max-height: 85vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.4);
  animation: slideUp 0.4s cubic-bezier(0.4, 0, 0.2, 1);
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(50px) scale(0.9);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 2rem;
  background: linear-gradient(135deg, #630d02 0%, #8b1308 100%);
  color: white;
}

.modal-header h3 {
  margin: 0;
  color: white;
  font-size: 1.5rem;
  font-weight: 700;
  text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.2);
}

.btn-close {
  background: rgba(255, 255, 255, 0.2);
  border: 2px solid white;
  color: white;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  font-size: 1.3rem;
  cursor: pointer;
  padding: 0;
  transition: all 0.3s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-close:hover {
  background: white;
  color: #630d02;
  transform: rotate(90deg) scale(1.1);
}

.modal-body {
  padding: 2rem;
  overflow-y: auto;
  flex: 1;
  background: linear-gradient(135deg, #f8f9fa 0%, #ffffff 100%);
}

.modal-body table {
  margin: 0;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.08);
}
</style>
