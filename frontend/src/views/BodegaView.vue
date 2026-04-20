<template>
  <div class="bodega-view">
    <div class="header-actions">
      <h2>Inventario de Bodega</h2>
      <div class="action-buttons">
        <button @click="showModal = true" class="btn btn-secondary">
          <span>+</span> Ajuste Manual
        </button>
      </div>
    </div>

    <!-- Módulo de Despachos (Check-out) -->
    <div class="scanner-card card dispatch-module">
      <div class="dispatch-header">
        <h3>📦 Despacho de Pedidos</h3>
        <div class="meta-setup">
          <label>Cajas Requeridas (Meta):</label>
          <input type="number" v-model.number="dispatchMeta" placeholder="Opcional Ej. 35" min="1" class="meta-input">
          <button @click="resetDispatch" class="btn btn-sm btn-clear" title="Limpiar sesión actual">🔄 Nueva Sesión</button>
        </div>
      </div>
      
      
      <div class="scanner-input-group" style="margin-top: 15px;">
        <div class="input-row">
          <input 
            id="scannerInput" 
            type="text" 
            v-model="escaneoId" 
            @keyup.enter="procesarEscaneo" 
            placeholder="Pistolear Tarima Completa o Caja Individual..."
            ref="scannerInputRef"
          >
          <button @click="procesarEscaneo" class="btn btn-primary" :disabled="!escaneoId || procesandoEscaneo || (dispatchMeta > 0 && dispatchCount >= dispatchMeta)">
            {{ procesandoEscaneo ? 'Procesando...' : 'Dar Salida' }}
          </button>
        </div>
      </div>
      
      <!-- Lista de elementos despachados en esta sesión -->
      <div v-if="dispatchSession.length > 0" class="dispatch-session-list">
        <ul class="session-list">
          <li v-for="(item, index) in dispatchSession" :key="index" :class="item.tipo">
            <template v-if="item.tipo !== 'error'">
              <span>✅ {{ item.id }}</span>
              <span class="item-qty">+{{ item.cantidad }} cajas</span>
            </template>
            <template v-else>
              <span>❌ {{ item.id }}</span>
              <span class="item-error" style="color: #dc3545; font-size: 0.85rem;">{{ item.mensaje }}</span>
            </template>
          </li>
        </ul>
      </div>
      <div v-if="dispatchMeta > 0 && dispatchCount === dispatchMeta" class="dispatch-success-banner">
        🎉 ¡Pedido Alcanzado Exitosamente!
      </div>
      <div v-if="dispatchMeta > 0 && dispatchCount > dispatchMeta" class="dispatch-warning-banner">
        ⚠️ ¡Te pasaste de la meta por {{ dispatchCount - dispatchMeta }} cajas!
      </div>
    </div>

    <!-- Resumen de Stock -->
    <div class="stock-section">
      <div class="stock-header">
        <h3>🟢 DISPONIBLE EN ALMACÉN</h3>
        <p class="subtitle">Inventario físico actual contabilizado</p>
      </div>
      <div class="stock-grid">
        <div v-if="loadingStock" class="loading">Cargando stock...</div>
        <div v-else-if="resumenStock.length === 0" class="no-data">No hay stock registrado en bodega.</div>
        <div v-for="item in resumenStock" :key="item.marca" class="stock-card">
          <div class="brand-name">{{ item.marca }}</div>
          <div class="quantity-group">
            <div class="stat-box">
              <div class="quantity highlight-green">{{ item.completas }}</div>
              <div class="unit">Completas<br>🟢</div>
            </div>
            <div class="stat-box">
              <div class="quantity highlight-yellow">{{ item.incompletas }}</div>
              <div class="unit">Abiertas<br>🟡</div>
            </div>
            <div class="stat-box">
              <div class="quantity">{{ item.total }}</div>
              <div class="unit">Cajas<br>Totales</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Detalles de Stock Físico -->
    <div class="card history-card" style="margin-top: 2rem;">
      <div class="header-with-icon">
        <h3>📋 Detalles de Tarimas en Stock Físico</h3>
        <p class="subtitle" style="margin-top: -10px; margin-bottom: 20px; color: #6c757d;">
          Lista de tarimas completas que tienen Entrada pero no han registrado Salida.
        </p>
      </div>
      <div v-if="loadingStock" class="loading">Cargando detalles de stock...</div>
      <table v-else-if="stockDetalles.length > 0">
        <thead>
          <tr>
            <th>Fecha de Ingreso</th>
            <th>ID de Tarima</th>
            <th>Marca</th>
            <th>Cajas</th>
            <th>Origen</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in stockDetalles" :key="item.id">
            <td>{{ formatFecha(item.fechaHora) }}</td>
            <td><span class="id-badge">{{ item.idDinamico }}</span></td>
            <td><strong>{{ item.marca }}</strong></td>
            <td>{{ item.cantidadRestante !== undefined ? item.cantidadRestante : item.cantidad }}</td>
            <td>{{ item.origen_destino || '-' }}</td>
            <td>
              <button @click="verCajasTarima(item.idDinamico, item.fechaHora)" class="btn-text" title="Ver detalle de cajas individuales">
                🔍 Ver
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-else class="no-data">No hay tarimas individualizadas en stock actualmente.</div>
    </div>

    <!-- Historial de Movimientos -->
    <div class="card history-card">
      <h3>Historial de Movimientos</h3>
      <div class="filters">
        <input type="date" v-model="filters.fechaInicio" placeholder="Fecha Inicio">
        <input type="date" v-model="filters.fechaFin" placeholder="Fecha Fin">
        <select v-model="filters.marca">
          <option value="">Todas las marcas</option>
          <option v-for="m in marcas" :key="m" :value="m">{{ m }}</option>
        </select>
        <button @click="fetchMovimientos" class="btn btn-secondary">Filtrar</button>
      </div>

      <div v-if="loadingMovimientos" class="loading">Cargando movimientos...</div>
      <table v-else>
        <thead>
          <tr>
            <th>Fecha</th>
            <th>ID / Tarima</th>
            <th>Origen / Destino</th>
            <th>Marca</th>
            <th>Tipo</th>
            <th>Tarimas</th>
            <th>Cajas</th>
            <th>Notas</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="mov in movimientos" :key="mov.id">
            <td>{{ formatFecha(mov.fechaHora) }}</td>
            <td><span class="id-badge" v-if="mov.idDinamico">{{ mov.idDinamico }}</span><span v-else>-</span></td>
            <td>{{ mov.origen_destino || '-' }}</td>
            <td><strong>{{ mov.marca }}</strong></td>
            <td>
              <span :class="['badge', mov.tipo === 'ENTRADA' ? 'badge-in' : 'badge-out']">
                {{ mov.tipo }}
              </span>
            </td>
            <td>{{ mov.cantidadTarimas }}</td>
            <td>{{ mov.cantidad }}</td>
            <td>{{ mov.notas || '-' }}</td>
            <td style="display: flex; gap: 8px; align-items: center; justify-content: center;">
              <button 
                v-if="mov.idDinamico && mov.idDinamico.startsWith('TRM-')" 
                @click="verCajasTarima(mov.idDinamico, mov.fechaHora)" 
                class="btn-text" 
                title="Ver detalle de cajas"
              >
                🔍 Ver
              </button>
              <button @click="confirmarEliminar(mov.id)" class="btn-delete" title="Eliminar Movimiento">
                🗑️
              </button>
            </td>
          </tr>
          <tr v-if="movimientos.length === 0">
            <td colspan="9" style="text-align: center;">No se encontraron movimientos.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Modal para Nuevo Movimiento -->
    <div v-if="showModal" class="modal-overlay" @click.self="showModal = false">
      <div class="modal-content card">
        <h3>Inventariar Tarima Físicamente Instalada</h3>
        <form @submit.prevent="saveMovimiento">
          <div class="form-group">
            <label>Marca</label>
            <div class="marca-input-group">
              <select v-model="form.marca" required v-if="!form.nuevaMarca">
                <option value="">Seleccione una marca</option>
                <option v-for="m in marcas" :key="m" :value="m">{{ m }}</option>
              </select>
              <input v-else v-model="form.marca" placeholder="Ingrese nueva marca" required>
              <button type="button" @click="form.nuevaMarca = !form.nuevaMarca" class="btn-text">
                {{ form.nuevaMarca ? 'Volver a lista' : '+ Nueva' }}
              </button>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Número de Tarima / ID Físico *</label>
              <input type="number" v-model.number="form.numTarima" min="1" required placeholder="Ej. 85">
            </div>
            <div class="form-group">
              <label>Número de Caseta *</label>
              <input type="number" v-model.number="form.numCaseta" min="1" required placeholder="Ej. 3">
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Peso Total (Kg) *</label>
              <input type="number" step="0.01" v-model.number="form.pesoTotal" min="1" required placeholder="Ej. 680.50">
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Cantidad (Cajas)</label>
              <input type="number" v-model.number="form.cantidad" min="1" required readonly title="Forzado a 30 por regla de tarimas completas">
            </div>
            <div class="form-group">
              <label>Notas Secundarias</label>
              <input type="text" v-model="form.notas" placeholder="Ej. Tarima inventariada del lote anterior...">
            </div>
          </div>

          <div class="modal-buttons">
            <button type="button" @click="showModal = false" class="btn btn-secondary">Cancelar</button>
            <button type="submit" class="btn btn-primary" :disabled="saving">
              {{ saving ? 'Guardando...' : 'Registrar' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal para Desarmar Tarima -->
    <div v-if="showModalDesarmar" class="modal-overlay" @click.self="showModalDesarmar = false">
      <div class="modal-content card" style="max-width: 450px;">
        <h3>🔨 Desarmar Tarima (Romper Celofán)</h3>
        <p style="margin-bottom: 20px; color: #666; font-size: 0.95rem;">
          Al desarmar esta tarima, su código <strong>TRM-</strong> será invalidado 
          para despachos completos y las 30 cajas individuales estarán disponibles 
          como "Cajas Sueltas".
        </p>
        <form @submit.prevent="desarmarTarima">
          <div class="form-group">
            <label>Escanear o Escribir ID de Tarima</label>
            <input type="text" v-model="formDesarme.idDinamico" required placeholder="Ej. TRM-0085-C3-128" ref="desarmeScannerInput">
          </div>
          <div class="modal-buttons" style="margin-top: 1.5rem;">
            <button type="button" @click="showModalDesarmar = false" class="btn btn-secondary">Cancelar</button>
            <button type="submit" class="btn btn-warning" :disabled="savingDesarme">
              {{ savingDesarme ? 'Procesando...' : 'Confirmar Desarme' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal Armar Nueva Tarima (Ensamblado) -->
    <div v-if="showModalTraslado" class="modal-overlay" @click.self="showModalTraslado = false">
      <div class="modal-content card" style="max-width: 550px;">
        <h3>🛠️ Armar Nueva Tarima (Ensamblado)</h3>
        <p style="margin-bottom: 20px; color: #666; font-size: 0.95rem;">
          Escanea todas las cajas que compondrán esta nueva formación y asignales un número de tarima. El sistema generará el ID dinámico automáticamente.
        </p>
        <form @submit.prevent="trasladarCajas">
          
          <div class="form-group" style="background:#f1f3f5; padding:15px; border-radius:12px; border: 1px solid #dee2e6;">
            <label style="color:#630d02; font-weight:bold;">📦 Escanear Cajas para Agrupar</label>
            <div style="display:flex; gap:10px; margin-top:8px;">
              <input type="text" v-model="formTraslado.cajaInput" placeholder="Escanear ID Caja (Ej. C-C3-00012)" @keyup.enter.prevent="agregarCajaTraslado">
              <button type="button" class="btn btn-secondary" @click="agregarCajaTraslado">Añadir</button>
            </div>
            
            <div style="max-height: 150px; overflow-y: auto; margin-top:12px; border: 1px dashed #adb5bd; padding: 10px; border-radius:8px;">
              <ul style="list-style:none; padding:0;" v-if="formTraslado.cajasIds.length > 0">
                <li v-for="(c, i) in formTraslado.cajasIds" :key="i" style="display:flex; justify-content:space-between; background:white; padding:8px; border-radius:6px; border:1px solid #ced4da; margin-bottom:5px; font-family:monospace; font-size:0.9rem;">
                  <span>{{ i+1 }}. {{ c }}</span>
                  <button type="button" @click="formTraslado.cajasIds.splice(i, 1)" style="color:#dc3545; border:none; background:none; cursor:pointer; font-weight:bold;">✕</button>
                </li>
              </ul>
              <p v-else style="text-align:center; font-size:0.85rem; color:#6c757d; padding:10px;">El contenedor está vacío. Escanea cajas para comenzar.</p>
            </div>
            <div style="margin-top:8px; font-weight:bold; color:#495057; display:flex; justify-content:space-between;">
              <span>Total Cajas:</span>
              <span>{{ formTraslado.cajasIds.length }} / 30</span>
            </div>
          </div>

          <div class="form-row" style="margin-top:20px;">
            <div class="form-group">
              <label>Marca de la Tarima</label>
              <select v-model="formTraslado.marca" required v-if="!formTraslado.nuevaMarca">
                <option value="">Seleccione marca</option>
                <option v-for="m in marcas" :key="m" :value="m">{{ m }}</option>
              </select>
              <input v-else v-model="formTraslado.marca" placeholder="Nueva marca" required>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Número Físico (#45)</label>
              <input type="number" v-model.number="formTraslado.numTarima" required placeholder="Ej. 102">
            </div>
            <div class="form-group">
              <label>Caseta (#1-4)</label>
              <input type="number" v-model.number="formTraslado.numCaseta" required placeholder="Ej. 3">
            </div>
          </div>
          
          <div class="modal-buttons" style="margin-top: 1.5rem;">
            <button type="button" @click="showModalTraslado = false" class="btn btn-secondary">Cancelar</button>
            <button type="submit" class="btn btn-primary" :disabled="savingTraslado || formTraslado.cajasIds.length === 0">
              {{ savingTraslado ? 'Procesando...' : 'Confirmar y Armar' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal Ver Detalle de Cajas -->
    <div v-if="cajasModal.show" class="modal-overlay" @click.self="cajasModal.show = false">
      <div class="modal-content card" style="max-width: 750px;">
        <div class="modal-header">
          <h3>📦 Detalle de Cajas - {{ cajasModal.idDinamico }}</h3>
          <button @click="cajasModal.show = false" class="btn-close" style="background:none; border:none; font-size:1.5rem; cursor:pointer;">✖️</button>
        </div>
        
        <div v-if="cajasModal.loading" style="text-align: center; padding: 20px;">Cargando cajas...</div>
        
        <div v-else class="modal-body">
          <table v-if="cajasModal.cajas.length > 0" class="cajas-table">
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
              <tr v-for="item in cajasModal.cajas" :key="item.id">
                <td>{{ item.id }}</td>
                <td><span class="badge-mini">{{ item.idCajaDinamico || 'Sin Asignar' }}</span></td>
                <td>{{ item.marca || '-' }}</td>
                <td>{{ formatFecha(item.fechaHora) }}</td>
                <td>{{ item.pesoKg }}</td>
                <td>{{ item.numCaja || '-' }}</td>
              </tr>
            </tbody>
          </table>
          <div v-else style="text-align: center; padding: 40px; color: #555;">
            <p>No se encontraron detalles para esta tarima.</p>
          </div>
        </div>
        
        <div class="modal-buttons" style="margin-top: 20px;">
          <button @click="cajasModal.show = false" class="btn btn-secondary">Cerrar</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import api from '../api'

export default {
  name: 'BodegaView',
  data() {
    return {
      stock: [],
      stockDetalles: [],
      movimientos: [],
      marcas: [],
      loadingStock: false,
      loadingMovimientos: false,
      saving: false,
      savingDesarme: false,
      savingTraslado: false,
      showModal: false,
      showModalDesarmar: false,
      showModalTraslado: false,
      escaneoId: '',
      procesandoEscaneo: false,
      cajasModal: {
        show: false,
        loading: false,
        idDinamico: '',
        cajas: []
      },
      dispatchMeta: null,
      dispatchCount: 0,
      dispatchSession: [],
      scanTimer: null,
      filters: {
        fechaInicio: '',
        fechaFin: '',
        marca: ''
      },
      form: {
        marca: '',
        numTarima: null,
        numCaseta: null,
        pesoTotal: null,
        cantidad: 30, // Default forzado a 30 cajas
        notas: '',
        nuevaMarca: false
      }
    }
  },
  mounted() {
    this.fetchData();
    // Enfocar input de escáner al montar
    this.$nextTick(() => {
      if (this.$refs.scannerInputRef) this.$refs.scannerInputRef.focus();
    });
    // Asegurar que el input siempre tenga foco (si se hace click fuera)
    document.addEventListener('click', this.handleGlobalClick);
  },
  computed: {
    // Calculamos el resumen de las tarjetas SUPERIORES basándonos 
    // EXCLUSIVAMENTE en lo que aparece en la tabla de DETALLES DE TARIMAS.
    resumenStock() {
      const summary = {};
      
      this.stockDetalles.forEach(item => {
        if (!summary[item.marca]) {
          summary[item.marca] = {
            marca: item.marca,
            completas: 0,
            incompletas: 0,
            total: 0
          };
        }
        
        const q = item.cantidadRestante !== undefined ? item.cantidadRestante : item.cantidad;
        summary[item.marca].total += q;
        
        if (q >= 30) {
          summary[item.marca].completas++;
        } else if (q > 0) {
          summary[item.marca].incompletas++;
        }
      });
      
      return Object.values(summary).sort((a, b) => a.marca.localeCompare(b.marca));
    }
  },
  beforeUnmount() {
    document.removeEventListener('click', this.handleGlobalClick);
  },
  watch: {
    // Escuchar cambios en el input para disparar salida automática
    escaneoId(newVal) {
      if (!newVal) return;
      
      // Limpiar timer anterior
      if (this.scanTimer) clearTimeout(this.scanTimer);
      
      // Si el ID tiene formato de Tarima o Caja y tiene una longitud razonable,
      // esperamos un breve momento de silencio (300ms) para procesar
      if (newVal.length >= 8) {
        this.scanTimer = setTimeout(() => {
          this.procesarEscaneo();
        }, 400); // 400ms de espera después del último caracter
      }
    },
    // Escuchar si provengo de un escaneo global (desde otra pestaña)
    '$route.query.autoScan': {
      immediate: true,
      handler(newVal) {
        if (newVal) {
          this.escaneoId = newVal;
          this.$nextTick(() => {
            this.procesarEscaneo();
            // Limpiar la URL para evitar reprocesar si se refresca la página
            const query = { ...this.$route.query };
            delete query.autoScan;
            delete query.t;
            this.$router.replace({ query });
          });
        }
      }
    }
  },
  methods: {
    async fetchData() {
      this.fetchStock();
      this.fetchMovimientos();
      this.fetchMarcas();
    },
    async fetchStock() {
      this.loadingStock = true;
      try {
        const res = await api.get('/bodega/stock');
        if (res.data.success) {
          this.stock = res.data.data;
        }

        const resDetalles = await api.get('/bodega/stock/detalles');
        if (resDetalles.data.success) {
          this.stockDetalles = resDetalles.data.data;
        }
      } catch (err) {
        console.error('Error fetching stock:', err);
      } finally {
        this.loadingStock = false;
      }
    },
    async fetchMovimientos() {
      this.loadingMovimientos = true;
      try {
        const params = {};
        if (this.filters.fechaInicio) params.fechaInicio = this.filters.fechaInicio;
        if (this.filters.fechaFin) params.fechaFin = this.filters.fechaFin;
        if (this.filters.marca) params.marca = this.filters.marca;

        const res = await api.get('/bodega/movimientos', { params });
        if (res.data.success) {
          this.movimientos = res.data.data;
        }
      } catch (err) {
        console.error('Error fetching movements:', err);
      } finally {
        this.loadingMovimientos = false;
      }
    },
    async fetchMarcas() {
      try {
        const res = await api.get('/marcas');
        if (res.data.success) {
          this.marcas = res.data.data;
        }
      } catch (err) {
        console.error('Error fetching brands:', err);
      }
    },
    async saveMovimiento() {
      this.saving = true;
      try {
        const res = await api.post('/bodega/legado', this.form);
        if (res.data.success) {
          this.showModal = false;
          this.resetForm();
          this.fetchData();
          alert('✅ ' + res.data.message);
        }
      } catch (err) {
        console.error('Error saving movement:', err);
        alert('❌ Error al inventariar la tarima: ' + (err.response?.data?.message || err.message));
      } finally {
        this.saving = false;
      }
    },
    resetForm() {
      this.form = {
        marca: '',
        numTarima: null,
        numCaseta: null,
        pesoTotal: null,
        cantidad: 30,
        notas: '',
        nuevaMarca: false
      };
    },
    resetDispatch() {
      this.dispatchSession = [];
      this.dispatchCount = 0;
      this.dispatchMeta = null;
      this.escaneoId = '';
      this.$nextTick(() => {
        if (this.$refs.scannerInputRef) this.$refs.scannerInputRef.focus();
      });
    },
    async verCajasTarima(idDinamico, fechaHora) {
      if (!idDinamico || !idDinamico.includes('-')) {
        alert('ID de Tarima no válido para consulta.');
        return;
      }
      
      this.cajasModal.show = true;
      this.cajasModal.loading = true;
      this.cajasModal.idDinamico = idDinamico;
      this.cajasModal.cajas = [];
      
      try {
        // LLAMAMOS AL NUEVO ENDPOINT ESPECIALIZADO QUE USA LA VINCULACIÓN DIRECTA (idTarimaPadre)
        // Este endpoint en el server ya maneja internamente el vínculo directo y el fallback.
        const res = await api.get(`/inventario/cajas/tarima/${idDinamico}`);
        
        if (res.data.success) {
          this.cajasModal.cajas = res.data.data;
        }
      } catch (err) {
        console.error('Error al cargar cajas:', err);
      } finally {
        this.cajasModal.loading = false;
      }
    },
    async confirmarEliminar(id) {
      const password = window.prompt('⚠️ AUTORIZACIÓN REQUERIDA\nIngrese la contraseña de autorización (númerica) para eliminar este movimiento:');
      
      if (password === null) {
        return; // El usuario canceló
      }
      
      if (password !== '981025') {
        alert('❌ Contraseña incorrecta. Operación cancelada.');
        return;
      }
      
      try {
        const res = await api.delete(`/bodega/movimiento/${id}`);
        if (res.data.success) {
          this.fetchData(); // Recargar datos para reflejar el stock correcto
          alert('✅ Movimiento eliminado con éxito');
        }
      } catch (err) {
        console.error('Error al eliminar:', err);
        alert('❌ Error al eliminar el movimiento: ' + (err.response?.data?.message || err.message));
      }
    },
    async procesarEscaneo() {
      // Limpiar cualquier timer de auto-escaneo pendiente para evitar doble ejecución
      if (this.scanTimer) clearTimeout(this.scanTimer);
      
      if (!this.escaneoId.trim() || this.procesandoEscaneo) return;
      
      const targetId = this.escaneoId.trim();
      this.escaneoId = ''; // Limpiar barra inmediatamente para el siguiente escaneo automático
      this.procesandoEscaneo = true;

      try {
        const res = await api.post('/bodega/salida-escaner', { idDinamico: targetId });
        if (res.data.success) {
          // Detect quantity added from server response
          const qty = res.data.cantidad || (targetId.startsWith('TRM-') ? 30 : 1);
          let pTipo = 'caja';
          if (targetId.startsWith('TRM-')) {
            pTipo = 'tarima';
          }
          
          this.dispatchSession.unshift({
            id: res.data.idDinamico || targetId,
            cantidad: qty,
            tipo: pTipo
          });
          
          this.dispatchCount += qty;
          this.fetchData();
        }
      } catch (err) {
        console.error('Error al procesar escaneo:', err);
        const errMsg = err.response?.data?.message || 'Error al procesar la salida';
        
        // Log error en la lista en lugar de bloquear con un alert()
        this.dispatchSession.unshift({
          id: targetId,
          cantidad: 0,
          tipo: 'error',
          mensaje: errMsg
        });
      } finally {
        this.procesandoEscaneo = false;
        this.$nextTick(() => {
          if (this.$refs.scannerInputRef) this.$refs.scannerInputRef.focus();
        });
      }
    },
    formatFecha(fechaStr) {
      if (!fechaStr) return '-';
      const f = new Date(fechaStr);
      return f.toLocaleString('es-MX', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    },
    handleGlobalClick(e) {
      // Si el click no fue dentro de un modal o un input específico, devolver el foco al scanner
      if (this.showModal || this.showModalDesarmar || this.showModalTraslado || this.cajasModal.show) return;
      
      const target = e.target;
      if (target.tagName !== 'INPUT' && target.tagName !== 'SELECT' && target.tagName !== 'BUTTON') {
        if (this.$refs.scannerInputRef) this.$refs.scannerInputRef.focus();
      }
    }
  }
}
</script>

<style scoped>
.bodega-view {
  display: flex;
  flex-direction: column;
  gap: 2rem;
  padding-top: 1.5rem;
}

.header-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-actions h2 {
  font-size: 1.8rem;
  color: #630d02;
  margin: 0;
}

.stock-section {
  margin-top: 1rem;
}

.stock-header {
  margin-bottom: 1.5rem;
  border-left: 5px solid #28a745;
  padding-left: 1rem;
}

.stock-header h3 {
  color: #155724;
  margin: 0;
  font-size: 1.5rem;
  font-weight: 700;
  letter-spacing: -0.5px;
}

.stock-header .subtitle {
  color: #6c757d;
  margin: 0.3rem 0 0 0;
  font-size: 0.95rem;
}

.stock-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 1.5rem;
}

.stock-card {
  background: linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%);
  padding: 1.8rem 1rem;
  border-radius: 16px;
  box-shadow: 0 4px 15px rgba(0,0,0,0.06);
  text-align: center;
  transition: all 0.3s ease;
  border: 2px solid transparent;
  position: relative;
  overflow: hidden;
}

.stock-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 4px;
  background: linear-gradient(90deg, #28a745, #20c997);
  opacity: 0.8;
}

.stock-card:hover {
  transform: translateY(-5px);
  box-shadow: 0 8px 25px rgba(40,167,69,0.15);
  border-color: rgba(40,167,69,0.3);
}

.brand-name {
  font-weight: 600;
  color: #6c757d;
  font-size: 0.9rem;
  text-transform: uppercase;
  margin-bottom: 0.8rem;
}

.quantity-group {
  display: flex;
  justify-content: space-around;
  align-items: center;
}

.quantity-group .divider {
  width: 2px;
  height: 50px;
  background: #e9ecef;
}

.stat-box {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.quantity {
  font-size: 2.2rem;
  font-weight: 700;
  color: #495057;
  line-height: 1;
}

.quantity.highlight-green {
  color: #28a745;
  font-size: 2.2rem;
}

.quantity.highlight-yellow {
  color: #f39c12;
  font-size: 2.2rem;
}

.unit {
  font-size: 0.75rem;
  color: #868e96;
  margin-top: 0.5rem;
  text-transform: uppercase;
  font-weight: 600;
  line-height: 1.2;
}

.id-badge {
  background-color: #f1f3f5;
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
  font-family: monospace;
  font-size: 0.85rem;
  color: #495057;
  border: 1px solid #dee2e6;
}

.id-badge-small {
  background: #f8f9fa;
  color: #495057;
  padding: 0.1rem 0.3rem;
  border-radius: 4px;
  font-family: monospace;
  font-size: 0.8rem;
  border: 1px solid #dee2e6;
}

.cajas-table {
  width: 100%;
  text-align: left;
  border-collapse: collapse;
  margin-top: 10px;
}

.cajas-table th, .cajas-table td {
  padding: 8px;
  border-bottom: 1px solid #eee;
  font-size: 0.95rem;
}

.cajas-table th {
  background-color: #f8f9fa;
  color: #495057;
  font-weight: 500;
}

.scanner-card {
  background: white;
  padding: 1.5rem 2rem;
  margin-bottom: 0.5rem;
  border-left: 5px solid #630d02;
}

.scanner-input-group label {
  font-size: 1.1rem;
  font-weight: 700;
  color: #2c3e50;
  margin-bottom: 0.8rem;
  display: block;
}

.input-row {
  display: flex;
  gap: 1rem;
  align-items: center;
}

.input-row input {
  flex: 1;
  padding: 1rem 1.5rem;
  font-size: 1.2rem;
  box-shadow: inset 0 2px 5px rgba(0,0,0,0.05);
  border: 2px solid #ced4da;
  border-radius: 12px;
  transition: all 0.3s;
}

.input-row input:focus {
  outline: none;
  border-color: #630d02;
  box-shadow: 0 0 0 4px rgba(99, 13, 2, 0.1);
}

.input-row .btn {
  padding: 1rem 2rem;
  font-size: 1.1rem;
}

.history-card {
  overflow-x: auto;
}

.filters {
  display: flex;
  gap: 1rem;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
}

.filters input, .filters select {
  padding: 0.6rem 1rem;
  border-radius: 10px;
  border: 1px solid #ddd;
  font-family: inherit;
}

.badge {
  padding: 0.3rem 0.8rem;
  border-radius: 20px;
  font-size: 0.75rem;
  font-weight: 700;
}

.badge-in {
  background: #d4edda;
  color: #155724;
}

.badge-out {
  background: #f8d7da;
  color: #721c24;
}

.btn-delete {
  background: none;
  border: none;
  color: #dc3545;
  font-size: 1.2rem;
  cursor: pointer;
  transition: transform 0.2s;
  padding: 0.2rem 0.5rem;
}

.btn-delete:hover {
  transform: scale(1.2);
}

/* Modal Styles */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
  backdrop-filter: blur(4px);
}

.modal-content {
  width: 100%;
  max-width: 500px;
  max-height: 90vh;
  overflow-y: auto;
  margin: 1rem;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.modal-buttons {
  display: flex;
  justify-content: flex-end;
  gap: 1rem;
  margin-top: 2rem;
}

.marca-input-group {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

.btn-text {
  background: none;
  border: none;
  color: #630d02;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  font-size: 0.85rem;
}

textarea {
  width: 100%;
  padding: 0.8rem 1rem;
  border: 2px solid #e9ecef;
  border-radius: 10px;
  font-size: 1rem;
  font-family: inherit;
  background: #f8f9fa;
  resize: vertical;
}

textarea:focus {
  outline: none;
  border-color: #630d02;
  background: white;
}

.no-data {
  grid-column: 1 / -1;
  text-align: center;
  padding: 3rem;
  background: rgba(255,255,255,0.5);
  border-radius: 16px;
  color: #6c757d;
  font-style: italic;
}

.id-badge-small {
  background: #f1f3f5;
  color: #495057;
  padding: 0.1rem 0.4rem;
  border-radius: 4px;
  font-family: monospace;
  font-size: 0.85rem;
  border: 1px solid #dee2e6;
}

.legacy-label {
  background: #fff3cd;
  color: #856404;
  border-color: #ffeeba;
  font-style: italic;
}

.badge-mini {
  background: #e9ecef;
  color: #495057;
  padding: 0.2rem 0.5rem;
  border-radius: 6px;
  font-family: monospace;
  font-size: 0.8rem;
  border: 1px solid #dee2e6;
  white-space: nowrap;
}

.modal-body {
  overflow-x: auto;
  max-height: 400px;
}

.cajas-table {
  width: 100%;
  border-collapse: collapse;
}

.cajas-table th, .cajas-table td {
  padding: 12px 10px;
  text-align: left;
  border-bottom: 1px solid #eee;
  font-size: 0.9rem;
}

.cajas-table th {
  background: #f8f9fa;
  font-weight: 600;
  color: #2c3e50;
  position: sticky;
  top: 0;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
  padding-bottom: 1rem;
  border-bottom: 2px solid #f1f3f5;
}

/* Dispatch Module Styles */
.dispatch-module {
  background: white;
  border-left: 5px solid #630d02;
  box-shadow: 0 6px 20px rgba(0,0,0,0.08);
}

.dispatch-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 15px;
  border-bottom: 2px dashed #eee;
  padding-bottom: 15px;
}

.dispatch-header h3 {
  margin: 0;
  color: #630d02;
  font-size: 1.4rem;
}

.meta-setup {
  display: flex;
  align-items: center;
  gap: 10px;
  background: #f8f9fa;
  padding: 8px 15px;
  border-radius: 30px;
}

.meta-input {
  width: 120px;
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid #ccc;
  font-weight: bold;
  text-align: center;
}

.btn-clear {
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 0.8rem;
}

.dispatch-progress {
  text-align: center;
  padding: 15px;
  background: #f1f3f5;
  border-radius: 12px;
  margin-top: 15px;
  transition: all 0.3s ease;
}

.dispatch-progress.success {
  background: #d4edda;
  border: 1px solid #c3e6cb;
}

.dispatch-progress.over {
  background: #fff3cd;
  border: 1px solid #ffeeba;
}

.count-text {
  font-size: 2.5rem;
  font-weight: bold;
  color: #2c3e50;
}

.dispatch-progress.success .count-text {
  color: #155724;
}

.dispatch-progress.over .count-text {
  color: #856404;
}

.meta-text {
  font-size: 1.2rem;
  color: #6c757d;
  margin-left: 10px;
}

.dispatch-session-list {
  margin-top: 20px;
  padding: 15px;
  background: #f8f9fa;
  border-radius: 10px;
  border: 1px solid #dee2e6;
}

.session-list {
  list-style: none;
  padding: 0;
  margin: 0;
  max-height: 200px;
  overflow-y: auto;
}

.session-list li {
  display: flex;
  justify-content: space-between;
  padding: 8px 12px;
  background: white;
  border: 1px solid #e9ecef;
  margin-bottom: 5px;
  border-radius: 6px;
  font-family: monospace;
  font-size: 1rem;
}

.session-list li.caja {
  border-left: 4px solid #17a2b8;
}

.session-list li.tarima {
  border-left: 4px solid #28a745;
}

.session-list li.error {
  border-left: 4px solid #dc3545;
  background-color: #fff3f3;
}

.item-qty {
  font-weight: bold;
  color: #28a745;
}

.dispatch-success-banner {
  margin-top: 15px;
  padding: 12px;
  background: #28a745;
  color: white;
  text-align: center;
  font-weight: bold;
  border-radius: 8px;
  font-size: 1.1rem;
  animation: pulse 2s infinite;
}

.dispatch-warning-banner {
  margin-top: 15px;
  padding: 12px;
  background: #ffc107;
  color: #212529;
  text-align: center;
  font-weight: bold;
  border-radius: 8px;
  font-size: 1.1rem;
}

@keyframes pulse {
  0% { transform: scale(1); }
  50% { transform: scale(1.02); }
  100% { transform: scale(1); }
}
</style>
