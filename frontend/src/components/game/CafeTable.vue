<script setup>
import { computed } from 'vue'
import { boardImage } from '@/lib/shop'
import { useAuthStore } from '@/stores/auth'

const props = defineProps({
  // Peças no tabuleiro: 'inicio', 'vazio' (abertura ainda por sortear) ou 'meio' (jogo a decorrer)
  pos: { type: String, default: 'inicio' },
  // Mesa à espera: a cadeira de cima está livre. Jogo a decorrer: há uma cadeira para quem vem ver
  live: { type: Boolean, default: false },
  // Mesa vazia: sem tabuleiro, cadeiras encostadas e só uma chávena
  empty: { type: Boolean, default: false },
})

const authStore = useAuthStore()
const image = computed(() =>
  boardImage(
    authStore.user?.custom?.board ?? 'madeira',
    authStore.user?.custom?.pieces ?? 'classicas',
    props.pos,
  ),
)

// Ids únicos por mesa (padrões e filtros do SVG)
const uid = `cafe${Math.random().toString(36).slice(2, 9)}`

const CX = 120
const CY = 140
const R = 78
const chairs = computed(() =>
  props.empty
    ? [
        { x: 118, y: 66, rot: -4 },
        { x: 122, y: 214, rot: 184 },
      ]
    : props.live
      ? [
          { x: 120, y: 44, rot: 0 },
          { x: 120, y: 236, rot: 180 },
          { x: 214, y: 150, rot: 90, cls: 'cadeira-espectador' },
        ]
      : [
          { x: 124, y: 36, rot: 6, cls: 'cadeira-livre' },
          { x: 120, y: 240, rot: 180 },
        ],
)
</script>

<template>
  <!-- Mesa de café de mármore vista de cima, com o tabuleiro e as cadeiras de pau -->
  <svg viewBox="0 0 240 280" class="block h-auto overflow-visible" aria-hidden="true">
    <defs>
      <pattern
        :id="`${uid}p`"
        width="3"
        height="3"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect width="3" height="3" fill="#d8bf86" />
        <path d="M0 1.5h3M1.5 0v3" stroke="#b39456" stroke-width=".6" />
      </pattern>
      <radialGradient :id="`${uid}g`" cx=".38" cy=".32" r=".75">
        <stop offset="0" stop-color="#fbfaf6" />
        <stop offset="1" stop-color="#e6e0d4" />
      </radialGradient>
      <filter :id="`${uid}v`" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="turbulence" baseFrequency=".018 .045" numOctaves="3" seed="5" />
        <feColorMatrix values="0 0 0 0 .45  0 0 0 0 .44  0 0 0 0 .42  -2.2 0 0 0 .55" />
        <feComposite in2="SourceGraphic" operator="in" />
      </filter>
    </defs>

    <!-- Cadeiras: assento de palhinha e costas curvadas -->
    <g v-for="(c, i) in chairs" :key="i" :class="c.cls">
      <g :transform="`translate(${c.x} ${c.y}) rotate(${c.rot}) scale(1.25)`">
        <ellipse cx="2" cy="4" rx="25" ry="23" fill="#000" opacity=".16" />
        <circle r="21" fill="#6b3f22" />
        <circle r="16.5" :fill="`url(#${uid}p)`" />
        <circle r="16.5" fill="none" stroke="#4a2a14" />
        <path
          d="M-23 -15A24 24 0 0 1 23 -15"
          fill="none"
          stroke="#5a3319"
          stroke-width="5.5"
          stroke-linecap="round"
        />
        <path
          d="M-23 -16A24 24 0 0 1 23 -16"
          fill="none"
          stroke="#a0673a"
          stroke-width="1.4"
          stroke-linecap="round"
          opacity=".7"
        />
      </g>
    </g>

    <!-- Tampo de mármore -->
    <ellipse :cx="CX + 4" :cy="CY + 8" :rx="R + 4" :ry="R + 2" fill="#3a2a10" opacity=".18" />
    <circle :cx="CX" :cy="CY" :r="R" :fill="`url(#${uid}g)`" />
    <circle :cx="CX" :cy="CY" :r="R" fill="#000" :filter="`url(#${uid}v)`" opacity=".5" />
    <circle :cx="CX" :cy="CY" :r="R" fill="none" stroke="#bfb6a5" stroke-width="2.5" />
    <circle :cx="CX" :cy="CY" :r="R - 2" fill="none" stroke="#fff" stroke-opacity=".7" />

    <!-- Mesa vazia: uma chávena esquecida -->
    <g v-if="empty" :transform="`translate(${CX + 22} ${CY - 14})`">
      <ellipse cx="2" cy="3" rx="17" ry="16" fill="#000" opacity=".12" />
      <circle r="16" fill="#fbfaf6" stroke="#cfc6b4" />
      <circle r="9" fill="#fff" stroke="#d6cdbb" />
      <path d="M9 -3h6a3 3 0 0 1 0 6h-6" fill="none" stroke="#e2dace" stroke-width="2.5" />
      <circle r="6.5" fill="#6b4425" />
      <circle r="6.5" fill="none" stroke="#3e2614" stroke-opacity=".5" />
    </g>

    <!-- O tabuleiro, um pouco torto -->
    <g v-else :transform="`rotate(-8 ${CX} ${CY})`">
      <rect :x="CX - 42" :y="CY - 40" width="88" height="88" rx="2" fill="#000" opacity=".2" />
      <image :href="image" :x="CX - 44" :y="CY - 44" width="88" height="88" />
    </g>
  </svg>
</template>
