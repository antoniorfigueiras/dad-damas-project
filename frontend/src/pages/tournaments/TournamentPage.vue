<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeftIcon, CrownIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import CoinIcon from '@/components/layout/CoinIcon.vue'
import ResultStamp from '@/components/layout/ResultStamp.vue'
import LoadingState from '@/components/layout/LoadingState.vue'
import { api } from '@/lib/api'
import { TOURNAMENT_STATUS, playerResult, roundName, tournamentTime } from '@/lib/tournaments'
import { useAuthStore } from '@/stores/auth'
import { useGameStore } from '@/stores/game'
import { useSettingsStore } from '@/stores/settings'

const REFRESH_MS = 5000

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const gameStore = useGameStore()
const settingsStore = useSettingsStore()

const tournament = ref(null)
const error = ref('')
const busy = ref(false)
let timer = null

const currency = computed(() => settingsStore.settings?.currency ?? 'Coroas')
const me = computed(() => (authStore.isLoggedIn ? authStore.user : null))
const isAdmin = computed(() => me.value?.type === 'A')
const isPlayer = computed(() => me.value?.type === 'P')

const registered = computed(
  () => !!me.value && !!tournament.value?.players.some((p) => p.id === me.value.id),
)
const cannotPay = computed(
  () => isPlayer.value && tournament.value && me.value.coins_balance < tournament.value.entry_fee,
)

// O meu encontro por jogar (ou a decorrer) no quadro
const myMatch = computed(() =>
  tournament.value?.matches.find(
    (m) =>
      ['Ready', 'Playing'].includes(m.status) &&
      [m.player1?.id, m.player2?.id].includes(me.value?.id),
  ),
)

// Quadro por rondas; antes do sorteio, os lugares ficam vazios
const rounds = computed(() => {
  const t = tournament.value
  if (!t) return []
  const total = t.rounds || Math.round(Math.log2(t.max_players))
  return Array.from({ length: total }, (_, i) => {
    const round = i + 1
    const matches = Array.from(
      { length: 2 ** (total - round) },
      (_, p) => t.matches.find((m) => m.round === round && m.position === p + 1) ?? null,
    )
    // Pares de encontros que se juntam na ronda seguinte
    const pairs = []
    for (let p = 0; p < matches.length; p += 2) pairs.push(matches.slice(p, p + 2))
    return { round, name: roundName(round, total), pairs }
  })
})

// Encontros que mudaram na última atualização (começaram ou já têm vencedor), destacados 1 s
const changed = ref(new Set())
const matchState = (m) => `${m.status}:${m.winner_user_id}:${m.player1?.id}:${m.player2?.id}`

function markChanged(before, after) {
  if (before?.id !== after.id) return
  const old = new Map(before.matches.map((m) => [m.id, matchState(m)]))
  const ids = after.matches.filter((m) => old.has(m.id) && old.get(m.id) !== matchState(m))
  if (!ids.length) return
  changed.value = new Set(ids.map((m) => m.id))
  setTimeout(() => (changed.value = new Set()), 1000)
}

async function load() {
  try {
    const response = await api.get(`/tournaments/${route.params.id}`)
    const before = tournament.value
    tournament.value = response.data
    markChanged(before, response.data)
  } catch (e) {
    error.value =
      e.response?.status === 404
        ? 'Torneio não encontrado.'
        : 'Não foi possível carregar o torneio.'
  }
}

// Ações na API: mostra o erro, atualiza o torneio e o saldo
async function act(request) {
  busy.value = true
  error.value = ''
  try {
    await request()
    await load()
    if (isPlayer.value) await authStore.fetchUser()
  } catch (e) {
    error.value = e.response?.data?.message ?? 'Não foi possível concluir a operação.'
  } finally {
    busy.value = false
  }
}

