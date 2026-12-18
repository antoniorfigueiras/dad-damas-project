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
// O convite fica no topo da conversa
watch(
  () => props.challenging,
  async (open) => {
    await nextTick()
    if (open && messageList.value) messageList.value.scrollTop = 0
  },
)
onMounted(scrollToEnd)
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <!-- Bilhete-postal pautado: uma mensagem por linha, as minhas a azul (e o desafio por cima) -->
    <div ref="messageList" class="postal min-h-0 flex-1 overflow-y-auto px-4 py-2 text-sm">
      <ChallengeForm v-if="challenging" :user="user" @close="emit('close-challenge')" />
      <p v-if="!messages.length" class="text-muted-foreground">
        Ainda não há mensagens. As mensagens perdem-se ao sair ou ao recarregar a página.
      </p>
      <p
        v-for="message in messages"
        :key="`${message.from.id}-${message.sentAt}`"
        class="animate-in wrap-break-word duration-150 fade-in"
        :class="{ 'text-primary': message.from.id === currentUserId }"
      >
        <time class="float-right pl-2 text-[11px] text-muted-foreground">{{
          formatTime(message.sentAt)
        }}</time>
        <span class="font-semibold"
          >{{ message.from.id === currentUserId ? 'tu' : user.name }}:</span
        >
        {{ message.text }}
      </p>
    </div>
    <form
      class="flex gap-2 border-t border-dashed border-[#d9c7ad] bg-card px-3 py-2.5"
      @submit.prevent="send"
    >
      <Input v-model="text" placeholder="Escreve…" :aria-label="`Mensagem para ${user.name}`" />
      <Button
        type="submit"
        class="bg-correio shadow-[inset_0_-2px_0_var(--correio-dark)] hover:bg-correio-dark"
      >
        Enviar
      </Button>
    </form>
  </div>
</template>

<style scoped>
/* Linhas do postal: andam com o scroll e acertam com a altura das linhas */
.postal {
  line-height: 24px;
  background-color: var(--card);
  background-image: linear-gradient(transparent 23px, #e7d9c4 23px);
  background-size: 100% 24px;
  background-position: 0 8px;
  background-attachment: local;
}
</style>
