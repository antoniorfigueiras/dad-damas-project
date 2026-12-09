<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { CrownIcon } from '@lucide/vue'
import { COORDS, squareAt } from '@/lib/board'
import { playSound } from '@/lib/sounds'

const props = defineProps({
  board: { type: Array, required: true },
  legalMoves: { type: Array, default: () => [] },
  lastMove: { type: Object, default: null },
  flipped: { type: Boolean, default: false },
  interactive: { type: Boolean, default: false },
})

const emit = defineEmits(['move'])

const selected = ref(null)
const partialPath = ref([])
const grid = ref(null)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
const sameBoard = (a, b) =>
  a.length === b.length && a.every((p, i) => (p ?? null) === (b[i] ?? null))
const isKing = (p) => p === 'W' || p === 'B'
const sameMove = (a, b) => a && b && a.from === b.from && a.path.join() === b.path.join()

const rows = computed(() => {
  const out = []
  for (let i = 0; i < 8; i++) {
    const r = props.flipped ? i : 7 - i
    const cells = []
    for (let j = 0; j < 8; j++) {
      const c = props.flipped ? 7 - j : j
      cells.push({ r, c, sq: squareAt(r, c) })
    }
    out.push(cells)
  }
  return out
})

// Posição de uma casa na grelha desenhada (coluna x e linha y, de 0 a 7)
function gridPos(sq) {
  const [r, c] = COORDS[sq]
  return { x: props.flipped ? 7 - c : c, y: props.flipped ? r : 7 - r }
}

// ---------- Lances possíveis ----------
const myMoves = computed(() => (props.interactive ? props.legalMoves : []))
const movablePieces = computed(() => new Set(myMoves.value.map((m) => m.from)))

const candidates = computed(() => {
  if (!selected.value) return []
  return myMoves.value.filter(
    (m) => m.from === selected.value && partialPath.value.every((s, i) => m.path[i] === s),
  )
})
const nextTargets = computed(
  () => new Set(candidates.value.map((m) => m.path[partialPath.value.length])),
)
// Casa final de uma captura em cadeia (pode-se clicar ou largar logo lá)
const finalTargets = computed(
  () =>
    new Set(
      candidates.value
        .filter((m) => m.path.length > partialPath.value.length + 1)
        .map((m) => m.path.at(-1)),
    ),
)
const pendingCaptures = computed(() => {
  const n = partialPath.value.length
  const set = new Set()
  if (n) for (const m of candidates.value) m.captured.slice(0, n).forEach((s) => set.add(s))
  return set
})

const lastMoveSquares = computed(() => {
  const lm = props.lastMove
  return lm ? new Set([lm.from, ...lm.path]) : new Set()
})

// ---------- Desenho e animações ----------
const HOP_MS = 330 // cada salto de uma captura
const STEP_MS = 230 // um lance simples
const shown = ref([...props.board]) // tabuleiro desenhado
const flying = ref(null) // { piece, sq, hop, ms }: a peça em movimento
const taken = ref(new Set()) // capturadas a desaparecer
const landed = ref(null) // casa onde a peça acabou de pousar
const promoted = ref(null) // casa onde a peça passou a dama
let run = 0
let held = null // lance arrastado à espera da confirmação do servidor
let heldTimer = null

// O tabuleiro novo é o anterior mais o último lance? (no replay, ao recuar, não é: não se anima)
function followsFrom(prev, next, move) {
  const piece = move && prev[move.from]
  if (!piece || next[move.to]?.toLowerCase() !== piece.toLowerCase()) return false
  const expected = [...prev]
  expected[move.from] = null
  move.captured?.forEach((sq) => (expected[sq] = null))
  expected[move.to] = next[move.to]
  return sameBoard(expected, next)
}

function showNow(board) {
  flying.value = null
  taken.value = new Set()
  shown.value = [...board]
}

function settle(sq, prevPiece, nextPiece) {
  landed.value = sq
  setTimeout(() => landed.value === sq && (landed.value = null), 250)
  if (!isKing(prevPiece) && isKing(nextPiece)) {
    promoted.value = sq
    playSound('promote')
    setTimeout(() => promoted.value === sq && (promoted.value = null), 700)
  }
}

