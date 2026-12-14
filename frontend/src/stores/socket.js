import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { io } from 'socket.io-client'

// Sent on every (re)connection; the server finds out who we are from it
let authToken = null

export const socket = io(import.meta.env.VITE_WS_URL, {
  auth: (cb) => cb(authToken ? { token: authToken } : {}),
})

// Conversas abertas no canto, para voltarem a abrir depois de recarregar a página
const WINDOWS_KEY = 'damas-chat-windows'
const MAX_CHATS = 6
function savedWindows() {
  try {
    return JSON.parse(sessionStorage.getItem(WINDOWS_KEY)) ?? []
  } catch {
    return []
  }
}

export const useSocketStore = defineStore('socket', () => {
  const isConnected = ref(socket.connected)
  // A ligação caiu ou não foi possível ligar (não conta o arranque nem a troca de conta)
  const connectionLost = ref(false)
  const currentUser = ref(null)
  const users = ref([])
  const messages = ref([])
  const unread = ref({})
  // Conversas no canto: [{ userId, minimized }], da mais antiga para a mais recente
  const windows = ref(savedWindows())
  const listOpen = ref(false)
  // Última mensagem recebida de outra pessoa (o ChatDock decide se abre a conversa e toca)
  const incoming = ref(null)

  watch(windows, (list) => sessionStorage.setItem(WINDOWS_KEY, JSON.stringify(list)), {
    deep: true,
  })

  const unreadTotal = computed(() => Object.values(unread.value).reduce((a, b) => a + b, 0))

  const otherUsers = computed(() => {
    return users.value.filter((user) => user.id !== currentUser.value?.id)
  })

  const userById = (userId) => otherUsers.value.find((user) => user.id === userId)

  const conversationWith = (userId) =>
    messages.value.filter((message) => message.from.id === userId || message.to === userId)

  // Lida = conversa aberta e não minimizada
  const isReading = (userId) => windows.value.some((w) => w.userId === userId && !w.minimized)

  socket.on('connect', () => {
    isConnected.value = true
    connectionLost.value = false
  })

  socket.on('connect_error', () => {
    connectionLost.value = true
  })

  socket.on('disconnect', (reason) => {
    isConnected.value = false
    if (reason !== 'io client disconnect') connectionLost.value = true
    users.value = []
  })

  socket.on('session', ({ user }) => {
    currentUser.value = user
  })

  socket.on('users', (onlineUsers) => {
    users.value = onlineUsers
  })

  socket.on('chat-message', (message) => {
    messages.value.push(message)

    const senderId = message.from.id
    if (senderId === currentUser.value?.id) return
    if (!isReading(senderId)) unread.value[senderId] = (unread.value[senderId] ?? 0) + 1
    incoming.value = message
  })

  function clearChat() {
    messages.value = []
    unread.value = {}
  }

  function reconnect() {
    socket.disconnect().connect()
  }

  function login(token) {
    clearChat()
    authToken = token
    reconnect()
  }

  function logout() {
    clearChat()
    windows.value = []
    listOpen.value = false
    authToken = null
    currentUser.value = null
    users.value = []
    reconnect()
  }

  // Abre a conversa, ou só a junta minimizada; max = quantas cabem abertas no ecrã
  function openWindow(userId, { minimized = false, max = 1 } = {}) {
    if (!windows.value.some((w) => w.userId === userId)) {
      windows.value.push({ userId, minimized: true })
      if (windows.value.length > MAX_CHATS) windows.value.shift()
    }
    if (minimized) return
    // A que se abre passa para o fim (a mais recente)
    const chat = windows.value.find((w) => w.userId === userId)
    chat.minimized = false
    windows.value = [...windows.value.filter((w) => w !== chat), chat]
    delete unread.value[userId]
    fitOpen(max)
  }

  // Se houver mais abertas do que as que cabem, as mais antigas ficam minimizadas
  function fitOpen(max) {
    const open = windows.value.filter((w) => !w.minimized)
    open.slice(0, Math.max(0, open.length - max)).forEach((w) => (w.minimized = true))
  }

  function minimizeWindow(userId) {
    const chat = windows.value.find((w) => w.userId === userId)
    if (chat) chat.minimized = true
  }

  function closeWindow(userId) {
    windows.value = windows.value.filter((w) => w.userId !== userId)
  }

  function sendMessage(to, text) {
    socket.emit('chat-message', { to, text })
  }

  return {
    isConnected,
    connectionLost,
    currentUser,
    otherUsers,
    userById,
    conversationWith,
    unread,
    unreadTotal,
    windows,
    listOpen,
    incoming,
    login,
    logout,
    openWindow,
    fitOpen,
    minimizeWindow,
    closeWindow,
    sendMessage,
  }
})
