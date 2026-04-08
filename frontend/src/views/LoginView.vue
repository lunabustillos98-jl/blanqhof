<template>
  <div class="login-container">
    <div class="login-card">
      <div class="logo">
        <img src="/favicon.ico" alt="Logo Blanhof" class="login-logo" />
        <h1>Sistema de Inventario</h1>
        <h2>BLANHOF</h2>
      </div>

      <form @submit.prevent="handleLogin" class="login-form">
        <div class="form-group">
          <label for="username">Usuario</label>
          <input 
            type="text" 
            id="username" 
            v-model="username" 
            placeholder="Introduce tu usuario" 
            required 
            autocomplete="username"
          />
        </div>

        <div class="form-group">
          <label for="password">Contraseña</label>
          <input 
            type="password" 
            id="password" 
            v-model="password" 
            placeholder="Introduce tu contraseña" 
            required 
            autocomplete="current-password"
          />
        </div>

        <div v-if="errorMessage" class="error-message">
          {{ errorMessage }}
        </div>

        <button type="submit" class="btn-primary login-btn">
          Ingresar al Sistema
        </button>
      </form>
    </div>
  </div>
</template>

<script>
export default {
  name: 'LoginView',
  data() {
    return {
      username: '',
      password: '',
      errorMessage: ''
    }
  },
  methods: {
    handleLogin() {
      // Credenciales fijas de seguridad básica local
      if (this.username === 'admin' && this.password === 'admin') {
        localStorage.setItem('auth_blanhof', 'true');
        this.$router.push('/registros');
      } else {
        this.errorMessage = 'Credenciales incorrectas. Intenta de nuevo.';
        this.password = ''; // Limpiar solo contraseña por seguridad
        
        // Efecto visual de error
        const card = document.querySelector('.login-card');
        card.classList.add('shake');
        setTimeout(() => card.classList.remove('shake'), 500);
      }
    }
  }
}
</script>

<style scoped>
.login-container {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #f0f2f5;
  padding: 20px;
  position: absolute;
  top: 0;
  left: 0;
  width: 100vw;
}

.login-card {
  background: white;
  padding: 40px;
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
  width: 100%;
  max-width: 400px;
}

.logo {
  text-align: center;
  margin-bottom: 30px;
}

.login-logo {
  width: 80px;
  height: 80px;
  margin-bottom: 10px;
  object-fit: contain;
}

.logo h1 {
  font-size: 1.2rem;
  color: #666;
  margin: 0;
}

.logo h2 {
  font-size: 2rem;
  color: #2c3e50;
  margin: 5px 0 0;
  font-weight: bold;
}

.form-group {
  margin-bottom: 20px;
}

.form-group label {
  display: block;
  margin-bottom: 8px;
  color: #4a5568;
  font-weight: 500;
}

.form-group input {
  width: 100%;
  padding: 12px;
  border: 1px solid #cbd5e0;
  border-radius: 6px;
  font-size: 1rem;
  transition: all 0.3s ease;
  box-sizing: border-box;
}

.form-group input:focus {
  outline: none;
  border-color: #8b1104;
  box-shadow: 0 0 0 3px rgba(139, 17, 4, 0.2);
}

.login-btn {
  width: 100%;
  padding: 12px;
  font-size: 1.1rem;
  margin-top: 10px;
  background: linear-gradient(135deg, #8b1104 0%, #630d02 100%);
  color: white;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
  transition: all 0.3s ease;
  box-shadow: 0 4px 15px rgba(139, 17, 4, 0.3);
}

.login-btn:hover {
  background: linear-gradient(135deg, #a31405 0%, #7d1103 100%);
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(139, 17, 4, 0.4);
}

.error-message {
  color: #e53e3e;
  background-color: #fff5f5;
  border: 1px solid #feb2b2;
  padding: 10px;
  border-radius: 6px;
  margin-bottom: 20px;
  text-align: center;
  font-size: 0.9rem;
}

/* Animación de error */
@keyframes shake {
  0%, 100% { transform: translateX(0); }
  10%, 30%, 50%, 70%, 90% { transform: translateX(-5px); }
  20%, 40%, 60%, 80% { transform: translateX(5px); }
}

.shake {
  animation: shake 0.5s cubic-bezier(.36,.07,.19,.97) both;
}
</style>
