<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { BotIcon, EyeIcon, PlayIcon, PlusIcon, SwordsIcon, TrophyIcon, UserIcon } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuthStore } from '@/stores/auth'
import { useSocketStore } from '@/stores/socket'
import { useGameStore } from '@/stores/game'
import { useSettingsStore } from '@/stores/settings'
import { TIME_CONTROLS, timeLabel, MODE_LABELS, OPENINGS, openingLabel } from '@/lib/gameClient'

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

const selectClass =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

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

onMounted(() => {
  gameStore.joinLobby()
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

function canJoin(g) {
  if (!myName.value) return false
  if (g.mode === 'ranked') {
    if (!loggedUser.value || !profile.value) return false
    const fee = g.stakes?.entryFee ?? settings.value?.ranked_entry_fee ?? 0
    return profile.value.coins_balance >= fee
  }
  return true
}

function joinBlockReason(g) {
  if (!myName.value) return 'Escolhe um nome ou inicia sessão'
  if (g.mode === 'ranked') {
    if (!loggedUser.value || !profile.value) return 'Requer sessão iniciada'
    const fee = g.stakes?.entryFee ?? settings.value?.ranked_entry_fee ?? 0
    if (profile.value.coins_balance < fee) return 'Saldo insuficiente'
  }
  return ''
}
</script>

<template>
  <div class="mb-6 flex items-start justify-between gap-4">
    <div>
      <h2 class="text-2xl font-semibold">Jogar Damas Portuguesas</h2>
      <p class="text-sm text-muted-foreground">
        Cria um jogo, entra numa partida aberta ou assiste a um jogo ao vivo.
      </p>
    </div>
    <Badge :variant="socketStore.isConnected ? 'default' : 'destructive'">
      {{ socketStore.isConnected ? 'Ligado' : 'Desligado' }}
    </Badge>
  </div>

  <p
    v-if="gameStore.error"
    class="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
  >
    {{ gameStore.error }}
  </p>

  <div class="grid grid-cols-1 items-start gap-6 md:grid-cols-[20rem_minmax(0,1fr)]">
    <div class="space-y-6">
      <Card v-if="!myName">
        <CardHeader>
          <CardTitle>Quem és?</CardTitle>
          <CardDescription>
            <RouterLink to="/login" class="underline">Inicia sessão</RouterLink> para jogos
            competitivos, ou joga em modo casual como convidado.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form class="flex gap-2" @submit.prevent="playAsGuest">
            <Input v-model="guestInput" placeholder="Nome de convidado" maxlength="20" />
            <Button type="submit">Entrar</Button>
          </form>
        </CardContent>
      </Card>

      <Card v-else>
        <CardHeader>
          <CardTitle class="flex items-center gap-2">
            <UserIcon class="size-4" /> {{ myName }}
            <Badge v-if="!loggedUser" variant="secondary">Convidado</Badge>
          </CardTitle>
          <CardDescription v-if="profile">
            Rating {{ profile.rating }} · {{ profile.coins_balance }}
            {{ settings?.currency ?? 'Peões' }}
          </CardDescription>
          <CardDescription v-else>Novo jogo</CardDescription>
        </CardHeader>
        <CardContent>
          <form class="space-y-4" @submit.prevent="createGame">
            <div class="space-y-2">
              <Label for="mode">Modo</Label>
              <select id="mode" v-model="mode" :class="selectClass">
                <option value="casual">Casual</option>
                <option value="ranked" :disabled="!loggedUser">
                  Competitivo {{ loggedUser ? '' : '(iniciar sessão)' }}
                </option>
                <option value="bot">Treinar contra Bot</option>
              </select>
              <p v-if="mode === 'ranked' && settings" class="text-xs text-muted-foreground">
                Inscrição de {{ settings.ranked_entry_fee }} {{ settings.currency }} por jogador. O
                vencedor recebe {{ settings.ranked_prize }} {{ settings.currency }}; em caso de
                empate a inscrição é devolvida. Conta para o rating.
              </p>
              <p v-if="cannotPayRanked" class="text-xs text-destructive">
                Saldo insuficiente.
                <RouterLink to="/wallet" class="underline"
                  >Comprar {{ settings.currency }}</RouterLink
                >
              </p>
            </div>

            <div class="space-y-2">
              <Label for="color">Jogar com</Label>
              <select id="color" v-model="color" :class="selectClass">
                <option value="random">Aleatório</option>
                <option value="w">Brancas (jogam primeiro)</option>
                <option value="b">Pretas</option>
              </select>
            </div>

            <div v-if="mode !== 'ranked'" class="space-y-2">
              <Label for="opening">Abertura</Label>
              <select id="opening" v-model="opening" :class="selectClass">
                <option v-for="o in OPENINGS" :key="o.value" :value="o.value">{{ o.label }}</option>
              </select>
              <p v-if="opening !== 'free'" class="text-xs text-muted-foreground">
                Os primeiros lances são sorteados da lista oficial da FPD.
              </p>
            </div>

            <div v-if="mode === 'bot'" class="space-y-2">
              <Label for="level">Nível do Bot</Label>
              <select id="level" v-model="botLevel" :class="selectClass">
                <option :value="1">1 – Principiante</option>
                <option :value="2">2 – Fácil</option>
                <option :value="3">3 – Médio</option>
                <option :value="4">4 – Difícil</option>
              </select>
            </div>

            <template v-else>
              <div class="space-y-2">
                <Label for="time">Tempo (minutos + segundos por lance)</Label>
                <select id="time" v-model="timeIndex" :class="selectClass">
                  <option
                    v-for="(tc, i) in TIME_CONTROLS"
                    :key="tc.label"
                    :value="i"
                    :disabled="mode === 'ranked' && !tc.value"
                  >
                    {{ tc.label }}
                  </option>
                </select>
              </div>

              <label v-if="mode === 'casual'" class="flex items-center gap-2 text-sm">
                <input v-model="isPublic" type="checkbox" class="size-4" />
                Público (outros podem assistir)
              </label>
            </template>

            <Button
              type="submit"
              class="w-full"
              :disabled="busy || !socketStore.isConnected || cannotPayRanked"
            >
              <PlusIcon /> Criar jogo
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>

    <div class="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle class="flex items-center gap-2">
            <SwordsIcon class="size-4" /> Jogos abertos
          </CardTitle>
          <CardDescription>À espera de adversário.</CardDescription>
        </CardHeader>
        <CardContent>
          <p v-if="!gameStore.waitingGames.length" class="text-sm text-muted-foreground">
            Não há jogos abertos de momento. Cria um!
          </p>
          <ul v-else class="divide-y">
            <li
              v-for="g in gameStore.waitingGames"
              :key="g.id"
              class="flex items-center gap-3 py-3"
            >
              <div class="min-w-0 flex-1">
                <p class="truncate font-medium">{{ playerName(g.players.w ?? g.players.b) }}</p>
                <p class="text-xs text-muted-foreground">
                  {{ timeLabel(g.timeControl) }}
                  · jogas de {{ g.players.w ? 'Pretas' : 'Brancas' }}
                  <template v-if="g.opening">
                    · {{ openingLabel(g.opening.type, g.opening.number) }}
                  </template>
                  <template v-if="g.stakes">
                    · inscrição {{ g.stakes.entryFee }} {{ g.stakes.currency }}
                  </template>
                </p>
              </div>
              <Badge :variant="g.mode === 'ranked' ? 'default' : 'secondary'">
                <TrophyIcon v-if="g.mode === 'ranked'" class="size-3" /> {{ MODE_LABELS[g.mode] }}
              </Badge>
              <div class="flex flex-col items-end gap-1">
                <Button size="sm" :disabled="!canJoin(g)" @click="openGame(g.id)">
                  <PlayIcon /> Entrar
                </Button>
                <span v-if="!canJoin(g)" class="text-[11px] text-destructive">
                  {{ joinBlockReason(g) }}
                </span>
              </div>
            </li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle class="flex items-center gap-2">
            <EyeIcon class="size-4" /> Jogos ao vivo
          </CardTitle>
          <CardDescription>Jogos públicos a que podes assistir.</CardDescription>
        </CardHeader>
        <CardContent>
          <p v-if="!gameStore.liveGames.length" class="text-sm text-muted-foreground">
            Ninguém está a jogar neste momento.
          </p>
          <ul v-else class="divide-y">
            <li v-for="g in gameStore.liveGames" :key="g.id" class="flex items-center gap-3 py-3">
              <div class="min-w-0 flex-1">
                <p class="truncate font-medium">
                  {{ playerName(g.players.w) }}
                  <span class="text-muted-foreground">vs</span>
                  {{ playerName(g.players.b) }}
                </p>
                <p class="text-xs text-muted-foreground">
                  {{ timeLabel(g.timeControl) }} · {{ g.spectators }} a assistir
                </p>
              </div>
              <Badge :variant="g.mode === 'ranked' ? 'default' : 'secondary'">
                {{ MODE_LABELS[g.mode] }}
              </Badge>
              <Button size="sm" variant="outline" @click="openGame(g.id)">
                <EyeIcon /> Assistir
              </Button>
            </li>
          </ul>
        </CardContent>
      </Card>

      <p class="flex items-center gap-2 text-xs text-muted-foreground">
        <BotIcon class="size-3" /> Jogos contra o bot são privados e não aparecem aqui.
      </p>
    </div>
  </div>
</template>
