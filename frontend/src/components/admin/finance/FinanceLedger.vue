<script setup>
// Livro-razão: todas as transações do período, com filtros, paginação e exportação para CSV
import { onMounted, reactive, ref, watch } from 'vue'
import { DownloadIcon } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { api } from '@/lib/api'
import { apiError, formatDateTime } from '@/lib/admin'
import { downloadLedgerCsv, formatEuros, formatNumber, periodParams } from '@/lib/finance'
import { PAYMENT_TYPES, STATUS_LABELS, TRANSACTION_LABELS } from '@/lib/payments'

const props = defineProps({ period: { type: Object, required: true } })

const filters = reactive({ type: '', status: '', payment_type: '', q: '' })
const rows = ref([])
const page = ref(1)
const lastPage = ref(1)
const total = ref(0)
const loading = ref(true)
const exporting = ref(false)
const error = ref('')

const selectClass =
  'h-9 rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

// Período + filtros, sem os filtros vazios (a exportação usa exatamente os mesmos)
function params() {
  const p = periodParams(props.period)
  for (const [key, value] of Object.entries(filters)) if (value) p[key] = value
  return p
}

async function load(newPage = 1) {
  loading.value = true
  error.value = ''
  try {
    const response = await api.get('/admin/finance/transactions', {
      params: { ...params(), page: newPage },
    })
    rows.value = response.data.data
    page.value = response.data.current_page
    lastPage.value = response.data.last_page
    total.value = response.data.total
  } catch (e) {
    error.value = apiError(e, 'Não foi possível carregar os movimentos.')
  } finally {
    loading.value = false
  }
}

async function exportCsv() {
  exporting.value = true
  error.value = ''
  try {
    await downloadLedgerCsv(params())
  } catch {
    error.value = 'Não foi possível exportar.'
  } finally {
    exporting.value = false
  }
}

// A pesquisa de texto espera 300 ms depois da última tecla; o resto recarrega logo
let timer
watch(
  () => filters.q,
  () => {
    clearTimeout(timer)
    timer = setTimeout(() => load(1), 300)
  },
)
watch(
  () => [filters.type, filters.status, filters.payment_type, { ...props.period }],
  () => load(1),
)
onMounted(() => load(1))
</script>

<template>
  <div class="mb-4 flex flex-wrap items-center gap-2">
    <Input
      v-model="filters.q"
      placeholder="Utilizador (nome, email, nickname ou n.º)"
      class="w-72"
    />
    <select v-model="filters.type" :class="selectClass" aria-label="Tipo">
      <option value="">Todos os tipos</option>
      <option v-for="(label, value) in TRANSACTION_LABELS" :key="value" :value="value">
        {{ label }}
      </option>
    </select>
    <select v-model="filters.status" :class="selectClass" aria-label="Estado">
      <option value="">Todos os estados</option>
      <option v-for="(label, value) in STATUS_LABELS" :key="value" :value="value">
        {{ label }}
      </option>
    </select>
    <select v-model="filters.payment_type" :class="selectClass" aria-label="Método">
      <option value="">Todos os métodos</option>
      <option v-for="(method, value) in PAYMENT_TYPES" :key="value" :value="value">
        {{ method.label }}
      </option>
    </select>
    <Button variant="outline" class="ml-auto" :disabled="exporting || !total" @click="exportCsv">
      <DownloadIcon class="size-4" /> {{ exporting ? 'A exportar…' : 'Exportar CSV' }}
    </Button>
  </div>

  <p v-if="error" class="mb-3 text-sm text-destructive">{{ error }}</p>

  <Card class="py-0">
    <CardContent class="px-0" :class="{ 'opacity-60': loading }">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead class="pl-4">Data</TableHead>
            <TableHead>Utilizador</TableHead>
            <TableHead>Tipo</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead class="text-right">Coroas</TableHead>
            <TableHead class="text-right">Euros</TableHead>
            <TableHead>Método</TableHead>
            <TableHead class="pr-4">Detalhe</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableEmpty v-if="!loading && !rows.length" :colspan="8"
            >Sem movimentos com estes filtros.</TableEmpty
          >
          <TableRow v-for="t in rows" :key="t.id">
            <TableCell class="pl-4 text-sm whitespace-nowrap">{{
              formatDateTime(t.created_at)
            }}</TableCell>
            <TableCell>
              <RouterLink
                v-if="t.user"
                :to="{ name: 'admin-user', params: { id: t.user_id } }"
                class="font-medium hover:underline"
              >
                {{ t.user.nickname ?? t.user.name }}
              </RouterLink>
              <span v-else class="text-muted-foreground">#{{ t.user_id }}</span>
            </TableCell>
            <TableCell>{{ TRANSACTION_LABELS[t.type] ?? t.type }}</TableCell>
            <TableCell>
              <Badge
                :variant="
                  t.status === 'Failed'
                    ? 'destructive'
                    : t.status === 'Pending'
                      ? 'outline'
                      : 'secondary'
                "
              >
                {{ STATUS_LABELS[t.status] }}
              </Badge>
            </TableCell>
            <TableCell
              class="text-right font-mono"
              :class="t.status === 'Failed' ? 'line-through' : ''"
            >
              {{ t.coins > 0 ? '+' : '' }}{{ formatNumber(t.coins) }}
            </TableCell>
            <TableCell class="text-right">
              <template v-if="t.euros">
                {{ formatEuros(t.euros) }}
                <span class="block text-xs text-muted-foreground"
                  >taxa {{ formatEuros(t.fee_euros) }}</span
                >
              </template>
              <span v-else class="text-muted-foreground">—</span>
            </TableCell>
            <TableCell>{{ PAYMENT_TYPES[t.payment_type]?.label ?? '—' }}</TableCell>
            <TableCell class="max-w-56 pr-4 text-sm text-muted-foreground">
              {{
                t.description ??
                (t.game_id
                  ? `Jogo #${t.game_id}`
                  : t.tournament_id
                    ? `Torneio #${t.tournament_id}`
                    : '—')
              }}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </CardContent>
  </Card>

  <div class="mt-4 flex items-center justify-between text-sm">
    <span class="text-muted-foreground">{{ total }} movimentos</span>
    <div class="flex items-center gap-2">
      <Button variant="outline" size="sm" :disabled="page <= 1 || loading" @click="load(page - 1)"
        >Anterior</Button
      >
      <span>Página {{ page }} de {{ lastPage }}</span>
      <Button
        variant="outline"
        size="sm"
        :disabled="page >= lastPage || loading"
        @click="load(page + 1)"
      >
        Seguinte
      </Button>
    </div>
  </div>
</template>
