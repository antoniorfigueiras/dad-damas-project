<script setup>
import { cn } from "cn";

const props = defineProps({
  class: {
    type: [Boolean, null, String, Object, Array],
    required: false,
    skipCheck: true,
  },
});
</script>

<template>
  <div
    data-slot="card"
    :class="
      cn(
        'bg-card text-card-foreground flex flex-col gap-6 rounded-xl border-2 border-foreground py-6 shadow-[4px_4px_0_var(--foreground)]',
        props.class,
      )
    "
  >
    <slot />
  </div>
</template>
