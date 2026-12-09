<script setup>
import { nextTick, ref, watch } from 'vue'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import ChallengeForm from '@/components/chat/ChallengeForm.vue'
import UserAvatar from '@/components/layout/UserAvatar.vue'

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
  <Card class="min-w-0 gap-0 overflow-hidden py-0">
    <div class="flex items-center gap-3 border-b px-5 py-3">
      <template v-if="user">
        <UserAvatar :user="user" class="size-9" />
        <div class="min-w-0 flex-1">
          <p class="truncate font-semibold">{{ user.name }}</p>
          <p class="text-xs text-muted-foreground">online</p>
        </div>
        <Button v-if="!challenging" size="sm" @click="challenging = true">Desafiar</Button>
      </template>
      <p v-else class="py-1.5 text-sm text-muted-foreground">
        Escolhe um jogador para começar a conversar.
      </p>
    </div>

    <template v-if="user">
      <ChallengeForm
        v-if="challenging"
        :user="user"
        class="m-4 mb-0"
        @close="challenging = false"
      />
      <!-- Folha pautada com as mensagens -->
      <div ref="messageList" class="paper h-96 space-y-2.5 overflow-y-auto p-5">
        <p v-if="!messages.length" class="text-sm text-muted-foreground">
          Ainda não há mensagens. As mensagens perdem-se ao sair ou ao recarregar a página.
        </p>
        <div
          v-for="message in messages"
          :key="`${message.from.id}-${message.sentAt}`"
          class="flex animate-in duration-150 fade-in slide-in-from-bottom-1"
          :class="{ 'justify-end': message.from.id === currentUserId }"
        >
          <div
            class="max-w-[80%] rounded-xl border px-3.5 py-2 text-sm wrap-break-word shadow-xs"
            :class="
              message.from.id === currentUserId ? 'border-[#c9d6ea] bg-azul-pale' : 'bg-white'
            "
          >
            <p>{{ message.text }}</p>
            <p class="mt-0.5 text-right text-[11px] text-muted-foreground">
              {{ formatTime(message.sentAt) }}
            </p>
          </div>
        </div>
      </div>
      <form class="flex gap-2 border-t px-5 py-3" @submit.prevent="send">
        <Input v-model="text" placeholder="Escreve uma mensagem…" aria-label="Mensagem" />
        <Button type="submit">Enviar</Button>
      </form>
    </template>
  </Card>
</template>

<style scoped>
/* Linhas de caderno por trás das mensagens */
.paper {
  background-color: #f6f1e5;
  background-image: repeating-linear-gradient(transparent 0 25px, #e6dcc6 25px 26px);
  background-attachment: local;
}
</style>
