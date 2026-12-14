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
import { Card } from '@/components/ui/card'
import ResultStamp from '@/components/layout/ResultStamp.vue'
import LoadingState from '@/components/layout/LoadingState.vue'
import DamasBoard from '@/components/game/DamasBoard.vue'
import MoveHistory from '@/components/game/MoveHistory.vue'
import { api } from '@/lib/api'
import { END_REASONS, GAME_MODES, GAME_TYPES, playerName, resultFor } from '@/lib/history'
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
  const color = g.winner_user_id === g.player1_user_id ? 'brancas' : 'pretas'
  return `Venceu ${playerName(g.winner)} (${color})${reason ? ` por ${reason}` : ''}`
})

const status = computed(() => {
  if (ply.value === 0) return 'Posição inicial'
  const n = Math.ceil(ply.value / 2)
  const side = ply.value % 2 ? 'brancas' : 'pretas'
  return `Lance ${n} das ${side}: ${history.value[ply.value - 1]}`
})

// Resultado do meu ponto de vista (só se joguei este jogo)
const myResult = computed(() => {
  const g = game.value
  const me = authStore.user?.id
  if (!g || (g.player1_user_id !== me && g.player2_user_id !== me)) return null
  return resultFor(g, me)
})

// Jogador de cima e de baixo do tabuleiro
const sides = computed(() => {
  const white = { color: 'w', name: playerName(game.value.player1), label: 'brancas' }
  const black = { color: 'b', name: playerName(game.value.player2), label: 'pretas' }
  return flipped.value ? [white, black] : [black, white]
})

const pieceClass = (c) =>
  c === 'w'
    ? 'bg-[radial-gradient(circle_at_35%_30%,#fffdf6,#e6d8b8)] shadow-[0_1px_0_#b39d73]'
    : 'bg-[radial-gradient(circle_at_35%_30%,#4b4642,#161412)] shadow-[0_1px_0_#000]'

const controls = computed(() => [
  { title: 'Início', icon: ChevronsLeftIcon, disabled: ply.value === 0, action: () => go(0) },
  {
    title: 'Lance anterior',
    icon: ChevronLeftIcon,
    disabled: ply.value === 0,
    action: () => go(ply.value - 1),
  },
  {
    title: playing.value ? 'Pausa' : 'Reproduzir',
    icon: playing.value ? PauseIcon : PlayIcon,
    disabled: !total.value,
    action: togglePlay,
    main: true,
  },
  {
    title: 'Lance seguinte',
    icon: ChevronRightIcon,
    disabled: ply.value === total.value,
    action: () => go(ply.value + 1),
  },
  {
    title: 'Fim',
    icon: ChevronsRightIcon,
    disabled: ply.value === total.value,
    action: () => go(total.value),
  },
])

// Jogos de menos de um minuto (ex.: desistência logo no início) não aparecem com "0 min"
const duration = (seconds) => (seconds < 60 ? 'menos de 1 min' : `${Math.round(seconds / 60)} min`)

