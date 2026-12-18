<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { PlusIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import EmptyState from '@/components/layout/EmptyState.vue'
import LoadingState from '@/components/layout/LoadingState.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import ResultStamp from '@/components/layout/ResultStamp.vue'
import { api } from '@/lib/api'
import { playSound } from '@/lib/sounds'
import { TOURNAMENT_SIZES, TOURNAMENT_STATUS, tournamentTime } from '@/lib/tournaments'
import { useAuthStore } from '@/stores/auth'
import { useSettingsStore } from '@/stores/settings'

const router = useRouter()
const authStore = useAuthStore()
const settingsStore = useSettingsStore()

const tournaments = ref([])
const loading = ref(true)
const error = ref('')
const busy = ref(false)

const isAdmin = computed(() => authStore.isLoggedIn && authStore.user?.type === 'A')
const currency = computed(() => settingsStore.settings?.currency ?? 'Coroas')
// Ponto 18: o administrador escolhe os tamanhos permitidos
const sizes = computed(() => settingsStore.settings?.tournament_sizes ?? TOURNAMENT_SIZES)

const form = ref({
  name: '',
  description: '',
  entry_fee: 20,
  max_players: 8,
  time_base_minutes: 5,
  time_increment_seconds: 3,
})

const selectClass =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

async function load() {
  try {
    const response = await api.get('/tournaments')
    tournaments.value = response.data
    // Um "toc" por pionés, quando cada cartaz fica pregado
    tournaments.value.slice(0, MAX_STAGGER).forEach((_, i) => playSound('pin', pinAt(i)))
  } catch {
    error.value = 'Não foi possível carregar os torneios.'
  } finally {
    loading.value = false
  }
}

async function createTournament() {
  busy.value = true
  error.value = ''
  try {
    const response = await api.post('/tournaments', {
      ...form.value,
      entry_fee: Number(form.value.entry_fee),
      max_players: Number(form.value.max_players),
      time_base_minutes: Number(form.value.time_base_minutes),
      time_increment_seconds: Number(form.value.time_increment_seconds),
    })
    router.push({ name: 'tournament', params: { id: response.data.id } })
  } catch (e) {
    error.value = e.response?.data?.message ?? 'Não foi possível criar o torneio.'
  } finally {
    busy.value = false
  }
}

onMounted(() => {
  settingsStore.load().catch(() => {})
  load()
})

// Cartazes um pouco tortos, como se tivessem sido pregados à mão
const TILT = [-1.2, 0.8, -0.4, 1.1, -0.9, 0.5]

// Os cartazes entram um a um (os primeiros 8; os outros ao mesmo tempo que o 8.º)
const MAX_STAGGER = 8
const delayOf = (i) => Math.min(i, MAX_STAGGER - 1) * 0.12
const pinAt = (i) => delayOf(i) + 0.36
const ACTION = {
  Open: 'Ver e inscrever',
  Running: 'Ver quadro',
  Finished: 'Ver resultados',
  Cancelled: 'Ver torneio',
}

const shortDate = (iso) =>
  new Date(iso).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' })

// Linha por cima do nome do torneio
function kicker(t) {
  if (t.status === 'Open') return 'Começa quando encher'
  if (t.status === 'Running')
    return t.started_at ? `Desde ${shortDate(t.started_at)}` : 'A decorrer'
  if (t.status === 'Finished' && t.ended_at) return shortDate(t.ended_at)
  return TOURNAMENT_STATUS[t.status].label
}
</script>

<template>
  <PageHeader title="Torneios" subtitle="Eliminação direta" />

  <p
    v-if="error"
    class="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
  >
    {{ error }}
  </p>

  <div
    class="grid grid-cols-1 items-start gap-6"
    :class="isAdmin ? 'md:grid-cols-[20rem_minmax(0,1fr)]' : ''"
  >
    <Card v-if="isAdmin">
      <CardHeader>
        <CardTitle>Novo torneio</CardTitle>
        <CardDescription>Começa sozinho quando o quadro fica completo.</CardDescription>
      </CardHeader>
      <CardContent>
        <form class="space-y-4" @submit.prevent="createTournament">
          <div class="space-y-2">
            <Label for="name">Nome</Label>
            <Input id="name" v-model="form.name" maxlength="80" required />
          </div>
          <div class="space-y-2">
            <Label for="description">Descrição</Label>
            <Input id="description" v-model="form.description" maxlength="1000" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-2">
              <Label for="fee">Inscrição ({{ currency }})</Label>
              <Input id="fee" v-model="form.entry_fee" type="number" min="0" max="1000" required />
            </div>
            <div class="space-y-2">
              <Label for="size">Jogadores</Label>
              <select id="size" v-model="form.max_players" :class="selectClass">
                <option v-for="n in sizes" :key="n" :value="n">{{ n }}</option>
              </select>
            </div>
            <div class="space-y-2">
              <Label for="base">Minutos</Label>
              <Input
                id="base"
                v-model="form.time_base_minutes"
                type="number"
                min="1"
                max="60"
                required
              />
            </div>
            <div class="space-y-2">
              <Label for="inc">Seg. por lance</Label>
              <Input
                id="inc"
                v-model="form.time_increment_seconds"
                type="number"
                min="0"
                max="60"
                required
              />
            </div>
          </div>
          <Button type="submit" class="w-full" :disabled="busy || !form.name.trim()">
            <PlusIcon /> Criar torneio
          </Button>
        </form>
      </CardContent>
    </Card>

    <!-- Quadro de cortiça com um cartaz por torneio -->
    <div
      class="cork rounded-md border-[10px] border-[#7a4a26] p-5 shadow-[0_8px_20px_rgba(60,35,15,.25)] sm:p-7"
    >
      <LoadingState v-if="loading">A afixar os cartazes…</LoadingState>
      <EmptyState v-else-if="!tournaments.length">
        <span
          class="inline-block -rotate-1 bg-[#fffdf6] px-4 py-1.5 shadow-[0_3px_6px_rgba(0,0,0,.2)]"
          >Ainda não há torneios.</span
        >
      </EmptyState>

      <ul class="grid grid-cols-1 gap-7 sm:grid-cols-2 xl:grid-cols-3">
        <li
          v-for="(t, i) in tournaments"
          :key="t.id"
          class="cartaz relative"
          :style="{ transform: `rotate(${TILT[i % TILT.length]}deg)`, '--delay': `${delayOf(i)}s` }"
        >
          <!-- Pionés -->
          <span
            class="pione absolute -top-2 left-1/2 z-10 size-4 -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#f08a6c,#b8432c)] shadow-[0_2px_3px_rgba(0,0,0,.35)]"
          />
          <article class="overflow-hidden bg-card shadow-[0_8px_16px_rgba(40,25,10,.3)]">
            <div class="azulejos relative h-16 border-b-[3px] border-primary">
              <ResultStamp
                :kind="TOURNAMENT_STATUS[t.status].kind"
                class="absolute top-3 right-3 bg-card/95 text-[11px]"
              >
                {{ TOURNAMENT_STATUS[t.status].label }}
              </ResultStamp>
            </div>
            <div class="px-5 pt-4 pb-5 text-center">
              <p class="font-heading text-xs font-bold tracking-[.12em] text-brick uppercase">
                {{ kicker(t) }}
              </p>
              <h2 class="mt-1 text-2xl leading-tight font-bold text-primary">{{ t.name }}</h2>
              <dl class="my-4 grid grid-cols-3 border-y py-3">
                <div class="flex flex-col-reverse">
                  <dt class="text-xs text-muted-foreground">jogadores</dt>
                  <dd class="font-heading text-xl font-bold">
                    {{ t.players_count }}/{{ t.max_players }}
                  </dd>
                </div>
                <div class="flex flex-col-reverse">
                  <dt class="text-xs text-muted-foreground">ritmo</dt>
                  <dd class="font-heading text-xl font-bold">
                    {{ tournamentTime(t).replace(/ /g, '') }}
                  </dd>
                </div>
                <div class="flex flex-col-reverse">
                  <dt class="text-xs text-muted-foreground">inscrição</dt>
                  <dd class="font-heading text-xl font-bold">{{ t.entry_fee }}</dd>
                </div>
              </dl>
              <p class="text-sm text-ink-soft">
                <template v-if="t.winner">
                  Campeão: <b>{{ t.winner.name }}</b>
                </template>
                <template v-else>
                  Campeão leva <b>{{ t.prizes.champion }} {{ currency }}</b>
                </template>
              </p>
              <Button class="mt-4" :variant="t.status === 'Open' ? 'default' : 'outline'" as-child>
                <RouterLink :to="{ name: 'tournament', params: { id: t.id } }">
                  {{ ACTION[t.status] }}
                </RouterLink>
              </Button>
            </div>
          </article>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
/* Cortiça: fundo areia com pontinhos */
.cork {
  background-color: #d9c49b;
  background-image: radial-gradient(rgb(120 90 50 / 0.25) 1px, transparent 1.2px);
  background-size: 7px 7px;
}
</style>
