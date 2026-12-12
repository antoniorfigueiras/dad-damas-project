<script setup>
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppLogo from '@/components/layout/AppLogo.vue'
import UserAvatar from '@/components/layout/UserAvatar.vue'
import { useAuthStore } from '@/stores/auth'
import { useSocketStore } from '@/stores/socket'
import { useSettingsStore } from '@/stores/settings'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const socketStore = useSocketStore()
const settingsStore = useSettingsStore()

const user = computed(() => (authStore.isLoggedIn ? authStore.user : null))
const currency = computed(() => settingsStore.settings?.currency ?? 'Peões')

const links = computed(() => [
  { to: '/lobby', label: 'Jogar' },
  { to: '/tournaments', label: 'Torneios' },
  { to: '/rules', label: 'Regras' },
  { to: '/chat', label: 'Chat', count: socketStore.unreadTotal },
  ...(user.value?.type === 'P'
    ? [
        { to: '/history', label: 'Histórico' },
        { to: '/wallet', label: 'Carteira' },
      ]
    : []),
])

const isActive = (link) => route.path.startsWith(link.to)

async function logout() {
  await authStore.logout().catch(() => {})
  if (route.meta.requiresAuth) router.push({ name: 'lobby' })
}

onMounted(() => {
  settingsStore.load().catch(() => {})
})
</script>

<template>
  <header class="border-b-2 border-foreground bg-card">
    <nav class="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
      <RouterLink to="/" class="flex items-center gap-2 font-heading text-xl font-bold">
        <AppLogo class="size-8" />
        <span>Dama <em class="font-medium text-primary">Lusa</em></span>
      </RouterLink>

      <div class="flex max-w-full gap-1 overflow-x-auto">
        <RouterLink
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          class="rounded-full px-2 py-1.5 text-sm font-semibold transition-colors sm:px-3"
          :class="
            isActive(link)
              ? 'bg-foreground text-background'
              : 'text-muted-foreground hover:text-foreground'
          "
        >
          {{ link.label }}
          <span
            v-if="link.count"
            class="ml-1 rounded-full bg-primary px-1.5 text-xs text-primary-foreground"
            :title="`${link.count} mensagens por ler`"
          >
            {{ link.count }}
          </span>
        </RouterLink>
      </div>

      <div class="ml-auto flex items-center gap-3 text-sm font-semibold">
        <RouterLink
          v-if="user?.type === 'P'"
          to="/wallet"
          class="rounded-full border-2 border-foreground bg-gold/40 px-3 py-0.5"
        >
          {{ user.coins_balance }} {{ currency }}
        </RouterLink>
        <template v-if="user">
          <RouterLink to="/profile" class="flex items-center gap-2 hover:underline">
            <UserAvatar :user="user" class="size-7" />
            {{ user.nickname ?? user.name }}
          </RouterLink>
          <button class="text-muted-foreground hover:text-foreground" @click="logout">Sair</button>
        </template>
        <RouterLink v-else :to="{ name: 'login' }" class="hover:underline">Entrar</RouterLink>
      </div>
    </nav>
    <div class="azulejo h-2.5 border-t-2 border-foreground" />
  </header>
</template>
