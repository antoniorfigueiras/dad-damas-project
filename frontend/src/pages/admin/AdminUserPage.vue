<script setup>
// Ponto 17 — ficha de um utilizador: dados, saldo e transações, jogos e rating, moderação
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowLeftIcon, BanIcon, CheckIcon, Trash2Icon } from '@lucide/vue'
import AdminTabs from '@/components/admin/AdminTabs.vue'
import UserAvatar from '@/components/layout/UserAvatar.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { api } from '@/lib/api'
import { ADMIN_ACTIONS, USER_TYPES, apiError, formatDateTime, userStatus } from '@/lib/admin'
import { GAME_MODES, playerName, resultFor } from '@/lib/history'
import { STATUS_LABELS, TRANSACTION_LABELS } from '@/lib/payments'
import { useAuthStore } from '@/stores/auth'
import { useSettingsStore } from '@/stores/settings'

const route = useRoute()
const authStore = useAuthStore()
const settingsStore = useSettingsStore()

const data = ref(null) // resposta de GET /admin/users/{id}
const error = ref('')
const loading = ref(true)

const user = computed(() => data.value?.user)
const currency = computed(() => settingsStore.settings?.currency ?? 'Coroas')

// O que o administrador pode fazer a esta conta (as mesmas regras que a API aplica)
const isSelf = computed(() => user.value?.id === authStore.user?.id)
const isDeleted = computed(() => !!user.value?.deleted_at)
const canModerate = computed(() => user.value && !isDeleted.value && !isSelf.value && user.value.type !== 'A')
const deleteBlockedReason = computed(() => {
  if (data.value?.is_playing) return 'Está a meio de um jogo.'
  if (data.value?.in_tournament) return 'Está num torneio por terminar.'
  return ''
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    const response = await api.get(`/admin/users/${route.params.id}`)
    data.value = response.data
  } catch (e) {
    error.value = e.response?.status === 404 ? 'Utilizador não encontrado.' : apiError(e)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  settingsStore.load().catch(() => {})
  load()
})

// ---------- Ações de moderação (motivo obrigatório) ----------
const reason = ref('')
const busy = ref(false)
const actionError = ref('')
const actionSuccess = ref('')

async function act(request, success) {
  if (reason.value.trim().length < 3) {
    actionError.value = 'Escreve o motivo (pelo menos 3 caracteres).'
    return
  }
  busy.value = true
  actionError.value = ''
  actionSuccess.value = ''
  try {
    const response = await request()
    actionSuccess.value = success(response.data)
    reason.value = ''
    await load()
  } catch (e) {
    actionError.value = apiError(e)
  } finally {
    busy.value = false
  }
}

const block = () =>
  act(
    () => api.post(`/admin/users/${user.value.id}/block`, { reason: reason.value }),
    // ws_notified diz se o servidor de jogo confirmou a expulsão imediata
    (r) =>
      r.ws_notified
        ? 'Conta bloqueada e sessão terminada em todos os dispositivos.'
        : 'Conta bloqueada. O servidor de jogo não respondeu: a sessão termina no próximo pedido do jogador.',
  )

const unblock = () =>
  act(() => api.post(`/admin/users/${user.value.id}/unblock`, { reason: reason.value }), () => 'Conta desbloqueada.')

function remove() {
  const balance = user.value.type === 'P' ? ` Perde ${user.value.coins_balance} ${currency.value}.` : ''
  if (!confirm(`Apagar a conta de ${user.value.nickname ?? user.value.name}?${balance} O histórico mantém-se.`)) return
  act(() => api.delete(`/admin/users/${user.value.id}`, { data: { reason: reason.value } }), () => 'Conta apagada.')
}

const signed = (n) => (n > 0 ? `+${n}` : `${n}`)
const opponentOf = (g) => (g.player1_user_id === user.value.id ? g.player2 : g.player1)
</script>

