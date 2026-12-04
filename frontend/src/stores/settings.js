import { ref } from 'vue'
import { defineStore } from 'pinia'
import { api } from '@/lib/api'

// Regras de negócio públicas da plataforma (moeda, inscrições, prémios)
export const useSettingsStore = defineStore('settings', () => {
  const settings = ref(null)

  async function load() {
    if (settings.value) return settings.value
    const response = await api.get('/settings')
    settings.value = response.data
    return settings.value
  }

  return { settings, load }
})
