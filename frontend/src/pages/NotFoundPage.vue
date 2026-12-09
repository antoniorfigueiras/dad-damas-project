<script setup>
import { Button } from '@/components/ui/button'
import MiniBoard from '@/components/game/MiniBoard.vue'
</script>

<template>
  <div class="flex flex-col items-center py-16 text-center">
    <MiniBoard class="mb-8 w-28 rotate-[-8deg] shadow-lg" />
    <div
      class="rounded-sm bg-linear-160 from-[#fffefa] to-[#f1ece0] p-1.5 shadow-[0_1px_0_#cfc6b3,0_6px_14px_rgba(60,45,20,.12)]"
    >
      <div class="border-[3px] border-double border-primary px-8 pt-2 pb-1.5">
        <h1 class="text-2xl font-bold tracking-wider text-primary uppercase">
          Página não encontrada
        </h1>
        <p class="font-heading text-xs tracking-wide text-primary/80">Erro 404</p>
      </div>
    </div>
    <p class="mt-5 text-ink-soft">O endereço que abriste não existe.</p>
    <Button class="mt-6" as-child>
      <RouterLink :to="{ name: 'lobby' }">Ir para a sala de jogo</RouterLink>
    </Button>
  </div>
</template>
