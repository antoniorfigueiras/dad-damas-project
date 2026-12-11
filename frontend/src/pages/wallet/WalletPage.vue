<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { ArrowDownToLineIcon, ArrowUpFromLineIcon, WalletIcon } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useWalletStore } from '@/stores/wallet'
import { PAYMENT_TYPES, STATUS_LABELS, TRANSACTION_LABELS, isValidReference } from '@/lib/payments'
import { useAuthStore } from '@/stores/auth'

const walletStore = useWalletStore()
const authStore = useAuthStore()

const selectClass =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

const operation = ref('purchase')
const paymentType = ref('MBWAY')
const reference = ref('')
const euros = ref(5)
const busy = ref(false)
const error = ref('')
const success = ref('')

const info = computed(() => walletStore.info)
const method = computed(() => PAYMENT_TYPES[paymentType.value])
const value = computed(() => Number(euros.value))

const valueIsValid = computed(
  () =>
    Number.isInteger(value.value) &&
    value.value >= (info.value?.min_euros ?? 1) &&
    value.value <= (info.value?.max_euros ?? 99),
)
const referenceIsValid = computed(() => isValidReference(paymentType.value, reference.value))

// Peões recebidos numa compra / custo de um levantamento, já com a taxa
const coins = computed(() => {
  if (!info.value || !valueIsValid.value) return null
  const base = value.value * info.value.coins_per_euro
  return operation.value === 'purchase'
    ? Math.floor((base * (100 - info.value.fee_percent)) / 100)
    : Math.ceil((base * (100 + info.value.fee_percent)) / 100)
})

const notEnoughCoins = computed(
  () => operation.value === 'withdraw' && coins.value !== null && coins.value > info.value.balance,
)

const canSubmit = computed(
  () => !busy.value && valueIsValid.value && referenceIsValid.value && !notEnoughCoins.value,
)

watch(paymentType, () => {
  reference.value = ''
})

watch(operation, () => {
  error.value = ''
  success.value = ''
})

onMounted(() => {
  walletStore.fetchWallet()
  walletStore.fetchTransactions(1)
})

async function submit() {
  busy.value = true
  error.value = ''
  success.value = ''
  const payment = { type: paymentType.value, reference: reference.value, value: value.value }
  try {
    if (operation.value === 'purchase') {
      const res = await walletStore.purchase(payment)
      success.value = `Compra concluída: +${res.transaction.coins} ${info.value.currency}.`
    } else {
      await walletStore.withdraw(payment)
      success.value = `Levantamento de ${value.value} € concluído.`
    }
    reference.value = ''
    authStore.fetchUser().catch(() => {})
  } catch (e) {
    const data = e.response?.data
    error.value = data?.errors
      ? Object.values(data.errors).flat().join(' ')
      : (data?.message ?? 'Não foi possível concluir a operação.')
  } finally {
    busy.value = false
  }
}

function changeFilter() {
  walletStore.fetchTransactions(1)
}

const formatDate = (iso) => new Date(iso).toLocaleString('pt-PT')
const formatCoins = (n) => (n > 0 ? `+${n}` : `${n}`)
</script>

