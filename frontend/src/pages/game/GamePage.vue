<script setup>
import { computed, onMounted, onUnmounted, ref, watch, watchEffect } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import {
  ArrowLeftIcon,
  BookOpenIcon,
  CopyIcon,
  EyeIcon,
  FlagIcon,
  HandshakeIcon,
  HistoryIcon,
  PaletteIcon,
  RotateCcwIcon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
} from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import DamasBoard from '@/components/game/DamasBoard.vue'
import PlayerBar from '@/components/game/PlayerBar.vue'
import MoveHistory from '@/components/game/MoveHistory.vue'
import GameChat from '@/components/game/GameChat.vue'
import GameResult from '@/components/game/GameResult.vue'
import { useGameStore } from '@/stores/game'
import { useAuthStore } from '@/stores/auth'
import { useSocketStore } from '@/stores/socket'
import { timeLabel, MODE_LABELS, REASONS, openingLabel } from '@/lib/gameClient'
import { roundName } from '@/lib/tournaments'
import { playSound, soundOn, toggleSound } from '@/lib/sounds'
import {
  BOARD_SKINS,
  PIECE_SKINS,
  selectedBoardSkin,
  selectedPieceSkin,
  setBoardSkin,
  setPieceSkin,
} from '@/lib/skins'

const route = useRoute()
const router = useRouter()
const gameStore = useGameStore()
const authStore = useAuthStore()
const socketStore = useSocketStore()

const now = ref(Date.now())
const copied = ref(false)
const showRules = ref(false)
const showSkins = ref(false)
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

// Resultado em Peões de um jogo competitivo, do ponto de vista do jogador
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
  if (myTurn.value)
    return capturableMandatory.value ? 'A tua vez – captura obrigatória' : 'A tua vez'
  return `Vez de ${g.players[g.turn]?.name ?? colorName(g.turn)}`
})

// Separador do browser avisa quando é a nossa vez
const APP_TITLE = document.title
watchEffect(() => {
  document.title = myTurn.value ? `A tua vez · ${APP_TITLE}` : APP_TITLE
})

const playing = computed(() => game.value?.status === 'playing' && isPlayer.value)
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
  document.title = APP_TITLE
  clearInterval(ticker)
  gameStore.leaveGame()
})

// Revanche ou convite aceite: muda de jogo sem sair da página
watch(gameId, (id) => {
  if (!id) return
  gameStore.leaveGame()
  gameStore.enterGame(id)
})

// Quando o jogo acaba aqui à frente, o resultado aparece por cima do tabuleiro
// (depois de a animação do último lance acabar)
const showResult = ref(false)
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

const pieceCounts = computed(() => {
  const board = game.value?.board ?? []
  const count = { w: { men: 0, kings: 0, total: 0 }, b: { men: 0, kings: 0, total: 0 } }
  for (const p of board) {
    if (p === 'w') count.w.men++
    else if (p === 'W') count.w.kings++
    else if (p === 'b') count.b.men++
    else if (p === 'B') count.b.kings++
  }
  count.w.total = count.w.men + count.w.kings
  count.b.total = count.b.men + count.b.kings
  return count
})
</script>

