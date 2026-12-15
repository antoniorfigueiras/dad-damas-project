<script setup>
defineProps({
  // win, loss, draw ou neutral (a cor do carimbo)
  kind: { type: String, default: 'neutral' },
  // Cheio: fundo da cor e letras brancas (histórico e fim do jogo)
  filled: { type: Boolean, default: false },
})

const FILLED = {
  win: 'bg-moss',
  loss: 'bg-brick',
  draw: 'bg-primary',
  neutral: 'bg-muted-foreground',
}
const COLORS = {
  win: 'text-moss',
  loss: 'text-brick',
  draw: 'text-primary',
  neutral: 'text-muted-foreground',
}
</script>

<template>
  <!-- Carimbo: texto em maiúsculas dentro de uma moldura, ligeiramente torto -->
  <span
    v-if="filled"
    class="carimbo inline-block -rotate-3 rounded-[2px] px-2.5 pt-[3px] pb-0.5 text-[11px] font-bold tracking-[.16em] whitespace-nowrap text-white uppercase outline -outline-offset-3 outline-white/70"
    :class="FILLED[kind] ?? FILLED.neutral"
  >
    <slot />
  </span>
  <span
    v-else
    class="carimbo inline-block -rotate-3 rounded-[3px] border-2 border-current px-2 py-px text-xs font-bold tracking-widest whitespace-nowrap uppercase opacity-90"
    :class="COLORS[kind] ?? COLORS.neutral"
  >
    <slot />
  </span>
</template>
