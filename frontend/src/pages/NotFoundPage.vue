<script setup>
import { Button } from '@/components/ui/button'
</script>

<template>
  <div class="py-20 text-center">
    <h2 class="text-2xl font-semibold">Página não encontrada</h2>
    <p class="mt-2 text-sm text-muted-foreground">O endereço que abriste não existe.</p>
    <Button class="mt-6" as-child>
      <RouterLink :to="{ name: 'lobby' }">Ir para o lobby</RouterLink>
    </Button>
  </div>
</template>
