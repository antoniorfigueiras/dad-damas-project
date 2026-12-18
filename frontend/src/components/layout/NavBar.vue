<script setup>
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppLogo from '@/components/layout/AppLogo.vue'
import CoinIcon from '@/components/layout/CoinIcon.vue'
import RatingIcon from '@/components/layout/RatingIcon.vue'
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
  <header class="bg-primary text-white">
    <nav class="mx-auto flex min-h-[62px] max-w-6xl flex-wrap items-stretch gap-x-7 px-4">
      <RouterLink to="/" class="flex items-center gap-3 py-2.5">
        <AppLogo class="size-10" />
        <span class="letreiro text-[1.35rem] leading-none">Dama Lusa</span>
      </RouterLink>

      <!-- Separadores: o ativo fica sublinhado a azul -->
      <div
        class="order-last flex w-full justify-between gap-2 overflow-x-auto sm:order-none sm:w-auto sm:justify-start sm:gap-5"
      >
        <RouterLink
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          class="flex items-center gap-1.5 border-b-[3px] py-2 text-[15px] font-semibold whitespace-nowrap transition-colors sm:text-base"
          :class="
            isActive(link)
              ? 'border-gold text-white'
              : 'border-transparent text-white/70 hover:text-white'
          "
        >
          {{ link.label }}
        </RouterLink>
      </div>

      <div class="ml-auto flex items-center gap-4 text-white/75">
        <TelefoniaPanel />
        <RouterLink
          v-if="user?.type === 'P'"
          to="/profile"
          class="flex items-center gap-1.5 hover:text-white"
          title="Rating"
        >
          <RatingIcon />
          <b class="text-white tabular-nums">{{ user.rating }}</b>
        </RouterLink>
        <RouterLink
          v-if="user?.type === 'P'"
          to="/wallet"
          class="flex items-center gap-1.5 hover:text-white"
          title="Carteira"
        >
          <CoinIcon />
          <b class="text-white tabular-nums">{{ balance }}</b> Coroas
        </RouterLink>
        <template v-if="user">
          <RouterLink
            to="/profile"
            class="flex items-center gap-2 font-semibold text-white hover:underline"
          >
            <UserAvatar :user="user" class="size-7" />
            <span class="hidden sm:inline">{{ user.nickname ?? user.name }}</span>
          </RouterLink>
          <button class="hover:text-white" @click="logout">Sair</button>
        </template>
        <Button
          v-else
          as-child
          size="sm"
          class="bg-white text-primary shadow-none hover:bg-white/90"
        >
          <RouterLink :to="{ name: 'login' }">Entrar</RouterLink>
        </Button>
      </div>
    </nav>
    <!-- Barra de azulejo por baixo da barra de cima -->
    <div class="barra-azulejo" />
  </header>
</template>
