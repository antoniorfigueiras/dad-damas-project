<script setup>
// Reconciliação: compara o saldo de cada jogador com a soma das suas transações.
// Só deteta e mostra; corrigir um saldo fica fora da aplicação (decisão do ponto 20).
import { onMounted, ref } from 'vue'
import { RefreshCwIcon } from '@lucide/vue'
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
import { apiError, formatDateTime } from '@/lib/admin'
import { formatNumber } from '@/lib/finance'

const data = ref(null)
const loading = ref(true)
const error = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    const response = await api.get('/admin/finance/reconciliation')
    data.value = response.data
  } catch (e) {
    error.value = apiError(e, 'Não foi possível fazer a reconciliação.')
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Saldos vs. transações</CardTitle>
      <CardDescription>
        Verifica todas as contas de jogador (também as apagadas e as de teste), independentemente do
        período. Para cada uma, o saldo guardado tem de ser igual à soma das transações que não
        falharam.
      </CardDescription>
    </CardHeader>
    <CardContent class="space-y-4">
      <div class="flex flex-wrap items-center gap-3">
        <Button variant="outline" size="sm" :disabled="loading" @click="load">
          <RefreshCwIcon class="size-4" :class="{ 'animate-spin': loading }" /> Verificar de novo
        </Button>
        <span v-if="data" class="text-sm text-muted-foreground"
          >Última verificação: {{ formatDateTime(data.checked_at) }}</span
        >
      </div>

      <p v-if="error" class="text-sm text-destructive">{{ error }}</p>

      <template v-else-if="data">
        <p
          v-if="!data.mismatches.length"
          class="rounded-md bg-moss/10 px-4 py-3 font-semibold text-moss"
        >
          ✓ As {{ data.checked }} contas batem certo com o livro-razão.
        </p>

        <template v-else>
          <p class="rounded-md bg-destructive/10 px-4 py-3 font-semibold text-destructive">
            {{ data.mismatches.length }} de {{ data.checked }} contas não batem certo (diferença
            total: {{ formatNumber(data.total_difference) }} Coroas).
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Utilizador</TableHead>
                <TableHead class="text-right">Saldo guardado</TableHead>
                <TableHead class="text-right">Soma das transações</TableHead>
                <TableHead class="text-right">Diferença</TableHead>
                <TableHead class="text-right">Transações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="u in data.mismatches" :key="u.id">
                <TableCell>
                  <RouterLink
                    :to="{ name: 'admin-user', params: { id: u.id } }"
                    class="font-medium hover:underline"
                  >
                    {{ u.nickname ?? u.name }}
                  </RouterLink>
                  <Badge v-if="u.deleted_at" variant="outline" class="ml-2">Apagada</Badge>
                  <span class="block text-xs text-muted-foreground">{{ u.email }}</span>
                </TableCell>
                <TableCell class="text-right font-mono">{{
                  formatNumber(u.coins_balance)
                }}</TableCell>
                <TableCell class="text-right font-mono">{{
                  formatNumber(u.ledger_balance)
                }}</TableCell>
                <TableCell class="text-right font-mono font-bold text-destructive">
                  {{ u.difference > 0 ? '+' : '' }}{{ formatNumber(u.difference) }}
                </TableCell>
                <TableCell class="text-right">{{ u.transactions }}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </template>
      </template>
    </CardContent>
  </Card>
</template>
