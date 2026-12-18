<script setup>
// Ponto 19 — gráfico de barras ao longo do tempo, em SVG (sem biblioteca).
// Uma barra por dia/mês; com várias séries, os segmentos empilham-se (com 2px de intervalo).
// Passar o rato por cima mostra os valores desse dia/mês.
import { computed, ref } from 'vue'

const props = defineProps({
  data: { type: Array, required: true }, // [{ bucket: '2026-12-01', casual: 3, … }]
  series: { type: Array, required: true }, // [{ key, label, color }]
  bucket: { type: String, default: 'day' }, // 'day' | 'month'
  format: { type: Function, default: (v) => String(v) },
  height: { type: Number, default: 180 },
})

const W = 640
const PAD = { top: 8, right: 4, bottom: 22, left: 36 }
const plotW = W - PAD.left - PAD.right
const plotH = computed(() => props.height - PAD.top - PAD.bottom)

const totals = computed(() =>
  props.data.map((d) => props.series.reduce((sum, s) => sum + Number(d[s.key] || 0), 0)),
)

// Máximo "redondo" para o eixo (1, 2, 5 × 10^n)
const max = computed(() => {
  const m = Math.max(...totals.value, 0)
  if (m <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(m))
  return [1, 2, 5, 10].map((k) => k * p).find((v) => v >= m)
})
const ticks = computed(() => [0, max.value / 2, max.value])
const y = (v) => PAD.top + plotH.value - (v / max.value) * plotH.value

const step = computed(() => plotW / Math.max(props.data.length, 1))
const barW = computed(() => Math.max(2, Math.min(28, step.value - 2)))
const x = (i) => PAD.left + i * step.value + (step.value - barW.value) / 2

// Segmentos empilhados de cada barra (de baixo para cima, pela ordem das séries)
const bars = computed(() =>
  props.data.map((d, i) => {
    let base = 0
    const segments = props.series.map((s) => {
      const v = Number(d[s.key] || 0)
      const seg = {
        key: s.key,
        color: s.color,
        y: y(base + v),
        h: Math.max(0, y(base) - y(base + v) - (base > 0 ? 2 : 0)),
      }
      base += v
      return seg
    })
    return { i, x: x(i), segments: segments.filter((s) => s.h > 0) }
  }),
)

// Rótulos do eixo X: no máximo ~8, para não se atropelarem
function label(bucket) {
  if (props.bucket === 'month') {
    const [yy, mm] = bucket.split('-').map(Number)
    return new Date(yy, mm - 1, 1).toLocaleDateString('pt-PT', { month: 'short', year: '2-digit' })
  }
  const [, mm, dd] = bucket.split('-')
  return `${dd}/${mm}`
}
const labelEvery = computed(() => Math.ceil(props.data.length / 8))

// Dica ao passar o rato
const hover = ref(null)
const hovered = computed(() => (hover.value === null ? null : props.data[hover.value]))
const tipLeft = computed(() =>
  hover.value === null ? 0 : ((x(hover.value) + barW.value / 2) / W) * 100,
)
</script>

<template>
  <div class="relative">
    <!-- Legenda (só com mais de uma série) -->
    <div v-if="series.length > 1" class="mb-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
      <span v-for="s in series" :key="s.key" class="flex items-center gap-1">
        <span class="inline-block size-2.5 rounded-sm" :style="{ background: s.color }" />{{
          s.label
        }}
      </span>
    </div>

    <svg :viewBox="`0 0 ${W} ${height}`" class="w-full" role="img" @mouseleave="hover = null">
      <!-- Grelha e eixo Y discretos -->
      <g v-for="t in ticks" :key="t">
        <line
          :x1="PAD.left"
          :x2="W - PAD.right"
          :y1="y(t)"
          :y2="y(t)"
          stroke="currentColor"
          stroke-opacity="0.12"
        />
        <text
          :x="PAD.left - 6"
          :y="y(t) + 3"
          text-anchor="end"
          font-size="10"
          fill="currentColor"
          fill-opacity="0.6"
        >
          {{ format(t) }}
        </text>
      </g>

      <!-- Barras -->
      <g v-for="b in bars" :key="b.i">
        <rect
          v-for="seg in b.segments"
          :key="seg.key"
          :x="b.x"
          :y="seg.y"
          :width="barW"
          :height="seg.h"
          :fill="seg.color"
          rx="2"
          :opacity="hover === null || hover === b.i ? 1 : 0.45"
        />
        <!-- Área de toque maior do que a barra -->
        <rect
          :x="PAD.left + b.i * step"
          :y="PAD.top"
          :width="step"
          :height="plotH"
          fill="transparent"
          @mouseenter="hover = b.i"
        />
      </g>

      <!-- Eixo X -->
      <template v-for="(d, i) in data" :key="d.bucket">
        <text
          v-if="i % labelEvery === 0"
          :x="x(i) + barW / 2"
          :y="height - 6"
          text-anchor="middle"
          font-size="10"
          fill="currentColor"
          fill-opacity="0.6"
        >
          {{ label(d.bucket) }}
        </text>
      </template>
    </svg>

    <!-- Dica com os valores do dia/mês -->
    <div
      v-if="hovered"
      class="pointer-events-none absolute top-6 z-10 -translate-x-1/2 rounded-md border bg-popover px-2.5 py-1.5 text-xs shadow-md"
      :style="{ left: `${Math.min(88, Math.max(12, tipLeft))}%` }"
    >
      <p class="font-semibold">{{ label(hovered.bucket) }}</p>
      <p v-for="s in series" :key="s.key" class="flex items-center gap-1.5">
        <span class="inline-block size-2 rounded-sm" :style="{ background: s.color }" />
        {{ s.label }}: <strong>{{ format(hovered[s.key] ?? 0) }}</strong>
      </p>
      <p v-if="series.length > 1" class="mt-0.5 border-t pt-0.5">
        Total: <strong>{{ format(totals[hover]) }}</strong>
      </p>
    </div>
  </div>
</template>
