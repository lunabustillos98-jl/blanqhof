import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import RegistroView from './views/RegistroView.vue'
import TarimasView from './views/TarimasView.vue'
import BodegaView from './views/BodegaView.vue'
import LogErroresView from './views/LogErroresView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/registros' },
    { path: '/login', name: 'login', component: () => import('./views/LoginView.vue') },
    { path: '/registros', name: 'registros', component: RegistroView, meta: { requiresAuth: true } },
    { path: '/tarimas', name: 'tarimas', component: TarimasView, meta: { requiresAuth: true } },
    { path: '/bodega', name: 'bodega', component: BodegaView, meta: { requiresAuth: true } },
    { path: '/log-errores', name: 'log-errores', component: LogErroresView, meta: { requiresAuth: true } }
  ]
})

router.beforeEach((to, from, next) => {
  const isAuth = localStorage.getItem('auth_blanhof') === 'true';
  if (to.meta.requiresAuth && !isAuth) {
    next('/login');
  } else if (to.path === '/login' && isAuth) {
    next('/registros');
  } else {
    next();
  }
});

const app = createApp(App)
app.use(router)
app.mount('#app')