const id = () => tournament.value.id
const register = () => act(() => api.post(`/tournaments/${id()}/registration`))
const unregister = () => act(() => api.delete(`/tournaments/${id()}/registration`))
const start = () => act(() => api.post(`/tournaments/${id()}/start`))

function cancel() {
  if (confirm('Cancelar o torneio? As inscrições são devolvidas.')) {
    act(() => api.post(`/tournaments/${id()}/cancel`))
  }
}

function walkover(match, player) {
  if (confirm(`Dar a vitória a ${player.name} por falta de comparência do adversário?`)) {
    act(() => api.post(`/tournament-matches/${match.id}/walkover`, { winner_user_id: player.id }))
  }
}

async function play(match) {
  busy.value = true
  const res = await gameStore.playTournamentMatch(match.id)
  busy.value = false
  if (res.ok) router.push({ name: 'game', params: { id: res.gameId } })
  else error.value = res.error
}

function watchGame(match) {
  router.push({ name: 'game', params: { id: match.ws_game_id } })
}

function slotName(match, slot) {
  const player = match?.[slot]
  if (player) return player.name
  if (match?.round === 1) return 'isento'
  return ''
}

// Quem passa fica circulado; quem sai, a cinzento
function slotClass(match, slot) {
  const player = match?.[slot]
  if (!player) return match?.round === 1 ? 'isento' : 'vazio'
  if (!match.winner_user_id) return ''
  return match.winner_user_id === player.id ? 'passou' : 'saiu'
}

// Torneio terminado: o campeão fica no fim do quadro, com coroa e fita
const champion = computed(() =>
  tournament.value?.status === 'Finished'
    ? tournament.value.players.find((p) => p.final_position === 1)
    : null,
)

const opponentIn = (match) =>
  match.player1?.id === me.value?.id ? slotName(match, 'player2') : slotName(match, 'player1')

// Estado no carimbo; a decorrer, junta a eliminatória que se está a jogar
const statusText = computed(() => {
  const t = tournament.value
  const label = TOURNAMENT_STATUS[t.status].label
  if (t.status !== 'Running') return label
  const current = t.matches.filter((m) => ['Ready', 'Playing'].includes(m.status))
  if (!current.length) return label
  const round = Math.min(...current.map((m) => m.round))
  return `${label} · ${roundName(round, t.rounds)}`
})

onMounted(() => {
  settingsStore.load().catch(() => {})
  if (isPlayer.value) authStore.fetchUser().catch(() => {})
  load()
  timer = setInterval(load, REFRESH_MS)
})

onUnmounted(() => clearInterval(timer))
</script>

