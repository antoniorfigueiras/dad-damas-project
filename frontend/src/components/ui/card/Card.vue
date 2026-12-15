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
        'papel text-card-foreground flex flex-col gap-6 py-6',
        props.class,
      )
    "
  >
    <slot />
  </div>
</template>
