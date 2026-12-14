<script setup>
import { formatClock } from '@/lib/gameClient'

defineProps({
  // Dois mostradores: [{ name, ms, active, flagged }], o de cima do tabuleiro primeiro
  sides: { type: Array, required: true },
  incrementMs: { type: Number, default: 0 },
})
</script>

<template>
  <!-- Relógio de xadrez de madeira: o botão de quem tem a vez fica levantado -->
  <div
    class="relative rounded-md bg-linear-to-b from-[#6b4126] to-[#4a2a16] px-3.5 pt-6 pb-3 shadow-[0_10px_20px_rgba(60,35,15,.28)]"
  >
    <div class="grid grid-cols-2 gap-2.5">
      <div v-for="(side, i) in sides" :key="i" class="relative">
        <span
          class="absolute left-1/2 h-2.5 w-14 -translate-x-1/2 rounded-t-[3px] transition-all"
          :class="side.active ? '-top-[30px] bg-gold' : '-top-[26px] bg-[#cdbfa6]'"
        />
        <!-- Bandeira -->
        <span
          class="bandeira absolute top-1 right-1.5 z-10 h-5 w-0.5 origin-bottom bg-[#cfd3c4]/70"
          :class="{ caida: side.flagged }"
        >
          <span
            class="absolute top-0 right-0.5 h-2.5 w-3 bg-[#c0392b] [clip-path:polygon(100%_0,0_50%,100%_100%)]"
          />
        </span>
        <div
          class="rounded-[3px] bg-[#1a1c17] px-2 pt-2 pb-1.5 text-center shadow-[inset_0_2px_6px_rgba(0,0,0,.6)]"
        >
          <div
            class="font-mono text-3xl leading-none font-bold tabular-nums"
            :class="
              side.active
                ? side.ms !== null && side.ms < 10000
                  ? 'pisca text-[#ff7a5c]'
                  : 'text-[#d6f5b0]'
                : 'text-[#d6f5b0]/45'
            "
          >
            {{ formatClock(side.ms) }}
          </div>
          <div class="mt-1 truncate text-[11px] text-[#cfd3c4]/60">{{ side.name }}</div>
        </div>
      </div>
    </div>
    <p
      v-if="incrementMs"
      class="mt-2.5 text-center font-heading text-[11px] font-bold tracking-wider text-[#e8d3a6]/80 uppercase"
    >
      +{{ Math.round(incrementMs / 1000) }} s por lance
    </p>
  </div>
</template>

<style scoped>
.bandeira {
  transition: transform 0.5s cubic-bezier(0.5, 0, 0.7, 1.4);
}
.bandeira.caida {
  transform: rotate(-100deg);
}
@media (prefers-reduced-motion: reduce) {
  .bandeira {
    transition: none;
  }
}
</style>
