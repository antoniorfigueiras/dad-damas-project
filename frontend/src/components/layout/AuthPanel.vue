<script setup>
import MiniBoard from '@/components/game/MiniBoard.vue'
import { initialBoard } from '@/lib/replay'

const START = initialBoard()
</script>

<template>
  <!-- Entrar e criar conta: um cartão sobre uma parede de azulejos -->
  <div class="azulejos -my-2 rounded-md border-y-[3px] border-primary px-4 py-10 sm:py-16">
    <div
      class="mx-auto grid max-w-4xl overflow-hidden rounded-md border border-primary/40 bg-card shadow-[0_20px_40px_rgba(20,30,60,.25)] md:grid-cols-2"
    >
      <div class="hidden flex-col overflow-hidden border-r p-8 md:flex">
        <div
          class="self-start rounded-sm bg-linear-160 from-[#fffefa] to-[#f1ece0] p-1.5 shadow-[0_1px_0_#cfc6b3,0_6px_14px_rgba(60,45,20,.12)]"
        >
          <div class="border-[3px] border-double border-primary px-8 pt-2 pb-1.5 text-center">
            <p class="font-heading text-2xl font-bold tracking-wider text-primary uppercase">
              Dama Lusa
            </p>
            <p class="font-heading text-xs tracking-wide text-primary/80">Clube de damas</p>
          </div>
        </div>
        <p class="mt-6 max-w-xs text-ink-soft">
          Damas portuguesas online, com as regras da Federação. Joga contra amigos, contra o
          computador ou em torneios a eliminar.
        </p>
        <ul class="mt-5 space-y-2.5 text-sm">
          <li class="flex gap-2"><span class="text-primary">❦</span> Convidados jogam sem conta</li>
          <li class="flex gap-2">
            <span class="text-primary">❦</span> Rating e jogos a Coroas para quem se regista
          </li>
          <li class="flex gap-2">
            <span class="text-primary">❦</span> Revê os teus jogos lance a lance
          </li>
        </ul>
        <!-- tabuleiro no fundo, meio cortado pela margem do cartão -->
        <div class="mt-auto -mb-20 self-end pt-6 pr-4">
          <MiniBoard :board="START" class="w-44 rotate-[-12deg] border-8 shadow-xl" />
        </div>
      </div>
      <div class="p-6 sm:p-8">
        <slot />
      </div>
    </div>
  </div>
</template>
