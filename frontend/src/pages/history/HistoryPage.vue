<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { PlayIcon } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { api } from '@/lib/api'
import { GAME_MODES, GAME_TYPES, playerName, ratingChangeFor, resultFor } from '@/lib/history'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const me = computed(() => authStore.user)

const games = ref([])
const page = ref(1)
const lastPage = ref(1)
const mode = ref('')
const loading = ref(true)
const error = ref('')

const selectClass =
  'h-9 rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

async function load(newPage = 1) {
  loading.value = true
  error.value = ''
  try {
    const params = { mine: 1, page: newPage }
    if (mode.value) params.mode = mode.value
    const response = await api.get('/games', { params })
    games.value = response.data.data
    page.value = response.data.current_page
    lastPage.value = response.data.last_page
  } catch {
    error.value = 'Não foi possível carregar o histórico.'
  } finally {
    loading.value = false
  }
}

const opponent = (g) => (g.player1_user_id === me.value?.id ? g.player2 : g.player1)
const myColor = (g) => (g.player1_user_id === me.value?.id ? 'Brancas' : 'Pretas')
const date = (g) =>
  new Date(g.began_at ?? g.created_at).toLocaleString('pt-PT', {
    dateStyle: 'short',
    timeStyle: 'short',
  })

watch(mode, () => load(1))
onMounted(() => load(1))
</script>

<template>
  <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h2 class="text-2xl font-semibold">Histórico</h2>
      <p class="text-sm text-muted-foreground">
        Os teus jogos com outros jogadores. Os jogos contra o bot e entre convidados não ficam
        guardados.
      </p>
    </div>
    <select v-model="mode" :class="selectClass" aria-label="Modo">
      <option value="">Todos os modos</option>
      <option v-for="(label, value) in GAME_MODES" :key="value" :value="value">{{ label }}</option>
    </select>
  </div>

  <p
    v-if="error"
    class="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
  >
    {{ error }}
  </p>

  <Card class="py-0">
    <CardContent class="px-0">
      <p v-if="loading" class="p-6 text-sm text-muted-foreground">A carregar…</p>
      <p v-else-if="!games.length" class="p-6 text-sm text-muted-foreground">
        Ainda não tens jogos guardados.
        <RouterLink to="/lobby" class="underline">Vai jogar!</RouterLink>
      </p>
      <Table v-else>
        <TableHeader>
          <TableRow>
            <TableHead class="pl-6">Data</TableHead>
            <TableHead>Adversário</TableHead>
            <TableHead>Modo</TableHead>
            <TableHead>Resultado</TableHead>
            <TableHead class="text-right">Lances</TableHead>
            <TableHead class="text-right">Rating</TableHead>
            <TableHead class="pr-6" />
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="g in games" :key="g.id">
            <TableCell class="pl-6 text-muted-foreground">{{ date(g) }}</TableCell>
            <TableCell>
              {{ playerName(opponent(g)) }}
              <span class="text-xs text-muted-foreground">(jogaste de {{ myColor(g) }})</span>
            </TableCell>
            <TableCell>
              {{ GAME_MODES[g.mode] ?? g.mode }}
              <span class="text-xs text-muted-foreground"
                >· {{ GAME_TYPES[g.type] ?? g.type }}</span
              >
            </TableCell>
            <TableCell>
              <Badge :variant="resultFor(g, me?.id).variant">{{
                resultFor(g, me?.id).label
              }}</Badge>
            </TableCell>
            <TableCell class="text-right">{{ g.total_moves ?? '' }}</TableCell>
            <TableCell class="text-right font-medium">{{ ratingChangeFor(g, me?.id) }}</TableCell>
            <TableCell class="pr-6 text-right">
              <Button v-if="g.status !== 'Playing'" size="xs" variant="outline" as-child>
                <RouterLink :to="{ name: 'replay', params: { id: g.id } }">
                  <PlayIcon /> Rever
                </RouterLink>
              </Button>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </CardContent>
  </Card>

  <div v-if="lastPage > 1" class="mt-4 flex items-center justify-center gap-3 text-sm">
    <Button size="sm" variant="outline" :disabled="page <= 1 || loading" @click="load(page - 1)">
      Anterior
    </Button>
    <span class="text-muted-foreground">Página {{ page }} de {{ lastPage }}</span>
    <Button
      size="sm"
      variant="outline"
      :disabled="page >= lastPage || loading"
      @click="load(page + 1)"
    >
      Seguinte
    </Button>
  </div>
</template>