<template>
  <AdminTabs />

  <Button variant="ghost" size="sm" class="mb-4" as-child>
    <RouterLink :to="{ name: 'admin-users' }"><ArrowLeftIcon /> Utilizadores</RouterLink>
  </Button>

  <p v-if="loading && !data" class="py-10 text-center text-muted-foreground">A carregar…</p>
  <p
    v-if="error"
    class="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
  >
    {{ error }}
  </p>

  <div v-if="user" class="grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
    <!-- Coluna esquerda: dados e ações -->
    <div class="space-y-6">
      <Card>
        <CardHeader class="flex flex-row items-center gap-3">
          <UserAvatar :user="user" class="size-14" />
          <div>
            <CardTitle>{{ user.nickname ?? user.name }}</CardTitle>
            <CardDescription>{{ user.name }}</CardDescription>
            <div class="mt-1 flex gap-1">
              <Badge :variant="user.type === 'A' ? 'default' : 'outline'">{{ USER_TYPES[user.type] }}</Badge>
              <Badge :variant="userStatus(user).variant">{{ userStatus(user).label }}</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent class="space-y-1 text-sm">
          <p><span class="text-muted-foreground">Email:</span> {{ user.email }}</p>
          <p><span class="text-muted-foreground">Registo:</span> {{ formatDateTime(user.created_at) }}</p>
          <p v-if="user.deleted_at">
            <span class="text-muted-foreground">Apagada em:</span> {{ formatDateTime(user.deleted_at) }}
          </p>
          <template v-if="user.type === 'P'">
            <p><span class="text-muted-foreground">Saldo:</span> {{ user.coins_balance }} {{ currency }}</p>
            <p><span class="text-muted-foreground">Rating:</span> {{ user.rating }}</p>
          </template>
        </CardContent>
      </Card>

      <!-- Moderação: só para jogadores ativos (não a si próprio, nem a outros administradores) -->
      <Card>
        <CardHeader>
          <CardTitle>Moderação</CardTitle>
          <CardDescription v-if="!canModerate">
            <template v-if="isDeleted">Conta apagada.</template>
            <template v-else-if="isSelf">Não te podes moderar a ti próprio.</template>
            <template v-else>Os administradores não se moderam entre si.</template>
          </CardDescription>
          <CardDescription v-else>O motivo fica registado no histórico.</CardDescription>
        </CardHeader>
        <CardContent v-if="canModerate" class="space-y-3">
          <div class="space-y-1">
            <Label for="reason">Motivo</Label>
            <textarea
              id="reason"
              v-model="reason"
              rows="3"
              maxlength="500"
              class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              placeholder="Ex.: linguagem ofensiva no chat"
            />
          </div>
          <div class="flex flex-wrap gap-2">
            <Button v-if="!user.blocked" variant="destructive" :disabled="busy" @click="block">
              <BanIcon /> Bloquear
            </Button>
            <Button v-else :disabled="busy" @click="unblock"><CheckIcon /> Desbloquear</Button>
            <Button
              variant="outline"
              :disabled="busy || !!deleteBlockedReason"
              :title="deleteBlockedReason"
              @click="remove"
            >
              <Trash2Icon /> Apagar conta
            </Button>
          </div>
          <p v-if="deleteBlockedReason" class="text-xs text-muted-foreground">
            Não é possível apagar: {{ deleteBlockedReason }}
          </p>
          <p v-if="actionError" class="text-sm text-destructive">{{ actionError }}</p>
          <p v-if="actionSuccess" class="text-sm text-emerald-600">{{ actionSuccess }}</p>
        </CardContent>
      </Card>
    </div>

    <!-- Coluna direita: jogos, transações, histórico de moderação -->
    <div class="space-y-6">
      <Card v-if="user.type === 'P'">
        <CardHeader>
          <CardTitle>Jogos</CardTitle>
          <CardDescription>
            {{ data.games.played }} jogos · {{ data.games.wins }} vitórias · {{ data.games.draws }} empates ·
            {{ data.games.losses }} derrotas
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p v-if="!data.games.recent.length" class="text-sm text-muted-foreground">Sem jogos.</p>
          <ul v-else class="divide-y text-sm">
            <li v-for="g in data.games.recent" :key="g.id" class="flex items-center gap-2 py-2">
              <span class="w-28 text-muted-foreground">{{ formatDateTime(g.began_at) }}</span>
              <span class="flex-1">vs {{ playerName(opponentOf(g)) }}</span>
              <Badge variant="outline">{{ GAME_MODES[g.mode] ?? g.mode }}</Badge>
              <Badge :variant="resultFor(g, user.id).variant">{{ resultFor(g, user.id).label }}</Badge>
            </li>
          </ul>
        </CardContent>
      </Card>

      <Card v-if="user.type === 'P'">
        <CardHeader>
          <CardTitle>Últimas transações</CardTitle>
        </CardHeader>
        <CardContent>
          <p v-if="!data.transactions.length" class="text-sm text-muted-foreground">Sem transações.</p>
          <ul v-else class="divide-y text-sm">
            <li v-for="t in data.transactions" :key="t.id" class="flex items-center gap-2 py-2">
              <span class="w-28 text-muted-foreground">{{ formatDateTime(t.created_at) }}</span>
              <span class="flex-1">
                {{ TRANSACTION_LABELS[t.type] ?? t.type }}
                <span v-if="t.euros" class="text-muted-foreground">· {{ t.euros }} €</span>
              </span>
              <Badge v-if="t.status !== 'Completed'" variant="outline">{{ STATUS_LABELS[t.status] }}</Badge>
              <span class="w-16 text-right font-medium tabular-nums" :class="t.coins < 0 ? 'text-destructive' : ''">
                {{ signed(t.coins) }}
              </span>
            </li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Histórico de moderação</CardTitle>
        </CardHeader>
        <CardContent>
          <p v-if="!data.moderation.length" class="text-sm text-muted-foreground">Sem registos.</p>
          <ul v-else class="divide-y text-sm">
            <li v-for="log in data.moderation" :key="log.id" class="py-2">
              <p>
                <strong>{{ ADMIN_ACTIONS[log.action] ?? log.action }}</strong>
                <span class="text-muted-foreground">
                  · {{ formatDateTime(log.created_at) }} · por {{ playerName(log.admin) }}
                </span>
              </p>
              <p v-if="log.reason" class="text-muted-foreground">“{{ log.reason }}”</p>
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  </div>
</template>
