<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import ChoiceGroup from '@/components/layout/ChoiceGroup.vue'
import CoinIcon from '@/components/layout/CoinIcon.vue'
import EmptyState from '@/components/layout/EmptyState.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import MiniBoard from '@/components/game/MiniBoard.vue'
import BotFace from '@/components/game/BotFace.vue'
import { initialBoard } from '@/lib/replay'
import { useAuthStore } from '@/stores/auth'
import { useSocketStore } from '@/stores/socket'
import { useGameStore } from '@/stores/game'
import { useSettingsStore } from '@/stores/settings'
import { TIME_CONTROLS, timeLabel, MODE_LABELS, openingLabel } from '@/lib/gameClient'

const router = useRouter()
const authStore = useAuthStore()
const socketStore = useSocketStore()
const gameStore = useGameStore()
const settingsStore = useSettingsStore()

const busy = ref(false)
const loggedUser = computed(() => socketStore.currentUser)
const myName = computed(() => loggedUser.value?.name ?? gameStore.guestName)
const guestInput = ref(gameStore.guestName ?? '')

const mode = ref('casual')
const color = ref('random')
const timeIndex = ref(1)
const isPublic = ref(true)
const botLevel = ref(2)
const opening = ref('free')

const settings = computed(() => settingsStore.settings)
const profile = computed(() => (authStore.isLoggedIn ? authStore.user : null))
const cannotPayRanked = computed(
  () =>
    mode.value === 'ranked' &&
    settings.value &&
    profile.value &&
    profile.value.coins_balance < settings.value.ranked_entry_fee,
)

// Jogos competitivos têm sempre relógio
watch(mode, (m) => {
  if (m === 'ranked' && !TIME_CONTROLS[timeIndex.value].value) timeIndex.value = 1
})

// Telemóvel: se ao entrar já há alguém à espera, as mesas livres vêm antes do formulário.
// Fica decidido ao entrar, para o formulário não saltar quando alguém abre uma mesa
const tablesFirst = ref(false)

onMounted(() => {
  gameStore.joinLobby().then(() => (tablesFirst.value = gameStore.waitingGames.length > 0))
  settingsStore.load().catch(() => {})
  // Saldo e rating atualizados (podem ter mudado no último jogo)
  if (authStore.isLoggedIn) authStore.fetchUser().catch(() => {})
})

onUnmounted(() => {
  gameStore.leaveLobby()
})

async function playAsGuest() {
  await gameStore.becomeGuest(guestInput.value)
}

async function createGame() {
  busy.value = true
  const res = await gameStore.createGame({
    mode: mode.value,
    color: color.value,
    isPublic: isPublic.value,
    botLevel: Number(botLevel.value),
    timeControl: TIME_CONTROLS[timeIndex.value].value,
    opening: mode.value === 'ranked' ? 'free' : opening.value,
  })
  busy.value = false
  if (res.ok) router.push({ name: 'game', params: { id: res.gameId } })
}

function openGame(id) {
  router.push({ name: 'game', params: { id } })
}

const playerName = (p) => (p ? p.name : '…')

const modeOptions = computed(() => [
  { value: 'casual', label: 'Casual' },
  {
    value: 'ranked',
    label: 'Competitivo',
    disabled: !loggedUser.value,
    title: loggedUser.value ? '' : 'Inicia sessão para jogar a Coroas',
  },
  { value: 'bot', label: 'Bot' },
])
const COLORS = [
  { value: 'w', label: 'Brancas', piece: 'w' },
  { value: 'random', label: 'Ao acaso', piece: 'half' },
  { value: 'b', label: 'Pretas', piece: 'b' },
]
const openingOptions = [
  { value: 'free', label: 'Livre' },
  { value: '2-move', label: '2 lances' },
  { value: '3-move', label: '3 lances' },
]
// Os bots do café (os nomes vêm do servidor de jogo)
const BOTS = [
  { name: 'Zé Aprendiz', level: 'Principiante' },
  { name: 'D. Rosa', level: 'Fácil' },
  { name: 'Sr. Fonseca', level: 'Médio' },
  { name: 'Mestre Albano', level: 'Difícil' },
]
const levelOptions = BOTS.map((_, i) => ({ value: i + 1, label: String(i + 1) }))
const timeOptions = computed(() =>
  TIME_CONTROLS.map((tc, i) => ({
    value: i,
    label: tc.value ? timeLabel(tc.value).replace(/ /g, '') : 'Sem relógio',
    disabled: mode.value === 'ranked' && !tc.value,
  })),
)

