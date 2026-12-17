<script setup>
// Falhas de pagamento: compras e levantamentos recusados pelo gateway no período,
// e levantamentos pendentes há mais de 10 minutos (o gateway nunca respondeu)
import { onMounted, ref, watch } from 'vue'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
import { formatEuros, periodParams } from '@/lib/finance'
import { PAYMENT_TYPES, TRANSACTION_LABELS } from '@/lib/payments'

const props = defineProps({ period: { type: Object, required: true } })

const data = ref(null)
const loading = ref(true)
const error = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    const response = await api.get('/admin/finance/issues', { params: periodParams(props.period) })
    data.value = response.data
  } catch (e) {
    error.value = apiError(e, 'Não foi possível carregar as falhas.')
  } finally {
    loading.value = false
  }
}

const who = (t) => t.user?.nickname ?? t.user?.name ?? `#${t.user_id}`

watch(() => ({ ...props.period }), load)
onMounted(load)
</script>

<template>
  <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
  <p v-else-if="loading && !data" class="text-sm text-muted-foreground">A carregar…</p>

  <div v-else-if="data" class="space-y-6" :class="{ 'opacity-60': loading }">
    <!-- Pendentes presos: o saldo já foi debitado mas o levantamento nunca foi confirmado -->
    <Card :class="data.stuck_pending.length ? 'border-destructive' : ''">
      <CardHeader>
        <CardTitle>Pendentes presos ({{ data.stuck_pending.length }})</CardTitle>
        <CardDescription>
          Levantamentos à espera do gateway há mais de 10 minutos. As Coroas já saíram do saldo do
          jogador: é preciso confirmar com o serviço de pagamentos se o dinheiro foi ou não enviado.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Desde</TableHead>
              <TableHead>Utilizador</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead class="text-right">Valor</TableHead>
              <TableHead>Método / referência</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableEmpty v-if="!data.stuck_pending.length" :colspan="5">Nenhum. ✓</TableEmpty>
            <TableRow v-for="t in data.stuck_pending" :key="t.id">
              <TableCell class="text-sm whitespace-nowrap">{{
                formatDateTime(t.created_at)
              }}</TableCell>
              <TableCell>{{ who(t) }}</TableCell>
              <TableCell>{{ TRANSACTION_LABELS[t.type] ?? t.type }}</TableCell>
              <TableCell class="text-right">{{ formatEuros(t.euros) }}</TableCell>
              <TableCell class="text-sm">
                {{ PAYMENT_TYPES[t.payment_type]?.label ?? '—' }} {{ t.payment_reference }}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>

    <div class="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Recusados no período ({{ data.failed.length }})</CardTitle>
          <CardDescription
            >O saldo não mudou (ou foi reposto). Mostra os 200 mais recentes.</CardDescription
          >
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Utilizador</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead class="text-right">Valor</TableHead>
                <TableHead>Método</TableHead>
                <TableHead>Motivo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableEmpty v-if="!data.failed.length" :colspan="6"
                >Nenhuma falha no período.</TableEmpty
              >
              <TableRow v-for="t in data.failed" :key="t.id">
                <TableCell class="text-sm whitespace-nowrap">{{
                  formatDateTime(t.created_at)
                }}</TableCell>
                <TableCell>{{ who(t) }}</TableCell>
                <TableCell>{{ TRANSACTION_LABELS[t.type] ?? t.type }}</TableCell>
                <TableCell class="text-right">{{ formatEuros(t.euros) }}</TableCell>
                <TableCell>{{ PAYMENT_TYPES[t.payment_type]?.label ?? '—' }}</TableCell>
                <TableCell class="max-w-56 text-sm text-muted-foreground">{{
                  t.description ?? '—'
                }}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Por método</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableBody>
              <TableEmpty v-if="!data.by_method.length" :colspan="3">—</TableEmpty>
              <TableRow v-for="m in data.by_method" :key="`${m.type}-${m.payment_type}`">
                <TableCell>{{ TRANSACTION_LABELS[m.type] ?? m.type }}</TableCell>
                <TableCell>{{ PAYMENT_TYPES[m.payment_type]?.label ?? '—' }}</TableCell>
                <TableCell class="text-right font-bold">{{ m.count }}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  </div>
</template>
