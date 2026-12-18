<script setup>
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { TrophyIcon } from '@lucide/vue'
import AppLogo from '@/components/layout/AppLogo.vue'
import CoinIcon from '@/components/layout/CoinIcon.vue'
import TelefoniaPanel from '@/components/layout/TelefoniaPanel.vue'
import UserAvatar from '@/components/layout/UserAvatar.vue'
import { Button } from '@/components/ui/button'
import { useCountUp } from '@/lib/countUp'
import { playSound } from '@/lib/sounds'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const user = computed(() => (authStore.isLoggedIn ? authStore.user : null))
const balance = useCountUp(() => user.value?.coins_balance)

// Moedas a cair quando o saldo sobe, uma moeda quando desce (não ao entrar na conta;
// na loja toca a caixa registadora)
watch(
  () => user.value?.coins_balance,
  (to, from) => {
    if (to < from && route.path === '/shop') return
    if (typeof to === 'number' && typeof from === 'number' && to !== from) {
      playSound(to > from ? 'coins' : 'coin')
    }
  },
)

const links = computed(() => [
  { to: '/lobby', label: 'Jogar', also: '/game' },
  { to: '/tournaments', label: 'Torneios' },
  { to: '/ranking', label: 'Ranking' },
  { to: '/rules', label: 'Regras' },
  ...(user.value?.type === 'P'
    ? [
        { to: '/history', label: 'Histórico' },
        { to: '/wallet', label: 'Carteira' },
        { to: '/shop', label: 'Loja' },
      ]
    : []),
  // Administração: só para administradores (pontos 17–20)
  ...(user.value?.type === 'A' ? [{ to: '/admin', label: 'Administração' }] : []),
])

// Dentro de um jogo, o separador ativo é o Jogar
const isActive = (link) =>
  route.path.startsWith(link.to) || (link.also && route.path.startsWith(link.also))

async function logout() {
  await authStore.logout().catch(() => {})
  if (route.meta.requiresAuth) router.push({ name: 'lobby' })
}
</script>

<template>
  <header class="bg-card">
    <nav class="mx-auto flex min-h-[62px] max-w-6xl flex-wrap items-stretch gap-x-7 px-4">
      <RouterLink to="/" class="flex items-center gap-2.5 py-2 font-heading text-xl font-bold">
        <AppLogo class="size-9" />
        <span>Dama <em class="font-medium text-primary">Lusa</em></span>
      </RouterLink>

      <!-- Separadores: o ativo fica sublinhado a azul -->
      <div class="order-last flex w-full gap-5 overflow-x-auto sm:order-none sm:w-auto">
        <RouterLink
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          class="flex items-center gap-1.5 border-b-[3px] py-2 font-semibold whitespace-nowrap transition-colors"
          :class="
            isActive(link)
              ? 'border-primary text-primary'
              : 'border-transparent text-ink-soft hover:text-foreground'
          "
        >
          {{ link.label }}
        </RouterLink>
      </div>

      <div class="ml-auto flex items-center gap-4 text-ink-soft">
        <TelefoniaPanel />
        <RouterLink
          v-if="user?.type === 'P'"
          to="/profile"
          class="flex items-center gap-1.5 hover:text-foreground"
          title="Rating"
        >
          <TrophyIcon class="size-4 text-gold" />
          <b class="text-foreground tabular-nums">{{ user.rating }}</b>
        </RouterLink>
        <RouterLink
          v-if="user?.type === 'P'"
          to="/wallet"
          class="flex items-center gap-1.5 hover:text-foreground"
          title="Carteira"
        >
          <CoinIcon />
          <b class="text-foreground tabular-nums">{{ balance }}</b> Coroas
        </RouterLink>
        <template v-if="user">
          <RouterLink
            to="/profile"
            class="flex items-center gap-2 font-semibold text-foreground hover:underline"
          >
            <UserAvatar :user="user" class="size-7" />
            <span class="hidden sm:inline">{{ user.nickname ?? user.name }}</span>
          </RouterLink>
          <button class="hover:text-foreground" @click="logout">Sair</button>
        </template>
        <Button v-else as-child size="sm">
          <RouterLink :to="{ name: 'login' }">Entrar</RouterLink>
        </Button>
      </div>
    </nav>
    <!-- Barra de azulejo por baixo da barra de cima -->
    <div class="barra-azulejo" />
  </header>
</template>
