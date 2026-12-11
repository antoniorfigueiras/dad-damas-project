<script setup>
// Resumo do período: euros (taxas), Coroas (margem da plataforma), situação atual e uma linha por mês
import { onMounted, ref, watch } from 'vue'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
import { apiError } from '@/lib/admin'
import { formatEuros, formatNumber, monthLabel, periodParams } from '@/lib/finance'
import { TRANSACTION_LABELS } from '@/lib/payments'

const props = defineProps({ period: { type: Object, required: true } })

const data = ref(null)
const loading = ref(true)
const error = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    const response = await api.get('/admin/finance/summary', { params: periodParams(props.period) })
    data.value = response.data
  } catch (e) {
    error.value = apiError(e, 'Não foi possível carregar o resumo.')
  } finally {
    loading.value = false
  }
}

// Recarrega sempre que o período ou o interruptor das contas de teste mudam
watch(() => ({ ...props.period }), load)
onMounted(load)
</script>

<template>
  <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
  <p v-else-if="loading && !data" class="text-sm text-muted-foreground">A carregar…</p>

  <div v-else-if="data" class="space-y-6" :class="{ 'opacity-60': loading }">
    <!-- Receita em euros: só as taxas de 10% são da plataforma -->
    <section>
      <h3 class="mb-2 font-semibold">Euros no período</h3>
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card class="gap-1 py-4">
          <CardContent>
            <p class="text-sm text-muted-foreground">Compras de Coroas</p>
            <p class="text-2xl font-bold">{{ formatEuros(data.totals.purchases_euros) }}</p>
            <p class="text-xs text-muted-foreground">
              {{ data.totals.purchases_count }} pagamentos
            </p>
          </CardContent>
        </Card>
        <Card class="gap-1 py-4">
          <CardContent>
            <p class="text-sm text-muted-foreground">Levantamentos</p>
            <p class="text-2xl font-bold">{{ formatEuros(data.totals.withdrawals_euros) }}</p>
            <p class="text-xs text-muted-foreground">
              {{ data.totals.withdrawals_count }} levantamentos
            </p>
          </CardContent>
        </Card>
        <Card class="gap-1 py-4">
          <CardContent>
            <p class="text-sm text-muted-foreground">Saldo de caixa (entrou − saiu)</p>
            <p class="text-2xl font-bold">{{ formatEuros(data.totals.net_euros) }}</p>
          </CardContent>
        </Card>
        <Card class="gap-1 border-moss py-4">
          <CardContent>
            <p class="text-sm text-muted-foreground">Receita: taxas de 10%</p>
            <p class="text-2xl font-bold text-moss">{{ formatEuros(data.totals.fees_euros) }}</p>
          </CardContent>
        </Card>
      </div>
    </section>

    <!-- Margem em Coroas: o que fica na plataforma com os jogos, torneios e a loja -->
    <section>
      <h3 class="mb-2 font-semibold">Coroas no período</h3>
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card class="gap-1 py-4">
          <CardContent>
            <p class="text-sm text-muted-foreground">Inscrições − prémios − reembolsos</p>
            <p class="text-2xl font-bold">{{ formatNumber(data.totals.games_margin_coins) }}</p>
            <p class="text-xs text-muted-foreground">
              {{ formatNumber(data.totals.entry_fees_coins) }} −
              {{ formatNumber(data.totals.prizes_coins) }} −
              {{ formatNumber(data.totals.refunds_coins) }}
            </p>
          </CardContent>
        </Card>
        <Card class="gap-1 py-4">
          <CardContent>
            <p class="text-sm text-muted-foreground">Vendas da loja</p>
            <p class="text-2xl font-bold">{{ formatNumber(data.totals.shop_coins) }}</p>
          </CardContent>
        </Card>
        <Card class="gap-1 border-moss py-4">
          <CardContent>
            <p class="text-sm text-muted-foreground">Margem da plataforma</p>
            <p class="text-2xl font-bold text-moss">
              {{ formatNumber(data.totals.platform_coins) }}
            </p>
          </CardContent>
        </Card>
        <Card class="gap-1 py-4">
          <CardContent>
            <p class="text-sm text-muted-foreground">Bónus oferecidos</p>
            <p class="text-2xl font-bold">{{ formatNumber(data.totals.bonus_coins) }}</p>
          </CardContent>
        </Card>
      </div>
    </section>

    <!-- Situação atual: as Coroas dos jogadores são uma dívida da plataforma em euros -->
    <Card>
      <CardHeader><CardTitle>Situação neste momento</CardTitle></CardHeader>
      <CardContent class="grid gap-4 sm:grid-cols-4">
        <div>
          <p class="text-sm text-muted-foreground">Coroas dos jogadores</p>
          <p class="text-xl font-bold">{{ formatNumber(data.now.coins_in_circulation) }}</p>
        </div>
        <div>
          <p class="text-sm text-muted-foreground">Valem (a 10 por €)</p>
          <p class="text-xl font-bold">{{ formatEuros(data.now.liability_euros) }}</p>
        </div>
        <div>
          <p class="text-sm text-muted-foreground">Caixa desde o início</p>
          <p class="text-xl font-bold">{{ formatEuros(data.now.net_cash_euros) }}</p>
        </div>
        <div>
          <p class="text-sm text-muted-foreground">Cobertura (caixa − valor)</p>
          <p
            class="text-xl font-bold"
            :class="data.now.coverage_euros < 0 ? 'text-destructive' : 'text-moss'"
          >
            {{ formatEuros(data.now.coverage_euros) }}
          </p>
        </div>
      </CardContent>
    </Card>

    <div class="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader><CardTitle>Por mês</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mês</TableHead>
                <TableHead class="text-right">Compras</TableHead>
                <TableHead class="text-right">Levantamentos</TableHead>
                <TableHead class="text-right">Taxas</TableHead>
                <TableHead class="text-right">Margem (Coroas)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableEmpty v-if="!data.months.length" :colspan="5"
                >Sem movimentos no período.</TableEmpty
              >
              <TableRow v-for="m in data.months" :key="m.month">
                <TableCell>{{ monthLabel(m.month) }}</TableCell>
                <TableCell class="text-right">{{ formatEuros(m.purchases_euros) }}</TableCell>
                <TableCell class="text-right">{{ formatEuros(m.withdrawals_euros) }}</TableCell>
                <TableCell class="text-right">{{ formatEuros(m.fees_euros) }}</TableCell>
                <TableCell class="text-right">{{ formatNumber(m.platform_coins) }}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Por tipo (concluídas)</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableBody>
              <TableEmpty v-if="!data.by_type.length" :colspan="3">Sem movimentos.</TableEmpty>
              <TableRow v-for="t in data.by_type" :key="t.type">
                <TableCell>{{ TRANSACTION_LABELS[t.type] ?? t.type }}</TableCell>
                <TableCell class="text-right">{{ t.count }}×</TableCell>
                <TableCell class="text-right">{{ formatNumber(t.coins) }}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  </div>
</template>