<template>
  <p
    v-if="error"
    class="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
  >
    {{ error }}
  </p>

  <RouterLink
    v-if="!tournament"
    :to="{ name: 'tournaments' }"
    class="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
  >
    <ArrowLeftIcon class="size-4" /> Torneios
  </RouterLink>
  <LoadingState v-if="!tournament && !error" class="py-20">A carregar o torneio…</LoadingState>

  <template v-if="tournament">
    <!-- Cabeçalho sobre azulejos: nome, regras e pote -->
    <div
      class="azulejos mb-8 flex flex-wrap items-center gap-x-8 gap-y-4 rounded-md border-y-[3px] border-primary p-4 sm:p-6"
    >
      <div
        class="flex max-w-full flex-wrap items-stretch border border-primary/40 bg-card shadow-md"
      >
        <div class="min-w-0 flex-1 px-5 py-4">
          <RouterLink
            :to="{ name: 'tournaments' }"
            class="flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            <ArrowLeftIcon class="size-3.5" /> Torneios
          </RouterLink>
          <h1 class="mt-1 text-3xl font-bold text-primary">{{ tournament.name }}</h1>
          <p class="mt-1 text-sm text-ink-soft">
            {{ tournament.players_count }}/{{ tournament.max_players }} jogadores ·
            {{ tournamentTime(tournament) }} · inscrição {{ tournament.entry_fee }} {{ currency }} ·
            conta para o rating
          </p>
          <p v-if="tournament.description" class="mt-1 text-sm text-muted-foreground">
            {{ tournament.description }}
          </p>
        </div>
        <div class="flex flex-col items-center justify-center border-l px-6 py-4 text-center">
          <CoinIcon class="size-6" />
          <p class="mt-1 font-heading text-3xl font-bold">{{ tournament.prizes.pool }}</p>
          <p class="text-xs text-muted-foreground">{{ currency }} no pote</p>
        </div>
      </div>
      <ResultStamp
        :kind="TOURNAMENT_STATUS[tournament.status].kind"
        class="bg-card/95 px-3 py-1 text-sm"
      >
        {{ statusText }}
      </ResultStamp>
    </div>

    <div class="grid grid-cols-1 items-start gap-6 md:grid-cols-[20rem_minmax(0,1fr)]">
      <div class="space-y-5">
        <!-- O meu encontro por jogar -->
        <Card v-if="myMatch" class="gap-0 border-l-4 border-l-gold px-5 py-4">
          <p class="text-xs text-muted-foreground">A tua próxima partida</p>
          <p class="mt-0.5 text-lg font-bold">
            {{ roundName(myMatch.round, tournament.rounds) }} contra {{ opponentIn(myMatch) }}
          </p>
          <p v-if="myMatch.status === 'Playing'" class="text-sm text-muted-foreground">
            O jogo já começou.
          </p>
          <Button class="mt-3 w-full" :disabled="busy" @click="play(myMatch)">
            {{ myMatch.status === 'Playing' ? 'Voltar ao jogo' : 'Jogar' }}
          </Button>
        </Card>

        <!-- Inscrição (e botões do administrador) -->
        <Card v-if="tournament.status === 'Open'" class="gap-0 py-0 text-sm">
          <h2 class="ficha-titulo">Inscrição</h2>
          <div class="space-y-3 p-4">
            <p v-if="!me" class="text-muted-foreground">
              <RouterLink
                :to="{ name: 'login', query: { redirect: route.fullPath } }"
                class="font-semibold text-primary hover:underline"
              >
                Inicia sessão
              </RouterLink>
              para te inscreveres.
            </p>
            <template v-else-if="isPlayer">
              <template v-if="registered">
                <p class="text-ink-soft">
                  Estás inscrito. O torneio começa quando o quadro encher.
                </p>
                <Button variant="outline" class="w-full" :disabled="busy" @click="unregister">
                  Sair do torneio
                </Button>
              </template>
              <template v-else>
                <Button class="w-full" :disabled="busy || cannotPay" @click="register">
                  Inscrever-me ({{ tournament.entry_fee }} {{ currency }})
                </Button>
                <p v-if="cannotPay" class="text-xs text-destructive">
                  Saldo insuficiente.
                  <RouterLink to="/wallet" class="underline">Comprar {{ currency }}</RouterLink>
                </p>
              </template>
            </template>

            <div v-if="isAdmin" class="flex flex-wrap gap-2">
              <Button size="sm" :disabled="busy || tournament.players_count < 2" @click="start">
                Começar agora
              </Button>
              <Button size="sm" variant="destructive" :disabled="busy" @click="cancel">
                Cancelar torneio
              </Button>
            </div>
          </div>
        </Card>

        <!-- Prémios -->
        <Card class="gap-0 py-0">
          <div class="ficha-titulo flex items-baseline justify-between">
            <h2>Prémios</h2>
            <span v-if="tournament.status === 'Open'" class="text-xs text-muted-foreground">
              com o quadro completo
            </span>
          </div>
          <div class="p-4">
            <div class="grid grid-cols-3 items-end gap-2 text-center">
              <div class="rounded-sm bg-secondary px-1 py-3">
                <p class="font-heading text-xl font-bold">{{ tournament.prizes.finalist }}</p>
                <p class="text-xs text-muted-foreground">finalista</p>
              </div>
              <div class="rounded-sm bg-gold/35 px-1 pt-3 pb-5">
                <CoinIcon class="mx-auto" />
                <p class="font-heading text-2xl font-bold">{{ tournament.prizes.champion }}</p>
                <p class="text-xs text-ink-soft">campeão</p>
              </div>
              <div class="rounded-sm bg-secondary px-1 py-3">
                <p class="font-heading text-xl font-bold">
                  {{ tournament.prizes.semifinalist || '–' }}
                </p>
                <p class="text-xs text-muted-foreground">meias, cada</p>
              </div>
            </div>
            <p class="mt-3 text-xs text-muted-foreground">
              Empate: o jogo repete-se com as cores trocadas. Se voltar a empatar, passa quem jogou
              com as pretas.
            </p>
          </div>
        </Card>

        <!-- Jogadores -->
        <Card class="gap-0 py-0">
          <div class="ficha-titulo flex items-baseline justify-between">
            <h2>Jogadores</h2>
            <span class="text-xs text-muted-foreground">
              {{ tournament.players_count }}/{{ tournament.max_players }}
            </span>
          </div>
          <p v-if="!tournament.players.length" class="px-5 py-4 text-sm text-muted-foreground">
            Ainda ninguém se inscreveu.
          </p>
          <ul v-else class="divide-y text-sm">
            <li
              v-for="p in tournament.players"
              :key="p.id"
              class="flex items-center justify-between gap-3 px-5 py-2.5"
              :class="p.final_position === 1 ? 'bg-gold/15 font-semibold' : ''"
            >
              <span
                class="flex items-center gap-1.5"
                :class="p.eliminated_round ? 'text-muted-foreground line-through' : ''"
              >
                <CrownIcon v-if="p.final_position === 1" class="size-4 text-gold" />
                {{ p.name }} <span class="font-normal text-muted-foreground">{{ p.rating }}</span>
              </span>
              <span class="text-right text-xs text-ink-soft">
                {{ playerResult(p, tournament) }}
                <b v-if="p.prize_coins" class="text-moss">+{{ p.prize_coins }}</b>
              </span>
            </li>
          </ul>
        </Card>
      </div>

      <!-- Quadro: nomes à caneta em linhas, ligadas de ronda em ronda -->
      <Card class="gap-0 py-0">
        <h2 class="ficha-titulo">Quadro do torneio</h2>
        <div class="quadro overflow-x-auto px-5 pt-3.5 pb-6">
          <div
            v-for="(r, i) in rounds"
            :key="r.round"
            class="ronda"
            :class="{ liga: i < rounds.length - 1, final: i === rounds.length - 1 && champion }"
          >
            <p class="rotulo mb-1.5">{{ r.name }}</p>
            <div class="flex flex-1 flex-col">
              <div v-for="(pair, p) in r.pairs" :key="p" class="par">
                <div v-for="(m, k) in pair" :key="k" class="encontro">
                  <div class="relative w-full" :class="{ destaque: m && changed.has(m.id) }">
                    <ResultStamp
                      v-if="m?.status === 'Playing'"
                      kind="loss"
                      filled
                      class="absolute -top-2.5 -right-1.5 z-10 text-[10px]"
                    >
                      Ao vivo
                    </ResultStamp>
                    <div
                      v-for="slot in ['player1', 'player2']"
                      :key="slot"
                      class="nome"
                      :class="slotClass(m, slot)"
                    >
                      <span
                        class="font-hand truncate"
                        :class="{ circulado: slotClass(m, slot) === 'passou' }"
                      >
                        {{ slotName(m, slot) || '\u00a0' }}
                      </span>
                      <button
                        v-if="isAdmin && m?.status === 'Ready' && m[slot]"
                        type="button"
                        class="ml-auto text-xs font-semibold text-brick hover:underline"
                        title="Vitória por falta de comparência"
                        :disabled="busy"
                        @click="walkover(m, m[slot])"
                      >
                        WO
                      </button>
                    </div>
                    <p
                      v-if="m?.replays || (m?.status === 'Playing' && m.ws_game_id)"
                      class="absolute inset-x-0 -bottom-5 flex text-xs text-muted-foreground"
                    >
                      <span v-if="m.replays">Repetição</span>
                      <button
                        v-if="m.status === 'Playing' && m.ws_game_id"
                        type="button"
                        class="ml-auto text-primary underline decoration-dotted underline-offset-3"
                        @click="watchGame(m)"
                      >
                        assistir
                      </button>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <!-- Campeão: no fim do quadro, com coroa e fita -->
          <div v-if="champion" class="ronda campeao-col">
            <p class="rotulo mb-1.5">Campeão</p>
            <div class="flex flex-1 flex-col justify-center">
              <div
                class="campeao relative border-2 border-gold bg-[#fbf3df] px-3 pt-3 pb-4 text-center"
              >
                <CrownIcon class="mx-auto size-7 text-gold" />
                <p class="mt-1 truncate font-heading text-lg font-bold">{{ champion.name }}</p>
                <p v-if="champion.prize_coins" class="text-xs text-ink-soft">
                  +{{ champion.prize_coins }} {{ currency }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  </template>
</template>

<style scoped>
/* Quadro: cada ronda é uma coluna; os pares de encontros juntam-se com traços */
.quadro {
  display: flex;
}
.ronda {
  display: flex;
  min-width: 11.5rem;
  flex: 1;
  flex-direction: column;
}
.ronda + .ronda {
  margin-left: 44px;
}
.par {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
}
.encontro {
  position: relative;
  display: flex;
  flex: 1;
  align-items: center;
  padding: 12px 0;
}
.liga .encontro > div::after,
.final .encontro > div::after {
  content: '';
  position: absolute;
  top: 50%;
  right: -22px;
  width: 22px;
  border-top: 1.5px solid #9c8a64;
}
.final .encontro > div::after {
  right: -44px;
  width: 44px;
}
.liga .par::after {
  content: '';
  position: absolute;
  top: 25%;
  bottom: 25%;
  right: -22px;
  border-right: 1.5px solid #9c8a64;
}
.liga .par::before {
  content: '';
  position: absolute;
  top: 50%;
  right: -44px;
  width: 22px;
  border-top: 1.5px solid #9c8a64;
}
.campeao-col {
  min-width: 10rem;
  flex: 0 1 12rem;
}
.nome {
  display: flex;
  height: 34px;
  align-items: center;
  gap: 8px;
  padding: 0 4px;
  border-bottom: 1.5px solid #9c8a64;
}
.nome > span {
  margin-left: -12px;
  padding: 6px 12px 4px;
  font-size: 1.12rem;
  line-height: 1;
  color: var(--primary);
}
.nome.passou > span {
  font-weight: 700;
}
.nome.saiu > span {
  color: #8d8676;
}
.nome.vazio {
  border-bottom: 1.5px dotted #b9a77f;
}
.nome.isento > span {
  font-size: 0.95rem;
  font-style: italic;
  color: #8d8676;
}
/* Fita de medalha por baixo do cartão do campeão */
.campeao {
  animation: carimbo 350ms ease-out backwards;
}
.campeao::before,
.campeao::after {
  content: '';
  position: absolute;
  bottom: -18px;
  width: 16px;
  height: 22px;
  background: var(--primary);
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 75%, 0 100%);
}
.campeao::before {
  left: calc(50% - 18px);
  transform: rotate(8deg);
}
.campeao::after {
  left: calc(50% + 2px);
  transform: rotate(-8deg);
  background: var(--brick);
}
@media (prefers-reduced-motion: reduce) {
  .campeao {
    animation: none;
  }
}
</style>
