<script setup>
import { onMounted, onUnmounted } from 'vue'
import ChatUserList from '@/components/chat/ChatUserList.vue'
import ChatWindow from '@/components/chat/ChatWindow.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useSocketStore } from '@/stores/socket'

const socketStore = useSocketStore()

onMounted(() => socketStore.openChat())
onUnmounted(() => socketStore.closeChat())
</script>

<template>
  <PageHeader title="Conversas" subtitle="Quem está no clube">
    Fala com quem está online e desafia para um jogo. As mensagens não ficam guardadas.
    <template #actions>
      <span class="flex items-center gap-1.5 text-sm text-muted-foreground">
        <span
          class="size-2 rounded-full"
          :class="socketStore.isConnected ? 'bg-moss' : 'bg-brick'"
        />
        {{ socketStore.isConnected ? 'Ligado' : 'Desligado' }}
      </span>
    </template>
  </PageHeader>

  <div
    v-if="socketStore.currentUser"
    class="grid grid-cols-1 items-start gap-6 md:grid-cols-[17rem_minmax(0,1fr)]"
  >
    <ChatUserList
      :users="socketStore.otherUsers"
      :unread="socketStore.unread"
      :selected-id="socketStore.selectedUser?.id"
      @select="socketStore.selectUser"
    />
    <ChatWindow
      :user="socketStore.selectedUser"
      :messages="socketStore.conversation"
      :current-user-id="socketStore.currentUser.id"
      @send="socketStore.sendMessage"
    />
  </div>

  <Card v-else class="max-w-md gap-3 px-6">
    <h2 class="text-lg font-bold">Sessão necessária</h2>
    <p class="text-sm text-muted-foreground">Para usar o chat tens de entrar com a tua conta.</p>
    <Button class="w-fit" as-child>
      <RouterLink :to="{ name: 'login', query: { redirect: '/chat' } }">Entrar</RouterLink>
    </Button>
  </Card>
</template>