const details = computed(() => {
  const g = game.value
  const rows = []
  if (g.began_at) {
    const when = new Date(g.began_at).toLocaleString('pt-PT', {
      dateStyle: 'short',
      timeStyle: 'short',
    })
    rows.push({
      label: 'Quando',
      value: g.total_time ? `${when} · ${duration(g.total_time)}` : when,
    })
  }
  rows.push({
    label: 'Modo',
    value: `${GAME_MODES[g.mode] ?? g.mode} · ${GAME_TYPES[g.type] ?? g.type}`,
  })
  rows.push({
    label: 'Abertura',
    value: openingLabel(g.opening_type, g.custom?.opening_number) || 'Livre',
  })
  rows.push({ label: 'Resultado', value: result.value })
  return rows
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
  <div class="mb-6 flex flex-wrap items-center gap-x-5 gap-y-2">
    <RouterLink
      :to="{ name: 'history' }"
      class="flex items-center gap-1 font-semibold text-primary hover:underline"
    >
      <ArrowLeftIcon class="size-4" /> Histórico
    </RouterLink>
    <template v-if="game">
      <h1 class="text-2xl font-bold">
        {{ playerName(game.player1) }}
        <span class="font-normal text-muted-foreground">contra</span>
        {{ playerName(game.player2) }}
      </h1>
      <ResultStamp v-if="myResult" :kind="myResult.kind">{{ myResult.label }}</ResultStamp>
    </template>
  </div>

  <p
    v-if="error"
    class="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
  >
    {{ error }}
  </p>

  <LoadingState v-if="!game && !error" class="py-20">A abrir a folha do jogo…</LoadingState>

  <div
    v-if="game"
    class="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,34rem)_minmax(0,1fr)]"
  >
    <div class="mx-auto w-full max-w-xl space-y-2">
      <p class="flex items-center gap-2 text-sm">
        <span class="size-4 rounded-full" :class="pieceClass(sides[0].color)" />
        <b>{{ sides[0].name }}</b>
        <span class="ml-auto text-muted-foreground">{{ sides[0].label }}</span>
      </p>

      <DamasBoard
        :board="position.board"
        :last-move="position.move"
        :flipped="flipped"
        :interactive="false"
      />

      <p class="flex items-center gap-2 text-sm">
        <span class="size-4 rounded-full" :class="pieceClass(sides[1].color)" />
        <b>{{ sides[1].name }}</b>
        <span class="ml-auto text-muted-foreground">{{ sides[1].label }}</span>
      </p>

      <!-- Comandos do replay, numa barra de madeira escura -->
      <div
        class="mt-3 flex flex-wrap items-center gap-2 rounded-md bg-linear-to-b from-[#3b2a1d] to-[#2a1d13] p-3 shadow-[0_8px_18px_rgba(40,25,10,.3)]"
      >
        <button
          v-for="b in controls"
          :key="b.title"
          type="button"
          class="flex h-9 w-11 items-center justify-center rounded-[3px] shadow-[inset_0_-3px_0_rgba(0,0,0,.25)] disabled:opacity-40"
          :class="b.main ? 'bg-brick text-white' : 'bg-[#ece3d0] text-[#2a1d13]'"
          :title="b.title"
          :aria-label="b.title"
          :disabled="b.disabled"
          @click="b.action"
        >
          <component :is="b.icon" class="size-4" />
        </button>
        <input
          v-model.number="ply"
          type="range"
          min="0"
          :max="total"
          class="mx-2 min-w-24 flex-1 accent-gold"
          aria-label="Lance"
          @input="stop"
        />
        <span
          class="rounded-[3px] bg-[#1a1c17] px-2.5 py-1 font-mono text-sm font-bold text-[#d6f5b0] tabular-nums"
        >
          {{ ply }} / {{ total }}
        </span>
        <button
          type="button"
          class="flex h-9 w-9 items-center justify-center rounded-[3px] text-[#ece3d0] hover:bg-white/10"
          title="Virar o tabuleiro"
          aria-label="Virar o tabuleiro"
          @click="flipped = !flipped"
        >
          <RefreshCwIcon class="size-4" />
        </button>
      </div>
      <p class="text-center text-sm text-muted-foreground">
        {{ status }}
        <span class="hidden sm:inline">· setas do teclado para avançar e recuar</span>
      </p>
    </div>

    <div class="space-y-6">
      <Card class="gap-0 py-0">
        <div class="flex items-baseline justify-between border-b px-4 pt-3 pb-2.5">
          <h2 class="text-lg font-bold">O jogo</h2>
          <span class="text-xs text-muted-foreground">#{{ game.id }}</span>
        </div>
        <dl class="divide-y text-sm">
          <div
            v-for="row in details"
            :key="row.label"
            class="flex justify-between gap-4 px-4 py-2.5"
          >
            <dt class="text-muted-foreground">{{ row.label }}</dt>
            <dd class="text-right">{{ row.value }}</dd>
          </div>
        </dl>
      </Card>

      <MoveHistory :history="history" :current="ply" selectable @select="go" />
    </div>
  </div>
</template>
