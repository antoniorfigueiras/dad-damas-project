<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowLeftIcon, ChevronDownIcon, ChevronUpIcon, MinusIcon, XIcon } from '@lucide/vue'
import ChatConversation from '@/components/chat/ChatConversation.vue'
import ChatUserList from '@/components/chat/ChatUserList.vue'
import UserAvatar from '@/components/layout/UserAvatar.vue'
import { playSound } from '@/lib/sounds'
import { setUnreadTitle } from '@/lib/title'
import { useGameStore } from '@/stores/game'
import { useSocketStore } from '@/stores/socket'

// Conversas no canto, como no Facebook: em todas as páginas, para quem tem sessão
const socketStore = useSocketStore()
const gameStore = useGameStore()
const route = useRoute()

// Conversas abertas lado a lado: 1, ou 2 em ecrãs largos, para nunca taparem o tabuleiro.
// No telemóvel há uma de cada vez, no ecrã inteiro.
const width = ref(window.innerWidth)
const onResize = () => (width.value = window.innerWidth)
onMounted(() => window.addEventListener('resize', onResize))
onUnmounted(() => window.removeEventListener('resize', onResize))
const mobile = computed(() => width.value < 768)
const maxOpen = computed(() => (width.value >= 1900 ? 2 : 1))
watch(maxOpen, (max) => socketStore.fitOpen(max))

const me = computed(() => socketStore.currentUser)
// Só as conversas com quem está online (as outras voltam quando a pessoa voltar)
const chats = computed(() =>
  socketStore.windows
    .map((w) => ({ ...w, user: socketStore.userById(w.userId) }))
    .filter((w) => w.user),
)
const openChats = computed(() => chats.value.filter((w) => !w.minimized))
const bubbles = computed(() => chats.value.filter((w) => w.minimized))
const active = computed(() => openChats.value.at(-1))
const challengingId = ref(null)

// A meio de um jogo nosso, as mensagens só contam como por ler (sem som nem bolha)
const playing = computed(() => gameStore.isPlayer && gameStore.game?.status === 'playing')

// Telemóvel, no jogo e no replay: o botão tapava os botões por baixo do tabuleiro,
// por isso só aparece quando há mensagens por ler
const onBoardPage = computed(() => ['game', 'replay'].includes(route.name))
const showFab = computed(() => !onBoardPage.value || socketStore.unreadTotal > 0)

watch(
  () => socketStore.incoming,
  (message) => {
    if (!message || playing.value) return
    playSound('message')
    if (!mobile.value) socketStore.openWindow(message.from.id, { minimized: true })
  },
)

watch(() => socketStore.unreadTotal, setUnreadTitle, { immediate: true })

function openUser(userId) {
  socketStore.openWindow(userId, { max: mobile.value ? 1 : maxOpen.value })
  if (!mobile.value) socketStore.listOpen = false
}

function closeChat(userId) {
  if (challengingId.value === userId) challengingId.value = null
  socketStore.closeWindow(userId)
}

// Telemóvel: mudar de página (por exemplo, depois de enviar um desafio) fecha o ecrã das
// conversas. A primeira navegação, quando a app arranca, não conta.
watch(
  () => route.path,
  (to, from) => {
    if (mobile.value && from !== '/') socketStore.listOpen = false
  },
)

function closeSheet() {
  openChats.value.forEach((w) => socketStore.minimizeWindow(w.userId))
  socketStore.listOpen = false
}
</script>

