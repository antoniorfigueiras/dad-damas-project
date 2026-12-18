<script setup>
defineProps({
  // [{ value, label, disabled?, title? }]
  options: { type: Array, required: true },
  label: { type: String, default: '' },
})

const model = defineModel({ type: null })
</script>

<template>
  <!-- Opções lado a lado, como num impresso: a escolhida fica circulada à mão -->
  <div
    role="radiogroup"
    :aria-label="label || undefined"
    class="flex border-b border-dotted border-[#b3a588]"
  >
    <button
      v-for="o in options"
      :key="String(o.value)"
      type="button"
      role="radio"
      :aria-checked="model === o.value"
      :disabled="o.disabled"
      :title="o.title"
      class="flex-1 px-2 py-1.5 text-sm whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:text-muted-foreground/60"
      :class="
        model === o.value ? 'circulado font-bold text-primary' : 'text-ink-soft hover:text-primary'
      "
      @click="model = o.value"
    >
      {{ o.label }}
    </button>
  </div>
</template>
