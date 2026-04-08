<template>
  <div class="home">
    <div class="card">
      <h2>📊 Dashboard de Inventario</h2>
      
      <div class="stats" v-if="estadisticas">
        <div class="stat-card">
          <div class="stat-value">{{ estadisticas.totalRegistros || 0 }}</div>
          <div class="stat-label">Total Registros</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">{{ formatPeso(estadisticas.pesoTotal) }} kg</div>
          <div class="stat-label">Peso Total</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">{{ estadisticas.totalTarimas || 0 }}</div>
          <div class="stat-label">Total Tarimas</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">{{ estadisticas.totalCasetas || 0 }}</div>
          <div class="stat-label">Total Casetas</div>
        </div>
      </div>

      <div class="loading" v-else>Cargando estadísticas...</div>
    </div>

    <div class="card">
      <h3>➕ Registrar Nuevo Item (Simular datos del PLC)</h3>
      
      <form @submit.prevent="registrarItem">
        <div class="form-row">
          <div class="form-group">
            <label>Marca</label>
            <input v-model="nuevoItem.marca" type="text" placeholder="Ej: MARCA-A" />
          </div>
          
          <div class="form-group">
            <label>Peso (kg) *</label>
            <input v-model.number="nuevoItem.pesoKg" type="number" step="0.01" required />
          </div>
          
          <div class="form-group">
            <label># Tarima *</label>
            <input v-model.number="nuevoItem.numTarima" type="number" required />
          </div>
          
          <div class="form-group">
            <label># Caja *</label>
            <input v-model.number="nuevoItem.numCaja" type="number" required />
          </div>
          
          <div class="form-group">
            <label># Caseta *</label>
            <input v-model="nuevoItem.numCaseta" type="text" required />
          </div>
        </div>

        <button type="submit" class="btn btn-primary" :disabled="cargando">
          {{ cargando ? 'Registrando...' : 'Registrar en Inventario' }}
        </button>
      </form>

      <div v-if="mensaje" :class="mensaje.tipo">{{ mensaje.texto }}</div>
    </div>

    <div class="card">
      <h3>📋 Últimos Registros</h3>
      
      <table v-if="ultimosRegistros.length > 0">
        <thead>
          <tr>
            <th>ID</th>
            <th>Marca</th>
            <th>Fecha/Hora</th>
            <th>Peso (kg)</th>
            <th># Tarima</th>
            <th># Caja</th>
            <th># Caseta</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in ultimosRegistros" :key="item.id">
            <td>{{ item.id }}</td>
            <td>{{ item.marca || '-' }}</td>
            <td>{{ formatFecha(item.fechaHora) }}</td>
            <td>{{ item.pesoKg }}</td>
            <td>{{ item.numTarima }}</td>
            <td>{{ item.numCaja }}</td>
            <td>{{ item.numCaseta }}</td>
          </tr>
        </tbody>
      </table>

      <div v-else class="loading">No hay registros aún</div>
    </div>
  </div>
</template>

<script>
import api from '../api'

export default {
  name: 'HomeView',
  data() {
    return {
      estadisticas: null,
      ultimosRegistros: [],
      nuevoItem: {
        marca: '',
        pesoKg: 0,
        numTarima: 1,
        numCaja: 1,
        numCaseta: '1'
      },
      cargando: false,
      mensaje: null
    }
  },
  mounted() {
    this.cargarDatos()
  },
  methods: {
    async cargarDatos() {
      try {
        const [estRes, invRes] = await Promise.all([
          api.get('/inventario/estadisticas'),
          api.get('/inventario')
        ])
        
        this.estadisticas = estRes.data.data
        this.ultimosRegistros = invRes.data.data.slice(0, 10)
      } catch (error) {
        console.error('Error al cargar datos:', error)
      }
    },
    
    async registrarItem() {
      this.cargando = true
      this.mensaje = null
      
      try {
        await api.post('/inventario', this.nuevoItem)
        
        this.mensaje = {
          tipo: 'success',
          texto: '✅ Item registrado correctamente en el inventario'
        }
        
        // Limpiar formulario
        this.nuevoItem.marca = ''
        this.nuevoItem.pesoKg = 0
        this.nuevoItem.numCaja++
        
        // Recargar datos
        this.cargarDatos()
        
        setTimeout(() => {
          this.mensaje = null
        }, 3000)
      } catch (error) {
        console.error('Error al registrar:', error)
        this.mensaje = {
          tipo: 'error',
          texto: '❌ Error al registrar el item'
        }
      } finally {
        this.cargando = false
      }
    },
    
    formatFecha(fecha) {
      return new Date(fecha).toLocaleString('es-ES')
    },
    
    formatPeso(peso) {
      return peso ? peso.toFixed(2) : '0.00'
    }
  }
}
</script>

<style scoped>
.home h2 {
  margin-bottom: 2rem;
  color: #630d02;
  font-size: 2rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1.5rem;
  margin-top: 2rem;
}

.stat-card {
  background: linear-gradient(135deg, #8b1308 0%, #630d02 100%);
  color: white;
  padding: 2rem;
  border-radius: 16px;
  text-align: center;
  box-shadow: 0 8px 25px rgba(99, 13, 2, 0.3);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  position: relative;
  overflow: hidden;
}

.stat-card::before {
  content: '';
  position: absolute;
  top: -50%;
  right: -50%;
  width: 200px;
  height: 200px;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.15) 0%, transparent 70%);
  border-radius: 50%;
}

.stat-card:hover {
  transform: translateY(-8px) scale(1.02);
  box-shadow: 0 15px 40px rgba(99, 13, 2, 0.4);
}

.stat-value {
  font-size: 2.8rem;
  font-weight: 700;
  margin-bottom: 0.5rem;
  text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.2);
  position: relative;
  z-index: 1;
}

.stat-label {
  font-size: 0.95rem;
  opacity: 0.95;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  position: relative;
  z-index: 1;
}

.form-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 1.2rem;
  margin-bottom: 2rem;
}

table {
  margin-top: 1.5rem;
}

h3 {
  color: #2c3e50;
  margin-bottom: 1.5rem;
  font-size: 1.5rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
</style>
