import { createRouter, createWebHistory } from 'vue-router'
import LoginPage from '@/pages/auth/LoginPage.vue'
import RegisterPage from '@/pages/auth/RegisterPage.vue'
import LobbyPage from '@/pages/game/LobbyPage.vue'
import GamePage from '@/pages/game/GamePage.vue'
import WalletPage from '@/pages/wallet/WalletPage.vue'
import ShopPage from '@/pages/shop/ShopPage.vue'
import ProfilePage from '@/pages/profile/ProfilePage.vue'
import HistoryPage from '@/pages/history/HistoryPage.vue'
import ReplayPage from '@/pages/history/ReplayPage.vue'
import TournamentsPage from '@/pages/tournaments/TournamentsPage.vue'
import TournamentPage from '@/pages/tournaments/TournamentPage.vue'
import NotFoundPage from '@/pages/NotFoundPage.vue'
import { useAuthStore } from '@/stores/auth'
import { useSocketStore } from '@/stores/socket'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      redirect: '/lobby',
    },
    {
      path: '/login',
      name: 'login',
      component: LoginPage,
      meta: { guestOnly: true },
    },
    {
      path: '/register',
      name: 'register',
      component: RegisterPage,
      meta: { guestOnly: true },
    },
    {
      // O chat passou para o canto de todas as páginas: abre a lista no lobby
      path: '/chat',
      redirect: () => {
        useSocketStore().listOpen = true
        return { name: 'lobby' }
      },
    },
    {
      path: '/websockets',
      redirect: '/chat',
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
      path: '/profile',
      name: 'profile',
      component: ProfilePage,
      meta: { requiresAuth: true },
    },
    {
      path: '/history',
      name: 'history',
      component: HistoryPage,
      meta: { requiresAuth: true },
    },
    {
      path: '/history/:id',
      name: 'replay',
      component: ReplayPage,
      meta: { requiresAuth: true },
    },
    {
      path: '/wallet',
      name: 'wallet',
      component: WalletPage,
      meta: { requiresAuth: true },
    },
    {
      path: '/shop',
      name: 'shop',
      component: ShopPage,
      meta: { requiresAuth: true },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: NotFoundPage,
    },
  ],
})

router.beforeEach((to) => {
  const authStore = useAuthStore()
  if (to.meta.requiresAuth && !authStore.isLoggedIn) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.meta.guestOnly && authStore.isLoggedIn) {
    return { name: 'lobby' }
  }
})

export default router
