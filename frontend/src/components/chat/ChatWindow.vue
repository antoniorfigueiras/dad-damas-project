<script setup>
import { nextTick, ref, watch } from 'vue'
import { SendIcon, SwordsIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import ChallengeForm from '@/components/chat/ChallengeForm.vue'

const props = defineProps({
  user: { type: Object, default: undefined },
  messages: { type: Array, required: true },
  currentUserId: { type: Number, required: true },
})

const emit = defineEmits(['send'])

const text = ref('')
const challenging = ref(false)
const messageList = ref(null)

const formatTime = (date) => {
  return new Date(date).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })
}

const send = () => {
  if (!text.value.trim()) return

  emit('send', text.value.trim())
  text.value = ''
}

// Outro jogador escolhido: fecha o formulário do desafio
watch(
  () => props.user?.id,
  () => (challenging.value = false),
)

watch(
  () => [props.messages.length, props.user?.id],
  async () => {
    await nextTick()
    if (messageList.value) {
      messageList.value.scrollTop = messageList.value.scrollHeight
    }
  },
)
</script>

<template>
  <Card class="min-w-0">
    <CardHeader>
      <div class="flex items-center justify-between gap-2">
        <CardTitle>{{ user?.name ?? 'Chat' }}</CardTitle>
        <Button v-if="user && !challenging" size="sm" variant="outline" @click="challenging = true">
          <SwordsIcon /> Desafiar
        </Button>
      </div>
      <CardDescription>
        {{
          user
            ? 'As mensagens não ficam guardadas: perdem-se ao sair ou ao recarregar a página.'
            : 'Escolhe um jogador para começar a conversar.'
        }}
      </CardDescription>
    </CardHeader>
    <CardContent v-if="user" class="space-y-4">
      <ChallengeForm v-if="challenging" :user="user" @close="challenging = false" />
      <div ref="messageList" class="h-80 space-y-2 overflow-y-auto rounded-md bg-muted p-4">
        <p v-if="!messages.length" class="text-sm text-muted-foreground">Ainda não há mensagens.</p>
        <div
          v-for="message in messages"
          :key="`${message.from.id}-${message.sentAt}`"
          class="flex"
          :class="{ 'justify-end': message.from.id === currentUserId }"
        >
          <div
            class="max-w-[80%] rounded-lg px-3 py-2 text-sm wrap-break-word"
            :class="
              message.from.id === currentUserId
                ? 'bg-primary text-primary-foreground'
                : 'border bg-background'
            "
          >
            <p>{{ message.text }}</p>
            <p class="mt-1 text-xs opacity-70">{{ formatTime(message.sentAt) }}</p>
          </div>
        </div>
      </div>
      <form class="flex gap-2" @submit.prevent="send">
        <Input v-model="text" placeholder="Escreve uma mensagem…" aria-label="Mensagem" />
        <Button type="submit">
          <SendIcon />
          Enviar
        </Button>
      </form>
    </CardContent>
  </Card>
</template>
