<template>
  <div v-if="isVisible" class="modal">
    <div class="modal-content">
      <span @click="close" class="close">&times;</span>
      <h2>Detalles del Registro</h2>

      <div v-if="data">
        <p><strong>Marca:</strong> {{ data.marca || 'N/A' }}</p>
        <p>
          <strong>Fecha y Hora:</strong> {{ formatDate(data.fechaHora) }}
          {{ formatTime(data.fechaHora) }}
        </p>
        <p><strong>Peso (kg):</strong> {{ data.pesoKg }}</p>
        <p><strong># Tarima:</strong> {{ data.numTarima }}</p>
        <p><strong># Caja:</strong> {{ data.numCaja }}</p>
        <p><strong>ID Caja (Dinámico):</strong> <span class="id-badge-small">{{ data.idCajaDinamico || 'Sin Código Asignado' }}</span></p>
        <p><strong># Caseta:</strong> {{ data.numCaseta }}</p>
      </div>

      <div v-else>
        <p>No se ha seleccionado un registro.</p>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'InformationView',
  props: {
    isVisible: {
      type: Boolean,
      required: true,
    },
    data: {
      type: Object,
      required: false,
      default: null,
    },
  },
  methods: {
    close() {
      this.$emit('closeModal')
    },
    formatDate(fecha) {
      if (!fecha) return ''
      return new Date(fecha).toLocaleDateString('es-ES')
    },
    formatTime(fecha) {
      if (!fecha) return ''
      return new Date(fecha).toLocaleTimeString('es-ES')
    },
  },
}
</script>

<style scoped>
.modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
}

.modal-content {
  background-color: white;
  padding: 30px;
  border-radius: 8px;
  width: 90%;
  max-width: 500px;
  max-height: 80%;
  overflow-y: auto;
  position: relative;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.2);
}

.close {
  position: absolute;
  top: 15px;
  right: 20px;
  font-size: 30px;
  cursor: pointer;
  color: #333;
}

h2 {
  color: #630d02;
  margin-top: 0;
  border-bottom: 2px solid #eee;
  padding-bottom: 10px;
}

p {
  margin: 10px 0;
  font-size: 16px;
}

.id-badge-small {
  background: #f8f9fa;
  color: #495057;
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
  font-family: monospace;
  font-size: 0.9rem;
  border: 1px solid #dee2e6;
  font-weight: 600;
  margin-left: 8px;
}
</style>
