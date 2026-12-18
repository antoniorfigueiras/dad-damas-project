<script setup>
// Ponto 19 — distribuição por categoria: barras horizontais com o valor e a percentagem escritos.
// Mais legível do que um gráfico circular e sem biblioteca.
import { computed } from 'vue'

const props = defineProps({
  items: { type: Array, required: true }, // [{ label, value }]
  color: { type: String, default: 'var(--primary)' },
  empty: { type: String, default: 'Sem dados no período.' },
})

const total = computed(() => props.items.reduce((sum, i) => sum + i.value, 0))
const max = computed(() => Math.max(...props.items.map((i) => i.value), 1))
const percent = (v) => (total.value ? Math.round((v / total.value) * 100) : 0)
</script>

<template>
  <p v-if="!items.length || !total" class="text-sm text-muted-foreground">{{ empty }}</p>
  <ul v-else class="space-y-2">
    <li
      v-for="item in items"
      :key="item.label"
      class="text-sm"
      :title="`${item.label}: ${item.value} (${percent(item.value)}%)`"
    >
      <div class="mb-0.5 flex justify-between gap-2">
        <span>{{ item.label }}</span>
        <span class="text-muted-foreground"
          ><strong class="text-foreground">{{ item.value }}</strong> ·
          {{ percent(item.value) }}%</span
        >
      </div>
      <div class="h-2 rounded-full bg-muted">
        <div
          class="h-2 rounded-full"
          :style="{ width: `${(item.value / max) * 100}%`, background: color }"
        />
      </div>
    </li>
  </ul>
</template>
