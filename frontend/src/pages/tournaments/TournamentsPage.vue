<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { PlusIcon, TrophyIcon, UsersIcon } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api } from '@/lib/api'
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
const currency = computed(() => settingsStore.settings?.currency ?? 'Peões')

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
</script>

<template>
  <div class="mb-6">
    <h2 class="text-2xl font-semibold">Torneios</h2>
    <p class="text-sm text-muted-foreground">
      Eliminação direta: inscreve-te, joga os teus encontros e chega à final. Os jogos são públicos.
    </p>
  </div>

  <p
    v-if="error"
    class="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
  >
    {{ error }}
  </p>

  <div class="grid grid-cols-1 items-start gap-6" :class="isAdmin ? 'md:grid-cols-[20rem_minmax(0,1fr)]' : ''">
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
                <option v-for="n in TOURNAMENT_SIZES" :key="n" :value="n">{{ n }}</option>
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

    <div class="space-y-3">
      <p v-if="loading" class="text-sm text-muted-foreground">A carregar…</p>
      <p v-else-if="!tournaments.length" class="text-sm text-muted-foreground">
        Ainda não há torneios.
      </p>

      <RouterLink
        v-for="t in tournaments"
        :key="t.id"
        :to="{ name: 'tournament', params: { id: t.id } }"
        class="block"
      >
        <Card class="py-0 transition-colors hover:bg-muted/50">
          <CardContent class="flex flex-wrap items-center gap-4 py-4">
            <TrophyIcon class="size-5 text-amber-500" />
            <div class="min-w-0 flex-1">
              <p class="truncate font-medium">{{ t.name }}</p>
              <p class="text-xs text-muted-foreground">
                Inscrição {{ t.entry_fee }} {{ currency }} · {{ tournamentTime(t) }} · campeão
                recebe {{ t.prizes.champion }} {{ currency }}
                <template v-if="t.winner"> · venceu {{ t.winner.name }}</template>
              </p>
            </div>
            <span class="flex items-center gap-1 text-sm text-muted-foreground">
              <UsersIcon class="size-4" /> {{ t.players_count }}/{{ t.max_players }}
            </span>
            <Badge :variant="TOURNAMENT_STATUS[t.status].variant">
              {{ TOURNAMENT_STATUS[t.status].label }}
            </Badge>
          </CardContent>
        </Card>
      </RouterLink>
    </div>
  </div>
</template>
