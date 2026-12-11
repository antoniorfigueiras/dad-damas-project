<script setup>
// Ponto 19 — estatísticas e métricas da plataforma.
// "Agora" vem do servidor WS (através da API, a cada 10 s); o resto é do período escolhido.
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { RadioIcon } from '@lucide/vue'
import AdminTabs from '@/components/admin/AdminTabs.vue'
import BarList from '@/components/admin/charts/BarList.vue'
import TimeBars from '@/components/admin/charts/TimeBars.vue'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api } from '@/lib/api'
import { apiError } from '@/lib/admin'
import { defaultPeriod, formatEuros, formatNumber, periodParams } from '@/lib/finance'
import { END_REASONS, GAME_MODES, GAME_TYPES } from '@/lib/history'

// Cores das séries (validadas para daltonismo com o validador de paletas). A ordem é fixa: casual, competitivo, torneio.
const COLORS = { casual: '#1f4f8f', ranked: '#f47230', tournament: '#00a888' }
const LIVE_EVERY_MS = 10_000

const period = reactive(defaultPeriod())
const periodIsValid = computed(() => period.from && period.to && period.from <= period.to)

const data = ref(null)
const loading = ref(true)
const error = ref('')

async function load() {
  if (!periodIsValid.value) return
  loading.value = true
  error.value = ''
  try {
    data.value = (await api.get('/admin/stats', { params: periodParams(period) })).data
  } catch (e) {
    error.value = apiError(e, 'Não foi possível carregar as estatísticas.')
  } finally {
    loading.value = false
  }
}

// --- Agora (servidor WS) ------------------------------------------------------
const live = ref(null)
const liveAvailable = ref(true)
let timer

async function loadLive() {
  try {
    const response = (await api.get('/admin/stats/live')).data
    liveAvailable.value = response.available
    live.value = response.live
  } catch {
    liveAvailable.value = false
  }
}

const liveTime = computed(() =>
  live.value?.at
    ? new Date(live.value.at).toLocaleTimeString('pt-PT', { timeStyle: 'medium' })
    : '',
)

// --- Dados já prontos para os gráficos ----------------------------------------
const gameSeries = computed(() =>
  (data.value?.games.series ?? []).map((d) => ({
    bucket: d.bucket,
    casual: d.Casual,
    ranked: d.Ranked,
    tournament: d.Tournament,
  })),
)
const toItems = (obj, labels) =>
  Object.entries(obj ?? {}).map(([key, value]) => ({ label: labels?.[key] ?? key ?? '—', value }))
const OPENINGS = { Free: 'Livre', '2-move': 'Sorteio de 2 lances', '3-move': 'Sorteio de 3 lances' }
const resultItems = computed(() => {
  const r = data.value?.games.results
  return r
    ? [
        { label: 'Vitória das brancas', value: r.white },
        { label: 'Vitória das pretas', value: r.black },
        { label: 'Empate', value: r.draws },
      ]
    : []
})

watch(() => ({ ...period }), load)
onMounted(() => {
  load()
  loadLive()
  timer = setInterval(loadLive, LIVE_EVERY_MS)
})
// Ao sair da página, pára de perguntar ao servidor
onUnmounted(() => clearInterval(timer))
</script>

