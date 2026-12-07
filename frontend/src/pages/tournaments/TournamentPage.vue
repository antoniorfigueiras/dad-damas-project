<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeftIcon, EyeIcon, PlayIcon, TrophyIcon } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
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

const currency = computed(() => settingsStore.settings?.currency ?? 'Peões')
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

const rounds = computed(() => {
  const t = tournament.value
  if (!t?.rounds) return []
  return Array.from({ length: t.rounds }, (_, i) => ({
    round: i + 1,
    name: roundName(i + 1, t.rounds),
    matches: t.matches.filter((m) => m.round === i + 1),
  }))
})

async function load() {
  try {
    const response = await api.get(`/tournaments/${route.params.id}`)
    tournament.value = response.data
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
  const player = match[slot]
  if (player) return player.name
  if (match.round === 1) return 'isento'
  return 'a definir'
}

const isWinner = (match, slot) => match[slot] && match.winner_user_id === match[slot].id

onMounted(() => {
  settingsStore.load().catch(() => {})
  if (isPlayer.value) authStore.fetchUser().catch(() => {})
  load()
  timer = setInterval(load, REFRESH_MS)
})

onUnmounted(() => clearInterval(timer))
</script>

<template>
  <div class="mb-4">
    <Button variant="ghost" size="sm" as-child>
      <RouterLink :to="{ name: 'tournaments' }"><ArrowLeftIcon /> Torneios</RouterLink>
    </Button>
  </div>

  <p
    v-if="error"
    class="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
  >
    {{ error }}
  </p>

  <template v-if="tournament">
    <div class="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h2 class="flex items-center gap-2 text-2xl font-semibold">
          <TrophyIcon class="size-6 text-amber-500" /> {{ tournament.name }}
        </h2>
        <p v-if="tournament.description" class="text-sm text-muted-foreground">
          {{ tournament.description }}
        </p>
      </div>
      <Badge :variant="TOURNAMENT_STATUS[tournament.status].variant">
        {{ TOURNAMENT_STATUS[tournament.status].label }}
      </Badge>
    </div>

    <div class="grid grid-cols-1 items-start gap-6 md:grid-cols-[24rem_minmax(0,1fr)]">
      <div class="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Informação</CardTitle>
            <CardDescription>
              {{ tournament.players_count }}/{{ tournament.max_players }} jogadores · ritmo
              {{ tournamentTime(tournament) }}
            </CardDescription>
          </CardHeader>
          <CardContent class="space-y-4 text-sm">
            <div>
              <p>Inscrição: {{ tournament.entry_fee }} {{ currency }}</p>
              <p class="mt-2 font-medium">
                Prémios
                <span v-if="tournament.status === 'Open'" class="font-normal text-muted-foreground">
                  (com o quadro completo)
                </span>
              </p>
              <ul class="text-muted-foreground">
                <li>Campeão: {{ tournament.prizes.champion }} {{ currency }}</li>
                <li>Finalista: {{ tournament.prizes.finalist }} {{ currency }}</li>
                <li v-if="tournament.prizes.semifinalist">
                  Meias-finais: {{ tournament.prizes.semifinalist }} {{ currency }} cada
                </li>
              </ul>
              <p class="mt-2 text-xs text-muted-foreground">
                Os jogos contam para o rating. Em caso de empate o jogo repete-se com as cores
                trocadas; se voltar a empatar, passa quem jogou com as pretas.
              </p>
            </div>

            <div v-if="myMatch" class="space-y-2 rounded-md border bg-muted p-3">
              <p class="font-medium">
                É a tua vez: {{ roundName(myMatch.round, tournament.rounds).toLowerCase() }}
              </p>
              <Button class="w-full" :disabled="busy" @click="play(myMatch)">
                <PlayIcon /> {{ myMatch.status === 'Playing' ? 'Voltar ao jogo' : 'Jogar' }}
              </Button>
            </div>

            <template v-if="tournament.status === 'Open'">
              <p v-if="!me" class="text-muted-foreground">
                <RouterLink
                  :to="{ name: 'login', query: { redirect: route.fullPath } }"
                  class="underline"
                >
                  Inicia sessão
                </RouterLink>
                para te inscreveres.
              </p>
              <template v-else-if="isPlayer">
                <Button
                  v-if="registered"
                  variant="outline"
                  class="w-full"
                  :disabled="busy"
                  @click="unregister"
                >
                  Sair do torneio
                </Button>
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
            </template>

            <div v-if="isAdmin && tournament.status === 'Open'" class="flex flex-wrap gap-2">
              <Button size="sm" :disabled="busy || tournament.players_count < 2" @click="start">
                Começar agora
              </Button>
              <Button size="sm" variant="destructive" :disabled="busy" @click="cancel">
                Cancelar torneio
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Jogadores</CardTitle>
          </CardHeader>
          <CardContent>
            <p v-if="!tournament.players.length" class="text-sm text-muted-foreground">
              Ainda ninguém se inscreveu.
            </p>
            <Table v-else>
              <TableHeader>
                <TableRow>
                  <TableHead>Jogador</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead class="text-right">Prémio</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="p in tournament.players" :key="p.id">
                  <TableCell>
                    {{ p.name }}
                    <span class="text-xs text-muted-foreground">({{ p.rating }})</span>
                  </TableCell>
                  <TableCell class="text-xs whitespace-normal">
                    {{ playerResult(p, tournament) }}
                  </TableCell>
                  <TableCell class="text-right">{{ p.prize_coins || '' }}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Quadro</CardTitle>
          <CardDescription v-if="!rounds.length">
            O quadro é sorteado quando o torneio começa.
          </CardDescription>
        </CardHeader>
        <CardContent v-if="rounds.length" class="overflow-x-auto">
          <div class="flex gap-4">
            <div v-for="r in rounds" :key="r.round" class="flex min-w-44 flex-1 flex-col">
              <p class="mb-2 text-sm font-medium">{{ r.name }}</p>
              <div class="flex flex-1 flex-col justify-around gap-3">
                <div v-for="m in r.matches" :key="m.id" class="rounded-md border text-sm">
                  <div
                    v-for="slot in ['player1', 'player2']"
                    :key="slot"
                    class="flex items-center gap-2 px-2 py-1 first:border-b"
                    :class="isWinner(m, slot) ? 'font-semibold' : 'text-muted-foreground'"
                  >
                    <span
                      class="size-3 shrink-0 rounded-full border"
                      :class="slot === 'player1' ? 'bg-stone-50' : 'bg-stone-900'"
                    />
                    <span class="flex-1 truncate">{{ slotName(m, slot) }}</span>
                    <Button
                      v-if="isAdmin && m.status === 'Ready'"
                      size="xs"
                      variant="ghost"
                      title="Vitória por falta de comparência"
                      :disabled="busy"
                      @click="walkover(m, m[slot])"
                    >
                      WO
                    </Button>
                  </div>
                  <div
                    v-if="m.status === 'Playing' || m.replays"
                    class="flex items-center gap-2 border-t px-2 py-1 text-xs text-muted-foreground"
                  >
                    <span v-if="m.replays">Repetição</span>
                    <Button
                      v-if="m.ws_game_id"
                      size="xs"
                      variant="outline"
                      class="ml-auto"
                      @click="watchGame(m)"
                    >
                      <EyeIcon /> Assistir
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  </template>
</template>
