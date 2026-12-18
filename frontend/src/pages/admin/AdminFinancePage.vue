<script setup>
// Ponto 20 — análise financeira e auditoria: período comum + 4 vistas (só leitura)
import { computed, reactive } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AdminTabs from '@/components/admin/AdminTabs.vue'
import FinanceIssues from '@/components/admin/finance/FinanceIssues.vue'
import FinanceLedger from '@/components/admin/finance/FinanceLedger.vue'
import FinanceReconciliation from '@/components/admin/finance/FinanceReconciliation.vue'
import FinanceSummary from '@/components/admin/finance/FinanceSummary.vue'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { defaultPeriod } from '@/lib/finance'

const route = useRoute()
const router = useRouter()

// Vistas: a escolhida fica no URL (?vista=...) para se poder voltar a ela
const views = [
  { id: 'resumo', label: 'Resumo', component: FinanceSummary },
  { id: 'movimentos', label: 'Movimentos', component: FinanceLedger },
  { id: 'reconciliacao', label: 'Reconciliação', component: FinanceReconciliation },
  { id: 'falhas', label: 'Falhas de pagamento', component: FinanceIssues },
]
const current = computed(() => views.find((v) => v.id === route.query.vista) ?? views[0])
const show = (view) => router.replace({ query: { ...route.query, vista: view.id } })

// Período partilhado pelas vistas (a reconciliação ignora-o: verifica sempre tudo)
const period = reactive(defaultPeriod())
const periodIsValid = computed(() => period.from && period.to && period.from <= period.to)
</script>

<template>
  <AdminTabs />

  <div class="mb-4 flex flex-wrap items-end gap-4">
    <div class="space-y-1">
      <Label for="fin-from">De</Label>
      <Input id="fin-from" v-model="period.from" type="date" class="w-40" />
    </div>
    <div class="space-y-1">
      <Label for="fin-to">Até</Label>
      <Input id="fin-to" v-model="period.to" type="date" class="w-40" />
    </div>
    <label class="flex h-9 items-center gap-2 text-sm">
      <input v-model="period.includeTests" type="checkbox" class="size-4" />
      Incluir contas de teste
    </label>
    <p v-if="!periodIsValid" class="text-sm text-destructive">
      A data inicial tem de ser anterior à final.
    </p>
  </div>

  <nav class="mb-5 flex flex-wrap gap-2" aria-label="Vistas financeiras">
    <button
      v-for="view in views"
      :key="view.id"
      type="button"
      class="rounded-full border px-3 py-1 text-sm font-semibold transition-colors"
      :class="
        current.id === view.id
          ? 'border-foreground bg-foreground text-background'
          : 'hover:bg-muted'
      "
      @click="show(view)"
    >
      {{ view.label }}
    </button>
  </nav>

  <!-- Só carrega dados com um período válido -->
  <component :is="current.component" v-if="periodIsValid" :period="period" />
</template>
