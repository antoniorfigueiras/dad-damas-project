<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch, watchEffect } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { ArrowLeftIcon, BookOpenIcon, XIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import PageHeader from '@/components/layout/PageHeader.vue'
import ChessClock from '@/components/game/ChessClock.vue'
import DamasBoard from '@/components/game/DamasBoard.vue'
import PlayerBar from '@/components/game/PlayerBar.vue'
import MoveHistory from '@/components/game/MoveHistory.vue'
import GameChat from '@/components/game/GameChat.vue'
import GameResult from '@/components/game/GameResult.vue'
import LoadingState from '@/components/layout/LoadingState.vue'
import { useGameStore } from '@/stores/game'
import { useAuthStore } from '@/stores/auth'
import { useSocketStore } from '@/stores/socket'
import { timeLabel, MODE_LABELS, REASONS, openingLabel } from '@/lib/gameClient'
import { roundName } from '@/lib/tournaments'
import { playSound } from '@/lib/sounds'
import { setStatusTitle } from '@/lib/title'
import { music } from '@/lib/radio'

const route = useRoute()
const router = useRouter()
const gameStore = useGameStore()
const authStore = useAuthStore()
const socketStore = useSocketStore()

const now = ref(Date.now())
const copied = ref(false)
const showRules = ref(false)
let ticker = null

const gameId = computed(() => route.params.id)
const game = computed(() => gameStore.game)
const isPlayer = computed(() => gameStore.isPlayer)
const myColor = computed(() => gameStore.myColor)
const opp = computed(() => (myColor.value === 'w' ? 'b' : 'w'))
const flipped = computed(() => myColor.value === 'b')
// Escreve no chat quem tem nome: jogadores, contas com sessão e convidados
const canChat = computed(() => isPlayer.value || !!socketStore.currentUser || !!gameStore.guestName)
const myTurn = computed(
  () => game.value?.status === 'playing' && isPlayer.value && game.value.turn === myColor.value,
)
const capturableMandatory = computed(
  () => myTurn.value && game.value.legalMoves.some((m) => m.captured.length > 0),
)

const topColor = computed(() => (flipped.value ? 'w' : 'b'))
const bottomColor = computed(() => (flipped.value ? 'b' : 'w'))

function clockOf(color) {
  const g = game.value
  if (!g?.clocks) return null
  let ms = g.clocks[color]
  if (g.status === 'playing' && g.turn === color) {
    ms -= Math.max(0, now.value - gameStore.receivedAt)
  }
  return Math.max(0, ms)
}

const colorName = (c) => (c === 'w' ? 'Brancas' : 'Pretas')

// Resultado em Coroas de um jogo competitivo, do ponto de vista do jogador
const stakesText = computed(() => {
  const g = game.value
  if (!g?.stakes || g.status !== 'ended' || !isPlayer.value) return ''
  const { entryFee, prize, currency } = g.stakes
  if (!g.result.winner) return `Empate: a inscrição de ${entryFee} ${currency} foi devolvida.`
  if (g.result.winner === myColor.value) return `Recebeste ${prize} ${currency}.`
  return `Perdeste a inscrição de ${entryFee} ${currency}.`
})

// Jogos de torneio voltam à página do torneio; os outros ao lobby
const backLink = computed(() => {
  const t = game.value?.tournament
  return t ? { name: 'tournament', params: { id: t.id } } : { name: 'lobby' }
})

const tournamentText = computed(() => {
  const g = game.value
  if (!g?.tournament || g.status !== 'ended' || g.result.winner) return ''
  return 'Empate: no torneio o jogo repete-se com as cores trocadas (ao segundo empate passa quem jogou com as pretas).'
})

const statusText = computed(() => {
  const g = game.value
  if (!g) return ''
  if (g.status === 'waiting') return 'À espera de adversário…'
  if (g.status === 'ended') {
    const r = g.result
    const why = REASONS[r.reason] ?? r.reason
    if (!r.winner) return `Empate – ${why}`
    if (isPlayer.value) return `${r.winner === myColor.value ? 'Ganhaste' : 'Perdeste'} – ${why}`
    return `${g.players[r.winner]?.name ?? colorName(r.winner)} venceu – ${why}`
  }
  if (myTurn.value) return 'A tua vez'
  return `Vez de ${g.players[g.turn]?.name ?? colorName(g.turn)}`
})

// Placa do topo: a eliminatória nos torneios, o modo nos outros jogos
const headerTitle = computed(() => {
  const g = game.value
  if (!g) return 'Jogo'
  if (g.tournament) return roundName(g.tournament.round, g.tournament.rounds)
  return g.mode === 'bot' ? 'Contra o bot' : MODE_LABELS[g.mode]
})

const metaText = computed(() => {
  const g = game.value
  const parts = [timeLabel(g.timeControl)]
  parts.push(g.opening ? openingLabel(g.opening.type, g.opening.number) : 'abertura livre')
  if (g.stakes) parts.push(`inscrição ${g.stakes.entryFee} ${g.stakes.currency}`)
  if (g.mode !== 'bot') parts.push(`${g.spectators} a assistir`)
  if (!isPlayer.value) parts.push('estás a assistir')
  return parts.join(' · ')
})

// Adversário que saiu a meio: quanto falta para perder por abandono
const awayNotice = computed(() => {
  const g = game.value
  if (g?.status !== 'playing') return ''
  const c = ['w', 'b'].find((c) => c !== myColor.value && g.players[c]?.leaveAt)
  if (!c) return ''
  const left = g.players[c].leaveAt - g.serverTime - (now.value - gameStore.receivedAt)
  const s = Math.max(0, Math.ceil(left / 1000))
  return `${g.players[c].name} saiu do jogo. Se não voltar em ${s} s, perde por abandono.`
})

// Relógio de xadrez: o mostrador da esquerda é o do jogador de cima
const clockSides = computed(() =>
  [topColor.value, bottomColor.value].map((c) => ({
    name: game.value.players[c]?.name ?? colorName(c),
    ms: clockOf(c),
    active: game.value.status === 'playing' && game.value.turn === c,
    flagged:
      game.value.status === 'ended' &&
      game.value.result?.reason === 'timeout' &&
      game.value.result.winner !== c,
  })),
)

// Cada jogador começa com 12 peças: as que faltam ao adversário foram capturadas
function capturedBy(color) {
  const opponent = color === 'w' ? 'b' : 'w'
  const left = game.value.board.filter((p) => p && p.toLowerCase() === opponent).length
  return Math.max(0, 12 - left)
}

// Separador do browser avisa quando é a nossa vez
watchEffect(() => setStatusTitle(myTurn.value ? 'A tua vez' : ''))

const playing = computed(() => game.value?.status === 'playing' && isPlayer.value)

// Contas de teste: botões para acabar já, contra outra conta de teste ou contra o bot
const canTestFinish = computed(() => {
  const other = game.value?.players[opp.value]
  return playing.value && !!authStore.user?.tester && (other?.bot || other?.tester)
})
// A meio de um jogo nosso, a música da Telefonia fica mais baixa
watchEffect(() => (music.ducked = playing.value))
const LEAVE_WARNING =
  'O jogo ainda está a decorrer. Se saíres, o jogo continua sem ti e podes perder por tempo ou por abandono. Queres sair?'

// Sair da página a meio do jogo pede confirmação
onBeforeRouteLeave(() => !playing.value || confirm(LEAVE_WARNING))

function warnBeforeUnload(event) {
  if (playing.value) event.preventDefault()
}

onMounted(() => {
  window.addEventListener('beforeunload', warnBeforeUnload)
  ticker = setInterval(() => (now.value = Date.now()), 250)
  gameStore.enterGame(gameId.value)
})

onUnmounted(() => {
  window.removeEventListener('beforeunload', warnBeforeUnload)
  setStatusTitle('')
  music.ducked = false
  clearInterval(ticker)
  gameStore.leaveGame()
})

// Desforra ou convite aceite: muda de jogo sem sair da página
watch(gameId, (id) => {
  if (!id) return
  gameStore.leaveGame()
  gameStore.enterGame(id)
})

// Quando o jogo acaba aqui à frente, o resultado aparece por cima do tabuleiro
// (depois de a animação do último lance acabar)
const showResult = ref(false)
// A barra de ações só aparece quando tem botões
const hasActions = computed(() => {
  const status = game.value?.status
  if (status === 'ended') return !showResult.value
  return isPlayer.value && (status === 'waiting' || status === 'playing')
})
let resultTimer = null
watch(
  () => [game.value?.id, game.value?.status],
  ([id, status], [oldId, oldStatus] = []) => {
    if (id !== oldId) {
      clearTimeout(resultTimer)
      showResult.value = false
      return
    }
    // O estado volta a chegar depois de o resultado ficar gravado: só conta a passagem para terminado
    if (status === 'ended' && oldStatus === 'playing') {
      const g = game.value
      if (g.result.reason === 'timeout') playSound('flag')
      const hops = g.lastMove?.path?.length ?? 0
      resultTimer = setTimeout(
        () => {
          showResult.value = true
          if (!g.result.winner) playSound('draw')
          else if (isPlayer.value) playSound(g.result.winner === myColor.value ? 'win' : 'lose')
          else playSound('win')
        },
        hops * 330 + 500,
      )
    }
  },
)
onUnmounted(() => clearTimeout(resultTimer))

// Jogo a começar: as peças são postas no tabuleiro (quando passa de à espera/a começar
// para a decorrer, ou ao abrir um jogo que começou agora mesmo, como contra o bot)
let arrangedId = null
watch(
  () => [game.value?.id, game.value?.status],
  ([id, status], [oldId, oldStatus] = []) => {
    if (!id || status !== 'playing' || arrangedId === id) return
    const g = game.value
    const fresh =
      oldId === id ? oldStatus !== 'playing' : !!g.startedAt && g.serverTime - g.startedAt < 3000
    if (!fresh) return
    arrangedId = id
    nextTick(() => boardRef.value?.arrange())
  },
  { immediate: true },
)

// Últimos 10 s no nosso relógio: tic-tac a cada segundo
const lastSeconds = computed(() => {
  if (!playing.value || game.value.turn !== myColor.value) return null
  const ms = clockOf(myColor.value)
  return ms !== null && ms < 10000 ? Math.ceil(ms / 1000) : null
})
watch(lastSeconds, (sec, old) => {
  if (sec && sec !== old) playSound(sec % 2 ? 'tick' : 'tock')
})

const rematchBusy = ref(false)
async function handleRematch() {
  rematchBusy.value = true
  const res = await gameStore.rematch()
  rematchBusy.value = false
  if (res.ok) router.push({ name: 'game', params: { id: res.gameId } })
}

watch(
  () => gameStore.cancelledGameId,
  (id) => {
    if (id && id === gameId.value) router.push(backLink.value)
  },
)

const boardRef = ref(null)
async function handleMove({ from, path }) {
  const res = await gameStore.sendMove(from, path)
  // Lance arrastado que o servidor recusou: a peça volta ao sítio
  if (!res.ok) boardRef.value?.cancelPending()
}

async function handleResign() {
  if (confirm('Tens a certeza que queres desistir deste jogo?')) {
    await gameStore.resign()
  }
}

// Quem abre a ligação de um jogo à espera sem sessão nem nome de convidado
// vê uma janela para entrar (conta ou convidado) antes de se juntar
const guestNameInput = ref('')
const guestBusy = ref(false)
const joinPromptDismissed = ref(false)
const showJoinPrompt = computed(() => {
  const g = game.value
  return (
    !!g &&
    !joinPromptDismissed.value &&
    g.status === 'waiting' &&
    !isPlayer.value &&
    !g.tournament &&
    !authStore.isLoggedIn &&
    !gameStore.guestName
  )
})

async function joinAsGuest() {
  guestBusy.value = true
  const res = await gameStore.becomeGuest(guestNameInput.value)
  if (res?.ok !== false) {
    gameStore.leaveGame()
    await gameStore.enterGame(gameId.value)
  }
  guestBusy.value = false
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(window.location.href)
  } catch {
    prompt('Copia esta ligação:', window.location.href)
  }
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
}
</script>

