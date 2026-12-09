<script setup>
defineProps({
  // win, loss, draw ou neutral (a cor do carimbo)
  kind: { type: String, default: 'neutral' },
})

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
    class="carimbo inline-block -rotate-3 rounded-[3px] border-2 border-current px-2 py-px text-xs font-bold tracking-widest whitespace-nowrap uppercase opacity-90"
    :class="COLORS[kind] ?? COLORS.neutral"
  >
    <slot />
  </span>
</template>
