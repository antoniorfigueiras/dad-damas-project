<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { COORDS, squareAt } from '@/lib/board'
import { FRAME_PERCENT, boardById, boardImage, pieceSvg } from '@/lib/shop'
import { playSound } from '@/lib/sounds'
import { useAuthStore } from '@/stores/auth'

const props = defineProps({
  board: { type: Array, required: true },
  legalMoves: { type: Array, default: () => [] },
  lastMove: { type: Object, default: null },
  flipped: { type: Boolean, default: false },
  interactive: { type: Boolean, default: false },
  // Jogo com relógio: depois de cada lance ouve-se o botão do relógio
  clock: { type: Boolean, default: false },
})

const emit = defineEmits(['move'])

// Tabuleiro e peças escolhidos no Perfil (cada um vê os seus); sem sessão, os de sempre
const authStore = useAuthStore()
const boardId = computed(() => authStore.user?.custom?.board ?? 'madeira')
const piecesId = computed(() => authStore.user?.custom?.pieces ?? 'classicas')
const background = computed(() => boardImage(boardId.value, null, 'vazio'))
const numberColor = computed(() => boardById(boardId.value).num)
const pieceArt = (p) => pieceSvg(piecesId.value, p)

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
const taken = ref(new Set()) // capturadas já tiradas da casa
const ghosts = ref([]) // capturadas a sair do tabuleiro
const landed = ref(null) // casa onde a peça acabou de pousar
const promoted = ref(null) // casa onde a peça passou a dama
const crowning = ref(null) // casa onde está a cair a segunda peça que faz a dama
const arriving = ref(null) // Map casa -> atraso (ms) das peças a serem arrumadas no início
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

// A peça capturada levanta e sai para o lado de quem a apanhou
const CELL = (100 - 2 * FRAME_PERCENT) / 8
let ghostId = 0
function sendAway(sq, piece) {
  taken.value = new Set([...taken.value, sq])
  if (reducedMotion()) return
  const { x, y } = gridPos(sq)
  const up = piece.toLowerCase() === (props.flipped ? 'b' : 'w')
  const ghost = {
    id: ++ghostId,
    piece,
    style: {
      left: `${FRAME_PERCENT + x * CELL}%`,
      top: `${FRAME_PERCENT + y * CELL}%`,
      width: `${CELL}%`,
      '--ty': up ? '-80%' : '80%',
    },
  }
  ghosts.value = [...ghosts.value, ghost]
  setTimeout(() => (ghosts.value = ghosts.value.filter((g) => g.id !== ghost.id)), 500)
}

function showNow(board) {
  flying.value = null
  taken.value = new Set()
  shown.value = [...board]
}

const CROWN_MS = 420 // a segunda peça a cair, na promoção
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function settle(sq, prevPiece, nextPiece) {
  landed.value = sq
  setTimeout(() => landed.value === sq && (landed.value = null), 250)
  if (props.clock) playSound('clock', 0.15)
  if (!isKing(prevPiece) && isKing(nextPiece)) {
    if (reducedMotion()) return playSound('promote')
    // Como no tabuleiro a sério: cai outra peça por cima e as duas fazem a dama
    crowning.value = sq
    setTimeout(() => {
      if (crowning.value !== sq) return
      crowning.value = null
      playSound('move')
      playSound('promote', 0.05)
      promoted.value = sq
      setTimeout(() => promoted.value === sq && (promoted.value = null), 700)
    }, CROWN_MS)
  }
}

// Início do jogo: as peças vão sendo postas nas casas, da última fila de cada lado para a frente
function arrange() {
  if (reducedMotion()) return
  const delays = new Map()
  shown.value.forEach((piece, sq) => {
    if (!piece) return
    const [r, c] = COORDS[sq]
    const row = piece.toLowerCase() === 'w' ? r : 7 - r
    delays.set(sq, row * 150 + c * 18)
  })
  arriving.value = delays
  playSound('setup')
  setTimeout(() => arriving.value === delays && (arriving.value = null), 1400)
}