watch(
  () => props.board,
  async (next, prev) => {
    // O servidor reenvia o estado sem lance novo (relógio, rating…): não interrompe a animação
    if (prev && sameBoard(prev, next)) return
    selected.value = null
    partialPath.value = []
    const id = ++run
    const move = props.lastMove

    // Lance arrastado por nós: a peça já está no sítio, só se confirma
    if (held && sameMove(held, move)) {
      clearTimeout(heldTimer)
      held = null
      showNow(next)
      settle(move.to, prev?.[move.from], next[move.to])
      return
    }
    held = null

    if (!prev || !followsFrom(prev, next, move)) return showNow(next)
    const piece = prev[move.from]
    const capture = move.captured?.length > 0
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      playSound(capture ? 'capture' : 'move')
      showNow(next)
      return settle(move.to, piece, next[move.to])
    }

    // Salto a salto: a peça levanta, passa por cima e pousa; a capturada desaparece
    const ms = capture ? HOP_MS : STEP_MS
    const start = [...prev]
    start[move.from] = null
    shown.value = start
    taken.value = new Set()
    flying.value = { piece, sq: move.from, hop: 0, ms }
    await nextFrame()
    for (let i = 0; i < move.path.length; i++) {
      if (id !== run) return
      flying.value = { piece, sq: move.path[i], hop: i + 1, ms }
      await sleep(ms)
      if (id !== run) return
      playSound(capture ? 'capture' : 'move')
      if (move.captured?.[i]) taken.value = new Set([...taken.value, move.captured[i]])
    }
    await sleep(120)
    if (id !== run) return
    showNow(next)
    settle(move.to, piece, next[move.to])
  },
)

onUnmounted(() => {
  run++
  clearTimeout(heldTimer)
})

// ---------- Escolher o lance: clicar ou arrastar ----------
function send(move, dragged) {
  selected.value = null
  partialPath.value = []
  if (dragged) {
    // Fica já na casa de destino; se o servidor recusar, volta (cancelPending)
    const board = [...shown.value]
    const piece = board[move.from]
    board[move.from] = null
    move.captured.forEach((sq) => (board[sq] = null))
    board[move.to] = piece
    shown.value = board
    held = move
    clearTimeout(heldTimer)
    heldTimer = setTimeout(cancelPending, 4000)
    playSound(move.captured.length ? 'capture' : 'move')
  }
  emit('move', { from: move.from, path: move.path })
}

function cancelPending() {
  if (!held) return
  held = null
  clearTimeout(heldTimer)
  showNow(props.board)
}
defineExpose({ cancelPending })

// Escolhe a casa de destino (o próximo salto ou logo a casa final); devolve se serviu
function chooseTarget(sq, dragged = false) {
  const next = candidates.value.filter((m) => m.path[partialPath.value.length] === sq)
  if (next.length) {
    const path = [...partialPath.value, sq]
    const done = next.find((m) => m.path.length === path.length)
    // Só há um caminho a partir daqui: completa a captura sozinho
    if (done || next.length === 1) send(done ?? next[0], dragged)
    else partialPath.value = path
    return true
  }
  const byEnd = candidates.value.filter((m) => m.path.at(-1) === sq)
  if (byEnd.length === 1) {
    send(byEnd[0], dragged)
    return true
  }
  return false
}

function clickSquare(sq) {
  if (!sq || !props.interactive) return
  if (movablePieces.value.has(sq) && partialPath.value.length === 0) {
    selected.value = selected.value === sq ? null : sq
    if (selected.value) playSound('pick')
    return
  }
  if (!selected.value || !chooseTarget(sq)) {
    selected.value = null
    partialPath.value = []
  }
}

function squareFromPoint(e) {
  const rect = grid.value.getBoundingClientRect()
  const x = Math.floor(((e.clientX - rect.left) / rect.width) * 8)
  const y = Math.floor(((e.clientY - rect.top) / rect.height) * 8)
  return x >= 0 && x < 8 && y >= 0 && y < 8 ? rows.value[y][x].sq : 0
}

