import { createRouter, createWebHistory } from 'vue-router'
import LoginPage from '@/pages/auth/LoginPage.vue'
import RegisterPage from '@/pages/auth/RegisterPage.vue'
import ChatPage from '@/pages/chat/ChatPage.vue'
import LobbyPage from '@/pages/game/LobbyPage.vue'
import GamePage from '@/pages/game/GamePage.vue'
import WalletPage from '@/pages/wallet/WalletPage.vue'
import ProfilePage from '@/pages/profile/ProfilePage.vue'
import HistoryPage from '@/pages/history/HistoryPage.vue'
import ReplayPage from '@/pages/history/ReplayPage.vue'
import TournamentsPage from '@/pages/tournaments/TournamentsPage.vue'
import TournamentPage from '@/pages/tournaments/TournamentPage.vue'
import NotFoundPage from '@/pages/NotFoundPage.vue'
import { useAuthStore } from '@/stores/auth'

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
      path: '/chat',
      name: 'chat',
      component: ChatPage,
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
      path: '/rules',
      name: 'rules',
      component: () => import('@/pages/RulesPage.vue'),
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
