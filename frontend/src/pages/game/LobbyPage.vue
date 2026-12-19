<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import ChoiceGroup from '@/components/layout/ChoiceGroup.vue'
import CoinIcon from '@/components/layout/CoinIcon.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import CafeTable from '@/components/game/CafeTable.vue'
import BotFace from '@/components/game/BotFace.vue'
import { pieceSvg } from '@/lib/shop'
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
// Ponto 18: em manutenção não se começam jogos competitivos
const rankedBlocked = computed(() => mode.value === 'ranked' && !!settings.value?.maintenance)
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

// Quem não se pode sentar numa mesa, e porquê
function sitBlock(g) {
  if (!myName.value) return 'Escolhe um nome para te sentares'
  if (g.mode === 'ranked' && !loggedUser.value) return 'Só com sessão iniciada'
  return ''
}
const myPiece = (c) => pieceSvg(authStore.user?.custom?.pieces ?? 'classicas', c)
const pieceClass = (c) =>
  c === 'w'
    ? 'bg-[radial-gradient(circle_at_35%_30%,#fffdf6,#e6d8b8)] shadow-[0_1px_0_#b39d73]'
    : c === 'b'
      ? 'bg-[radial-gradient(circle_at_35%_30%,#4b4642,#161412)] shadow-[0_1px_0_#000]'
      : 'bg-[linear-gradient(90deg,#f3ead6_50%,#2b2723_50%)] shadow-[0_1px_0_#8a7a5a]'
</script>