const drag = ref(null) // { sq, piece, x, y } em percentagem do tabuleiro
let press = null

function onPointerDown(e) {
  if (!props.interactive || e.button > 0) return
  const sq = squareFromPoint(e)
  press = { sq, x: e.clientX, y: e.clientY }
  if (movablePieces.value.has(sq) && partialPath.value.length === 0) {
    grid.value.setPointerCapture(e.pointerId)
  }
}

function onPointerMove(e) {
  if (!press || !movablePieces.value.has(press.sq) || partialPath.value.length) return
  if (!drag.value && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6) return
  if (!drag.value) {
    selected.value = press.sq
    playSound('pick')
  }
  const rect = grid.value.getBoundingClientRect()
  drag.value = {
    sq: press.sq,
    piece: shown.value[press.sq],
    x: ((e.clientX - rect.left) / rect.width) * 100,
    y: ((e.clientY - rect.top) / rect.height) * 100,
  }
}

function onPointerUp(e) {
  if (!press) return
  const start = press.sq
  const dragged = !!drag.value
  press = null
  drag.value = null
  const sq = squareFromPoint(e)
  if (!dragged) return clickSquare(sq)
  // Largou numa casa válida: joga; senão a peça fica escolhida para se clicar no destino
  if (sq && sq !== start) chooseTarget(sq, true)
}

function onPointerCancel() {
  press = null
  drag.value = null
}

function pieceClass(p) {
  const white = p === 'w' || p === 'W'
  return white
    ? 'bg-[radial-gradient(circle_at_35%_30%,#fffdf6,#e6d8b8)] border-black/10 text-amber-600 shadow-[0_3px_0_#b39d73]'
    : 'bg-[radial-gradient(circle_at_35%_30%,#4b4642,#161412)] border-white/10 text-amber-400 shadow-[0_3px_0_#0b0a09]'
}

function squareClass(cell) {
  if (!cell.sq) return 'bg-wood-light'
  const classes = ['wood-dark']
  if (selected.value === cell.sq) classes.push('shadow-[inset_0_0_0_3px_#7fb6e6]')
  else if (lastMoveSquares.value.has(cell.sq))
    classes.push('shadow-[inset_0_0_0_3px_rgba(240,200,90,.65)]')
  if (props.interactive && movablePieces.value.has(cell.sq) && partialPath.value.length === 0)
    classes.push('cursor-grab touch-none')
  if (nextTargets.value.has(cell.sq) || finalTargets.value.has(cell.sq))
    classes.push('cursor-pointer')
  return classes.join(' ')
}
</script>