<template>
  <PageHeader small :title="headerTitle">
    <template #before>
      <div class="flex items-center gap-3">
        <RouterLink
          :to="backLink"
          class="flex items-center gap-1 font-semibold text-primary hover:underline"
        >
          <ArrowLeftIcon class="size-4" />
          {{ game?.tournament ? game.tournament.name : 'Lobby' }}
        </RouterLink>
        <button
          type="button"
          class="flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"
          title="Regras rápidas (FPD)"
          @click="showRules = true"
        >
          <BookOpenIcon class="size-4" />
          Regras
        </button>
      </div>
    </template>
    <template v-if="game">{{ metaText }}</template>
  </PageHeader>

  <p
    v-if="gameStore.error"
    class="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
  >
    {{ gameStore.error }}
  </p>
  <p v-if="awayNotice" class="mb-4 rounded-md border border-gold/60 bg-gold/15 px-3 py-2 text-sm">
    {{ awayNotice }}
  </p>

  <LoadingState v-if="!game && !gameStore.error" class="py-20">A carregar o jogo…</LoadingState>

  <div
    v-if="game"
    class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,32rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,32rem)_minmax(0,1fr)_14rem]"
  >
    <div class="space-y-2 lg:row-span-2 xl:row-span-1">
      <PlayerBar
        :color="topColor"
        :player="game.players[topColor]"
        :clock-ms="clockOf(topColor)"
        :is-active-turn="game.status === 'playing' && game.turn === topColor"
        :rating-change="game.ratingChange?.[topColor] ?? null"
        :captured="capturedBy(topColor)"
        :flagged="clockSides[0].flagged"
      />

      <div class="relative">
        <DamasBoard
          ref="boardRef"
          :board="game.board"
          :legal-moves="game.legalMoves"
          :last-move="game.lastMove"
          :flipped="flipped"
          :interactive="myTurn"
          :clock="!!game.clocks"
          @move="handleMove"
        />
        <GameResult
          v-if="showResult && game.status === 'ended'"
          :game="game"
          :my-color="isPlayer ? myColor : null"
          :can-rematch="isPlayer && !game.tournament"
          :rematch-busy="rematchBusy"
          :back-link="backLink"
          @close="showResult = false"
          @rematch="handleRematch"
        />
      </div>

      <PlayerBar
        :color="bottomColor"
        :player="game.players[bottomColor]"
        :clock-ms="clockOf(bottomColor)"
        :is-active-turn="game.status === 'playing' && game.turn === bottomColor"
        :is-me="isPlayer && bottomColor === myColor"
        :rating-change="game.ratingChange?.[bottomColor] ?? null"
        :captured="capturedBy(bottomColor)"
        :flagged="clockSides[1].flagged"
      />
    </div>

    <div class="space-y-5">
      <ChessClock
        v-if="game.clocks"
        class="hidden lg:block"
        :sides="clockSides"
        :increment-ms="game.timeControl?.increment ?? 0"
      />

      <!-- Estado do jogo e, por baixo, todas as ações numa barra -->
      <section class="papel">
        <div class="space-y-3 p-4">
          <div>
            <h2 class="text-2xl font-bold" :class="myTurn ? 'text-primary' : ''">
              {{ statusText }}
            </h2>
            <p v-if="game.status === 'playing'" class="text-sm text-muted-foreground">
              Lance {{ game.moveNumber }} ·
              {{ isPlayer ? `jogas com as ${colorName(myColor).toLowerCase()}` : 'a assistir' }}
            </p>
            <p v-if="capturableMandatory" class="mt-1 text-sm font-semibold text-brick">
              Captura obrigatória
            </p>
          </div>

          <p
            v-if="game.status === 'waiting' && isPlayer && game.tournament"
            class="text-sm text-muted-foreground"
          >
            O jogo começa quando o teu adversário abrir este encontro na página do torneio.
          </p>
          <p
            v-else-if="game.status === 'waiting' && isPlayer && game.invited"
            class="text-sm text-muted-foreground"
          >
            À espera que {{ game.invited.name }} aceite o convite.
          </p>
          <p
            v-else-if="game.status === 'waiting' && isPlayer"
            class="text-sm text-muted-foreground"
          >
            Partilha esta ligação com um amigo ou aguarda alguém no lobby.
          </p>

          <div
            v-if="game.status === 'playing' && isPlayer && game.drawOffer === opp"
            class="flex flex-wrap items-center gap-2 rounded-md border border-gold/60 bg-gold/15 px-3 py-2"
          >
            <span class="mr-auto text-sm font-semibold">O adversário propôs empate.</span>
            <Button size="sm" @click="gameStore.answerDraw(true)">Aceitar</Button>
            <Button size="sm" variant="outline" @click="gameStore.answerDraw(false)"
              >Recusar</Button
            >
          </div>
          <p
            v-if="game.status === 'playing' && isPlayer && game.drawOffer === myColor"
            class="text-sm text-muted-foreground"
          >
            Proposta de empate enviada – à espera de resposta.
          </p>

          <p v-if="stakesText" class="text-sm">{{ stakesText }}</p>
          <p v-if="tournamentText" class="text-sm">{{ tournamentText }}</p>
        </div>

        <div
          v-if="hasActions"
          class="mx-1.5 mb-1.5 flex flex-wrap items-center gap-2 border-t-[3px] border-double border-[#c9b995] px-2.5 py-2"
        >
          <template v-if="game.status === 'waiting' && isPlayer">
            <Button v-if="!game.tournament && !game.invited" size="sm" @click="copyLink">
              {{ copied ? 'Copiado!' : 'Copiar ligação' }}
            </Button>
            <button
              type="button"
              class="text-sm text-primary underline decoration-dotted underline-offset-4 hover:decoration-solid"
              @click="gameStore.cancelGame()"
            >
              {{ game.tournament ? 'sair' : game.invited ? 'cancelar convite' : 'cancelar jogo' }}
            </button>
          </template>

          <template v-else-if="game.status === 'playing' && isPlayer">
            <Button
              variant="outline"
              size="sm"
              :disabled="!game.canOfferDraw || !!game.drawOffer"
              :title="
                game.canOfferDraw
                  ? ''
                  : 'Apenas com 8 ou menos peças e pelo menos uma dama de cada lado'
              "
              @click="gameStore.offerDraw()"
            >
              <span class="font-hand text-[17px] leading-none" aria-hidden="true">½</span>
              Propor empate
            </Button>
            <Button variant="destructive" size="sm" @click="handleResign">
              <!-- bandeira branca -->
              <svg
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M3.5 14.5V1.8" />
                <path
                  d="M3.5 2.4c2-.9 3.4.6 5.3-.1 1.4-.5 2.4-.3 3.6.2v6.1c-1.2-.5-2.2-.7-3.6-.2-1.9.7-3.3-.8-5.3.1z"
                  fill="#fff"
                />
              </svg>
              Desistir
            </Button>
          </template>

          <template v-else-if="game.status === 'ended' && !showResult">
            <Button size="sm" as-child>
              <RouterLink :to="backLink">
                {{ game.tournament ? 'Voltar ao torneio' : 'Voltar ao lobby' }}
              </RouterLink>
            </Button>
            <Button
              v-if="isPlayer && !game.tournament"
              size="sm"
              variant="outline"
              :disabled="rematchBusy"
              @click="handleRematch"
            >
              <!-- as duas peças trocam de lugar (a desforra troca as cores) -->
              <svg viewBox="0 0 22 16" style="width: 22px; height: 16px" aria-hidden="true">
                <path
                  d="M6.5 4.2C8.4 1.6 13.6 1.6 15.5 4.2M15.9 1.9l-.3 2.5-2.4-.6"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
                <circle cx="6" cy="10.5" r="4" fill="#fbf3e0" stroke="#3a3128" stroke-width="1.1" />
                <circle cx="6" cy="10.5" r="2.3" fill="none" stroke="#c9b995" stroke-width=".8" />
                <circle cx="16" cy="10.5" r="4" fill="#2b231c" />
                <circle cx="16" cy="10.5" r="2.3" fill="none" stroke="#5a4a3c" stroke-width=".8" />
              </svg>
              Desforra
            </Button>
            <RouterLink
              v-if="game.replayId && isPlayer && authStore.isLoggedIn"
              :to="{ name: 'replay', params: { id: game.replayId } }"
              class="text-sm text-primary underline decoration-dotted underline-offset-4 hover:decoration-solid"
            >
              Rever jogo
            </RouterLink>
          </template>
        </div>

        <!-- Só nas contas de teste: acabar o jogo já, para experimentar os resultados -->
        <details v-if="canTestFinish" class="border-t px-4 py-2 text-sm">
          <summary class="cursor-pointer text-muted-foreground">Conta de teste</summary>
          <div class="mt-2 flex flex-wrap gap-2">
            <Button size="xs" variant="outline" @click="gameStore.testFinish('win')">Ganhar</Button>
            <Button size="xs" variant="outline" @click="gameStore.testFinish('loss')"
              >Perder</Button
            >
            <Button size="xs" variant="outline" @click="gameStore.testFinish('draw')"
              >Empatar</Button
            >
          </div>
        </details>
      </section>

      <GameChat
        v-if="game.mode !== 'bot' && game.status !== 'waiting'"
        :can-write="canChat"
        :is-player="isPlayer"
      />
    </div>

    <MoveHistory :history="game.history" class="lg:col-start-2 xl:col-start-3 xl:row-start-1" />
  </div>
  <div
    v-if="showJoinPrompt"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    role="dialog"
    aria-modal="true"
  >
    <Card class="w-full max-w-sm">
      <CardHeader>
        <CardTitle class="text-lg">Entrar no jogo</CardTitle>
      </CardHeader>
      <CardContent class="space-y-4">
        <p class="text-sm text-muted-foreground">
          {{ game.players.w?.name ?? game.players.b?.name ?? 'Alguém' }} convidou-te para um jogo.
          Inicia sessão ou entra como convidado para jogar.
        </p>
        <Button class="w-full" as-child>
          <RouterLink :to="{ name: 'login', query: { redirect: route.fullPath } }">
            Iniciar sessão
          </RouterLink>
        </Button>
        <template v-if="!game.invited && game.mode === 'casual'">
          <div class="flex items-center gap-2 text-xs text-muted-foreground">
            <span class="h-px flex-1 bg-border" /> ou <span class="h-px flex-1 bg-border" />
          </div>
          <form class="flex gap-2" @submit.prevent="joinAsGuest">
            <Input v-model="guestNameInput" placeholder="Nome de convidado" maxlength="20" />
            <Button type="submit" variant="outline" :disabled="guestBusy">Convidado</Button>
          </form>
        </template>
        <Button variant="ghost" size="sm" class="w-full" @click="joinPromptDismissed = true">
          Só assistir
        </Button>
      </CardContent>
    </Card>
  </div>
  <div
    v-if="showRules"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    role="dialog"
    aria-modal="true"
    @click.self="showRules = false"
  >
    <Card class="w-full max-w-md">
      <CardHeader class="flex flex-row items-center justify-between">
        <CardTitle class="text-lg">Regras Rápidas (FPD)</CardTitle>
        <Button variant="ghost" size="icon-sm" @click="showRules = false">
          <XIcon />
        </Button>
      </CardHeader>
      <CardContent class="space-y-2 text-sm">
        <p>• <strong>Peão:</strong> avança 1 casa em diagonal; nunca recua.</p>
        <p>
          • <strong>Dama:</strong> percorre qualquer número de casas livres em diagonal (frente e
          trás).
        </p>
        <p>
          • <strong>Captura obrigatória:</strong> vence a sequência que capturar
          <strong>mais peças</strong> (Lei da Quantidade) e, em empate, a que capturar
          <strong>mais Damas</strong> (Lei da Qualidade).
        </p>
        <p>• <strong>Coroação:</strong> termina a jogada ao chegar à última linha.</p>
        <p>
          • <strong>Empate (20 lances):</strong> com ≤ 4 peças de cada lado (e ≥ 1 Dama cada), 20
          lances sem captura nem movimento de peão.
        </p>
        <div class="pt-2">
          <Button variant="outline" size="sm" class="w-full" as-child>
            <RouterLink to="/rules" target="_blank">Ver regulamento completo e PDF</RouterLink>
          </Button>
        </div>
      </CardContent>
    </Card>
  </div>
</template>
