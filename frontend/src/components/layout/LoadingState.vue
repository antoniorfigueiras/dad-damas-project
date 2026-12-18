<template>
  <!-- A carregar: uma peça a saltar de casa escura em casa escura -->
  <div class="flex flex-col items-center gap-2 py-6 text-center" role="status">
    <div class="carregar" aria-hidden="true">
      <span v-for="i in 5" :key="i" :class="i % 2 ? 'escura' : 'clara'" />
      <span class="peca" />
    </div>
    <p class="font-hand text-lg text-ink-soft">
      <slot>A carregar…</slot>
    </p>
  </div>
</template>
