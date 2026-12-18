<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import CoinIcon from '@/components/layout/CoinIcon.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import { useCountUp } from '@/lib/countUp'
import { useAuthStore } from '@/stores/auth'
import { useSettingsStore } from '@/stores/settings'
import { useWalletStore } from '@/stores/wallet'
import { PAYMENT_TYPES, STATUS_LABELS, TRANSACTION_LABELS, isValidReference } from '@/lib/payments'

const authStore = useAuthStore()
const walletStore = useWalletStore()

const OPERATIONS = [
  { value: 'purchase', label: 'Comprar' },
  { value: 'withdraw', label: 'Levantar' },
]

const operation = ref('purchase')
const paymentType = ref('MBWAY')
const reference = ref('')
const euros = ref(5)
const busy = ref(false)
const error = ref('')
const success = ref('')

const info = computed(() => walletStore.info)
const balance = useCountUp(() => info.value?.balance)
const currency = computed(() => info.value?.currency ?? 'Coroas')
// Valor do saldo em euros, sem contar a taxa
const euroValue = computed(() =>
  (info.value.balance / info.value.coins_per_euro).toLocaleString('pt-PT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }),
)
const submitLabel = computed(() =>
  operation.value === 'purchase' ? `Pagar ${value.value || 0} €` : `Levantar ${value.value || 0} €`,
)
const method = computed(() => PAYMENT_TYPES[paymentType.value])
const value = computed(() => Number(euros.value))

const valueIsValid = computed(
  () =>
    Number.isInteger(value.value) &&
    value.value >= (info.value?.min_euros ?? 1) &&
    value.value <= (info.value?.max_euros ?? 99),
)
const referenceIsValid = computed(() => isValidReference(paymentType.value, reference.value))

// Coroas recebidas numa compra / custo de um levantamento, já com a taxa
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

// Ponto 18: o administrador pode suspender as compras ou os levantamentos
const settingsStore = useSettingsStore()
const suspended = computed(() => {
  const s = settingsStore.settings
  if (!s) return false
  return operation.value === 'purchase'
    ? s.purchases_enabled === false
    : s.withdrawals_enabled === false
})

const canSubmit = computed(
  () =>
    !busy.value &&
    !suspended.value &&
    valueIsValid.value &&
    referenceIsValid.value &&
    !notEnoughCoins.value,
)

watch(paymentType, () => {
  reference.value = ''
})

watch(operation, () => {
  error.value = ''
  success.value = ''
})

onMounted(() => {
  settingsStore.load().catch(() => {})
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

const formatDate = (iso) =>
  new Date(iso).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })
const formatCoins = (n) => (n > 0 ? `+${n}` : `${n}`)
</script>

<template>
  <PageHeader title="Carteira" :subtitle="`${currency} do clube`">
    <template v-if="info">
      1 € = {{ info.coins_per_euro }} {{ currency }}; o clube fica com {{ info.fee_percent }}% em
      compras e levantamentos.
    </template>
  </PageHeader>

  <div class="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_23rem]">
    <div class="space-y-6">
      <!-- Saldo -->
      <Card class="flex-row items-center gap-5 px-6 py-5">
        <div class="relative h-16 w-20 shrink-0" aria-hidden="true">
          <CoinIcon class="absolute bottom-0 left-0 size-14" />
          <CoinIcon class="absolute bottom-1.5 left-3 size-14" />
          <CoinIcon class="absolute bottom-3 left-6 size-14" />
        </div>
        <div>
          <p class="font-heading text-5xl font-bold">
            {{ balance ?? '–' }}
            <span class="text-xl font-medium">{{ currency }}</span>
          </p>
          <p v-if="info" class="text-sm text-muted-foreground">
            no teu saldo · equivalem a {{ euroValue }} €
          </p>
        </div>
      </Card>

      <!-- Comprar ou levantar -->
      <Card class="gap-0 py-0">
        <div role="tablist" class="flex border-b px-2">
          <button
            v-for="op in OPERATIONS"
            :key="op.value"
            type="button"
            role="tab"
            :aria-selected="operation === op.value"
            class="-mb-px border-b-[3px] px-4 py-3 font-semibold transition-colors"
            :class="
              operation === op.value
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            "
            @click="operation = op.value"
          >
            {{ op.label }}
          </button>
        </div>
        <form class="space-y-4 p-5" @submit.prevent="submit">
          <div class="space-y-1.5">
            <p class="text-[13px] font-semibold text-ink-soft">
              {{ operation === 'purchase' ? 'Pagar com' : 'Receber por' }}
            </p>
            <div
              role="radiogroup"
              aria-label="Método de pagamento"
              class="grid grid-cols-2 gap-2 sm:grid-cols-5"
            >
              <button
                v-for="(m, key) in PAYMENT_TYPES"
                :key="key"
                type="button"
                role="radio"
                :aria-checked="paymentType === key"
                class="rounded-md border bg-white px-2 py-2 text-sm font-semibold transition-colors"
                :class="
                  paymentType === key
                    ? 'border-primary text-primary shadow-[inset_0_0_0_1px_var(--primary)]'
                    : 'border-input hover:bg-accent'
                "
                @click="paymentType = key"
              >
                {{ m.label }}
              </button>
            </div>
          </div>

          <div class="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
            <div class="space-y-1.5">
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
            <div class="space-y-1.5">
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
          </div>

          <p
            v-if="coins !== null"
            class="flex items-center justify-between rounded-md bg-gold/15 px-4 py-2.5 text-sm"
          >
            <span>{{ operation === 'purchase' ? 'Recebes' : 'Sai do teu saldo' }}</span>
            <span class="flex items-center gap-1.5 font-bold">
              <CoinIcon /> {{ coins }} {{ currency }}
            </span>
          </p>
          <p v-if="suspended" class="text-sm text-destructive">
            {{ operation === 'purchase' ? 'As compras' : 'Os levantamentos' }} estão suspensos de
            momento.
          </p>
          <p v-if="notEnoughCoins" class="text-sm text-destructive">Saldo insuficiente.</p>
          <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
          <p v-if="success" class="text-sm font-semibold text-moss">{{ success }}</p>

          <Button type="submit" size="lg" class="w-full" :disabled="!canSubmit">
            {{ busy ? 'A processar…' : submitLabel }}
          </Button>
        </form>
      </Card>
    </div>

    <!-- Movimentos, como um talão -->
    <div
      class="receipt rotate-[0.6deg] bg-[#fffdf8] px-6 pt-6 pb-8 font-mono text-[13px] shadow-[0_8px_18px_rgba(60,45,20,.18)]"
    >
      <p class="text-center text-base font-bold tracking-[.2em]">DAMA LUSA</p>
      <p class="text-center text-xs text-muted-foreground">
        movimentos da carteira<template v-if="authStore.user">
          · {{ authStore.user.nickname ?? authStore.user.name }}</template
        >
      </p>
      <select
        v-model="walletStore.typeFilter"
        class="mx-auto mt-3 block rounded-sm border border-dashed border-input bg-transparent px-2 py-0.5 text-xs"
        aria-label="Filtrar por tipo"
        @change="changeFilter"
      >
        <option value="">todos os movimentos</option>
        <option v-for="(label, key) in TRANSACTION_LABELS" :key="key" :value="key">
          {{ label.toLowerCase() }}
        </option>
      </select>
      <div class="my-3 border-t border-dashed border-[#c9bda4]" />

      <p v-if="!walletStore.transactions.length" class="py-4 text-center text-muted-foreground">
        ainda não há movimentos
      </p>
      <ul v-else class="space-y-2.5">
        <li v-for="t in walletStore.transactions" :key="t.id" class="flex justify-between gap-3">
          <div class="min-w-0">
            <p :class="t.status === 'Failed' ? 'line-through' : ''">
              {{ TRANSACTION_LABELS[t.type] ?? t.type }}
              <template v-if="t.euros"> {{ PAYMENT_TYPES[t.payment_type]?.label }}</template>
            </p>
            <p class="truncate text-[11px] text-muted-foreground">
              <template v-if="t.euros">{{ t.euros }} €</template>
              <template v-else>{{ t.description }}</template>
              · {{ formatDate(t.created_at) }}
            </p>
            <p v-if="t.status !== 'Completed'" class="text-[11px] text-brick">
              {{ STATUS_LABELS[t.status]?.toLowerCase() }}
            </p>
          </div>
          <span
            class="shrink-0 font-bold"
            :class="
              t.status === 'Failed'
                ? 'text-muted-foreground'
                : t.coins > 0
                  ? 'text-moss'
                  : 'text-brick'
            "
          >
            {{ formatCoins(t.coins) }}
          </span>
        </li>
      </ul>

      <div v-if="walletStore.lastPage > 1" class="mt-4 flex items-center justify-between text-xs">
        <button
          type="button"
          class="underline disabled:no-underline disabled:opacity-40"
          :disabled="walletStore.page <= 1"
          @click="walletStore.fetchTransactions(walletStore.page - 1)"
        >
          anterior
        </button>
        <span class="text-muted-foreground"
          >{{ walletStore.page }} / {{ walletStore.lastPage }}</span
        >
        <button
          type="button"
          class="underline disabled:no-underline disabled:opacity-40"
          :disabled="walletStore.page >= walletStore.lastPage"
          @click="walletStore.fetchTransactions(walletStore.page + 1)"
        >
          seguinte
        </button>
      </div>

      <div class="my-3 border-t border-dashed border-[#c9bda4]" />
      <p class="flex justify-between text-base font-bold">
        <span>SALDO</span><span>{{ info?.balance ?? '–' }}</span>
      </p>
      <p class="mt-4 text-center text-xs text-muted-foreground">obrigado e bom jogo</p>
    </div>
  </div>
</template>

<style scoped>
/* Borda de baixo do talão, recortada */
.receipt {
  -webkit-mask: radial-gradient(circle 6px at 50% 100%, transparent 98%, #000) 0 0 / 14px 100%
    repeat-x;
  mask: radial-gradient(circle 6px at 50% 100%, transparent 98%, #000) 0 0 / 14px 100% repeat-x;
}
</style>