// Os lances animam-se um de cada vez (o do bot espera que o nosso acabe);
// com mais de um à espera (ex.: ao voltar a ligar), salta-se para a posição final
let queue = Promise.resolve()
let pending = 0
watch(
  () => props.board,
  (next, prev) => {
    // O servidor reenvia o estado sem lance novo (relógio, rating…): não interrompe a animação
    if (prev && sameBoard(prev, next)) return
    selected.value = null
    partialPath.value = []
    const move = props.lastMove
    const id = run
    pending++
    queue = queue
      .then(() => animate(next, prev, move, id))
      .catch(() => {})
      .finally(() => pending--)
  },
)

async function animate(next, prev, move, id) {
  if (id !== run) return

  // Lance arrastado por nós: a peça já está no sítio, só se confirma
  if (held && sameMove(held, move)) {
    clearTimeout(heldTimer)
    held = null
    showNow(next)
    settle(move.to, prev?.[move.from], next[move.to])
    return
  }
  held = null

  if (!prev || !followsFrom(prev, next, move) || pending > 1) return showNow(next)
  const piece = prev[move.from]
  const capture = move.captured?.length > 0
  if (reducedMotion()) {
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
    if (move.captured?.[i]) sendAway(move.captured[i], prev[move.captured[i]])
  }
  await sleep(120)
  if (id !== run) return
  showNow(next)
  settle(move.to, piece, next[move.to])
}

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
    move.captured.forEach((sq) => board[sq] && sendAway(sq, board[sq]))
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
defineExpose({ cancelPending, arrange })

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
    piece: shown.value[press.sq] ?? props.board[press.sq],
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

function squareClass(cell) {
  if (!cell.sq) return ''
  const classes = []
  // Marcas em duas cores (clara com contorno escuro), para se verem em qualquer tabuleiro
  if (selected.value === cell.sq)
    classes.push('shadow-[inset_0_0_0_3px_#fffdf6,inset_0_0_0_4.5px_rgba(20,15,5,.6)]')
  else if (lastMoveSquares.value.has(cell.sq))
    classes.push('shadow-[inset_0_0_0_3px_rgba(242,196,90,.9),inset_0_0_0_4.5px_rgba(20,15,5,.4)]')
  if (props.interactive && movablePieces.value.has(cell.sq) && partialPath.value.length === 0)
    classes.push('cursor-grab touch-none')
  // Casas para onde se pode jogar: sombreadas, com a marca dourada por cima
  if (nextTargets.value.has(cell.sq) || finalTargets.value.has(cell.sq))
    classes.push('cursor-pointer bg-[rgba(20,15,5,.3)]')
  return classes.join(' ')
}
</script>

