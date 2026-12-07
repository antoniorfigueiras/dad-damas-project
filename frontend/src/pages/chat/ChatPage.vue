<script setup>
import { onMounted, onUnmounted } from 'vue'
import ChatUserList from '@/components/chat/ChatUserList.vue'
import ChatWindow from '@/components/chat/ChatWindow.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useSocketStore } from '@/stores/socket'

const socketStore = useSocketStore()

onMounted(() => socketStore.openChat())
onUnmounted(() => socketStore.closeChat())
</script>

<template>
  <div class="mb-6 flex items-start justify-between gap-4">
    <div>
      <h2 class="text-2xl font-semibold">Chat</h2>
      <p class="text-sm text-muted-foreground">Conversa com os jogadores que estão online.</p>
    </div>
    <Badge :variant="socketStore.isConnected ? 'default' : 'destructive'">
      {{ socketStore.isConnected ? 'Ligado' : 'Desligado' }}
    </Badge>
  </div>

  <div v-if="socketStore.currentUser" class="grid grid-cols-1 items-start gap-6 md:grid-cols-[16rem_minmax(0,1fr)]">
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

  <Card v-else>
    <CardHeader>
      <CardTitle>Sessão necessária</CardTitle>
      <CardDescription>Para usar o chat tens de entrar com a tua conta.</CardDescription>
    </CardHeader>
    <CardContent>
      <Button as-child>
        <RouterLink :to="{ name: 'login', query: { redirect: '/chat' } }">Entrar</RouterLink>
      </Button>
    </CardContent>
  </Card>
</template>