<template>
  <div class="mb-4 flex flex-wrap items-center gap-3">
    <Button variant="ghost" size="sm" as-child>
      <RouterLink :to="backLink">
        <ArrowLeftIcon /> {{ game?.tournament ? 'Torneio' : 'Lobby' }}
      </RouterLink>
    </Button>
    <template v-if="game">
      <Badge :variant="game.mode === 'casual' ? 'secondary' : 'default'">
        {{ MODE_LABELS[game.mode] }}
      </Badge>
      <Badge variant="outline">{{ timeLabel(game.timeControl) }}</Badge>
      <Badge v-if="game.stakes" variant="outline">
        Inscrição {{ game.stakes.entryFee }} {{ game.stakes.currency }}
      </Badge>
      <Badge v-if="game.tournament" variant="outline">
        {{ game.tournament.name }} · {{ roundName(game.tournament.round, game.tournament.rounds) }}
      </Badge>
      <Badge v-if="game.opening" variant="outline">
        {{ openingLabel(game.opening.type, game.opening.number) }}
      </Badge>
      <Badge v-if="!isPlayer" variant="outline"><EyeIcon class="size-3" /> A assistir</Badge>
      <span class="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
        <EyeIcon class="size-3" /> {{ game.spectators }}
      </span>
      <Button
        variant="ghost"
        size="icon-sm"
        title="Personalizar tabuleiro e peças"
        @click="showSkins = true"
      >
        <PaletteIcon />
      </Button>
      <Button variant="ghost" size="icon-sm" title="Regras rápidas (FPD)" @click="showRules = true">
        <BookOpenIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        :title="soundOn ? 'Desligar o som' : 'Ligar o som'"
        @click="toggleSound"
      >
        <Volume2Icon v-if="soundOn" />
        <VolumeXIcon v-else />
      </Button>
    </template>
  </div>

  <p
    v-if="gameStore.error"
    class="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
  >
    {{ gameStore.error }}
  </p>
  <p
    v-if="gameStore.notice"
    class="mb-4 rounded-md border border-amber-400/50 bg-amber-100 px-3 py-2 text-sm text-amber-900"
  >
    {{ gameStore.notice }}
  </p>

  <div v-if="!game && !gameStore.error" class="py-20 text-center text-muted-foreground">
    A carregar jogo…
  </div>

  <div
    v-if="game"
    class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,34rem)_minmax(0,1fr)]"
  >
    <div class="space-y-3">
      <PlayerBar
        :color="topColor"
        :player="game.players[topColor]"
        :clock-ms="clockOf(topColor)"
        :is-active-turn="game.status === 'playing' && game.turn === topColor"
        :rating-change="game.ratingChange?.[topColor] ?? null"
        :pieces="pieceCounts[topColor]"
      />

      <div class="relative">
        <DamasBoard
          ref="boardRef"
          :board="game.board"
          :legal-moves="game.legalMoves"
          :last-move="game.lastMove"
          :flipped="flipped"
          :interactive="myTurn"
          @move="handleMove"
        />
        <GameResult
          v-if="showResult && game.status === 'ended'"
          :game="game"
          :my-color="isPlayer ? myColor : null"
          :stakes-text="stakesText"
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
        :pieces="pieceCounts[bottomColor]"
      />
    </div>

    <div class="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle class="text-lg" :class="myTurn ? 'text-primary' : ''">
            {{ statusText }}
          </CardTitle>
        </CardHeader>
        <CardContent class="space-y-3">
          <div v-if="game.status === 'waiting' && isPlayer && game.tournament" class="space-y-2">
            <p class="text-sm text-muted-foreground">
              O jogo começa quando o teu adversário abrir este encontro na página do torneio.
            </p>
            <Button variant="ghost" size="sm" @click="gameStore.cancelGame()">
              <XIcon /> Sair
            </Button>
          </div>

          <div v-else-if="game.status === 'waiting' && isPlayer && game.invited" class="space-y-2">
            <p class="text-sm text-muted-foreground">
              À espera que {{ game.invited.name }} aceite o convite.
            </p>
            <Button variant="ghost" size="sm" @click="gameStore.cancelGame()">
              <XIcon /> Cancelar convite
            </Button>
          </div>

          <div v-else-if="game.status === 'waiting' && isPlayer" class="space-y-2">
            <p class="text-sm text-muted-foreground">
              Partilha esta ligação com um amigo ou aguarda alguém no lobby.
            </p>
            <div class="flex gap-2">
              <Button variant="outline" size="sm" @click="copyLink">
                <CopyIcon /> {{ copied ? 'Copiado!' : 'Copiar ligação' }}
              </Button>
              <Button variant="ghost" size="sm" @click="gameStore.cancelGame()">
                <XIcon /> Cancelar jogo
              </Button>
            </div>
          </div>

          <div
            v-if="game.status === 'playing' && isPlayer && game.drawOffer === opp"
            class="flex flex-wrap items-center gap-2 rounded-md border bg-muted px-3 py-2"
          >
            <span class="text-sm">O adversário propôs empate.</span>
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

          <div v-if="game.status === 'playing' && isPlayer" class="flex flex-wrap gap-2">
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
              <HandshakeIcon /> Propor empate
            </Button>
            <Button variant="destructive" size="sm" @click="handleResign">
              <FlagIcon /> Desistir
            </Button>
          </div>

          <p v-if="stakesText" class="text-sm">{{ stakesText }}</p>
          <p v-if="tournamentText" class="text-sm">{{ tournamentText }}</p>

          <div v-if="game.status === 'ended'" class="flex flex-wrap gap-2">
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
              <RotateCcwIcon /> Revanche
            </Button>
            <Button
              v-if="game.replayId && isPlayer && authStore.isLoggedIn"
              size="sm"
              variant="outline"
              as-child
            >
              <RouterLink :to="{ name: 'replay', params: { id: game.replayId } }">
                <HistoryIcon /> Rever jogo
              </RouterLink>
            </Button>
          </div>
        </CardContent>
      </Card>

      <GameChat v-if="game.mode !== 'bot'" :can-write="canChat" :is-player="isPlayer" />

      <MoveHistory :history="game.history" />
    </div>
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
            <RouterLink to="/rules" target="_blank"> Ver regulamento completo e PDF </RouterLink>
          </Button>
        </div>
      </CardContent>
    </Card>
  </div>
  <div
    v-if="showSkins"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
    role="dialog"
    aria-modal="true"
    @click.self="showSkins = false"
  >
    <Card class="w-full max-w-md">
      <CardHeader class="flex flex-row items-center justify-between">
        <CardTitle class="text-lg">Aparência do Tabuleiro</CardTitle>
        <Button variant="ghost" size="icon-sm" @click="showSkins = false">
          <XIcon />
        </Button>
      </CardHeader>
      <CardContent class="space-y-4">
        <div class="space-y-2">
          <p class="text-sm font-medium">Tabuleiro</p>
          <div class="flex flex-wrap gap-2">
            <Button
              v-for="(skin, key) in BOARD_SKINS"
              :key="key"
              type="button"
              size="sm"
              :variant="selectedBoardSkin === key ? 'default' : 'outline'"
              @click="setBoardSkin(key)"
            >
              {{ skin.label }}
            </Button>
          </div>
        </div>

        <div class="space-y-2">
          <p class="text-sm font-medium">Peças</p>
          <div class="flex flex-wrap gap-2">
            <Button
              v-for="(skin, key) in PIECE_SKINS"
              :key="key"
              type="button"
              size="sm"
              :variant="selectedPieceSkin === key ? 'default' : 'outline'"
              @click="setPieceSkin(key)"
            >
              {{ skin.label }}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  </div>
</template>
