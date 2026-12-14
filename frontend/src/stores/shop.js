import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

export const useShopStore = defineStore('shop', () => {
  const items = ref([])
  const bundles = ref([])
  const owned = ref([])
  const loaded = ref(false)

  const has = (id) => owned.value.includes(id)
  // Já não há nada para comprar: a papelaria fecha
  const soldOut = computed(
    () => loaded.value && items.value.length > 0 && items.value.every((item) => item.owned),
  )

  function setBalance(balance) {
    const authStore = useAuthStore()
    if (authStore.user) authStore.user.coins_balance = balance
  }

  async function load() {
    const { data } = await api.get('/shop')
    items.value = data.items
    bundles.value = data.bundles
    owned.value = data.owned
    loaded.value = true
    setBalance(data.balance)
  }

  // Compra um artigo ({ item }) ou um pacote ({ bundle }); o preço dos pacotes muda depois
  async function buy(payload) {
    const { data } = await api.post('/shop/purchases', payload)
    setBalance(data.balance)
    await load()
    return data
  }

  // Tabuleiro e peças em uso
  async function use(choice) {
    const authStore = useAuthStore()
    const { data } = await api.put('/users/me/collection', choice)
    authStore.user = data
  }

  // No logout: a próxima conta não vê os dados desta
  function reset() {
    items.value = []
    bundles.value = []
    owned.value = []
    loaded.value = false
  }

  return { items, bundles, owned, loaded, soldOut, has, load, buy, use, reset }
})
