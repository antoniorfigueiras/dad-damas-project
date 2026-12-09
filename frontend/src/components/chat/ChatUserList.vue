<script setup>
import { Card } from '@/components/ui/card'
import UserAvatar from '@/components/layout/UserAvatar.vue'

defineProps({
  users: { type: Array, required: true },
  unread: { type: Object, required: true },
  selectedId: { type: Number, default: undefined },
})

const emit = defineEmits(['select'])
</script>

<template>
  <Card class="gap-0 py-0">
    <div class="flex items-baseline justify-between border-b px-4 pt-3 pb-2.5">
      <h2 class="text-lg font-bold">Online</h2>
      <span class="text-xs text-muted-foreground">{{ users.length }}</span>
    </div>
    <ul v-if="users.length" class="divide-y">
      <li v-for="user in users" :key="user.id">
        <button
          type="button"
          class="flex w-full items-center gap-3 border-l-[3px] px-4 py-3 text-left transition-colors"
          :class="
            user.id === selectedId
              ? 'border-primary bg-gold/15'
              : 'border-transparent hover:bg-muted/50'
          "
          @click="emit('select', user.id)"
        >
          <span class="relative shrink-0">
            <UserAvatar :user="user" class="size-9" />
            <span
              class="absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-card bg-moss"
            />
          </span>
          <span class="min-w-0 flex-1 truncate font-semibold">{{ user.name }}</span>
          <span
            v-if="unread[user.id]"
            class="rounded-full bg-brick px-2 text-xs font-bold text-white"
            :title="`${unread[user.id]} mensagens por ler`"
          >
            {{ unread[user.id] }}
          </span>
        </button>
      </li>
    </ul>
    <p v-else class="px-4 py-4 text-sm text-muted-foreground">Não há mais ninguém online.</p>
  </Card>
</template>
