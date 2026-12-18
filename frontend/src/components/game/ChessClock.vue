<script setup>
import { clockHands as hands, flagAngle, formatClock } from '@/lib/gameClient'

defineProps({
  // Dois mostradores: [{ name, ms, active, flagged }], o de cima do tabuleiro primeiro
  sides: { type: Array, required: true },
  incrementMs: { type: Number, default: 0 },
})

const R = 50
const CY = 98
const DIALS = [92, 248]

const TICKS = Array.from({ length: 60 }, (_, i) => i)
const NUMBERS = [
  { n: 12, a: 0 },
  { n: 3, a: 90 },
  { n: 6, a: 180 },
  { n: 9, a: 270 },
]
const at = (cx, a, r) => ({
  x: cx + r * Math.sin((a * Math.PI) / 180),
  y: CY - r * Math.cos((a * Math.PI) / 180),
})
</script>

<template>
  <!-- Relógio de clube: caixa de madeira, dois mostradores com ponteiros e a bandeira nas 12 -->
  <div>
    <svg
      viewBox="0 0 340 196"
      class="block w-full drop-shadow-[0_10px_14px_rgba(60,35,15,.3)]"
      role="img"
      :aria-label="sides.map((s) => `${s.name}: ${formatClock(s.ms)}`).join(', ')"
    >
      <defs>
        <filter id="relogio-veio" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.006 0.11" numOctaves="3" seed="8" />
          <feColorMatrix values="0 0 0 0 .2  0 0 0 0 .1  0 0 0 0 .04  1.7 0 0 0 -.62" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
        <linearGradient id="relogio-luz" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity=".18" />
          <stop offset=".5" stop-color="#fff" stop-opacity="0" />
          <stop offset="1" stop-color="#000" stop-opacity=".25" />
        </linearGradient>
        <radialGradient id="relogio-latao" cx=".35" cy=".3" r=".9">
          <stop offset="0" stop-color="#f3dc9c" />
          <stop offset=".6" stop-color="#c99a3e" />
          <stop offset="1" stop-color="#8a6420" />
        </radialGradient>
        <radialGradient id="relogio-vidro" cx=".35" cy=".25" r=".8">
          <stop offset="0" stop-color="#fff" stop-opacity=".45" />
          <stop offset=".4" stop-color="#fff" stop-opacity="0" />
        </radialGradient>
      </defs>

      <!-- Botões em cima: o de quem tem a vez fica levantado -->
      <g v-for="(side, i) in sides" :key="`b${i}`">
        <rect
          :x="DIALS[i] - 24"
          :y="side.active ? 8 : 15"
          width="48"
          :height="side.active ? 22 : 15"
          rx="3"
          :fill="side.active ? 'url(#relogio-latao)' : '#cdbfa6'"
          stroke="#3a2210"
          stroke-opacity=".5"
          class="transition-all duration-150"
        />
      </g>

      <!-- Caixa de madeira -->
      <rect x="4" y="26" width="332" height="166" rx="10" fill="#6b3f22" />
      <rect x="4" y="26" width="332" height="166" rx="10" fill="#000" filter="url(#relogio-veio)" />
      <rect x="4" y="26" width="332" height="166" rx="10" fill="url(#relogio-luz)" />
      <rect
        x="4.5"
        y="26.5"
        width="331"
        height="165"
        rx="10"
        fill="none"
        stroke="#fff"
        stroke-opacity=".15"
      />

      <g v-for="(side, i) in sides" :key="`d${i}`">
        <!-- Aro de latão e mostrador -->
        <circle :cx="DIALS[i]" :cy="CY" :r="R + 6" fill="url(#relogio-latao)" />
        <circle
          :cx="DIALS[i]"
          :cy="CY"
          :r="R"
          fill="#fbf6ea"
          stroke="#5a3a1a"
          stroke-opacity=".4"
        />
        <line
          v-for="t in TICKS"
          :key="t"
          :x1="at(DIALS[i], t * 6, R - (t % 5 ? 4 : 8)).x"
          :y1="at(DIALS[i], t * 6, R - (t % 5 ? 4 : 8)).y"
          :x2="at(DIALS[i], t * 6, R - 1.5).x"
          :y2="at(DIALS[i], t * 6, R - 1.5).y"
          stroke="#2b2620"
          :stroke-width="t % 5 ? 0.8 : 1.8"
        />
        <text
          v-for="n in NUMBERS"
          :key="n.n"
          :x="at(DIALS[i], n.a, R - 16).x"
          :y="at(DIALS[i], n.a, R - 16).y + 4"
          text-anchor="middle"
          font-size="11"
          font-weight="700"
          fill="#2b2620"
          class="font-heading"
        >
          {{ n.n }}
        </text>

        <!-- Bandeira -->
        <g
          class="bandeira"
          :style="{
            transform: `rotate(${flagAngle(side.ms, side.flagged)}deg)`,
            transformOrigin: `${DIALS[i] + 4}px ${CY - R + 9}px`,
          }"
        >
          <line
            :x1="DIALS[i] + 4"
            :y1="CY - R + 9"
            :x2="DIALS[i] + 4"
            :y2="CY - R - 5"
            stroke="#2b2620"
            stroke-width="1.2"
          />
          <path
            :d="`M${DIALS[i] + 4} ${CY - R - 5}l9 3.5l-9 3.5z`"
            fill="#c0392b"
            stroke="#7a1d12"
            stroke-width=".5"
          />
        </g>

        <!-- Ponteiros -->
        <g :transform="`rotate(${hands(side.ms).h} ${DIALS[i]} ${CY})`">
          <path
            :d="`M${DIALS[i] - 2.6} ${CY + 6}L${DIALS[i]} ${CY - 26}L${DIALS[i] + 2.6} ${CY + 6}z`"
            fill="#1c1915"
          />
        </g>
        <g :transform="`rotate(${hands(side.ms).m} ${DIALS[i]} ${CY})`">
          <path
            :d="`M${DIALS[i] - 1.8} ${CY + 8}L${DIALS[i]} ${CY - 40}L${DIALS[i] + 1.8} ${CY + 8}z`"
            fill="#1c1915"
          />
        </g>
        <g v-if="side.active" :transform="`rotate(${hands(side.ms).s} ${DIALS[i]} ${CY})`">
          <line
            :x1="DIALS[i]"
            :y1="CY + 10"
            :x2="DIALS[i]"
            :y2="CY - 42"
            stroke="#c0392b"
            stroke-width="1"
          />
        </g>
        <circle :cx="DIALS[i]" :cy="CY" r="3" fill="url(#relogio-latao)" stroke="#1c1915" />
        <circle :cx="DIALS[i]" :cy="CY" :r="R" fill="url(#relogio-vidro)" />

        <!-- Plaquinha com o nome e o tempo certo -->
        <rect
          :x="DIALS[i] - 54"
          y="160"
          width="108"
          height="24"
          rx="2"
          fill="url(#relogio-latao)"
          stroke="#5a3a1a"
          stroke-opacity=".5"
        />
        <text :x="DIALS[i] - 46" y="176.5" font-size="10" fill="#3a2a10" class="font-sans">
          {{ side.name.length > 11 ? `${side.name.slice(0, 10)}…` : side.name }}
        </text>
        <text
          :x="DIALS[i] + 46"
          y="177"
          text-anchor="end"
          font-size="13"
          font-weight="700"
          :fill="
            side.flagged || (side.active && side.ms !== null && side.ms < 10000)
              ? '#a3261a'
              : '#1c1915'
          "
          class="font-mono tabular-nums"
          :class="{ pisca: side.active && side.ms !== null && side.ms < 10000 }"
        >
          {{ formatClock(side.ms) }}
        </text>
      </g>
    </svg>
    <p v-if="incrementMs" class="rotulo mt-1.5 text-center">
      +{{ Math.round(incrementMs / 1000) }} s por lance
    </p>
  </div>
</template>

<style scoped>
.bandeira {
  transition: transform 0.5s cubic-bezier(0.5, 0, 0.7, 1.4);
}
@media (prefers-reduced-motion: reduce) {
  .bandeira {
    transition: none;
  }
}
</style>