<template>
  <AdminTabs />

  <!-- Agora: só existe na memória do servidor WS -->
  <Card class="mb-6">
    <CardHeader class="flex-row items-center justify-between">
      <div>
        <CardTitle class="flex items-center gap-2"
          ><RadioIcon class="size-4 text-moss" /> Agora</CardTitle
        >
        <CardDescription>
          Do servidor de jogo, atualizado a cada 10 s{{ liveTime ? ` · ${liveTime}` : '' }}. Inclui
          jogos contra o bot e de convidados, que não ficam gravados.
        </CardDescription>
      </div>
    </CardHeader>
    <CardContent>
      <p v-if="!liveAvailable" class="text-sm text-destructive">
        O servidor de jogo não respondeu.
      </p>
      <div v-else-if="live" class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <div>
          <p class="text-sm text-muted-foreground">Utilizadores ligados</p>
          <p class="text-2xl font-bold">{{ live.users_online }}</p>
          <p class="text-xs text-muted-foreground">{{ live.sockets }} ligações</p>
        </div>
        <div>
          <p class="text-sm text-muted-foreground">Jogos a decorrer</p>
          <p class="text-2xl font-bold">{{ live.games_playing }}</p>
        </div>
        <div
          v-for="(label, key) in {
            casual: 'Casuais',
            ranked: 'Competitivos',
            tournament: 'Torneio',
            bot: 'Contra o bot',
          }"
          :key="key"
        >
          <p class="text-sm text-muted-foreground">{{ label }}</p>
          <p class="text-2xl font-bold">{{ live.games_by_mode?.[key] ?? 0 }}</p>
        </div>
        <div>
          <p class="text-sm text-muted-foreground">À espera no lobby</p>
          <p class="text-2xl font-bold">{{ live.games_waiting }}</p>
        </div>
        <div>
          <p class="text-sm text-muted-foreground">Espectadores</p>
          <p class="text-2xl font-bold">{{ live.spectators }}</p>
        </div>
      </div>
    </CardContent>
  </Card>

  <!-- Período (igual ao das finanças) -->
  <div class="mb-4 flex flex-wrap items-end gap-4">
    <div class="space-y-1">
      <Label for="st-from">De</Label>
      <Input id="st-from" v-model="period.from" type="date" class="w-40" />
    </div>
    <div class="space-y-1">
      <Label for="st-to">Até</Label>
      <Input id="st-to" v-model="period.to" type="date" class="w-40" />
    </div>
    <label class="flex h-9 items-center gap-2 text-sm">
      <input v-model="period.includeTests" type="checkbox" class="size-4" />
      Incluir contas de teste
    </label>
    <p v-if="!periodIsValid" class="text-sm text-destructive">
      A data inicial tem de ser anterior à final.
    </p>
    <p v-else-if="data" class="text-sm text-muted-foreground">
      Agrupado por {{ data.bucket === 'day' ? 'dia' : 'mês' }}
    </p>
  </div>

  <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
  <p v-else-if="loading && !data" class="text-sm text-muted-foreground">A carregar…</p>

  <div v-else-if="data" class="space-y-6" :class="{ 'opacity-60': loading }">
    <!-- Jogos -->
    <section class="space-y-3">
      <h3 class="font-semibold">Jogos gravados no período</h3>
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card class="gap-1 py-4"
          ><CardContent>
            <p class="text-sm text-muted-foreground">Terminados</p>
            <p class="text-2xl font-bold">{{ formatNumber(data.games.totals.ended) }}</p>
          </CardContent></Card
        >
        <Card class="gap-1 py-4"
          ><CardContent>
            <p class="text-sm text-muted-foreground">Interrompidos (reinício do servidor)</p>
            <p class="text-2xl font-bold">{{ formatNumber(data.games.totals.interrupted) }}</p>
          </CardContent></Card
        >
        <Card class="gap-1 py-4"
          ><CardContent>
            <p class="text-sm text-muted-foreground">Duração média</p>
            <p class="text-2xl font-bold">{{ data.games.totals.avg_minutes }} min</p>
          </CardContent></Card
        >
        <Card class="gap-1 py-4"
          ><CardContent>
            <p class="text-sm text-muted-foreground">Lances por jogo (média)</p>
            <p class="text-2xl font-bold">{{ data.games.totals.avg_moves }}</p>
          </CardContent></Card
        >
      </div>

      <Card>
        <CardHeader
          ><CardTitle>Jogos por {{ data.bucket === 'day' ? 'dia' : 'mês' }}</CardTitle></CardHeader
        >
        <CardContent>
          <TimeBars
            :data="gameSeries"
            :bucket="data.bucket"
            :series="[
              { key: 'casual', label: GAME_MODES.Casual, color: COLORS.casual },
              { key: 'ranked', label: GAME_MODES.Ranked, color: COLORS.ranked },
              { key: 'tournament', label: GAME_MODES.Tournament, color: COLORS.tournament },
            ]"
          />
        </CardContent>
      </Card>

      <div class="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Card
          ><CardHeader><CardTitle>Resultados</CardTitle></CardHeader>
          <CardContent><BarList :items="resultItems" /></CardContent
        ></Card>
        <Card
          ><CardHeader><CardTitle>Ritmo</CardTitle></CardHeader>
          <CardContent><BarList :items="toItems(data.games.by_type, GAME_TYPES)" /></CardContent
        ></Card>
        <Card
          ><CardHeader><CardTitle>Como terminam</CardTitle></CardHeader>
          <CardContent
            ><BarList :items="toItems(data.games.by_end_reason, END_REASONS)" /></CardContent
        ></Card>
        <Card
          ><CardHeader><CardTitle>Aberturas</CardTitle></CardHeader>
          <CardContent><BarList :items="toItems(data.games.by_opening, OPENINGS)" /></CardContent
        ></Card>
      </div>
    </section>

    <!-- Utilizadores -->
    <section class="space-y-3">
      <h3 class="font-semibold">Jogadores</h3>
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Card class="gap-1 py-4"
          ><CardContent>
            <p class="text-sm text-muted-foreground">Contas ativas</p>
            <p class="text-2xl font-bold">{{ formatNumber(data.users.totals.players) }}</p>
            <p class="text-xs text-muted-foreground">
              + {{ data.users.totals.admins }} administradores
            </p>
          </CardContent></Card
        >
        <Card class="gap-1 py-4"
          ><CardContent>
            <p class="text-sm text-muted-foreground">Jogaram no período</p>
            <p class="text-2xl font-bold">{{ formatNumber(data.users.totals.active) }}</p>
          </CardContent></Card
        >
        <Card class="gap-1 py-4"
          ><CardContent>
            <p class="text-sm text-muted-foreground">Novos registos</p>
            <p class="text-2xl font-bold">{{ formatNumber(data.users.totals.registrations) }}</p>
          </CardContent></Card
        >
        <Card class="gap-1 py-4"
          ><CardContent>
            <p class="text-sm text-muted-foreground">Bloqueados</p>
            <p class="text-2xl font-bold">{{ formatNumber(data.users.totals.blocked) }}</p>
          </CardContent></Card
        >
        <Card class="gap-1 py-4"
          ><CardContent>
            <p class="text-sm text-muted-foreground">Contas apagadas</p>
            <p class="text-2xl font-bold">{{ formatNumber(data.users.totals.deleted) }}</p>
          </CardContent></Card
        >
      </div>

      <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_18rem]">
        <Card
          ><CardHeader><CardTitle>Jogadores que jogaram</CardTitle></CardHeader>
          <CardContent>
            <TimeBars
              :data="data.users.series"
              :bucket="data.bucket"
              :height="150"
              :series="[{ key: 'active', label: 'Jogadores', color: COLORS.casual }]"
            /> </CardContent
        ></Card>
        <Card
          ><CardHeader><CardTitle>Novos registos</CardTitle></CardHeader>
          <CardContent>
            <TimeBars
              :data="data.users.series"
              :bucket="data.bucket"
              :height="150"
              :series="[{ key: 'registrations', label: 'Registos', color: COLORS.casual }]"
            /> </CardContent
        ></Card>
        <Card
          ><CardHeader><CardTitle>Mais ativos</CardTitle></CardHeader>
          <CardContent>
            <BarList
              :items="data.users.top_players.map((p) => ({ label: p.name, value: p.games }))"
            /> </CardContent
        ></Card>
      </div>
    </section>

    <!-- Economia (resumo; o detalhe está nas Finanças) -->
    <section class="space-y-3">
      <div class="flex items-baseline justify-between">
        <h3 class="font-semibold">Economia</h3>
        <RouterLink
          :to="{ name: 'admin-finance' }"
          class="text-sm font-semibold text-primary hover:underline"
        >
          Ver detalhe nas Finanças →
        </RouterLink>
      </div>
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card class="gap-1 py-4"
          ><CardContent>
            <p class="text-sm text-muted-foreground">Receita (taxas)</p>
            <p class="text-2xl font-bold text-moss">
              {{ formatEuros(data.economy.totals.fees_euros) }}
            </p>
          </CardContent></Card
        >
        <Card class="gap-1 py-4"
          ><CardContent>
            <p class="text-sm text-muted-foreground">Margem em Coroas</p>
            <p class="text-2xl font-bold">{{ formatNumber(data.economy.totals.platform_coins) }}</p>
          </CardContent></Card
        >
        <Card class="gap-1 py-4"
          ><CardContent>
            <p class="text-sm text-muted-foreground">Compras de Coroas</p>
            <p class="text-2xl font-bold">{{ formatEuros(data.economy.totals.purchases_euros) }}</p>
          </CardContent></Card
        >
        <Card class="gap-1 py-4"
          ><CardContent>
            <p class="text-sm text-muted-foreground">Coroas dos jogadores (agora)</p>
            <p class="text-2xl font-bold">
              {{ formatNumber(data.economy.totals.coins_in_circulation) }}
            </p>
          </CardContent></Card
        >
      </div>
      <Card>
        <CardHeader
          ><CardTitle
            >Receita em taxas por {{ data.bucket === 'day' ? 'dia' : 'mês' }}</CardTitle
          ></CardHeader
        >
        <CardContent>
          <TimeBars
            :data="data.economy.series"
            :bucket="data.bucket"
            :format="formatEuros"
            :height="150"
            :series="[{ key: 'fees_euros', label: 'Taxas', color: COLORS.casual }]"
          />
        </CardContent>
      </Card>
    </section>
  </div>
</template>
