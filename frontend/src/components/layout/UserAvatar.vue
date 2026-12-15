<script setup>
import { computed } from 'vue'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { avatarUrl } from '@/lib/avatar'

const props = defineProps({
  user: { type: Object, default: null },
  // Imagem a mostrar em vez da foto guardada (pré-visualização)
  src: { type: String, default: null },
})

const image = computed(() => props.src ?? avatarUrl(props.user))
const initial = computed(() =>
  (props.user?.nickname ?? props.user?.name ?? '?').charAt(0).toUpperCase(),
)
</script>

<template>
  <Avatar class="border border-input">
    <AvatarImage v-if="image" :key="image" :src="image" :alt="user?.name" />
    <AvatarFallback class="bg-secondary font-heading font-bold text-foreground">{{
      initial
    }}</AvatarFallback>
  </Avatar>
</template>
