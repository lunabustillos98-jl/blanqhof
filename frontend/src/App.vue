<template>
  <div id="app">
    <header v-if="$route.path !== '/login'">
      <div class="container container-header">
        <div class="logo-title">
          <img src="/favicon.ico" alt="Logo Blanhof" class="logo" />
          <h1>Sistema de Inventario</h1>
        </div>
        <nav>
          <router-link to="/registros">Registros</router-link>
          <router-link to="/tarimas">Tarimas</router-link>
          <router-link to="/bodega">Bodega</router-link>
          <router-link to="/log-errores">Log Errores</router-link>
          <button @click="logout" class="btn-logout">Cerrar Sesión</button>
        </nav>
      </div>
    </header>
    
    <main class="container">
      <router-view />
    </main>
    
    <footer>
      <p>Sistema de Inventario PLC - © 2026</p>
    </footer>
  </div>
</template>

<script>
export default {
  name: 'App',
  data() {
    return {
      scanBuffer: '',
      lastScanTime: 0
    }
  },
  mounted() {
    window.addEventListener('keydown', this.handleGlobalScan);
  },
  beforeUnmount() {
    window.removeEventListener('keydown', this.handleGlobalScan);
  },
  methods: {
    logout() {
      localStorage.removeItem('auth_blanhof');
      this.$router.push('/login');
    },
    handleGlobalScan(e) {
      // Si ya está en bodega, el componente BodegaView tiene su propio input y foco preferente
      if (this.$route.path === '/bodega') return;
      
      const currentTime = Date.now();
      // Tolerancia: 400ms para soportar escáneres inalámbricos o Bluetooth
      if (currentTime - this.lastScanTime > 400) {
        this.scanBuffer = '';
      }
      this.lastScanTime = currentTime;
      
      if (e.key === 'Enter') {
        if (this.scanBuffer.length > 5) {
          const barcode = this.scanBuffer.trim();
          this.scanBuffer = '';
          
          // Limpieza de caracteres del escáner
          let cleaned = barcode.replace(/'/g, '-').trim();
          const cajaMatch = cleaned.match(/(C-C\d+-\d+)/);
          const tarimaMatch = cleaned.match(/(TRM-\d+-C\d+-\d+)/);
          
          if (cajaMatch || tarimaMatch) {
            e.preventDefault();
            // Ir a bodega despachando el código
            this.$router.push({ path: '/bodega', query: { autoScan: cleaned, t: Date.now() } });
          }
        }
      } else {
        if (e.key && e.key.length === 1) { // Acumular presiones de teclas
          this.scanBuffer += e.key;
        }
      }
    }
  }
}
</script>

<style>
@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap');

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: 'Poppins', 'Segoe UI', sans-serif;
  background: linear-gradient(135deg, #f5f7fa 0%, #e8ecf1 100%);
  color: #2c3e50;
  overflow-x: hidden;
}

#app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

header {
  background: linear-gradient(135deg, #8b1308 0%, #630d02 100%);
  color: white;
  padding: 2rem 0;
  box-shadow: 0 4px 20px rgba(99, 13, 2, 0.3);
  position: relative;
  overflow: hidden;
}

header::before {
  content: '';
  position: absolute;
  top: -50%;
  right: -10%;
  width: 400px;
  height: 400px;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.1) 0%, transparent 70%);
  border-radius: 50%;
  animation: pulse 15s infinite ease-in-out;
}

@keyframes pulse {
  0%, 100% { transform: scale(1) translateY(0); opacity: 0.5; }
  50% { transform: scale(1.2) translateY(-20px); opacity: 0.8; }
}

.container-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1.5rem;
}

.logo-title {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.logo {
  height: 60px;
  width: auto;
  border-radius: 8px;
  background: white;
  padding: 5px;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
  animation: slideInDown 0.6s ease-out;
}

header h1 {
  font-size: 2.2rem;
  margin: 0;
  font-weight: 700;
  letter-spacing: -0.5px;
  text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.2);
  animation: slideInDown 0.6s ease-out;
}

