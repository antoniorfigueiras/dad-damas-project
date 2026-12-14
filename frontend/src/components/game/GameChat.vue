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
    <div class="flex items-baseline justify-between border-b px-4 pt-3 pb-2.5">
      <h3 class="text-lg font-bold">Conversa</h3>
      <span class="text-xs text-muted-foreground">
        {{ gameStore.chat.length }} {{ gameStore.chat.length === 1 ? 'mensagem' : 'mensagens' }}
      </span>
    </div>
    <div class="space-y-3 p-4">
      <div ref="list" class="h-52 space-y-2 overflow-y-auto pr-1 text-sm">
        <p v-if="!gameStore.chat.length" class="text-muted-foreground">Ainda não há mensagens.</p>
        <div
          v-for="m in gameStore.chat"
          :key="m.id"
          class="flex animate-in duration-150 fade-in slide-in-from-bottom-1"
          :class="isMine(m) ? 'justify-end' : ''"
        >
          <div
            class="max-w-[85%] rounded-lg border px-3 py-1.5 wrap-break-word"
            :class="isMine(m) ? 'border-[#c9d6ea] bg-azul-pale' : 'bg-white'"
          >
            <p class="text-[11px] text-muted-foreground">
              {{ isMine(m) ? 'tu' : m.name }} · {{ ROLES[m.role] }} · {{ formatTime(m.sentAt) }}
            </p>
            <p>{{ m.text }}</p>
          </div>
        </div>
      </div>

      <template v-if="canWrite">
        <div v-if="isPlayer" class="flex flex-wrap gap-1.5">
          <button
            v-for="q in QUICK_MESSAGES"
            :key="q"
            type="button"
            class="rounded-full border border-input bg-white px-2.5 py-0.5 text-xs hover:bg-accent"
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
