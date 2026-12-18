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
import RankingPage from '@/pages/ranking/RankingPage.vue'
import NotFoundPage from '@/pages/NotFoundPage.vue'
import AdminUsersPage from '@/pages/admin/AdminUsersPage.vue'
import AdminUserPage from '@/pages/admin/AdminUserPage.vue'
import AdminLogsPage from '@/pages/admin/AdminLogsPage.vue'
import AdminFinancePage from '@/pages/admin/AdminFinancePage.vue'
import AdminSettingsPage from '@/pages/admin/AdminSettingsPage.vue'
import AdminStatsPage from '@/pages/admin/AdminStatsPage.vue'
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
      path: '/rules',
      name: 'rules',
      component: () => import('@/pages/RulesPage.vue'),
    },
    {
      path: '/tournaments/:id',
      name: 'tournament',
      component: TournamentPage,
    },
    // Ponto 14: ranking público (também para quem não tem conta)
    {
      path: '/ranking',
      name: 'ranking',
      component: RankingPage,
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
    // Administração (só administradores: ver guarda abaixo)
    {
      path: '/admin',
      redirect: '/admin/users',
    },
    {
      path: '/admin/users',
      name: 'admin-users',
      component: AdminUsersPage,
      meta: { requiresAdmin: true },
    },
    {
      path: '/admin/users/:id',
      name: 'admin-user',
      component: AdminUserPage,
      meta: { requiresAdmin: true },
    },
    {
      // Ponto 19: estatísticas e métricas
      path: '/admin/stats',
      name: 'admin-stats',
      component: AdminStatsPage,
      meta: { requiresAdmin: true },
    },
    {
      // Ponto 20: ?vista=resumo|movimentos|reconciliacao|falhas
      path: '/admin/finance',
      name: 'admin-finance',
      component: AdminFinancePage,
      meta: { requiresAdmin: true },
    },
    {
      // Ponto 18: configuração do sistema e de negócio
      path: '/admin/settings',
      name: 'admin-settings',
      component: AdminSettingsPage,
      meta: { requiresAdmin: true },
    },
    {
      path: '/admin/logs',
      name: 'admin-logs',
      component: AdminLogsPage,
      meta: { requiresAdmin: true },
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
  // Área de administração: sem sessão vai ao login; jogadores voltam ao lobby
  if (to.meta.requiresAdmin && !authStore.isLoggedIn) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.meta.requiresAdmin && authStore.user?.type !== 'A') {
    return { name: 'lobby' }
  }
  if (to.meta.guestOnly && authStore.isLoggedIn) {
    return { name: 'lobby' }
  }
})

export default router
