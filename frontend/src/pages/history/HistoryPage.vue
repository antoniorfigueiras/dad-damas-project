<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { Card } from '@/components/ui/card'
import ChoiceGroup from '@/components/layout/ChoiceGroup.vue'
import EmptyState from '@/components/layout/EmptyState.vue'
import LoadingState from '@/components/layout/LoadingState.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import ResultStamp from '@/components/layout/ResultStamp.vue'
import { api } from '@/lib/api'
import { GAME_MODES, GAME_TYPES, playerName, ratingChangeFor, resultFor } from '@/lib/history'
import { pieceSvg } from '@/lib/shop'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const me = computed(() => authStore.user)

const games = ref([])
const page = ref(1)
const lastPage = ref(1)
const mode = ref('')
const loading = ref(true)
const error = ref('')

const MODE_FILTERS = [
  { value: '', label: 'Todos' },
  { value: 'Ranked', label: 'Competitivos' },
  { value: 'Casual', label: 'Casuais' },
  { value: 'Tournament', label: 'Torneios' },
]

async function load(newPage = 1) {
  loading.value = true
  error.value = ''
  try {
    const params = { mine: 1, page: newPage }
    if (mode.value) params.mode = mode.value
    const response = await api.get('/games', { params })
    games.value = response.data.data
    page.value = response.data.current_page
    lastPage.value = response.data.last_page
  } catch {
    error.value = 'Não foi possível carregar o histórico.'
  } finally {
    loading.value = false
  }
}

const opponent = (g) => (g.player1_user_id === me.value?.id ? g.player2 : g.player1)
const myColor = (g) => (g.player1_user_id === me.value?.id ? 'brancas' : 'pretas')
const myPiece = (g) =>
  pieceSvg(me.value?.custom?.pieces ?? 'classicas', g.player1_user_id === me.value?.id ? 'w' : 'b')
// Os jogos ainda a decorrer não se podem rever
const canReplay = (g) => g.status !== 'Playing'

// "Hoje", "Ontem" ou o dia e o mês
function day(g) {
  const d = new Date(g.began_at ?? g.created_at)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Hoje'
  if (d.toDateString() === yesterday.toDateString()) return 'Ontem'
  return d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric' })
}
const time = (g) =>
  new Date(g.began_at ?? g.created_at).toLocaleTimeString('pt-PT', {
    hour: '2-digit',
    minute: '2-digit',
  })

// Rating escrito à mão: azul quando sobe, vermelho quando desce
const rating = (g) => ratingChangeFor(g, me.value?.id).replace('-', '−')
function ratingClass(g) {
  const change = rating(g)
  if (!change) return 'font-normal text-muted-foreground'
  return change.startsWith('−') ? 'text-brick' : 'text-primary'
}

watch(mode, () => load(1))
onMounted(() => load(1))
</script>

