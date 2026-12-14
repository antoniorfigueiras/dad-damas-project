<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { CrownIcon } from '@lucide/vue'
import { replayPositions } from '@/lib/replay'
import { playSound } from '@/lib/sounds'

const props = defineProps({
  history: { type: Array, default: () => [] },
  // No replay: lance atual (1 = primeiro lance) e lances clicáveis
  current: { type: Number, default: null },
  selectable: { type: Boolean, default: false },
})

const emit = defineEmits(['select'])

// Lances feitos com uma dama
const kingPlies = computed(() => {
  const positions = replayPositions(props.history)
  const set = new Set()
  for (let i = 1; i < positions.length; i++) {
    const piece = positions[i - 1].board[positions[i].move.from]
    if (piece === 'W' || piece === 'B') set.add(i)
  }
  return set
})

const moveRows = computed(() => {
  const out = []
  for (let i = 0; i < props.history.length; i += 2) {
    out.push({
      n: i / 2 + 1,
      cells: [
        { ply: i + 1, text: props.history[i] },
        { ply: i + 2, text: props.history[i + 1] ?? '' },
      ],
    })
  }
  return out
})

// Linhas em branco no fim, como numa folha por preencher
const MIN_ROWS = 8
const rows = computed(() => {
  const out = [...moveRows.value]
  const blanks = Math.max(MIN_ROWS - out.length, props.selectable ? 0 : 1)
  for (let i = 0; i < blanks; i++) {
    const n = out.length + 1
    out.push({ n, cells: [{ ply: `${n}w` }, { ply: `${n}b` }] })
  }
  return out
})

// Lance novo no jogo ao vivo: escrito a lápis, depois do botão do relógio
const writing = ref(null)
watch(
  () => props.history.length,
  (n, old) => {
    if (props.selectable || n !== old + 1) return
    writing.value = n
    playSound('pencil', 0.6)
  },
)

// Mantém o lance atual à vista na lista (só a lista faz scroll, não a página)
const list = ref(null)

watch(
  () => [props.current, props.history.length],
  async () => {
    await nextTick()
    const el = list.value?.querySelector(props.selectable ? '[data-current]' : '.marker')
    if (!el) return
    const box = list.value
    if (
      el.offsetTop < box.scrollTop ||
      el.offsetTop + el.offsetHeight > box.scrollTop + box.clientHeight
    ) {
      box.scrollTop = el.offsetTop - box.clientHeight / 2
    }
  },
)
</script>

<template>
  <!-- Folha de jogo: os lances escritos à mão numa folha pautada, presa com fita -->
  <div class="relative rotate-[0.4deg] pt-3">
    <span
      class="absolute top-0 left-1/2 z-10 h-6 w-24 -translate-x-1/2 -rotate-2 bg-[#e8d9b5]/80"
      aria-hidden="true"
    />
    <div class="border border-[#e6dcc6] bg-[#fffdf6] pb-2 shadow-[0_6px_14px_rgba(60,45,20,.12)]">
      <h3 class="px-4 pt-4 pb-1 text-[13px] font-bold tracking-[.12em] text-primary uppercase">
        Folha de jogo
      </h3>
      <div
        class="grid grid-cols-[2.25rem_1fr_1fr] border-b-2 border-[#9db3d4] px-1 text-[11px] text-muted-foreground"
      >
        <span class="pl-2">#</span>
        <span class="pl-3">Brancas</span>
        <span class="pl-3">Pretas</span>
      </div>
      <ol ref="list" class="relative max-h-[26rem] overflow-y-auto">
        <li
          v-for="row in rows"
          :key="row.n"
          class="grid h-[30px] grid-cols-[2.25rem_1fr_1fr] items-center border-b border-[#d7e0ee] px-1"
        >
          <span
            class="h-full border-r-2 border-[#e8b4a8] pt-1.5 pl-2 text-[11px] text-muted-foreground"
          >
            {{ row.n }}
          </span>
          <template v-for="cell in row.cells" :key="cell.ply">
            <button
              v-if="selectable && cell.text"
              type="button"
              class="mx-1 flex w-fit items-center gap-0.5 px-1.5 text-left font-hand text-lg leading-none hover:text-primary"
              :data-current="cell.ply === current || null"
              :class="cell.ply === current ? 'marker' : ''"
              @click="emit('select', cell.ply)"
            >
              <CrownIcon
                v-if="kingPlies.has(cell.ply)"
                class="size-3 text-gold"
                aria-label="dama"
              />{{ cell.text }}
            </button>
            <!-- No jogo ao vivo o último lance fica marcado -->
            <span
              v-else
              class="mx-1 flex w-fit items-center gap-0.5 px-1.5 font-hand text-lg leading-none"
              :class="[
                !selectable && cell.text && cell.ply === history.length ? 'marker' : '',
                cell.text && cell.ply === writing ? 'escrever' : '',
              ]"
              ><CrownIcon
                v-if="kingPlies.has(cell.ply)"
                class="size-3 text-gold"
                aria-label="dama"
              />{{ cell.text }}</span
            >
          </template>
        </li>
      </ol>
      <p v-if="!history.length" class="px-4 pt-2 text-xs text-muted-foreground">
        Ainda sem lances. As Brancas começam.
      </p>
    </div>
  </div>
</template>

<style scoped>
/* Marcador amarelo por baixo do lance */
.marker {
  background: linear-gradient(transparent 55%, rgb(217 164 65 / 0.45) 55%);
}

/* Lance novo: aparece letra a letra */
.escrever {
  animation: escrever 0.4s steps(6) 0.6s both;
}
@keyframes escrever {
  from {
    clip-path: inset(0 100% 0 0);
  }
  to {
    clip-path: inset(0 0 0 0);
  }
}
@media (prefers-reduced-motion: reduce) {
  .escrever {
    animation: none;
  }
}
</style>
