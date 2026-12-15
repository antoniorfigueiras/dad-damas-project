<script setup>
import MiniBoard from '@/components/game/MiniBoard.vue'
import { initialBoard } from '@/lib/replay'

defineProps({
  title: { type: String, required: true },
  // ao lado do título, pequeno
  note: { type: String, default: '' },
})

const START = initialBoard()
</script>

<template>
  <!-- Entrar e criar conta: um cartão sobre uma parede de azulejos -->
  <div class="azulejos -my-2 rounded-md border-y-[3px] border-primary px-4 py-10 sm:py-16">
    <div
      class="mx-auto grid max-w-4xl overflow-hidden rounded-md border border-primary/40 bg-card shadow-[0_20px_40px_rgba(20,30,60,.25)] md:grid-cols-2"
    >
      <div class="hidden flex-col overflow-hidden border-r p-8 md:flex">
        <p class="letreiro pincelada self-start text-4xl leading-none text-primary">Dama Lusa</p>
        <p class="mt-2 text-xs font-semibold tracking-[.14em] text-muted-foreground uppercase">
          Clube de damas
        </p>
        <p class="mt-6 max-w-xs text-ink-soft">
          Damas portuguesas online, com as regras da Federação. Joga contra amigos, contra o
          computador ou em torneios a eliminar.
        </p>
        <ul class="mt-5 space-y-2.5 text-sm">
          <li class="flex gap-2">
            <span class="mt-1.5 size-2 shrink-0 rotate-45 bg-primary" /> Convidados jogam sem conta
          </li>
          <li class="flex gap-2">
            <span class="mt-1.5 size-2 shrink-0 rotate-45 bg-primary" /> Rating e jogos a Coroas
            para quem se regista
          </li>
          <li class="flex gap-2">
            <span class="mt-1.5 size-2 shrink-0 rotate-45 bg-primary" /> Revê os teus jogos lance a
            lance
          </li>
        </ul>
        <!-- tabuleiro no fundo, meio cortado pela margem do cartão -->
        <div class="mt-auto -mb-20 self-end pt-6 pr-4">
          <MiniBoard :board="START" class="w-44 rotate-[-12deg] border-8 shadow-xl" />
        </div>
      </div>
      <!-- Impresso do clube: título de ficha e campos escritos à caneta -->
      <div class="relative">
        <div class="ficha-titulo flex items-baseline justify-between gap-3">
          <h1 class="text-[.9rem] font-bold tracking-[.1em] uppercase">{{ title }}</h1>
          <span class="text-xs text-muted-foreground">{{ note }}</span>
        </div>
        <div class="px-6 pt-5 pb-6 sm:px-7">
          <slot />
        </div>
      </div>
    </div>
  </div>
</template>
