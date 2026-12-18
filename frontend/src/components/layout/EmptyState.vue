<template>
  <!-- Página vazia: uma fila de azulejos com um a faltar, e a frase por baixo -->
  <div class="flex flex-col items-center gap-3 py-6 text-center">
    <div class="flex shadow-[0_0_0_1px_#cfc5ae]" aria-hidden="true">
      <span class="azulejos size-12 bg-size-[96px]" />
      <span class="azulejo-falta size-12" />
      <span class="azulejos size-12 bg-size-[96px] bg-position-[-48px_0]" />
    </div>
    <p class="max-w-sm text-sm text-muted-foreground">
      <slot />
    </p>
  </div>
</template>
