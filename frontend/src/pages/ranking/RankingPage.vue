<script setup>
// Ponto 14: ranking público dos jogadores.
// Os dados vêm de GET /api/ranking (rating Elo dos competitivos e torneios).
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import EmptyState from '@/components/layout/EmptyState.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import UserAvatar from '@/components/layout/UserAvatar.vue'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()

const players = ref([])
const total = ref(0)
const loading = ref(true)
const error = ref('')
const search = ref('')

// Cores das três primeiras posições (ouro, prata, bronze)
const MEDALS = {
  1: 'bg-[#d4a531] text-white',
  2: 'bg-[#a7a9ac] text-white',
  3: 'bg-[#b0703c] text-white',
}

const myId = computed(() => authStore.user?.id ?? null)

// Procura por nome ou nickname (só na lista já carregada)
const visible = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return players.value
  return players.value.filter(
    (p) => p.name.toLowerCase().includes(q) || (p.nickname ?? '').toLowerCase().includes(q),
  )
})

// A minha linha, para mostrar a posição no topo da página
const mine = computed(() => players.value.find((p) => p.id === myId.value) ?? null)

async function load() {
  try {
    const response = await api.get('/ranking')
    players.value = response.data.players
    total.value = response.data.total_players
  } catch {
    error.value = 'Não foi possível carregar o ranking.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <PageHeader title="Ranking" subtitle="Jogos competitivos e torneios" />

  <p
    v-if="error"
    class="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
  >
    {{ error }}
  </p>

  <!-- Posição do jogador com sessão iniciada -->
  <p v-if="mine" class="mb-4 text-sm">
    Estás em <b>{{ mine.position }}.º lugar</b> com <b>{{ mine.rating }}</b> pontos.
  </p>
  <p
    v-else-if="authStore.isLoggedIn && !loading && authStore.user?.type === 'P'"
    class="mb-4 text-sm text-muted-foreground"
  >
    Ainda não estás no ranking. Joga um
    <RouterLink to="/lobby" class="font-semibold text-primary hover:underline"
      >competitivo</RouterLink
    >
    ou entra num
    <RouterLink to="/tournaments" class="font-semibold text-primary hover:underline"
      >torneio</RouterLink
    >.
  </p>

  <Input
    v-if="players.length"
    v-model="search"
    type="search"
    placeholder="Procurar jogador…"
    aria-label="Procurar jogador"
    class="mb-4 w-full max-w-sm"
  />

  <Card class="gap-0 py-0">
    <p v-if="loading" class="p-6 text-sm text-muted-foreground">A carregar…</p>
    <EmptyState v-else-if="!players.length" kind="folha" class="p-6">
      Ainda ninguém jogou um competitivo nem um torneio.
    </EmptyState>
    <p v-else-if="!visible.length" class="p-6 text-sm text-muted-foreground">
      Nenhum jogador com esse nome.
    </p>
    <template v-else>
      <!-- Cabeçalho da tabela (só em ecrãs largos) -->
      <div
        class="hidden grid-cols-[3rem_minmax(0,1fr)_5rem_4rem_7rem_4rem_4.5rem] gap-4 border-b px-5 py-2.5 text-xs text-muted-foreground md:grid"
      >
        <span>#</span>
        <span>Jogador</span>
        <span class="text-right">Rating</span>
        <span class="text-right">Jogos</span>
        <span class="text-right">V · E · D</span>
        <span class="text-right">% V</span>
        <span class="text-right">Torneios</span>
      </div>

      <ul class="divide-y">
        <li
          v-for="p in visible"
          :key="p.id"
          class="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-3 md:grid-cols-[3rem_minmax(0,1fr)_5rem_4rem_7rem_4rem_4.5rem]"
          :class="p.id === myId ? 'bg-primary/5' : ''"
        >
          <!-- Posição (medalha para os três primeiros) -->
          <span
            class="flex size-8 items-center justify-center rounded-full font-heading font-bold"
            :class="MEDALS[p.position] ?? 'text-muted-foreground'"
          >
            {{ p.position }}
          </span>

          <!-- Jogador -->
          <div class="flex min-w-0 items-center gap-3">
            <UserAvatar :user="p" class="size-9" />
            <div class="min-w-0">
              <p class="truncate font-semibold">
                {{ p.name }}<span v-if="p.id === myId" class="font-normal text-primary"> (tu)</span>
              </p>
              <p v-if="p.nickname" class="truncate text-sm text-muted-foreground">
                @{{ p.nickname }}
              </p>
            </div>
          </div>

          <!-- Rating -->
          <p class="text-right font-heading text-lg font-bold">{{ p.rating }}</p>

          <!-- Números: em ecrãs largos uma coluna cada; no telemóvel numa linha -->
          <p class="hidden text-right md:block">{{ p.games }}</p>
          <p class="hidden text-right md:block">{{ p.wins }} · {{ p.draws }} · {{ p.losses }}</p>
          <p class="hidden text-right md:block">{{ p.win_rate }}%</p>
          <p class="hidden text-right md:block">{{ p.tournaments_won || '–' }}</p>

          <p class="col-span-2 col-start-2 text-sm text-muted-foreground md:hidden">
            {{ p.games }} jogos · {{ p.wins }} V · {{ p.draws }} E · {{ p.losses }} D
            <template v-if="p.tournaments_won"> · {{ p.tournaments_won }} torneio(s)</template>
          </p>
        </li>
      </ul>
    </template>
  </Card>

  <p v-if="total > players.length" class="mt-3 text-center text-sm text-muted-foreground">
    Mostra os primeiros {{ players.length }} de {{ total }} jogadores.
  </p>
</template>
