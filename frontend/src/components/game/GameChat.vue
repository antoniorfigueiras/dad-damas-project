<script setup>
import { nextTick, ref, watch } from 'vue'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useGameStore } from '@/stores/game'
import { useSocketStore } from '@/stores/socket'

defineProps({
  canWrite: { type: Boolean, default: false },
  isPlayer: { type: Boolean, default: false },
})

const gameStore = useGameStore()
const socketStore = useSocketStore()

// As minhas mensagens ficam à direita: a minha cor, ou o meu nome se estou a assistir
function isMine(m) {
  if (gameStore.isPlayer) return m.role === gameStore.myColor
  const name = socketStore.currentUser?.name ?? gameStore.guestName
  return m.role === 'spectator' && !!name && m.name === name
}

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
  <Card class="gap-0 py-0">
    <div class="ficha-titulo flex items-baseline justify-between">
      <h3>Conversa</h3>
      <span class="text-xs text-muted-foreground">
        {{ gameStore.chat.length }} {{ gameStore.chat.length === 1 ? 'mensagem' : 'mensagens' }}
      </span>
    </div>
    <div class="space-y-3 p-4">
      <!-- Caderno pautado: uma mensagem por linha, as minhas a azul -->
      <div ref="list" class="caderno h-52 overflow-y-auto pr-1 text-sm">
        <p v-if="!gameStore.chat.length" class="text-muted-foreground">Ainda não há mensagens.</p>
        <p
          v-for="m in gameStore.chat"
          :key="m.id"
          class="animate-in wrap-break-word duration-150 fade-in"
          :class="isMine(m) ? 'text-primary' : ''"
        >
          <time class="float-right pl-2 text-[11px] text-muted-foreground">{{
            formatTime(m.sentAt)
          }}</time>
          <span class="font-semibold">{{ isMine(m) ? 'tu' : m.name }}</span>
          <span class="text-[11px] text-muted-foreground"> ({{ ROLES[m.role] }})</span>:
          {{ m.text }}
        </p>
      </div>

      <template v-if="canWrite">
        <div v-if="isPlayer" class="flex flex-wrap gap-x-4 gap-y-1">
          <button
            v-for="q in QUICK_MESSAGES"
            :key="q"
            type="button"
            class="text-xs text-primary underline decoration-dotted underline-offset-4 hover:decoration-solid"
            @click="send(q)"
          >
            {{ q }}
          </button>
        </div>
        <form class="flex gap-2" @submit.prevent="send(text)">
          <Input v-model="text" placeholder="Escreve…" aria-label="Mensagem" maxlength="200" />
          <Button type="submit">Enviar</Button>
        </form>
        <p v-if="error" class="text-xs text-destructive">{{ error }}</p>
      </template>
      <p v-else class="text-xs text-muted-foreground">
        Para escrever,
        <RouterLink :to="{ name: 'login' }" class="underline">inicia sessão</RouterLink>
        ou escolhe um nome de convidado no lobby.
      </p>
    </div>
  </Card>
</template>

<style scoped>
/* Linhas do caderno: andam com o scroll e acertam com a altura das linhas */
.caderno {
  line-height: 24px;
  background-image: linear-gradient(transparent 23px, #e4dac6 23px);
  background-size: 100% 24px;
  background-attachment: local;
}
</style>
