<script setup>
defineProps({
  // 1 Zé Aprendiz, 2 D. Rosa, 3 Sr. Fonseca, 4 Mestre Albano
  level: { type: Number, default: 2 },
})

const SKIN = '#f0d2b0'
const INK = '#3b2a1c'
const SHIRT = ['#d9a441', '#b8432f', '#6b7a4a', '#1f3d66']
</script>

<template>
  <!-- Cara do bot do café -->
  <svg viewBox="0 0 40 40" aria-hidden="true">
    <path d="M7 40 C7 32 13 29 20 29 C27 29 33 32 33 40 Z" :fill="SHIRT[level - 1] ?? SHIRT[1]" />
    <ellipse cx="20" cy="19" rx="9" ry="10" :fill="SKIN" />

    <!-- Zé Aprendiz: boné e sardas -->
    <template v-if="level === 1">
      <path d="M10.5 16 Q11 7.5 20 7.5 Q29 7.5 29.5 16 Z" fill="#1f4e9c" />
      <path d="M10 15.5 H33 Q33 17.5 30 17.5 H10 Z" fill="#173b76" />
      <g :fill="INK" opacity=".35">
        <circle cx="14.5" cy="22" r=".6" />
        <circle cx="16" cy="23" r=".6" />
        <circle cx="24" cy="23" r=".6" />
        <circle cx="25.5" cy="22" r=".6" />
      </g>
    </template>

    <!-- D. Rosa: carrapito e brincos -->
    <template v-else-if="level === 2">
      <circle cx="20" cy="7.5" r="3.6" fill="#8a8178" />
      <path d="M10.6 19 Q10 9 20 9 Q30 9 29.4 19 Q28 13 20 13 Q12 13 10.6 19 Z" fill="#8a8178" />
      <circle cx="11" cy="23" r="1.1" fill="#d9a441" />
      <circle cx="29" cy="23" r="1.1" fill="#d9a441" />
    </template>

    <!-- Sr. Fonseca: boina e bigode -->
    <template v-else-if="level === 3">
      <ellipse cx="20" cy="11.5" rx="10.5" ry="4" fill="#3a3632" />
      <circle cx="20" cy="7.6" r="1" fill="#3a3632" />
      <path
        d="M15 22.6 Q17.5 20.4 20 22 Q22.5 20.4 25 22.6 Q22.5 24 20 23.1 Q17.5 24 15 22.6 Z"
        fill="#5a3b25"
      />
    </template>

    <!-- Mestre Albano: barba branca e óculos -->
    <template v-else>
      <path
        d="M11 15 Q10 20 11.6 23 M29 15 Q30 20 28.4 23"
        stroke="#e9e4da"
        stroke-width="2.4"
        fill="none"
      />
      <path
        d="M11.4 21 Q12 31.5 20 32.5 Q28 31.5 28.6 21 Q26 26.5 20 26.5 Q14 26.5 11.4 21 Z"
        fill="#f2efe8"
      />
      <path d="M16 24 Q20 22.4 24 24" stroke="#d8d2c6" stroke-width="1.6" fill="none" />
      <g :stroke="INK" stroke-width=".8" fill="none">
        <circle cx="16.5" cy="19" r="2.6" />
        <circle cx="23.5" cy="19" r="2.6" />
        <path d="M19.1 19 H20.9" />
      </g>
    </template>

    <circle cx="16.5" cy="19" r="1" :fill="INK" />
    <circle cx="23.5" cy="19" r="1" :fill="INK" />
    <path
      v-if="level !== 4"
      :d="level === 3 ? 'M18 25.6 Q20 26.6 22 25.6' : 'M17 24.4 Q20 26.8 23 24.4'"
      :stroke="INK"
      stroke-width=".9"
      fill="none"
      stroke-linecap="round"
    />
  </svg>
</template>