@keyframes slideInDown {
  from {
    opacity: 0;
    transform: translateY(-30px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

nav {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

nav a {
  color: white;
  text-decoration: none;
  padding: 0.7rem 1.5rem;
  border-radius: 25px;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  font-weight: 500;
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  border: 2px solid transparent;
  font-size: 0.95rem;
}

nav a:hover {
  background: rgba(255, 255, 255, 0.25);
  transform: translateY(-2px);
  box-shadow: 0 5px 15px rgba(0, 0, 0, 0.2);
}

nav a.router-link-active {
  background: white;
  color: #630d02;
  border-color: white;
  font-weight: 600;
  box-shadow: 0 4px 12px rgba(255, 255, 255, 0.3);
}

.btn-logout {
  background: rgba(255, 255, 255, 0.1);
  color: white;
  border: 2px solid transparent;
  padding: 0.7rem 1.5rem;
  border-radius: 25px;
  cursor: pointer;
  font-family: inherit;
  font-size: 0.95rem;
  font-weight: 500;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  backdrop-filter: blur(10px);
}

.btn-logout:hover {
  background: rgba(255, 50, 50, 0.8);
  transform: translateY(-2px);
  box-shadow: 0 5px 15px rgba(0, 0, 0, 0.2);
}

.logout-link {
  background: rgba(220, 53, 69, 0.2) !important;
  color: #ffcccc !important;
  border: 1px solid rgba(220, 53, 69, 0.5) !important;
}

.logout-link:hover {
  background: #dc3545 !important;
  color: white !important;
  box-shadow: 0 4px 12px rgba(220, 53, 69, 0.4) !important;
}

.container {
  max-width: 1300px;
  margin: 0 auto;
  padding: 0 2rem;
}

main {
  flex: 1;
  padding: 3rem 0;
  animation: fadeIn 0.5s ease-in;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

footer {
  background: linear-gradient(135deg, #2c3e50 0%, #1a252f 100%);
  color: white;
  text-align: center;
  padding: 1.5rem;
  margin-top: auto;
  box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.1);
  font-size: 0.9rem;
}

.card {
  background: white;
  border-radius: 16px;
  padding: 2rem;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.08);
  margin-bottom: 2rem;
  transition: all 0.3s ease;
  border: 1px solid rgba(0, 0, 0, 0.05);
  animation: slideUp 0.5s ease-out;
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(30px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.card:hover {
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.12);
  transform: translateY(-4px);
}

.btn {
  padding: 0.85rem 2rem;
  border: none;
  border-radius: 12px;
  font-size: 1rem;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  font-weight: 600;
  font-family: 'Poppins', sans-serif;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
  position: relative;
  overflow: hidden;
}

.btn::before {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 0;
  height: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.3);
  transform: translate(-50%, -50%);
  transition: width 0.5s, height 0.5s;
}

.btn:hover::before {
  width: 300px;
  height: 300px;
}

.btn-primary {
  background: linear-gradient(135deg, #8b1308 0%, #630d02 100%);
  color: white;
}

.btn-primary:hover {
  transform: translateY(-3px);
  box-shadow: 0 8px 25px rgba(99, 13, 2, 0.4);
}

.btn-secondary {
  background: linear-gradient(135deg, #6c757d 0%, #495057 100%);
  color: white;
}

.btn-secondary:hover {
  transform: translateY(-3px);
  box-shadow: 0 8px 25px rgba(108, 117, 125, 0.4);
}

.btn:disabled {
  background: #e9ecef;
  color: #adb5bd;
  cursor: not-allowed;
  box-shadow: none;
  transform: none;
}

table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  background: white;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05);
}

thead {
  background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
}

th, td {
  padding: 1rem 1.2rem;
  text-align: left;
  border-bottom: 1px solid #f1f3f5;
}

th {
  font-weight: 600;
  color: #495057;
  text-transform: uppercase;
  font-size: 0.85rem;
  letter-spacing: 0.5px;
}

tbody tr {
  transition: all 0.2s ease;
}

tbody tr:hover {
  background: linear-gradient(90deg, #fff5f5 0%, #ffffff 100%);
  transform: scale(1.01);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05);
}

.form-group {
  margin-bottom: 1.2rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.6rem;
  font-weight: 600;
  color: #495057;
  font-size: 0.95rem;
}

.form-group input,
.form-group select {
  width: 100%;
  padding: 0.8rem 1rem;
  border: 2px solid #e9ecef;
  border-radius: 10px;
  font-size: 1rem;
  transition: all 0.3s ease;
  font-family: 'Poppins', sans-serif;
  background: #f8f9fa;
}

.form-group input:focus,
.form-group select:focus {
  outline: none;
  border-color: #630d02;
  background: white;
  box-shadow: 0 0 0 4px rgba(99, 13, 2, 0.1);
  transform: translateY(-2px);
}

.loading {
  text-align: center;
  padding: 3rem;
  color: #6c757d;
  font-size: 1.1rem;
  animation: fadeIn 0.5s ease;
}

.loading::after {
  content: '...';
  animation: dots 1.5s infinite;
}

@keyframes dots {
  0%, 20% { content: '.'; }
  40% { content: '..'; }
  60%, 100% { content: '...'; }
}

.error {
  background: linear-gradient(135deg, #f8d7da 0%, #f5c6cb 100%);
  color: #721c24;
  padding: 1.2rem 1.5rem;
  border-radius: 12px;
  margin-bottom: 1.5rem;
  border-left: 4px solid #dc3545;
  animation: shake 0.5s ease;
  box-shadow: 0 4px 15px rgba(220, 53, 69, 0.2);
}

@keyframes shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-10px); }
  75% { transform: translateX(10px); }
}

.success {
  background: linear-gradient(135deg, #d4edda 0%, #c3e6cb 100%);
  color: #155724;
  padding: 1.2rem 1.5rem;
  border-radius: 12px;
  margin-bottom: 1.5rem;
  border-left: 4px solid #28a745;
  animation: slideInRight 0.5s ease;
  box-shadow: 0 4px 15px rgba(40, 167, 69, 0.2);
}

@keyframes slideInRight {
  from {
    opacity: 0;
    transform: translateX(30px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}
</style>
