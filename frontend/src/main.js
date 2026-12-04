import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'
import { useAuthStore } from './stores/auth'

const app = createApp(App)

app.use(createPinia())

// Restore the session before the first page is shown
useAuthStore()
  .restoreSession()
  .finally(() => {
    app.use(router)
    app.mount('#app')
  })
