<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import {
  ArrowLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  PauseIcon,
  PlayIcon,
  RefreshCwIcon,
} from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import DamasBoard from '@/components/game/DamasBoard.vue'
import MoveHistory from '@/components/game/MoveHistory.vue'
import { api } from '@/lib/api'
import { END_REASONS, GAME_MODES, GAME_TYPES, playerName } from '@/lib/history'
import { replayPositions } from '@/lib/replay'
import { openingLabel } from '@/lib/gameClient'
import { useAuthStore } from '@/stores/auth'

const AUTOPLAY_MS = 900

const route = useRoute()
const authStore = useAuthStore()

const game = ref(null)
const error = ref('')
const ply = ref(0) // 0 = posição inicial
const playing = ref(false)
const flipped = ref(false)
let timer = null

const history = computed(() => game.value?.moves_notation ?? [])
const positions = computed(() => replayPositions(history.value))
const position = computed(() => positions.value[ply.value])
const total = computed(() => history.value.length)

const result = computed(() => {
  const g = game.value
  if (!g) return ''
  if (g.status === 'Interrupted') return 'Jogo interrompido (o servidor reiniciou)'
  const reason = END_REASONS[g.end_reason] ?? g.end_reason
  if (g.is_draw) return `Empate${reason ? ` por ${reason}` : ''}`
  const color = g.winner_user_id === g.player1_user_id ? 'Brancas' : 'Pretas'
  return `Venceu ${playerName(g.winner)} (${color})${reason ? ` por ${reason}` : ''}`
})

const status = computed(() => {
  if (ply.value === 0) return 'Posição inicial'
  const n = Math.ceil(ply.value / 2)
  const side = ply.value % 2 ? 'Brancas' : 'Pretas'
  return `Lance ${n} das ${side}: ${history.value[ply.value - 1]}`
})

function go(n) {
  ply.value = Math.max(0, Math.min(total.value, n))
  if (ply.value === total.value) stop()
}

function stop() {
  playing.value = false
  clearInterval(timer)
}

function togglePlay() {
  if (playing.value) return stop()
  if (ply.value === total.value) ply.value = 0
  playing.value = true
  timer = setInterval(() => go(ply.value + 1), AUTOPLAY_MS)
}

function onKey(e) {
  if (e.key === 'ArrowLeft') go(ply.value - 1)
  else if (e.key === 'ArrowRight') go(ply.value + 1)
}

onMounted(async () => {
  window.addEventListener('keydown', onKey)
  try {
    const response = await api.get(`/games/${route.params.id}`)
    game.value = response.data
    // Quem jogou de pretas vê o tabuleiro do seu lado
    flipped.value = game.value.player2_user_id === authStore.user?.id
  } catch (e) {
    error.value =
      e.response?.status === 404
        ? 'Jogo não encontrado.'
        : (e.response?.data?.message ?? 'Não foi possível carregar o jogo.')
  }
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKey)
  stop()
})
</script>

<template>
  <div class="mb-4">
    <Button variant="ghost" size="sm" as-child>
      <RouterLink :to="{ name: 'history' }"><ArrowLeftIcon /> Histórico</RouterLink>
    </Button>
  </div>

  <p
    v-if="error"
    class="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
  >
    {{ error }}
  </p>

  <div v-if="game" class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
    <div class="mx-auto w-full max-w-xl space-y-3">
      <p class="text-sm font-medium">
        <span class="mr-1 inline-block size-3 rounded-full border bg-stone-900 align-middle" />
        {{ playerName(game.player2) }}
        <span class="text-muted-foreground">· Pretas</span>
      </p>

      <DamasBoard
        :board="position.board"
        :last-move="position.move"
        :flipped="flipped"
        :interactive="false"
      />

      <p class="text-sm font-medium">
        <span class="mr-1 inline-block size-3 rounded-full border bg-stone-50 align-middle" />
        {{ playerName(game.player1) }}
        <span class="text-muted-foreground">· Brancas</span>
      </p>

      <div class="flex flex-wrap items-center justify-center gap-2">
        <Button size="icon" variant="outline" title="Início" :disabled="ply === 0" @click="go(0)">
          <ChevronsLeftIcon />
        </Button>
        <Button
          size="icon"
          variant="outline"
          title="Lance anterior"
          :disabled="ply === 0"
          @click="go(ply - 1)"
        >
          <ChevronLeftIcon />
        </Button>
        <Button
          size="icon"
          :title="playing ? 'Pausa' : 'Reproduzir'"
          :disabled="!total"
          @click="togglePlay"
        >
          <PauseIcon v-if="playing" />
          <PlayIcon v-else />
        </Button>
        <Button
          size="icon"
          variant="outline"
          title="Lance seguinte"
          :disabled="ply === total"
          @click="go(ply + 1)"
        >
          <ChevronRightIcon />
        </Button>
        <Button
          size="icon"
          variant="outline"
          title="Fim"
          :disabled="ply === total"
          @click="go(total)"
        >
          <ChevronsRightIcon />
        </Button>
        <Button size="icon" variant="ghost" title="Virar o tabuleiro" @click="flipped = !flipped">
          <RefreshCwIcon />
        </Button>
      </div>
      <p class="text-center text-sm text-muted-foreground">
        {{ status }} · {{ ply }}/{{ total }}
        <span class="hidden sm:inline">(setas do teclado para avançar e recuar)</span>
      </p>
    </div>

    <div class="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle class="text-base">Jogo #{{ game.id }}</CardTitle>
        </CardHeader>
        <CardContent class="space-y-1 text-sm">
          <p class="font-medium">{{ result }}</p>
          <p class="text-muted-foreground">
            {{ GAME_MODES[game.mode] ?? game.mode }} · {{ GAME_TYPES[game.type] ?? game.type }}
          </p>
          <p v-if="openingLabel(game.opening_type)" class="text-muted-foreground">
            {{ openingLabel(game.opening_type, game.custom?.opening_number) }}
          </p>
          <p v-if="game.began_at" class="text-muted-foreground">
            {{ new Date(game.began_at).toLocaleString('pt-PT') }}
          </p>
          <p v-if="game.total_time" class="text-muted-foreground">
            Duração: {{ Math.round(game.total_time / 60) }} min
          </p>
        </CardContent>
      </Card>

      <MoveHistory :history="history" :current="ply" selectable @select="go" />
    </div>
  </div>
</template>
