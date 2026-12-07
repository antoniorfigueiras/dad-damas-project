import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { io } from 'socket.io-client'

// Sent on every (re)connection; the server finds out who we are from it
let authToken = null

export const socket = io(import.meta.env.VITE_WS_URL, {
  auth: (cb) => cb(authToken ? { token: authToken } : {}),
})

export const useSocketStore = defineStore('socket', () => {
  const isConnected = ref(socket.connected)
  const currentUser = ref(null)
  const users = ref([])
  const messages = ref([])
  const unread = ref({})
  const selectedUserId = ref(null)
  const chatOpen = ref(false)

  const unreadTotal = computed(() => Object.values(unread.value).reduce((a, b) => a + b, 0))

  const otherUsers = computed(() => {
    return users.value.filter((user) => user.id !== currentUser.value?.id)
  })

  const selectedUser = computed(() => {
    return otherUsers.value.find((user) => user.id === selectedUserId.value)
  })

  const conversation = computed(() => {
    return messages.value.filter(
      (message) => message.from.id === selectedUserId.value || message.to === selectedUserId.value,
    )
  })

  socket.on('connect', () => {
    isConnected.value = true
  })

  socket.on('disconnect', () => {
    isConnected.value = false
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
    // Conta como por ler se não estiver aberta a conversa com quem enviou
    const reading = chatOpen.value && senderId === selectedUserId.value
    if (senderId !== currentUser.value?.id && !reading) {
      unread.value[senderId] = (unread.value[senderId] ?? 0) + 1
    }
  })

  function clearChat() {
    messages.value = []
    unread.value = {}
    selectedUserId.value = null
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
    authToken = null
    currentUser.value = null
    users.value = []
    reconnect()
  }

  function selectUser(userId) {
    selectedUserId.value = userId
    delete unread.value[userId]
  }

  function sendMessage(text) {
    socket.emit('chat-message', { to: selectedUserId.value, text })
  }

  // Página do chat aberta ou fechada (para saber que mensagens ficam por ler)
  function openChat() {
    chatOpen.value = true
    delete unread.value[selectedUserId.value]
  }

  function closeChat() {
    chatOpen.value = false
  }

  return {
    isConnected,
    currentUser,
    otherUsers,
    selectedUser,
    conversation,
    unread,
    unreadTotal,
    openChat,
    closeChat,
    login,
    logout,
    selectUser,
    sendMessage,
  }
})