<template>
  <PageHeader title="Histórico" subtitle="Os teus jogos" />

  <ChoiceGroup v-model="mode" :options="MODE_FILTERS" label="Modo" class="mb-4 w-full max-w-md" />

  <p
    v-if="error"
    class="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
  >
    {{ error }}
  </p>

  <!-- Livro de registos: uma linha pautada por jogo; a linha inteira abre o replay -->
  <Card class="gap-0 pt-0 pb-1.5">
    <div class="ficha-titulo flex items-baseline justify-between">
      <h2>Registo de jogos</h2>
    </div>
    <LoadingState v-if="loading" class="p-6">A carregar os teus jogos…</LoadingState>
    <EmptyState v-else-if="!games.length" class="p-6">
      Ainda não tens jogos guardados.
      <RouterLink to="/lobby" class="font-semibold text-primary hover:underline"
        >Vai jogar!</RouterLink
      >
    </EmptyState>
    <template v-else>
      <div class="registo-linha registo-cab mx-1.5 border-b border-[#c9b995] pt-2.5 pb-1.5">
        <span class="rotulo">Data</span>
        <span class="rotulo">Adversário</span>
        <span class="rotulo">Resultado</span>
        <span class="rotulo text-right">Rating</span>
        <span />
      </div>
      <ul class="mx-1.5">
        <li v-for="g in games" :key="g.id">
          <component
            :is="canReplay(g) ? RouterLink : 'div'"
            v-bind="canReplay(g) ? { to: { name: 'replay', params: { id: g.id } } } : {}"
            class="registo-linha group relative border-b border-[#e4dac6] py-2.5 transition-colors"
            :class="{ 'hover:bg-[#f6efdf] focus-visible:bg-[#f6efdf]': canReplay(g) }"
          >
            <span class="registo-data text-sm">
              <b class="font-heading font-semibold">{{ day(g) }}</b>
              <span class="text-muted-foreground">
                {{ time(g) }}<template v-if="g.total_moves"> · {{ g.total_moves }} lances</template>
              </span>
            </span>
            <span class="registo-adv min-w-0">
              <span class="flex items-center gap-1.5 font-heading font-semibold">
                <span class="size-3.5 shrink-0" v-html="myPiece(g)" />
                <span class="truncate">{{ playerName(opponent(g)) }}</span>
              </span>
              <span class="block pl-5 text-[13px] text-muted-foreground">
                {{ GAME_MODES[g.mode] ?? g.mode }} ·
                {{ (GAME_TYPES[g.type] ?? g.type).toLowerCase() }} · jogaste de {{ myColor(g) }}
              </span>
            </span>
            <span class="registo-res">
              <ResultStamp filled :kind="resultFor(g, me?.id).kind">
                {{ resultFor(g, me?.id).label }}
              </ResultStamp>
            </span>
            <span class="registo-rt text-right font-hand text-xl font-bold" :class="ratingClass(g)">
              {{ rating(g) || '–' }}
            </span>
            <span
              v-if="canReplay(g)"
              class="hidden justify-self-end text-sm text-primary underline decoration-dotted underline-offset-4 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 md:inline"
            >
              rever ›
            </span>
          </component>
        </li>
      </ul>
    </template>
  </Card>

  <p
    v-if="lastPage > 1"
    class="mt-4 flex items-center justify-center gap-2.5 text-sm text-muted-foreground [&_button]:text-primary [&_button]:underline [&_button]:decoration-dotted [&_button]:underline-offset-4 [&_button:disabled]:text-muted-foreground [&_button:disabled]:no-underline [&_button:disabled]:opacity-50"
  >
    <button type="button" :disabled="page <= 1 || loading" @click="load(page - 1)">
      ‹ anterior
    </button>
    <span>·</span>
    <span>página {{ page }} de {{ lastPage }}</span>
    <span>·</span>
    <button type="button" :disabled="page >= lastPage || loading" @click="load(page + 1)">
      seguinte ›
    </button>
  </p>
</template>

<style scoped>
/* Colunas do registo; no telemóvel cada jogo ocupa duas linhas */
.registo-linha {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 4px 12px;
  padding-inline: 14px;
}
.registo-adv {
  grid-area: 1 / 1;
}
.registo-res {
  grid-area: 1 / 2;
  justify-self: end;
}
.registo-data {
  grid-area: 2 / 1;
}
.registo-data b {
  margin-right: 0.35em;
}
.registo-cab {
  display: none;
}
.registo-rt {
  grid-area: 2 / 2;
}
@media (min-width: 768px) {
  .registo-linha {
    grid-template-columns: 7.5rem minmax(0, 1fr) 8rem 4rem 4.5rem;
    gap: 16px;
  }
  .registo-cab {
    display: grid;
  }
  .registo-linha > * {
    grid-area: auto;
    justify-self: auto;
  }
  .registo-data b,
  .registo-data span {
    display: block;
    margin: 0;
  }
  /* A linha vertical da margem, como na folha de jogo */
  li .registo-linha::before {
    content: '';
    position: absolute;
    inset-block: 0;
    left: 8.3rem;
    border-left: 1px solid #e0cfa9;
  }
}
</style>