<template>
  <PageHeader title="Sala de jogo" subtitle="Damas portuguesas" />

  <div
    v-if="gameStore.myActiveGame"
    class="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-primary/40 bg-primary/10 px-4 py-3 text-sm"
  >
    <span>Tens um jogo em curso.</span>
    <Button size="sm" @click="openGame(gameStore.myActiveGame.id)">Voltar ao jogo</Button>
  </div>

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
      <div v-if="!myName">
        <h2 class="ficha-titulo">Quem és?</h2>
        <div class="space-y-3 p-4">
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
      </div>

      <form v-else @submit.prevent="createGame">
        <!-- O convidado não tem o nome na barra de cima -->
        <div class="ficha-titulo flex items-baseline justify-between gap-3">
          <h2 class="shrink-0">Abrir mesa</h2>
          <span v-if="!loggedUser" class="min-w-0 truncate text-xs text-muted-foreground">
            convidado · {{ myName }}
          </span>
        </div>
        <div class="space-y-4 p-4">
          <div class="space-y-1.5">
            <p class="rotulo">Modo</p>
            <ChoiceGroup v-model="mode" :options="modeOptions" label="Modo" />
            <p
              v-if="mode === 'ranked' && settings"
              class="flex gap-2 rounded-md bg-gold/15 px-3 py-2 text-sm text-ink-soft"
            >
              <CoinIcon class="mt-0.5" />
              <span>
                Inscrição de {{ settings.ranked_entry_fee }} {{ settings.currency }}. Quem ganha
                leva {{ settings.ranked_prize }}; no empate a inscrição é devolvida. Conta para o
                rating.
              </span>
            </p>
            <p v-if="rankedBlocked" class="text-sm text-destructive">
              A plataforma está em manutenção: os jogos competitivos voltam em breve.
            </p>
            <p v-if="cannotPayRanked" class="text-sm text-destructive">
              Saldo insuficiente.
              <RouterLink to="/wallet" class="font-semibold underline"
                >Comprar {{ settings.currency }}</RouterLink
              >
            </p>
          </div>

          <div class="space-y-1.5">
            <p class="rotulo">Jogar com</p>
            <div role="radiogroup" aria-label="Jogar com" class="grid grid-cols-3 gap-2">
              <button
                v-for="c in COLORS"
                :key="c.value"
                type="button"
                role="radio"
                :aria-checked="color === c.value"
                class="flex flex-col items-center gap-1.5 rounded-[2px] border bg-transparent px-1 py-2.5 text-sm transition-colors"
                :class="
                  color === c.value
                    ? 'border-primary font-semibold text-primary shadow-[inset_0_0_0_1px_var(--primary)]'
                    : 'border-dashed border-[#b3a588] text-ink-soft hover:text-primary'
                "
                @click="color = c.value"
              >
                <span class="size-6 rounded-full" :class="pieceClass(c.piece)" />
                {{ c.label }}
              </button>
            </div>
          </div>

          <div v-if="mode !== 'ranked'" class="space-y-1.5">
            <p class="rotulo">Abertura</p>
            <ChoiceGroup v-model="opening" :options="openingOptions" label="Abertura" />
            <p v-if="opening !== 'free'" class="text-xs text-muted-foreground">
              Os primeiros lances são sorteados da lista oficial da FPD.
            </p>
          </div>

          <div v-if="mode === 'bot'" class="space-y-1.5">
            <p class="rotulo">Nível do bot</p>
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
              <p class="rotulo">Ritmo</p>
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
            :disabled="busy || !socketStore.isConnected || cannotPayRanked || rankedBlocked"
          >
            Abrir mesa
          </Button>
        </div>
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
            · escolhe uma mesa para te sentares
          </span>
        </h2>
        <div
          v-if="!gameStore.waitingGames.length"
          class="flex flex-col items-center gap-2 py-4 text-center"
        >
          <CafeTable empty class="w-36" />
          <p class="text-sm text-muted-foreground">Não há mesas livres de momento. Abre uma!</p>
        </div>
        <TransitionGroup
          v-else
          name="mesa"
          tag="ul"
          class="mt-6 grid grid-cols-2 gap-x-2 gap-y-6 xl:grid-cols-3"
        >
          <!-- A mesa é o botão: ao passar o rato, a cadeira livre é puxada para trás -->
          <li v-for="g in gameStore.waitingGames" :key="g.id">
            <button
              type="button"
              class="mesa-cafe"
              :disabled="!!sitBlock(g)"
              :aria-label="`Sentar à mesa de ${playerName(seated(g))}, lugar das ${freeSeat(g)}`"
              @click="openGame(g.id)"
            >
              <CafeTable :pos="g.opening ? 'vazio' : 'inicio'" class="w-full max-w-56" />
              <span class="mt-2.5 flex items-baseline gap-1.5 font-heading font-semibold">
                <span class="size-4 self-center" v-html="myPiece(seatedColor(g))" />
                {{ playerName(seated(g)) }}
                <span
                  v-if="seated(g)?.rating"
                  class="font-sans text-xs font-normal text-muted-foreground"
                >
                  {{ seated(g).rating }}
                </span>
              </span>
              <span class="text-[13px] text-muted-foreground">{{ tableMeta(g) }}</span>
              <span v-if="sitBlock(g)" class="text-xs text-brick">{{ sitBlock(g) }}</span>
            </button>
          </li>
        </TransitionGroup>
      </section>

      <!-- Jogos a decorrer -->
      <section>
        <h2 class="mb-3 text-2xl font-bold">
          A decorrer
          <span
            v-if="gameStore.liveGames.length"
            class="ml-1 inline-flex items-center gap-1.5 font-sans text-sm font-semibold text-brick"
          >
            <span class="size-2 rounded-full bg-brick" />
            {{ gameStore.liveGames.length }}
            {{ gameStore.liveGames.length === 1 ? 'jogo ao vivo' : 'jogos ao vivo' }}
          </span>
          <span
            v-if="gameStore.liveGames.length"
            class="font-sans text-sm font-normal text-muted-foreground"
          >
            · escolhe uma para assistir
          </span>
        </h2>
        <div
          v-if="!gameStore.liveGames.length"
          class="flex flex-col items-center gap-2 py-4 text-center"
        >
          <CafeTable empty class="w-36" />
          <p class="text-sm text-muted-foreground">Ninguém está a jogar neste momento.</p>
        </div>
        <TransitionGroup
          v-else
          name="mesa"
          tag="ul"
          class="mt-4 grid grid-cols-2 gap-x-2 gap-y-5 sm:grid-cols-3 xl:grid-cols-4"
        >
          <!-- Ao passar o rato chega uma cadeira para quem vem ver -->
          <li v-for="g in gameStore.liveGames" :key="g.id">
            <button
              type="button"
              class="mesa-cafe"
              :aria-label="`Assistir a ${playerName(g.players.w)} contra ${playerName(g.players.b)}`"
              @click="openGame(g.id)"
            >
              <CafeTable pos="meio" live class="w-full max-w-40" />
              <span class="mt-1.5 text-center text-sm">
                <b class="font-heading">{{ playerName(g.players.w) }}</b>
                <span class="mx-1 text-xs text-muted-foreground">contra</span>
                <b class="font-heading">{{ playerName(g.players.b) }}</b>
              </span>
              <span class="text-[13px] text-muted-foreground">
                {{ g.tournament ? g.tournament.name : MODE_LABELS[g.mode] }} ·
                {{ timeLabel(g.timeControl) }} · {{ g.spectators }} a ver
              </span>
            </button>
          </li>
        </TransitionGroup>
      </section>
    </div>
  </div>
</template>