<template>
  <!-- Moldura de madeira à volta das casas -->
  <div
    class="board-frame aspect-square w-full rounded-[5px] p-[2.2%] shadow-[0_14px_28px_rgba(60,35,15,.3)] select-none"
  >
    <div
      ref="grid"
      class="relative grid h-full w-full grid-cols-8 grid-rows-8 overflow-hidden"
      :class="drag ? 'cursor-grabbing' : ''"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerCancel"
    >
      <template v-for="(row, i) in rows" :key="i">
        <div
          v-for="cell in row"
          :key="`${cell.r}-${cell.c}`"
          class="relative flex items-center justify-center transition-colors"
          :class="squareClass(cell)"
        >
          <span
            v-if="cell.sq"
            class="pointer-events-none absolute top-px left-1 text-[9px] text-wood-light/55"
          >
            {{ cell.sq }}
          </span>

          <div
            v-if="cell.sq && shown[cell.sq]"
            class="flex size-[78%] items-center justify-center rounded-full border-2 transition duration-200"
            :class="[
              pieceClass(shown[cell.sq]),
              selected === cell.sq && !drag ? '-translate-y-1 scale-110' : '',
              drag?.sq === cell.sq ? 'opacity-30' : '',
              pendingCaptures.has(cell.sq) ? 'opacity-40' : '',
              taken.has(cell.sq) ? 'piece-taken' : '',
              landed === cell.sq ? 'piece-landed' : '',
              interactive && movablePieces.has(cell.sq) && !selected
                ? 'ring-2 ring-sky-300 hover:-translate-y-0.5'
                : '',
            ]"
          >
            <CrownIcon
              v-if="isKing(shown[cell.sq])"
              class="size-1/2"
              :class="promoted === cell.sq ? 'crown-pop' : ''"
            />
          </div>

          <div
            v-else-if="nextTargets.has(cell.sq)"
            class="size-1/3 rounded-full bg-sky-400/70 animate-in zoom-in-50 duration-150"
          />
          <div
            v-else-if="finalTargets.has(cell.sq)"
            class="size-1/2 rounded-full border-4 border-sky-400/70 animate-in zoom-in-50 duration-150"
          />

          <div
            v-if="partialPath.includes(cell.sq)"
            class="pointer-events-none absolute size-1/4 rounded-full bg-sky-200"
          />
        </div>
      </template>

      <!-- Peça do último lance: anda de casa em casa e levanta em cada salto -->
      <div
        v-if="flying"
        class="pointer-events-none absolute top-0 left-0 z-10 flex size-[12.5%] items-center justify-center transition-transform ease-in-out"
        :style="{
          transform: `translate(${gridPos(flying.sq).x * 100}%, ${gridPos(flying.sq).y * 100}%)`,
          transitionDuration: `${flying.ms}ms`,
        }"
      >
        <div
          :key="flying.hop"
          class="flex size-[78%] items-center justify-center rounded-full border-2"
          :class="[pieceClass(flying.piece), flying.hop ? 'piece-hop' : '']"
          :style="{ animationDuration: `${flying.ms}ms` }"
        >
          <CrownIcon v-if="isKing(flying.piece)" class="size-1/2" />
        </div>
      </div>

      <!-- Peça a ser arrastada -->
      <div
        v-if="drag"
        class="pointer-events-none absolute z-20 flex size-[12.5%] -translate-x-1/2 -translate-y-1/2 items-center justify-center"
        :style="{ left: `${drag.x}%`, top: `${drag.y}%` }"
      >
        <div
          class="flex size-[86%] items-center justify-center rounded-full border-2 drop-shadow-xl"
          :class="pieceClass(drag.piece)"
        >
          <CrownIcon v-if="isKing(drag.piece)" class="size-1/2" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Madeira: moldura com veios e casas escuras com riscas finas */
.board-frame {
  background: repeating-linear-gradient(90deg, #4a2a16 0 9px, #55311a 9px 13px, #43260f 13px 22px);
}
.wood-dark {
  background-color: var(--wood-dark);
  background-image: repeating-linear-gradient(100deg, rgb(0 0 0 / 0.05) 0 3px, transparent 3px 9px);
}

/* Salto: a peça sobe a meio do caminho e volta a pousar */
.piece-hop {
  animation: hop ease-in-out both;
}
@keyframes hop {
  0% {
    transform: translateY(0) scale(1);
  }
  50% {
    transform: translateY(-30%) scale(1.15);
    filter: drop-shadow(0 12px 8px rgb(0 0 0 / 0.35));
  }
  100% {
    transform: translateY(0) scale(1);
  }
}

/* Peça capturada: incha um pouco e some */
.piece-taken {
  animation: taken 260ms ease-in forwards;
}
@keyframes taken {
  30% {
    transform: scale(1.12);
  }
  100% {
    transform: scale(0.2);
    opacity: 0;
  }
}

/* Ao pousar: pequeno achatamento */
.piece-landed {
  animation: landed 220ms ease-out;
}
@keyframes landed {
  40% {
    transform: scale(1.08, 0.92);
  }
}

/* Promoção: a coroa aparece a rodar */
.crown-pop {
  animation: crown 600ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes crown {
  0% {
    transform: scale(0) rotate(-90deg);
  }
  100% {
    transform: scale(1) rotate(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .piece-hop,
  .piece-taken,
  .piece-landed,
  .crown-pop {
    animation: none;
  }
}
</style>
