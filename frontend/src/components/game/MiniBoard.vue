<script setup>
import { computed } from 'vue'
import { squareAt } from '@/lib/board'

const props = defineProps({
  // Tabuleiro como no DamasBoard (casas 1 a 32); sem tabuleiro fica vazio
  board: { type: Array, default: null },
})

const cells = computed(() => {
  const out = []
  for (let r = 7; r >= 0; r--) {
    for (let c = 0; c < 8; c++) {
      const sq = squareAt(r, c)
      out.push({ key: `${r}-${c}`, sq, piece: sq ? props.board?.[sq] : null })
    }
  }
  return out
})
</script>

<template>
  <!-- Tabuleiro pequeno, só para ver (lobby e listas) -->
  <div
    class="grid aspect-square grid-cols-8 rounded-[2px] border-4 border-frame"
    aria-hidden="true"
  >
    <div
      v-for="cell in cells"
      :key="cell.key"
      class="relative"
      :class="cell.sq ? 'bg-wood-dark' : 'bg-wood-light'"
    >
      <span
        v-if="cell.piece"
        class="absolute inset-[14%] rounded-full"
        :class="
          cell.piece.toLowerCase() === 'w'
            ? 'bg-[radial-gradient(circle_at_35%_30%,#fffdf6,#e6d8b8)]'
            : 'bg-[radial-gradient(circle_at_35%_30%,#4b4642,#161412)]'
        "
      />
    </div>
  </div>
</template>
