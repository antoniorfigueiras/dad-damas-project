<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import ChoiceGroup from '@/components/layout/ChoiceGroup.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import ResultStamp from '@/components/layout/ResultStamp.vue'
import { api } from '@/lib/api'
import { GAME_MODES, GAME_TYPES, playerName, ratingChangeFor, resultFor } from '@/lib/history'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const me = computed(() => authStore.user)

const games = ref([])
const page = ref(1)
const lastPage = ref(1)
const mode = ref('')
const loading = ref(true)
const error = ref('')

const MODE_FILTERS = [
  { value: '', label: 'Todos' },
  { value: 'Ranked', label: 'Competitivos' },
  { value: 'Casual', label: 'Casuais' },
  { value: 'Tournament', label: 'Torneios' },
]

async function load(newPage = 1) {
  loading.value = true
  error.value = ''
  try {
    const params = { mine: 1, page: newPage }
    if (mode.value) params.mode = mode.value
    const response = await api.get('/games', { params })
    games.value = response.data.data
    page.value = response.data.current_page
    lastPage.value = response.data.last_page
  } catch {
    error.value = 'Não foi possível carregar o histórico.'
  } finally {
    loading.value = false
  }
}

const opponent = (g) => (g.player1_user_id === me.value?.id ? g.player2 : g.player1)
const myColor = (g) => (g.player1_user_id === me.value?.id ? 'brancas' : 'pretas')

// "Hoje", "Ontem" ou o dia e o mês
function day(g) {
  const d = new Date(g.began_at ?? g.created_at)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Hoje'
  if (d.toDateString() === yesterday.toDateString()) return 'Ontem'
  return d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric' })
}
const time = (g) =>
  new Date(g.began_at ?? g.created_at).toLocaleTimeString('pt-PT', {
    hour: '2-digit',
    minute: '2-digit',
  })

function ratingClass(g) {
  const change = ratingChangeFor(g, me.value?.id)
  if (!change) return 'text-muted-foreground'
  return change.startsWith('-') ? 'text-brick' : 'text-moss'
}

watch(mode, () => load(1))
onMounted(() => load(1))
</script>

<template>
  <PageHeader title="Histórico" subtitle="Os teus jogos">
    Os jogos que fizeste com outros jogadores, com o resultado e o que ganhaste ou perdeste no
    rating. Os jogos contra o bot e entre convidados não ficam guardados.
  </PageHeader>

  <ChoiceGroup v-model="mode" :options="MODE_FILTERS" label="Modo" class="mb-4 w-full max-w-md" />

  <p
    v-if="error"
    class="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
  >
    {{ error }}
  </p>

  <Card class="gap-0 py-0">
    <p v-if="loading" class="p-6 text-sm text-muted-foreground">A carregar…</p>
    <p v-else-if="!games.length" class="p-6 text-sm text-muted-foreground">
      Ainda não tens jogos guardados.
      <RouterLink to="/lobby" class="font-semibold text-primary hover:underline"
        >Vai jogar!</RouterLink
      >
    </p>
    <template v-else>
      <div
        class="hidden grid-cols-[8rem_minmax(0,1fr)_9rem_4rem_6rem] gap-4 border-b px-5 py-2.5 text-xs text-muted-foreground md:grid"
      >
        <span>Data</span>
        <span>Adversário</span>
        <span>Resultado</span>
        <span class="text-right">Rating</span>
        <span />
      </div>
      <ul class="divide-y">
        <li
          v-for="g in games"
          :key="g.id"
          class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3.5 md:grid-cols-[8rem_minmax(0,1fr)_9rem_4rem_6rem]"
        >
          <div class="text-sm">
            <p class="font-semibold">{{ day(g) }}</p>
            <p class="text-muted-foreground">
              {{ time(g) }}<template v-if="g.total_moves"> · {{ g.total_moves }} lances</template>
            </p>
          </div>
          <div class="col-span-2 row-start-2 min-w-0 md:col-span-1 md:row-start-auto">
            <p class="truncate">
              <b>{{ playerName(opponent(g)) }}</b>
            </p>
            <p class="text-sm text-muted-foreground">
              {{ GAME_MODES[g.mode] ?? g.mode }} ·
              {{ (GAME_TYPES[g.type] ?? g.type).toLowerCase() }} · jogaste de {{ myColor(g) }}
            </p>
          </div>
          <div class="justify-self-end md:justify-self-start">
            <ResultStamp :kind="resultFor(g, me?.id).kind">
              {{ resultFor(g, me?.id).label }}
            </ResultStamp>
          </div>
          <p class="hidden text-right font-heading font-bold md:block" :class="ratingClass(g)">
            {{ ratingChangeFor(g, me?.id) || '–' }}
          </p>
          <div class="hidden md:block">
            <Button
              v-if="g.status !== 'Playing'"
              size="sm"
              variant="outline"
              class="w-full"
              as-child
            >
              <RouterLink :to="{ name: 'replay', params: { id: g.id } }">Rever</RouterLink>
            </Button>
          </div>
          <div class="col-span-2 flex items-center justify-between md:hidden">
            <span class="font-heading font-bold" :class="ratingClass(g)">
              {{ ratingChangeFor(g, me?.id) }}
            </span>
            <Button v-if="g.status !== 'Playing'" size="sm" variant="outline" as-child>
              <RouterLink :to="{ name: 'replay', params: { id: g.id } }">Rever</RouterLink>
            </Button>
          </div>
        </li>
      </ul>
    </template>
  </Card>

  <div v-if="lastPage > 1" class="mt-4 flex items-center justify-center gap-3 text-sm">
    <Button size="sm" variant="outline" :disabled="page <= 1 || loading" @click="load(page - 1)">
      Anterior
    </Button>
    <span class="text-muted-foreground">Página {{ page }} de {{ lastPage }}</span>
    <Button
      size="sm"
      variant="outline"
      :disabled="page >= lastPage || loading"
      @click="load(page + 1)"
    >
      Seguinte
    </Button>
  </div>
</template>
