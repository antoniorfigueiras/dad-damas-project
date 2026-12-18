<script setup>
defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  // Placa mais pequena (página do jogo)
  small: { type: Boolean, default: false },
})
</script>

<template>
  <!-- Título da página numa placa de azulejo, como as placas das ruas -->
  <div class="flex flex-wrap items-center gap-x-6 gap-y-3" :class="small ? 'mb-5' : 'mb-6'">
    <slot name="before" />
    <div
      class="rounded-sm bg-linear-160 from-[#fffefa] to-[#f1ece0] shadow-[0_1px_0_#cfc6b3,0_6px_14px_rgba(60,45,20,.12)]"
      :class="small ? 'p-1' : 'p-1.5'"
    >
      <div
        class="plaque relative border-[3px] border-double border-primary text-center"
        :class="small ? 'px-6 py-1' : 'px-8 pt-2 pb-1.5'"
      >
        <h1
          class="leading-tight font-bold tracking-wider text-primary uppercase"
          :class="small ? 'text-base' : 'text-2xl'"
        >
          {{ title }}
        </h1>
        <small v-if="subtitle" class="block font-heading text-xs tracking-wide text-primary/80">
          {{ subtitle }}
        </small>
      </div>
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

<style scoped>
/* Folhas nos lados da placa */
.plaque::before,
.plaque::after {
  content: '❦';
  position: absolute;
  top: 50%;
  color: var(--primary);
  font-size: 15px;
  transform: translateY(-52%);
}
.plaque::before {
  left: 7px;
}
.plaque::after {
  right: 7px;
  transform: translateY(-52%) scaleX(-1);
}
</style>
