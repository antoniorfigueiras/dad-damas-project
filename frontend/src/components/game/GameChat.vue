<script setup>
import { nextTick, ref, watch } from 'vue'
import { MessageSquareIcon, SendIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useGameStore } from '@/stores/game'

defineProps({
  canWrite: { type: Boolean, default: false },
  isPlayer: { type: Boolean, default: false },
})

const gameStore = useGameStore()

const QUICK_MESSAGES = ['Bom jogo!', 'Boa jogada!', 'Obrigado!']
const ROLES = { w: 'Brancas', b: 'Pretas', spectator: 'espectador' }

const text = ref('')
const error = ref('')
const list = ref(null)

async function send(message) {
  const value = message.trim()
  if (!value) return
  error.value = ''
  const res = await gameStore.sendChat(value)
  if (res?.ok) {
    if (value === text.value.trim()) text.value = ''
  } else {
    error.value = res?.error ?? 'Não foi possível enviar a mensagem.'
  }
}

const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })

// Mantém visível a última mensagem
watch(
  () => gameStore.chat.length,
  async () => {
    await nextTick()
    if (list.value) list.value.scrollTop = list.value.scrollHeight
  },
  { immediate: true },
)
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle class="flex items-center gap-2 text-lg">
        <MessageSquareIcon class="size-4" /> Chat
      </CardTitle>
    </CardHeader>
    <CardContent class="space-y-3">
      <div ref="list" class="h-48 space-y-2 overflow-y-auto rounded-md bg-muted p-3 text-sm">
        <p v-if="!gameStore.chat.length" class="text-muted-foreground">Ainda não há mensagens.</p>
        <p v-for="m in gameStore.chat" :key="m.id" class="wrap-break-word">
          <span class="font-semibold">{{ m.name }}</span>
          <span class="text-xs text-muted-foreground">
            · {{ ROLES[m.role] }} · {{ formatTime(m.sentAt) }}</span
          >
          <br />
          {{ m.text }}
        </p>
      </div>

      <template v-if="canWrite">
        <div v-if="isPlayer" class="flex flex-wrap gap-1">
          <Button v-for="q in QUICK_MESSAGES" :key="q" size="xs" variant="outline" @click="send(q)">
            {{ q }}
          </Button>
        </div>
        <form class="flex gap-2" @submit.prevent="send(text)">
          <Input
            v-model="text"
            placeholder="Escreve uma mensagem…"
            aria-label="Mensagem"
            maxlength="200"
          />
          <Button type="submit" size="icon" aria-label="Enviar"><SendIcon /></Button>
        </form>
        <p v-if="error" class="text-xs text-destructive">{{ error }}</p>
      </template>
      <p v-else class="text-xs text-muted-foreground">
        Para escrever,
        <RouterLink :to="{ name: 'login' }" class="underline">inicia sessão</RouterLink>
        ou escolhe um nome de convidado no lobby.
      </p>
    </CardContent>
  </Card>
</template>
