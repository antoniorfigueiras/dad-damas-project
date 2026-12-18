<script setup>
import { nextTick, onMounted, ref, watch } from 'vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import ChallengeForm from '@/components/chat/ChallengeForm.vue'

// Mensagens com um jogador e o campo para escrever; a altura vem de quem a usa
const props = defineProps({
  user: { type: Object, required: true },
  messages: { type: Array, required: true },
  currentUserId: { type: Number, required: true },
  challenging: { type: Boolean, default: false },
})

const emit = defineEmits(['send', 'close-challenge'])

const text = ref('')
const messageList = ref(null)

const formatTime = (date) =>
  new Date(date).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })

const send = () => {
  if (!text.value.trim()) return
  emit('send', text.value.trim())
  text.value = ''
}

async function scrollToEnd() {
  await nextTick()
  if (messageList.value) messageList.value.scrollTop = messageList.value.scrollHeight
}

watch(() => props.messages.length, scrollToEnd)
onMounted(scrollToEnd)
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <!-- Folha pautada com as mensagens (e o desafio por cima, quando aberto) -->
    <div ref="messageList" class="paper min-h-0 flex-1 space-y-2.5 overflow-y-auto p-4">
      <ChallengeForm v-if="challenging" :user="user" @close="emit('close-challenge')" />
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
          class="max-w-[85%] rounded-xl border px-3 py-1.5 text-sm wrap-break-word shadow-xs"
          :class="message.from.id === currentUserId ? 'border-[#c9d6ea] bg-azul-pale' : 'bg-white'"
        >
          <p>{{ message.text }}</p>
          <p class="mt-0.5 text-right text-[11px] text-muted-foreground">
            {{ formatTime(message.sentAt) }}
          </p>
        </div>
      </div>
    </div>
    <form class="flex gap-2 border-t bg-card px-3 py-2.5" @submit.prevent="send">
      <Input v-model="text" placeholder="Escreve…" :aria-label="`Mensagem para ${user.name}`" />
      <Button type="submit">Enviar</Button>
    </form>
  </div>
</template>

<style scoped>
/* Linhas de caderno por trás das mensagens */
.paper {
  background-color: #f6f1e5;
  background-image: repeating-linear-gradient(transparent 0 25px, #e6dcc6 25px 26px);
  background-attachment: local;
}
</style>
