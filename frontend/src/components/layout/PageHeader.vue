<script setup>
defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  // Letreiro mais pequeno (página do jogo)
  small: { type: Boolean, default: false },
})
</script>

<template>
  <!-- Título da página pintado na parede, com uma pincelada por baixo -->
  <div class="flex flex-wrap items-center gap-x-6 gap-y-3" :class="small ? 'mb-5' : 'mb-8'">
    <slot name="before" />
    <div>
      <h1
        class="letreiro pincelada inline-block leading-none text-primary"
        :class="small ? 'text-xl filter-none' : 'text-4xl sm:text-5xl'"
      >
        {{ title }}
      </h1>
      <p
        v-if="subtitle"
        class="mt-2 text-xs font-semibold tracking-[.14em] text-muted-foreground uppercase"
      >
        {{ subtitle }}
      </p>
    </div>
    <p
      v-if="$slots.default"
      class="max-w-xl min-w-64 flex-1 text-ink-soft"
      :class="small ? 'text-sm' : ''"
    >
      <slot />
    </p>
    <div v-if="$slots.actions" class="ml-auto">
      <slot name="actions" />
    </div>
  </div>
</template>