<template>
  <!-- O desenho do tabuleiro (moldura e casas) por baixo; as casas do jogo, transparentes, por cima -->
  <div
    class="relative aspect-square w-full rounded-[5px] shadow-[0_14px_28px_rgba(60,35,15,.3)] select-none"
  >
    <img
      :src="background"
      alt=""
      aria-hidden="true"
      draggable="false"
      class="pointer-events-none absolute inset-0 size-full"
    />
    <div
      ref="grid"
      class="absolute grid grid-cols-8 grid-rows-8 overflow-hidden"
      :style="{ inset: `${FRAME_PERCENT}%` }"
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
            class="pointer-events-none absolute top-px left-1 text-[9px] [text-shadow:0_1px_1px_rgba(0,0,0,.55)]"
            :style="{ color: numberColor }"
          >
            {{ cell.sq }}
          </span>

          <div
            v-if="cell.sq && shown[cell.sq]"
            class="size-[78%] rounded-full transition duration-200"
            :class="[
              selected === cell.sq && !drag ? '-translate-y-1 scale-110' : '',
              drag?.sq === cell.sq ? 'opacity-30' : '',
              pendingCaptures.has(cell.sq) ? 'opacity-40' : '',
              taken.has(cell.sq) ? 'opacity-0' : '',
              landed === cell.sq ? 'piece-landed' : '',
              promoted === cell.sq ? 'piece-promoted' : '',
              arriving?.has(cell.sq) ? 'piece-arrive' : '',
              interactive && movablePieces.has(cell.sq) && !selected
                ? 'shadow-[0_0_0_2.5px_#f2c45a,0_0_0_4px_rgba(20,15,5,.55)] hover:-translate-y-0.5'
                : '',
            ]"
            :style="
              arriving?.has(cell.sq) ? { animationDelay: `${arriving.get(cell.sq)}ms` } : null
            "
            v-html="
              pieceArt(
                crowning === cell.sq ? shown[cell.sq].toLowerCase() : shown[cell.sq],
                `sq${cell.sq}`,
              )
            "
          />
          <!-- A segunda peça a cair por cima, na promoção -->
          <div
            v-if="crowning === cell.sq && shown[cell.sq]"
            class="piece-crown-drop pointer-events-none absolute size-[78%] rounded-full"
            :style="{ animationDuration: `${CROWN_MS}ms` }"
            v-html="pieceArt(shown[cell.sq].toLowerCase(), `cr${cell.sq}`)"
          />

          <div
            v-if="!shown[cell.sq] && nextTargets.has(cell.sq)"
            class="size-[30%] rounded-full bg-[#f2c45a] shadow-[0_0_0_2px_rgba(20,15,5,.65)] animate-in zoom-in-50 duration-150"
          />
          <div
            v-else-if="!shown[cell.sq] && finalTargets.has(cell.sq)"
            class="size-1/2 rounded-full border-4 border-[#f2c45a] shadow-[0_0_0_2px_rgba(20,15,5,.65),inset_0_0_0_2px_rgba(20,15,5,.65)] animate-in zoom-in-50 duration-150"
          />

          <div
            v-if="partialPath.includes(cell.sq)"
            class="pointer-events-none absolute size-1/5 rounded-full bg-[#f2c45a] shadow-[0_0_0_2px_rgba(20,15,5,.65)]"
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
          class="size-[78%] rounded-full"
          :class="flying.hop ? 'piece-hop' : ''"
          :style="{ animationDuration: `${flying.ms}ms` }"
          v-html="pieceArt(flying.piece, 'fly')"
        />
      </div>

      <!-- Peça a ser arrastada -->
      <div
        v-if="drag"
        class="pointer-events-none absolute z-20 flex size-[12.5%] -translate-x-1/2 -translate-y-1/2 items-center justify-center"
        :style="{ left: `${drag.x}%`, top: `${drag.y}%` }"
      >
        <div class="size-[86%] rounded-full drop-shadow-xl" v-html="pieceArt(drag.piece, 'drag')" />
      </div>
    </div>

    <!-- Capturadas a voar (fora da grelha, para poderem sair do tabuleiro) -->
    <div
      v-for="g in ghosts"
      :key="g.id"
      class="piece-away pointer-events-none absolute z-30 flex aspect-square items-center justify-center"
      :style="g.style"
    >
      <div class="size-[78%] rounded-full" v-html="pieceArt(g.piece, `gh${g.id}`)" />
    </div>
  </div>
</template>

<style scoped>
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

/* Peça capturada: levanta e sai para o lado de quem a apanhou */
.piece-away {
  animation: away 450ms ease-in forwards;
}
@keyframes away {
  35% {
    transform: translateY(-20%) scale(1.12);
    filter: drop-shadow(0 10px 6px rgb(0 0 0 / 0.3));
  }
  100% {
    transform: translateY(var(--ty)) scale(0.6);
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

/* Promoção: a peça cresce com um brilho dourado e volta ao tamanho */
.piece-promoted {
  animation: promoted 600ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes promoted {
  40% {
    transform: scale(1.25);
    filter: drop-shadow(0 0 10px rgb(240 200 90 / 0.9));
  }
}

/* Promoção: a segunda peça cai de cima e fica por cima da primeira */
.piece-crown-drop {
  animation: crown-drop ease-in both;
}
@keyframes crown-drop {
  from {
    opacity: 0;
    transform: translateY(-35%) scale(1.45);
    filter: drop-shadow(0 16px 10px rgb(0 0 0 / 0.35));
  }
  60% {
    opacity: 1;
  }
  to {
    transform: translateY(-7%) scale(1);
    filter: drop-shadow(0 2px 1px rgb(0 0 0 / 0.35));
  }
}

/* Início do jogo: cada peça desce para a sua casa */
.piece-arrive {
  animation: arrive 260ms ease-out backwards;
}
@keyframes arrive {
  from {
    opacity: 0;
    transform: translateY(-28%) scale(1.3);
  }
}

@media (prefers-reduced-motion: reduce) {
  .piece-crown-drop,
  .piece-arrive,
  .piece-hop,
  .piece-away,
  .piece-landed,
  .piece-promoted {
    animation: none;
  }
}
</style>
