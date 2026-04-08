<template>
  <div class="registro">
    <div class="card">
      <h2>📦 Registro de Cajas</h2>
      <div class="filters">
        <div class="form-group">
          <label>Fecha Inicio</label>
          <input v-model="filtros.fechaInicio" type="date" />
        </div>
        <div class="form-group">
          <label>Fecha Fin</label>
          <input v-model="filtros.fechaFin" type="date" />
        </div>
        <div class="form-group">
          <label># Tarima</label>
          <input v-model="filtros.numTarima" type="number" placeholder="Todas" />
        </div>
        <div class="form-group">
          <label># Caseta</label>
          <input v-model="filtros.numCaseta" type="text" placeholder="Todas" />
        </div>
        <button @click="buscar" class="btn btn-primary">🔍 Buscar</button>
        <button @click="limpiarFiltros" class="btn btn-secondary">🗑️ Limpiar</button>
      </div>

      <div class="buttons-container">
        <button @click="printRow" :disabled="!selectedData || isPrinting" class="btn btn-action">🖨️ Imprimir Registro</button>
        <button @click="viewDetails" :disabled="!selectedData" class="btn btn-action">📄 Ver Detalle</button>
        <button @click="downloadExcel" :disabled="!registros.length" class="btn btn-action">📊 Exportar a Excel</button>
      </div>

      <div class="table-container">
        <table v-if="registros.length > 0">
          <thead>
            <tr>
              <th># Caja (Física)</th>
              <th>Cód. Dinámico</th>
              <th>Marca</th>
              <th>Peso (kg)</th>
              <th># Tarima</th>
              <th># Caseta</th>
              <th>Fecha/Hora</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in registros" :key="item.id" 
                @click="selectRow(item)" 
                :class="{ selected: selectedData && selectedData.id === item.id }">
              <td>{{ item.numCaja }}</td>
              <td><span class="id-badge-small">{{ item.idCajaDinamico || 'Pendiente' }}</span></td>
              <td>{{ item.marca || '-' }}</td>
              <td>{{ item.pesoKg }}</td>
              <td>{{ item.numTarima }}</td>
              <td>{{ item.numCaseta }}</td>
              
              <td>{{ formatFecha(item.fechaHora) }}</td>
              <td>
                <button @click="eliminar(item.id)" class="btn-delete" title="Eliminar">🗑️</button>
              </td>
            </tr>
          </tbody>
        </table>
        <div v-else-if="cargando" class="loading">Cargando registros...</div>
        <div v-else class="loading">No se encontraron registros</div>
      </div>
      <div class="summary" v-if="registros.length > 0">
        <p><strong>Total de cajas registradas:</strong> {{ registros.length }}</p>
        <p><strong>Peso total:</strong> {{ pesoTotal.toFixed(2) }} kg</p>
      </div>
    </div>
    
    <InformationView :isVisible="showModal" :data="selectedData" @closeModal="showModal = false" />
  </div>
</template>

<script>
import api from '../api'
import * as XLSX from 'xlsx'
import InformationView from '../components/Datos/InformationView.vue'

export default {
  name: 'RegistroView',
  components: { InformationView },
  data() {
    return {
      registros: [],
      filtros: {
        fechaInicio: '',
        fechaFin: '',
        numTarima: '',
        numCaseta: ''
      },
      cargando: false,
      selectedData: null,
      showModal: false,
      isPrinting: false
    }
  },
  computed: {
    pesoTotal() {
      return this.registros.reduce((sum, item) => sum + item.pesoKg, 0)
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
        if (this.filtros.fechaInicio) params.fechaInicio = this.filtros.fechaInicio
        if (this.filtros.fechaFin) params.fechaFin = this.filtros.fechaFin
        if (this.filtros.numTarima) params.numTarima = this.filtros.numTarima
        if (this.filtros.numCaseta) params.numCaseta = this.filtros.numCaseta
        const res = await api.get('/inventario', { params })
        this.registros = res.data.data
      } catch (error) {
        console.error('Error al buscar:', error)
      } finally {
        if (!isPolling) this.cargando = false
      }
    },
    limpiarFiltros() {
      this.filtros = {
        fechaInicio: '',
        fechaFin: '',
        numTarima: '',
        numCaseta: ''
      }
      this.buscar()
    },
    async eliminar(id) {
      if (!confirm('¿Estás seguro de eliminar este registro?')) return
      try {
        await api.delete(`/inventario/${id}`)
        this.buscar()
      } catch (error) {
        console.error('Error al eliminar:', error)
        alert('Error al eliminar el registro')
      }
    },
    formatFecha(fecha) {
      return new Date(fecha).toLocaleString('es-ES')
    },
    selectRow(item) {
      if (this.selectedData && this.selectedData.id === item.id) {
        this.selectedData = null
      } else {
        this.selectedData = item
      }
    },
    viewDetails() {
      if (this.selectedData) {
        this.showModal = true
      }
    },
    downloadExcel() {
      if (!this.registros.length) return
      const ws = XLSX.utils.json_to_sheet(this.registros)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Registros')
      
      const now = new Date()
      const yyyy = now.getFullYear()
      const mm = String(now.getMonth() + 1).padStart(2, '0')
      const dd = String(now.getDate()).padStart(2, '0')
      const hh = String(now.getHours()).padStart(2, '0')
      const min = String(now.getMinutes()).padStart(2, '0')
      const sec = String(now.getSeconds()).padStart(2, '0')
      
      const fileName = `registros_cajas_${yyyy}-${mm}-${dd}_${hh}-${min}-${sec}.xlsx`
      
      XLSX.writeFile(wb, fileName)
    },
    async printRow() {
      if (!this.selectedData || this.isPrinting) return
      this.isPrinting = true
      try {
        const res = await api.post('/print/print', { id: this.selectedData.id })
        if (res.data.success) {
          alert('El registro se ha enviado a impresión.')
        } else {
          alert('Hubo un problema al intentar imprimir el registro.')
        }
      } catch (error) {
        console.error('Error al imprimir:', error)
        alert('Error al intentar imprimir el registro.')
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
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 1.2rem;
  margin-bottom: 2rem;
  align-items: end;
}

.table-container {
  overflow-x: auto;
  border-radius: 12px;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05);
}

.btn-delete {
  background: linear-gradient(135deg, #dc3545 0%, #c82333 100%);
  color: white;
  border: none;
  cursor: pointer;
  font-size: 1rem;
  padding: 0.5rem 0.8rem;
  border-radius: 8px;
  transition: all 0.3s ease;
  box-shadow: 0 2px 8px rgba(220, 53, 69, 0.3);
}

.btn-delete:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 15px rgba(220, 53, 69, 0.5);
}

.summary {
  margin-top: 2rem;
  padding: 1.5rem;
  border-top: 3px solid #630d02;
  font-size: 1.1rem;
  background: linear-gradient(135deg, #fff5f5 0%, #ffffff 100%);
  border-radius: 12px;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05);
}

.summary p {
  margin: 0.8rem 0;
  font-weight: 500;
  color: #2c3e50;
}

.summary strong {
  color: #630d02;
  font-weight: 700;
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

.id-badge-small {
  background: #f8f9fa;
  color: #495057;
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
  font-family: inherit;
  font-size: 0.85rem;
  border: 1px solid #dee2e6;
  font-weight: 600;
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
</style>
