<script setup>
defineProps({
  // [{ value, label, disabled?, title? }]
  options: { type: Array, required: true },
  label: { type: String, default: '' },
})

const model = defineModel({ type: null })
</script>

<template>
  <!-- Botões lado a lado em que só um fica escolhido -->
  <div
    role="radiogroup"
    :aria-label="label || undefined"
    class="flex overflow-hidden rounded-md border border-input bg-white"
  >
    <button
      v-for="o in options"
      :key="String(o.value)"
      type="button"
      role="radio"
      :aria-checked="model === o.value"
      :disabled="o.disabled"
      :title="o.title"
      class="flex-1 border-r border-[#ddd3bf] px-2 py-1.5 text-sm whitespace-nowrap transition-colors last:border-r-0 disabled:cursor-not-allowed disabled:text-muted-foreground/60"
      :class="
        model === o.value
          ? 'bg-primary font-semibold text-primary-foreground'
          : 'text-ink-soft hover:bg-accent'
      "
      @click="model = o.value"
    >
      {{ o.label }}
    </button>
  </div>
</template>
