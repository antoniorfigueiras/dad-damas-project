import { ref } from 'vue'
import { defineStore } from 'pinia'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

export const useWalletStore = defineStore('wallet', () => {
  const info = ref(null)
  const transactions = ref([])
  const page = ref(1)
  const lastPage = ref(1)
  const typeFilter = ref('')

  async function fetchWallet() {
    const response = await api.get('/wallet')
    info.value = response.data
  }

  async function fetchTransactions(newPage = page.value) {
    const params = { page: newPage }
    if (typeFilter.value) params.type = typeFilter.value
    const response = await api.get('/wallet/transactions', { params })
    transactions.value = response.data.data
    page.value = response.data.current_page
    lastPage.value = response.data.last_page
  }

  async function send(path, payment) {
    const response = await api.post(path, payment)
    info.value = { ...info.value, balance: response.data.balance }
    // Saldo da barra de cima
    const authStore = useAuthStore()
    if (authStore.user) authStore.user.coins_balance = response.data.balance
    await fetchTransactions(1)
    return response.data
  }

  const purchase = (payment) => send('/wallet/purchases', payment)
  const withdraw = (payment) => send('/wallet/withdrawals', payment)

  // No logout: a próxima conta não vê os dados desta
  function reset() {
    info.value = null
    transactions.value = []
    page.value = 1
    lastPage.value = 1
    typeFilter.value = ''
  }

  return {
    info,
    transactions,
    page,
    lastPage,
    typeFilter,
    fetchWallet,
    fetchTransactions,
    purchase,
    withdraw,
    reset,
  }
})
