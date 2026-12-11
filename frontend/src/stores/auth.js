import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { toast } from 'vue-sonner'
import router from '@/router'
import { api, setApiToken } from '@/lib/api'
import { socket, useSocketStore } from './socket'
import { useShopStore } from './shop'
import { useWalletStore } from './wallet'

const TOKEN_KEY = 'damas-token'

export const useAuthStore = defineStore('auth', () => {
  const socketStore = useSocketStore()

  const token = ref(null)
  const user = ref(null)

  const isLoggedIn = computed(() => token.value !== null)

  function startSession(newToken) {
    token.value = newToken
    setApiToken(newToken)
    localStorage.setItem(TOKEN_KEY, newToken)
    socketStore.login(newToken)
  }

  function clearSession() {
    if (token.value) socketStore.logout()
    token.value = null
    user.value = null
    setApiToken(null)
    localStorage.removeItem(TOKEN_KEY)
    useWalletStore().reset()
    useShopStore().reset()
  }

  // Token revoked or account deleted: the API answers 401 and we log out here too
  api.interceptors.response.use(undefined, (error) => {
    if (error.response?.status === 401 && token.value) clearSession()
    return Promise.reject(error)
  })

  // Conta bloqueada ou apagada por um administrador: o servidor WS avisa antes de desligar o socket.
  // Termina a sessão aqui, mostra o motivo e vai para o login (ponto 17)
  socket.on('account-blocked', ({ reason } = {}) => {
    if (!token.value) return
    clearSession()
    toast.error(
      reason === 'deleted'
        ? 'A tua conta foi apagada por um administrador.'
        : 'A tua conta foi bloqueada por um administrador.',
    )
    router.push({ name: 'login' })
  })

  async function login(credentials) {
    const response = await api.post('/login', credentials)
    user.value = response.data.user
    startSession(response.data.token)
    return response
  }

  async function register(data) {
    const response = await api.post('/register', data)
    user.value = response.data.user
    startSession(response.data.token)
    return response
  }

  async function logout() {
    try {
      return await api.post('/logout')
    } finally {
      clearSession()
    }
  }

  async function fetchUser() {
    const response = await api.get('/users/me')
    user.value = response.data
    return response
  }

  // Called once when the app starts, to keep the session after a page refresh
  async function restoreSession() {
    const saved = localStorage.getItem(TOKEN_KEY)
    if (!saved) return
    setApiToken(saved)
    try {
      await fetchUser()
    } catch (e) {
      // Token inválido: esquece-o. API em baixo (ex.: deploy): mantém a sessão e tenta mais tarde
      if (e.response?.status === 401) {
        setApiToken(null)
        localStorage.removeItem(TOKEN_KEY)
        return
      }
      // Se entretanto a API disser 401, o interceptor termina a sessão
      const retry = () =>
        fetchUser().catch((err) => {
          if (token.value && err.response?.status !== 401) setTimeout(retry, 10000)
        })
      setTimeout(retry, 10000)
    }
    startSession(saved)
  }

  // ---------- Perfil ----------
  async function updateProfile(data) {
    const before = user.value
    const response = await api.put('/users/me', data)
    user.value = response.data
    // O servidor WS lê o nome ao ligar: volta a ligar para o chat e os jogos usarem o novo
    if (before?.name !== user.value.name || before?.nickname !== user.value.nickname) {
      socketStore.login(token.value)
    }
    return response
  }

  async function uploadPhoto(file) {
    const form = new FormData()
    form.append('photo', file)
    const response = await api.post('/users/me/photo', form)
    user.value = response.data
    return response
  }

  async function removePhoto() {
    const response = await api.delete('/users/me/photo')
    user.value = response.data
    return response
  }

  async function deleteAccount(password) {
    const response = await api.delete('/users/me', { data: { password } })
    clearSession()
    return response
  }

  return {
    token,
    user,
    isLoggedIn,
    login,
    register,
    logout,
    fetchUser,
    restoreSession,
    updateProfile,
    uploadPhoto,
    removePhoto,
    deleteAccount,
  }
})
