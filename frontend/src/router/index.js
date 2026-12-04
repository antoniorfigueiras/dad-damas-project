import { createRouter, createWebHistory } from 'vue-router'
import LaravelPage from '@/pages/laravel/LaravelPage.vue'
import WebsocketsPage from '@/pages/websockets/WebsocketsPage.vue'
import LobbyPage from '@/pages/game/LobbyPage.vue'
import GamePage from '@/pages/game/GamePage.vue'
import WalletPage from '@/pages/wallet/WalletPage.vue'
import TournamentsPage from '@/pages/tournaments/TournamentsPage.vue'
import TournamentPage from '@/pages/tournaments/TournamentPage.vue'
import { useAuthStore } from '@/stores/auth'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      redirect: '/laravel',
    },
    {
      path: '/laravel',
      name: 'laravel',
      component: LaravelPage,
    },
    {
      path: '/websockets',
      name: 'websockets',
      component: WebsocketsPage,
    },
    {
      path: '/lobby',
      name: 'lobby',
      component: LobbyPage,
    },
    {
      path: '/game/:id',
      name: 'game',
      component: GamePage,
    },
    {
      path: '/tournaments',
      name: 'tournaments',
      component: TournamentsPage,
    },
    {
      path: '/tournaments/:id',
      name: 'tournament',
      component: TournamentPage,
    },
    {
      path: '/wallet',
      name: 'wallet',
      component: WalletPage,
      meta: { requiresAuth: true },
    },
  ],
})

router.beforeEach((to) => {
  const authStore = useAuthStore()
  if (to.meta.requiresAuth && !authStore.isLoggedIn) {
    return { name: 'laravel' }
  }
})

export default router