<template>
  <div class="mb-6">
    <h2 class="text-2xl font-semibold">Carteira</h2>
    <p class="text-sm text-muted-foreground">
      Compra {{ info?.currency ?? 'Peões' }} para jogos competitivos e torneios, ou levanta os teus
      prémios.
    </p>
  </div>

  <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
    <div class="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle class="flex items-center gap-2"><WalletIcon class="size-4" /> Saldo</CardTitle>
          <CardDescription v-if="info">
            1 € = {{ info.coins_per_euro }} {{ info.currency }} · taxa de {{ info.fee_percent }}% em
            compras e levantamentos
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p class="text-3xl font-semibold">
            {{ info?.balance ?? '–' }}
            <span class="text-base font-normal text-muted-foreground">{{ info?.currency }}</span>
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div class="grid grid-cols-2 gap-2">
            <Button
              :variant="operation === 'purchase' ? 'default' : 'outline'"
              @click="operation = 'purchase'"
            >
              <ArrowDownToLineIcon /> Comprar
            </Button>
            <Button
              :variant="operation === 'withdraw' ? 'default' : 'outline'"
              @click="operation = 'withdraw'"
            >
              <ArrowUpFromLineIcon /> Levantar
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <form class="space-y-4" @submit.prevent="submit">
            <div class="space-y-2">
              <Label for="payment-type">Método de pagamento</Label>
              <select id="payment-type" v-model="paymentType" :class="selectClass">
                <option v-for="(m, key) in PAYMENT_TYPES" :key="key" :value="key">
                  {{ m.label }}
                </option>
              </select>
            </div>

            <div class="space-y-2">
              <Label for="reference">Referência</Label>
              <Input
                id="reference"
                v-model.trim="reference"
                :placeholder="method.placeholder"
                :aria-invalid="reference !== '' && !referenceIsValid"
                autocomplete="off"
              />
              <p class="text-xs text-muted-foreground">{{ method.hint }}</p>
            </div>

            <div class="space-y-2">
              <Label for="euros">
                {{ operation === 'purchase' ? 'Valor a pagar (€)' : 'Valor a receber (€)' }}
              </Label>
              <Input
                id="euros"
                v-model="euros"
                type="number"
                step="1"
                :min="info?.min_euros ?? 1"
                :max="info?.max_euros ?? 99"
                :aria-invalid="!valueIsValid"
              />
              <p v-if="!valueIsValid" class="text-xs text-destructive">
                Valor inteiro entre {{ info?.min_euros ?? 1 }} e {{ info?.max_euros ?? 99 }} €.
              </p>
            </div>

            <p v-if="coins !== null" class="rounded-md bg-muted px-3 py-2 text-sm">
              <template v-if="operation === 'purchase'">
                Recebes <strong>{{ coins }} {{ info.currency }}</strong>
              </template>
              <template v-else>
                Custa <strong>{{ coins }} {{ info.currency }}</strong> do teu saldo
              </template>
            </p>
            <p v-if="notEnoughCoins" class="text-sm text-destructive">Saldo insuficiente.</p>
            <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
            <p v-if="success" class="text-sm text-emerald-600">{{ success }}</p>

            <Button type="submit" class="w-full" :disabled="!canSubmit">
              {{ busy ? 'A processar…' : operation === 'purchase' ? 'Comprar' : 'Levantar' }}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>

    <Card>
      <CardHeader class="flex flex-row items-center justify-between gap-4">
        <CardTitle>Transações</CardTitle>
        <select
          v-model="walletStore.typeFilter"
          :class="[selectClass, 'w-44']"
          aria-label="Filtrar por tipo"
          @change="changeFilter"
        >
          <option value="">Todas</option>
          <option v-for="(label, key) in TRANSACTION_LABELS" :key="key" :value="key">
            {{ label }}
          </option>
        </select>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Detalhe</TableHead>
              <TableHead class="text-right">{{ info?.currency ?? 'Peões' }}</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="t in walletStore.transactions" :key="t.id">
              <TableCell class="whitespace-nowrap">{{ formatDate(t.created_at) }}</TableCell>
              <TableCell>{{ TRANSACTION_LABELS[t.type] ?? t.type }}</TableCell>
              <TableCell class="whitespace-normal text-muted-foreground">
                <template v-if="t.euros">
                  {{ t.euros }} € · {{ PAYMENT_TYPES[t.payment_type]?.label }}
                  {{ t.payment_reference }}
                </template>
                <template v-else>{{ t.description }}</template>
              </TableCell>
              <TableCell
                class="text-right font-medium"
                :class="t.coins > 0 ? 'text-emerald-600' : 'text-destructive'"
              >
                {{ formatCoins(t.coins) }}
              </TableCell>
              <TableCell>
                <Badge :variant="t.status === 'Failed' ? 'destructive' : 'secondary'">
                  {{ STATUS_LABELS[t.status] }}
                </Badge>
              </TableCell>
            </TableRow>
            <TableEmpty v-if="!walletStore.transactions.length" :colspan="5">
              Ainda não há transações.
            </TableEmpty>
          </TableBody>
        </Table>

        <div v-if="walletStore.lastPage > 1" class="mt-4 flex items-center justify-end gap-2">
          <Button
            size="sm"
            variant="outline"
            :disabled="walletStore.page <= 1"
            @click="walletStore.fetchTransactions(walletStore.page - 1)"
          >
            Anterior
          </Button>
          <span class="text-sm text-muted-foreground">
            {{ walletStore.page }} / {{ walletStore.lastPage }}
          </span>
          <Button
            size="sm"
            variant="outline"
            :disabled="walletStore.page >= walletStore.lastPage"
            @click="walletStore.fetchTransactions(walletStore.page + 1)"
          >
            Seguinte
          </Button>
        </div>
      </CardContent>
    </Card>
  </div>
</template>
