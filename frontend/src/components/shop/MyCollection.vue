<script setup>
import { computed, onMounted, ref } from 'vue'
import { Card } from '@/components/ui/card'
import { BOARDS, PIECES, SONGS, boardSvg, pieceSvg } from '@/lib/shop'
import { useAuthStore } from '@/stores/auth'
import { useShopStore } from '@/stores/shop'

// A minha coleção: o que se comprou na papelaria; escolhe-se o tabuleiro e as peças com que se joga
const authStore = useAuthStore()
const shop = useShopStore()
const busy = ref(false)
const error = ref('')

const board = computed(() => authStore.user?.custom?.board ?? 'madeira')
const pieces = computed(() => authStore.user?.custom?.pieces ?? 'classicas')

const boards = computed(() => BOARDS.filter((b) => shop.has(`board:${b.id}`)))
const sets = computed(() => PIECES.filter((p) => shop.has(`pieces:${p.id}`)))
const songs = computed(() => SONGS.filter((s) => shop.has(`song:${s.id}`)))

// Os desenhos só mudam quando muda a coleção
const thumbs = computed(() => Object.fromEntries(boards.value.map((b) => [b.id, boardSvg(b.id)])))
const preview = computed(() => boardSvg(board.value, { pieces: pieces.value }))

async function choose(choice) {
  busy.value = true
  error.value = ''
  try {
    await shop.use(choice)
  } catch (e) {
    error.value = e.response?.data?.message ?? 'Não foi possível escolher.'
  } finally {
    busy.value = false
  }
}

onMounted(() => {
  if (!shop.loaded) shop.load().catch(() => (error.value = 'Não foi possível abrir a coleção.'))
})
</script>

<template>
  <Card class="gap-0 py-0">
    <div class="flex flex-wrap items-baseline justify-between gap-2 border-b px-5 pt-3 pb-2.5">
      <h2 class="text-lg font-bold">A minha coleção</h2>
      <RouterLink
        v-if="!shop.soldOut"
        to="/shop"
        class="text-sm font-semibold text-primary hover:underline"
      >
        Ir à papelaria →
      </RouterLink>
    </div>

    <div class="grid gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <div class="space-y-5" :class="busy ? 'pointer-events-none opacity-70' : ''">
        <p class="text-sm text-ink-soft">
          O que compraste na papelaria. Escolhe o tabuleiro e as peças com que jogas.
        </p>

        <section>
          <h3 class="mb-2 font-heading font-bold">Tabuleiro</h3>
          <div class="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-x-3 gap-y-5 pt-2">
            <button
              v-for="b in boards"
              :key="b.id"
              type="button"
              class="escolha"
              :class="{ on: board === b.id }"
              :aria-pressed="board === b.id"
              @click="choose({ board: b.id })"
            >
              <span class="mx-auto block size-24" v-html="thumbs[b.id]" />
              <span class="mt-1.5 block text-sm font-semibold">{{ b.name }}</span>
            </button>
          </div>
        </section>

        <section>
          <h3 class="mb-2 font-heading font-bold">Peças</h3>
          <div class="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-x-3 gap-y-5 pt-2">
            <button
              v-for="p in sets"
              :key="p.id"
              type="button"
              class="escolha"
              :class="{ on: pieces === p.id }"
              :aria-pressed="pieces === p.id"
              @click="choose({ pieces: p.id })"
            >
              <span class="flex justify-center gap-2 py-1">
                <span class="block size-9" v-html="pieceSvg(p.id, 'w')" />
                <span class="block size-9" v-html="pieceSvg(p.id, 'b')" />
              </span>
              <span class="mt-1.5 block text-sm font-semibold">{{ p.name }}</span>
            </button>
          </div>
        </section>

        <section>
          <h3 class="mb-1 font-heading font-bold">Músicas</h3>
          <p v-if="!songs.length" class="text-sm text-muted-foreground">
            Ainda não tens músicas. Há 8 de guitarra portuguesa na papelaria.
          </p>
          <ul v-else>
            <li
              v-for="s in songs"
              :key="s.id"
              class="flex items-center gap-3 border-b border-[#ece4d2] py-2 text-sm"
            >
              <span
                class="h-5 w-8 shrink-0 rounded-[3px] border-t-4 bg-[#2b2b2e]"
                :style="{ borderTopColor: s.color }"
              />
              <span class="flex-1 font-semibold">{{ s.name }}</span>
              <span class="font-semibold text-moss">✓ Na Telefonia</span>
            </li>
          </ul>
          <p v-if="songs.length" class="mt-2 text-xs text-muted-foreground">
            As músicas compradas tocam na Telefonia, junto com as outras.
          </p>
        </section>

        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
      </div>

      <!-- Como fica: o tabuleiro e as peças escolhidos -->
      <div>
        <h3 class="mb-2 font-heading font-bold">Como fica</h3>
        <div class="w-full max-w-72" v-html="preview" />
        <p class="mt-2 text-xs text-muted-foreground">
          Vês assim os teus jogos e os replays. Os outros jogadores veem o que escolheram.
        </p>
      </div>
    </div>
  </Card>
</template>

<style scoped>
.escolha {
  position: relative;
  padding: 8px;
  border: 2px solid #ddd3bf;
  border-radius: 8px;
  background: #fff;
  text-align: center;
  transition: border-color 0.15s;
}
.escolha:hover {
  border-color: #b9a882;
}
.escolha.on {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgb(31 79 143 / 0.15);
}
/* A etiqueta sobe acima do cartão: a grelha tem espaço por cima e entre as linhas */
.escolha.on::after {
  content: '✓ Em uso';
  position: absolute;
  top: -10px;
  right: 8px;
  padding: 1px 8px;
  border-radius: 99px;
  background: var(--primary);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
}
</style>
