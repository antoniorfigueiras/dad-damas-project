<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowLeftIcon } from '@lucide/vue'
import { Card } from '@/components/ui/card'
import ResultStamp from '@/components/layout/ResultStamp.vue'
import LoadingState from '@/components/layout/LoadingState.vue'
import DamasBoard from '@/components/game/DamasBoard.vue'
import PlayerBar from '@/components/game/PlayerBar.vue'
import MoveHistory from '@/components/game/MoveHistory.vue'
import { api } from '@/lib/api'
import { END_REASONS, GAME_MODES, GAME_TYPES, playerName, resultFor } from '@/lib/history'
import { replayPositions } from '@/lib/replay'
import { openingLabel } from '@/lib/gameClient'
import { pieceSvg } from '@/lib/shop'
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

// Marcador como nas folhas de jogo: brancas primeiro
const score = computed(() => {
  const g = game.value
  if (g.status === 'Interrupted' || g.status === 'Playing') return '–'
  if (g.is_draw) return '½ – ½'
  return g.winner_user_id === g.player1_user_id ? '1 – 0' : '0 – 1'
})

// Como acabou, por baixo do marcador
const reason = computed(() => {
  const g = game.value
  if (g.status === 'Interrupted') return 'Interrompido (o servidor reiniciou)'
  if (g.status === 'Playing') return 'A decorrer'
  const text = END_REASONS[g.end_reason] ?? g.end_reason ?? ''
  return text.charAt(0).toUpperCase() + text.slice(1)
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

// Peças de uma cor ainda no tabuleiro, no lance mostrado
const onBoard = (c) => position.value.board.filter((p) => p?.toLowerCase() === c).length

// Jogador de cima e de baixo, na plaquinha do jogo (no replay ninguém está "ausente")
const sides = computed(() => {
  const side = (color, user) => ({
    color,
    player: { ...user, name: playerName(user), connected: true },
    isMe: !!user && user.id === authStore.user?.id,
    captured: 12 - onBoard(color === 'w' ? 'b' : 'w'),
  })
  const white = side('w', game.value.player1)
  const black = side('b', game.value.player2)
  return flipped.value ? [white, black] : [black, white]
})

const piece = (c) => pieceSvg(authStore.user?.custom?.pieces ?? 'classicas', c)

// Setas desenhadas à mão (início, anterior, seguinte, fim)
const ARROWS = {
  first: 'M10.5 4.2 5.2 10.1l5.6 5.7M15.6 4.4l-5.1 5.8 5.4 5.5',
  prev: 'M12.6 4.3 7 10.1l5.8 5.6',
  next: 'M7.4 4.3 13 10.2l-5.7 5.5',
  last: 'M4.4 4.4l5.2 5.8-5.4 5.5M9.5 4.2l5.3 5.9-5.6 5.7',
}

const before = computed(() => [
  { title: 'Início', path: ARROWS.first, disabled: ply.value === 0, action: () => go(0) },
  {
    title: 'Lance anterior',
    path: ARROWS.prev,
    disabled: ply.value === 0,
    action: () => go(ply.value - 1),
  },
])
const after = computed(() => [
  {
    title: 'Lance seguinte',
    path: ARROWS.next,
    disabled: ply.value === total.value,
    action: () => go(ply.value + 1),
  },
  {
    title: 'Fim',
    path: ARROWS.last,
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
      <ResultStamp v-if="myResult" filled :kind="myResult.kind">{{ myResult.label }}</ResultStamp>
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
      <PlayerBar v-bind="sides[0]" />

      <DamasBoard
        :board="position.board"
        :last-move="position.move"
        :flipped="flipped"
        :interactive="false"
      />

      <PlayerBar v-bind="sides[1]" />

      <!-- Comandos do replay: uma tira de papel, como a folha de jogo -->
      <div class="papel mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 px-3.5 py-2.5">
        <button
          v-for="b in before"
          :key="b.title"
          type="button"
          class="seta"
          :title="b.title"
          :aria-label="b.title"
          :disabled="b.disabled"
          @click="b.action"
        >
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="size-5"
            aria-hidden="true"
          >
            <path :d="b.path" />
          </svg>
        </button>
        <button
          type="button"
          class="tocar"
          :title="playing ? 'Pausa' : 'Reproduzir'"
          :aria-label="playing ? 'Pausa' : 'Reproduzir'"
          :disabled="!total"
          @click="togglePlay"
        >
          <svg viewBox="0 0 16 16" class="size-3.5" aria-hidden="true">
            <path v-if="playing" d="M4 3h3v10H4zM9 3h3v10H9z" fill="currentColor" />
            <path v-else d="M4.5 2.5v11l9-5.5z" fill="currentColor" />
          </svg>
        </button>
        <button
          v-for="b in after"
          :key="b.title"
          type="button"
          class="seta"
          :title="b.title"
          :aria-label="b.title"
          :disabled="b.disabled"
          @click="b.action"
        >
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="size-5"
            aria-hidden="true"
          >
            <path :d="b.path" />
          </svg>
        </button>
        <!-- Linha a tinta com um risco por lance; a peça mostra onde estamos -->
        <input
          v-model.number="ply"
          type="range"
          min="0"
          :max="total"
          class="lances"
          :style="{ '--n': Math.max(total, 1) }"
          aria-label="Lance"
          @input="stop"
        />
        <span class="font-hand text-lg whitespace-nowrap text-primary tabular-nums">
          <b>{{ ply }}</b> / {{ total }}
        </span>
      </div>
      <p class="mt-1 flex justify-between gap-3 text-sm text-muted-foreground">
        <span>
          {{ status }}
          <span class="hidden sm:inline">· setas do teclado para avançar e recuar</span>
        </span>
        <button
          type="button"
          class="shrink-0 underline decoration-dotted underline-offset-4 hover:text-foreground"
          @click="flipped = !flipped"
        >
          virar o tabuleiro
        </button>
      </p>
    </div>

    <div class="space-y-6">
      <Card class="gap-0 py-0">
        <div class="ficha-titulo flex items-baseline justify-between">
          <h2>O jogo</h2>
          <span class="text-xs text-muted-foreground">#{{ game.id }}</span>
        </div>

        <!-- Marcador: quem jogou com cada cor e o resultado escrito à mão -->
        <div
          class="mx-4 mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 font-heading text-sm font-semibold"
        >
          <span class="flex min-w-0 items-center gap-1.5">
            <span class="size-4 shrink-0" aria-hidden="true" v-html="piece('w')" />
            <span class="truncate">{{ playerName(game.player1) }}</span>
          </span>
          <span class="font-hand text-[1.7rem] leading-none font-bold text-primary">
            {{ score }}
          </span>
          <span class="flex min-w-0 items-center justify-end gap-1.5">
            <span class="truncate">{{ playerName(game.player2) }}</span>
            <span class="size-4 shrink-0" aria-hidden="true" v-html="piece('b')" />
          </span>
        </div>
        <p
          class="mx-4 border-b border-dashed border-[#d3c6ab] pt-1 pb-2.5 text-center text-sm text-muted-foreground"
        >
          {{ reason }}
        </p>

        <!-- O resto da ficha -->
        <dl class="mx-4 mb-2 text-sm">
          <div
            v-for="row in details"
            :key="row.label"
            class="flex items-baseline justify-between gap-4 border-b border-[#e4dac6] py-2 last:border-b-0"
          >
            <dt class="rotulo">{{ row.label }}</dt>
            <dd class="text-right">{{ row.value }}</dd>
          </div>
        </dl>
      </Card>

      <MoveHistory :history="history" :current="ply" selectable @select="go" />
    </div>
  </div>
</template>

<style scoped>
.seta {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  color: var(--primary);
}
.seta:hover:not(:disabled) {
  background: url('../../assets/identidade/circulo.svg') center / 100% 100% no-repeat;
}
.seta:disabled {
  opacity: 0.35;
}
/* Reproduzir: redondo, como um carimbo */
.tocar {
  display: grid;
  width: 40px;
  height: 40px;
  margin: 0 4px;
  place-items: center;
  border-radius: 50%;
  background: var(--brick);
  color: #fff;
  outline: 1.5px solid rgb(255 255 255 / 0.7);
  outline-offset: -5px;
  box-shadow: 0 2px 0 #8a2f1e;
}
.tocar:active {
  translate: 0 1px;
  box-shadow: 0 1px 0 #8a2f1e;
}
.tocar:disabled {
  opacity: 0.4;
}
.lances {
  min-width: 8rem;
  height: 22px;
  flex: 1;
  margin: 0 6px;
  appearance: none;
  background: transparent;
}
.lances::-webkit-slider-runnable-track {
  height: 9px;
  background:
    linear-gradient(#9c8a64, #9c8a64) 0 0 / 100% 1.5px no-repeat,
    repeating-linear-gradient(90deg, #b9a77f 0 1px, transparent 1px calc(100% / var(--n))) 0 4px /
      100% 5px no-repeat;
}
.lances::-moz-range-track {
  height: 9px;
  background:
    linear-gradient(#9c8a64, #9c8a64) 0 0 / 100% 1.5px no-repeat,
    repeating-linear-gradient(90deg, #b9a77f 0 1px, transparent 1px calc(100% / var(--n))) 0 4px /
      100% 5px no-repeat;
}
.lances::-webkit-slider-thumb {
  width: 18px;
  height: 18px;
  margin-top: -8px;
  appearance: none;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #5a4a3c, #1d1611 70%);
  box-shadow:
    0 0 0 2px #fbf3e0,
    0 0 0 3px #1d1611,
    0 2px 3px rgb(0 0 0 / 0.35);
  cursor: grab;
}
.lances::-moz-range-thumb {
  width: 18px;
  height: 18px;
  border: 0;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #5a4a3c, #1d1611 70%);
  box-shadow:
    0 0 0 2px #fbf3e0,
    0 0 0 3px #1d1611,
    0 2px 3px rgb(0 0 0 / 0.35);
  cursor: grab;
}
.lances:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 4px;
}
</style>
