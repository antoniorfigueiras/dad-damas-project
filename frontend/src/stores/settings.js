import { ref } from 'vue'
import { defineStore } from 'pinia'
import { api } from '@/lib/api'
import { socket } from './socket'

// Regras de negócio públicas da plataforma (moeda, inscrições, prémios)
// e estado do sistema definido pelo administrador (ponto 18: manutenção, aviso, carteira, registo)
export const useSettingsStore = defineStore('settings', () => {
  const settings = ref(null)

  async function load(force = false) {
    if (settings.value && !force) return settings.value
    const response = await api.get('/settings')
    settings.value = response.data
    return settings.value
  }

  // Ponto 18: quando o administrador muda as definições, o servidor WS avisa todos na hora
  socket.on('settings:updated', (next) => {
    if (next && typeof next === 'object') settings.value = { ...(settings.value ?? {}), ...next }
  })

  return { settings, load }
})