// Mesa à espera: a cor livre é a contrária da de quem está sentado
const freeSeat = (g) => (g.players.w ? 'pretas' : 'brancas')
const seated = (g) => g.players.w ?? g.players.b
const seatedColor = (g) => (g.players.w ? 'w' : 'b')
const tableMeta = (g) =>
  [
    MODE_LABELS[g.mode],
    timeLabel(g.timeControl),
    g.stakes ? `${g.stakes.entryFee} ${g.stakes.currency}` : '',
    g.opening ? openingLabel(g.opening.type, g.opening.number) : '',
  ]
    .filter(Boolean)
    .join(' · ')

const START = initialBoard()
const pieceClass = (c) =>
  c === 'w'
    ? 'bg-[radial-gradient(circle_at_35%_30%,#fffdf6,#e6d8b8)] shadow-[0_1px_0_#b39d73]'
    : c === 'b'
      ? 'bg-[radial-gradient(circle_at_35%_30%,#4b4642,#161412)] shadow-[0_1px_0_#000]'
      : 'bg-[linear-gradient(90deg,#f3ead6_50%,#2b2723_50%)] shadow-[0_1px_0_#8a7a5a]'
</script>

<template>
  <PageHeader title="Sala de jogo" subtitle="Damas portuguesas" />

  <p
    v-if="socketStore.connectionLost"
    class="mb-4 rounded-md border border-brick/40 bg-brick/10 px-3 py-2 text-sm text-brick"
  >
    Sem ligação ao servidor de jogo. A tentar outra vez…
  </p>
  <p
    v-else-if="gameStore.error"
    class="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
  >
    {{ gameStore.error }}
  </p>

  <!-- No telemóvel é uma coluna só (tablesFirst põe as mesas livres antes do formulário) -->
  <div
    class="flex flex-col gap-8 md:grid md:grid-cols-[19rem_minmax(0,1fr)] md:items-start md:gap-6"
  >
    <!-- Abrir mesa (ou escolher um nome de convidado) -->
    <Card class="gap-0 overflow-hidden py-0">
      <div class="azulejos h-14 border-b-[3px] border-primary" />
      <div v-if="!myName" class="space-y-3 p-4">
        <h2 class="text-xl font-bold">Quem és?</h2>
        <p class="text-sm text-muted-foreground">
          <RouterLink to="/login" class="font-semibold text-primary hover:underline"
            >Inicia sessão</RouterLink
          >
          para jogos competitivos, ou joga em modo casual como convidado.
        </p>
        <form class="flex gap-2" @submit.prevent="playAsGuest">
          <Input v-model="guestInput" placeholder="Nome de convidado" maxlength="20" />
          <Button type="submit">Entrar</Button>
        </form>
      </div>

      <form v-else class="space-y-4 p-4" @submit.prevent="createGame">
        <div>
          <h2 class="flex items-center gap-2 text-xl font-bold">
            Abrir mesa
            <Badge v-if="!loggedUser" variant="secondary">Convidado</Badge>
          </h2>
          <!-- O convidado não tem o nome na barra de cima -->
          <p v-if="!loggedUser" class="text-sm text-muted-foreground">{{ myName }}</p>
        </div>

        <div class="space-y-1.5">
          <p class="text-[13px] font-semibold text-ink-soft">Modo</p>
          <ChoiceGroup v-model="mode" :options="modeOptions" label="Modo" />
          <p
            v-if="mode === 'ranked' && settings"
            class="flex gap-2 rounded-md bg-gold/15 px-3 py-2 text-sm text-ink-soft"
          >
            <CoinIcon class="mt-0.5" />
            <span>
              Inscrição de {{ settings.ranked_entry_fee }} {{ settings.currency }}. Quem ganha leva
              {{ settings.ranked_prize }}; no empate a inscrição é devolvida. Conta para o rating.
            </span>
          </p>
          <p v-if="cannotPayRanked" class="text-sm text-destructive">
            Saldo insuficiente.
            <RouterLink to="/wallet" class="font-semibold underline"
              >Comprar {{ settings.currency }}</RouterLink
            >
          </p>
        </div>

        <div class="space-y-1.5">
          <p class="text-[13px] font-semibold text-ink-soft">Jogar com</p>
          <div role="radiogroup" aria-label="Jogar com" class="grid grid-cols-3 gap-2">
            <button
              v-for="c in COLORS"
              :key="c.value"
              type="button"
              role="radio"
              :aria-checked="color === c.value"
              class="flex flex-col items-center gap-1.5 rounded-md border bg-white px-1 py-2.5 text-sm transition-colors"
              :class="
                color === c.value
                  ? 'border-primary font-semibold text-primary shadow-[inset_0_0_0_1px_var(--primary)]'
                  : 'border-input text-ink-soft hover:bg-accent'
              "
              @click="color = c.value"
            >
              <span class="size-6 rounded-full" :class="pieceClass(c.piece)" />
              {{ c.label }}
            </button>
          </div>
        </div>

        <div v-if="mode !== 'ranked'" class="space-y-1.5">
          <p class="text-[13px] font-semibold text-ink-soft">Abertura</p>
          <ChoiceGroup v-model="opening" :options="openingOptions" label="Abertura" />
          <p v-if="opening !== 'free'" class="text-xs text-muted-foreground">
            Os primeiros lances são sorteados da lista oficial da FPD.
          </p>
        </div>

        <div v-if="mode === 'bot'" class="space-y-1.5">
          <p class="text-[13px] font-semibold text-ink-soft">Nível do bot</p>
          <ChoiceGroup v-model="botLevel" :options="levelOptions" label="Nível do bot" />
          <div class="flex items-center gap-2.5 pt-1">
            <BotFace
              :level="Number(botLevel)"
              class="size-10 shrink-0 rounded-[3px] border border-input bg-secondary"
            />
            <p class="text-sm">
              <span class="font-semibold">{{ BOTS[botLevel - 1].name }}</span>
              <span class="text-muted-foreground"> · {{ BOTS[botLevel - 1].level }}</span>
            </p>
          </div>
        </div>

        <template v-else>
          <div class="space-y-1.5">
            <p class="text-[13px] font-semibold text-ink-soft">Ritmo</p>
            <ChoiceGroup v-model="timeIndex" :options="timeOptions" label="Ritmo" />
            <p class="text-xs text-muted-foreground">Minutos por jogador + segundos por lance</p>
          </div>

          <label v-if="mode === 'casual'" class="flex items-center gap-2 text-sm">
            <input v-model="isPublic" type="checkbox" class="size-4 accent-primary" />
            Pública (outros podem assistir)
          </label>
        </template>

        <Button
          type="submit"
          size="lg"
          class="w-full"
          :disabled="busy || !socketStore.isConnected || cannotPayRanked"
        >
          Abrir mesa
        </Button>
      </form>
    </Card>

    <div class="contents md:block md:space-y-8">
      <!-- Mesas livres: alguém sentado à espera de adversário -->
      <section :class="{ 'max-md:order-first': tablesFirst }">
        <h2 class="mb-3 text-2xl font-bold">
          Mesas livres
          <span
            v-if="gameStore.waitingGames.length"
            class="ml-1 font-sans text-sm font-normal text-muted-foreground"
          >
            {{ gameStore.waitingGames.length }}
            {{ gameStore.waitingGames.length === 1 ? 'jogador à espera' : 'jogadores à espera' }}
          </span>
        </h2>
        <EmptyState v-if="!gameStore.waitingGames.length" kind="mesa">
          Não há mesas livres de momento. Abre uma!
        </EmptyState>
        <TransitionGroup
          v-else
          name="mesa"
          tag="ul"
          class="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 xl:grid-cols-3"
        >
          <li v-for="g in gameStore.waitingGames" :key="g.id" class="flex flex-col items-center">
            <span
              class="relative z-10 -mb-3 flex max-w-full items-center gap-1.5 rounded-full border bg-card px-2.5 py-0.5 text-sm shadow-sm"
            >
              <span class="size-3.5 shrink-0 rounded-full" :class="pieceClass(seatedColor(g))" />
              <b class="truncate">{{ playerName(seated(g)) }}</b>
              <span v-if="seated(g)?.rating" class="text-xs text-muted-foreground">
                {{ seated(g).rating }}
              </span>
            </span>
            <!-- A mesa vista de cima, com o tabuleiro -->
            <div
              class="flex size-36 items-center justify-center rounded-full border-[6px] border-[#bdb3a0] bg-[radial-gradient(circle_at_40%_35%,#f7f3ea,#e4ddcf)] shadow-[0_6px_14px_rgba(60,45,20,.18)]"
            >
              <MiniBoard :board="g.opening ? null : START" class="w-20 rotate-[-8deg] shadow-md" />
            </div>
            <span
              class="-mt-3 rounded-full border border-dashed border-[#bdb3a0] bg-background px-2.5 text-sm text-muted-foreground"
            >
              lugar livre · {{ freeSeat(g) }}
            </span>
            <p class="mt-2 text-center text-[13px] text-ink-soft">{{ tableMeta(g) }}</p>
            <Button
              size="sm"
              class="mt-2"
              :variant="g.mode === 'ranked' ? 'default' : 'outline'"
              :disabled="!myName || (g.mode === 'ranked' && !loggedUser)"
              @click="openGame(g.id)"
            >
              Sentar
            </Button>
          </li>
        </TransitionGroup>
      </section>

      <!-- Jogos a decorrer -->
      <section>
        <h2 class="mb-3 flex items-baseline gap-2 text-2xl font-bold">
          A decorrer
          <span
            v-if="gameStore.liveGames.length"
            class="flex items-center gap-1.5 font-sans text-sm font-semibold text-brick"
          >
            <span class="size-2 rounded-full bg-brick" />
            {{ gameStore.liveGames.length }}
            {{ gameStore.liveGames.length === 1 ? 'jogo ao vivo' : 'jogos ao vivo' }}
          </span>
        </h2>
        <EmptyState v-if="!gameStore.liveGames.length" kind="relogio">
          Ninguém está a jogar neste momento.
        </EmptyState>
        <Card v-else class="gap-0 py-0">
          <TransitionGroup name="mesa" tag="ul" class="divide-y">
            <li
              v-for="g in gameStore.liveGames"
              :key="g.id"
              class="flex items-center gap-3 px-4 py-3"
            >
              <div class="flex shrink-0 -space-x-1.5">
                <span class="size-5 rounded-full" :class="pieceClass('w')" />
                <span class="size-5 rounded-full" :class="pieceClass('b')" />
              </div>
              <div class="min-w-0 flex-1">
                <p class="truncate">
                  <b>{{ playerName(g.players.w) }}</b>
                  <span class="text-muted-foreground"> contra </span>
                  <b>{{ playerName(g.players.b) }}</b>
                </p>
                <p class="text-[13px] text-muted-foreground">
                  {{ g.tournament ? g.tournament.name : MODE_LABELS[g.mode] }} ·
                  {{ timeLabel(g.timeControl) }}
                </p>
              </div>
              <span class="hidden text-[13px] text-muted-foreground sm:inline">
                {{ g.spectators }} a ver
              </span>
              <Button size="sm" variant="outline" @click="openGame(g.id)">Assistir</Button>
            </li>
          </TransitionGroup>
        </Card>
      </section>
    </div>
  </div>
</template>