<template>
  <template v-if="me">
    <!-- Computador: conversas abertas à esquerda; bolhas, lista e barra no canto -->
    <div v-if="!mobile" class="fixed right-4 bottom-0 z-40 flex items-end gap-3">
      <section
        v-for="chat in openChats"
        :key="chat.userId"
        class="w-80 overflow-hidden rounded-t-[2px] border border-b-0 border-correio-dark bg-card shadow-[0_-4px_18px_rgba(60,30,20,.22)]"
      >
        <header class="postal-cab flex items-center gap-1 py-1.5 pr-1.5 pl-3">
          <button
            type="button"
            class="flex min-w-0 flex-1 items-center gap-2 text-left"
            title="Minimizar"
            @click="socketStore.minimizeWindow(chat.userId)"
          >
            <UserAvatar :user="chat.user" class="size-7" />
            <span class="truncate font-heading font-bold">{{ chat.user.name }}</span>
          </button>
          <button
            type="button"
            class="selo selo-peca mr-2"
            title="Desafiar para um jogo"
            aria-label="Desafiar para um jogo"
            @click="challengingId = challengingId === chat.userId ? null : chat.userId"
          />
          <button
            type="button"
            class="rounded p-1.5 hover:bg-white/15"
            title="Minimizar"
            @click="socketStore.minimizeWindow(chat.userId)"
          >
            <MinusIcon class="size-4" />
          </button>
          <button
            type="button"
            class="rounded p-1.5 hover:bg-white/15"
            title="Fechar"
            @click="closeChat(chat.userId)"
          >
            <XIcon class="size-4" />
          </button>
        </header>
        <!-- Com o convite aberto, a janela cresce -->
        <div
          class="flex flex-col"
          :class="challengingId === chat.userId ? 'h-[min(34rem,calc(100dvh-7rem))]' : 'h-96'"
        >
          <ChatConversation
            :user="chat.user"
            :messages="socketStore.conversationWith(chat.userId)"
            :current-user-id="me.id"
            :challenging="challengingId === chat.userId"
            @send="(text) => socketStore.sendMessage(chat.userId, text)"
            @close-challenge="challengingId = null"
          />
        </div>
      </section>

      <div class="flex w-80 flex-col items-end">
        <!-- Conversas minimizadas: envelopes com a foto e o nome, e um selo com as mensagens por ler -->
        <div class="mb-3 flex flex-col items-end gap-2.5">
          <div v-for="chat in bubbles" :key="chat.userId" class="group relative">
            <button
              type="button"
              class="envelope flex items-center gap-2 py-2 pr-3 pl-2.5 font-heading font-semibold"
              :title="`Abrir a conversa com ${chat.user.name}`"
              @click="openUser(chat.userId)"
            >
              <UserAvatar :user="chat.user" class="size-6" />
              {{ chat.user.name }}
              <span v-if="socketStore.unread[chat.userId]" class="selo">
                {{ socketStore.unread[chat.userId] }}
              </span>
            </button>
            <button
              type="button"
              class="absolute -top-2 -left-2 hidden size-5 items-center justify-center rounded-full border bg-card text-muted-foreground shadow group-hover:flex"
              :title="`Fechar a conversa com ${chat.user.name}`"
              @click="closeChat(chat.userId)"
            >
              <XIcon class="size-3" />
            </button>
          </div>
        </div>
        <ChatUserList
          v-if="socketStore.listOpen"
          class="max-h-[60vh] w-full overflow-y-auto rounded-b-none border-b-0 shadow-[0_-4px_18px_rgba(60,30,20,.15)]"
          :users="socketStore.otherUsers"
          :unread="socketStore.unread"
          @select="openUser"
        />
        <!-- A aba: a boca de um marco do correio -->
        <button
          type="button"
          class="marco flex w-full items-center gap-2.5 px-4 py-2.5 text-left"
          @click="socketStore.listOpen = !socketStore.listOpen"
        >
          <span class="ranhura" />
          <span class="marco-titulo">Conversas</span>
          <span class="text-sm whitespace-nowrap text-creme/80"
            >{{ socketStore.otherUsers.length }} online</span
          >
          <span
            v-if="socketStore.unreadTotal"
            class="selo"
            :title="`${socketStore.unreadTotal} mensagens por ler`"
          >
            {{ socketStore.unreadTotal }}
          </span>
          <component
            :is="socketStore.listOpen ? ChevronDownIcon : ChevronUpIcon"
            class="ml-auto size-4 text-creme/80"
          />
        </button>
      </div>
    </div>

    <!-- Telemóvel: uma aba pequena no canto que abre as conversas no ecrã inteiro -->
    <template v-else>
      <button
        v-if="!socketStore.listOpen && showFab"
        type="button"
        class="marco fixed right-4 bottom-0 z-40 flex items-center gap-2.5 px-3.5 py-2.5"
        @click="socketStore.listOpen = true"
      >
        <span class="ranhura" />
        <span class="marco-titulo">Conversas</span>
        <span
          v-if="socketStore.unreadTotal"
          class="selo"
          :title="`${socketStore.unreadTotal} mensagens por ler`"
        >
          {{ socketStore.unreadTotal }}
        </span>
      </button>
      <div v-else-if="socketStore.listOpen" class="fixed inset-0 z-50 flex flex-col bg-background">
        <header class="postal-cab flex items-center gap-2 px-3 py-2.5">
          <template v-if="active">
            <button
              type="button"
              class="rounded p-1.5"
              title="Voltar"
              @click="socketStore.minimizeWindow(active.userId)"
            >
              <ArrowLeftIcon class="size-5" />
            </button>
            <UserAvatar :user="active.user" class="size-8" />
            <span class="min-w-0 flex-1 truncate font-heading font-bold">{{
              active.user.name
            }}</span>
            <button
              type="button"
              class="selo selo-peca mr-1"
              title="Desafiar para um jogo"
              aria-label="Desafiar para um jogo"
              @click="challengingId = challengingId === active.userId ? null : active.userId"
            />
          </template>
          <h2 v-else class="marco-titulo flex-1 px-1">Conversas</h2>
          <button type="button" class="rounded p-1.5" title="Fechar" @click="closeSheet">
            <XIcon class="size-5" />
          </button>
        </header>
        <ChatConversation
          v-if="active"
          :user="active.user"
          :messages="socketStore.conversationWith(active.userId)"
          :current-user-id="me.id"
          :challenging="challengingId === active.userId"
          @send="(text) => socketStore.sendMessage(active.userId, text)"
          @close-challenge="challengingId = null"
        />
        <div v-else class="overflow-y-auto p-4">
          <ChatUserList
            :users="socketStore.otherUsers"
            :unread="socketStore.unread"
            @select="openUser"
          />
        </div>
      </div>
    </template>
  </template>
</template>
