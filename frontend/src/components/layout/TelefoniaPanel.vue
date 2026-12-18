<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { AMBIENCES, ambience, setAmbience } from '@/lib/ambience'
import { currentTrack, music, nextTrack, pauseMusic, playMusic, setBoughtSongs } from '@/lib/radio'
import { SONGS } from '@/lib/shop'
import { playSound, soundOn, soundVolume, toggleSound } from '@/lib/sounds'
import { useAuthStore } from '@/stores/auth'
import { useShopStore } from '@/stores/shop'

// Telefonia: um rádio de válvulas aberto a partir da barra de cima, por cima da página escurecida.
// Escala com as estações (sons de ambiente), teclas para a música e botões de volume.
const open = ref(false)
const route = useRoute()

// As músicas compradas na loja tocam aqui, junto com as outras
const authStore = useAuthStore()
const shop = useShopStore()
watch(
  () => authStore.user?.type === 'P' && authStore.user.id,
  (player) => {
    if (player && !shop.loaded) shop.load().catch(() => {})
  },
  { immediate: true },
)
watch(
  () => shop.owned,
  (owned) => setBoughtSongs(SONGS.filter((s) => owned.includes(`song:${s.id}`))),
)

// Estações na escala: desligado à esquerda, depois os ambientes
const STATIONS = [
  { value: '', label: 'desl.', at: 6 },
  ...AMBIENCES.map((a, i) => ({ value: a.id, label: a.label, at: 22 + i * 16.5 })),
]
// Números da escala, como nos rádios de onda média
const SCALE = ['55', '60', '70', '80', '100', '120', '140', '160']

// A mudar de estação: o olho mágico pisca e o ponteiro desliza
const tuning = ref(false)
let tuneTimer = null

const scene = computed({
  get: () => ambience.scene ?? '',
  set: (id) => {
    // Chiado de rádio a sintonizar
    if (id) playSound('tune')
    setAmbience(id || null)
    tuning.value = true
    clearTimeout(tuneTimer)
    tuneTimer = setTimeout(() => (tuning.value = false), 900)
  },
})
const index = computed(() =>
  Math.max(
    0,
    STATIONS.findIndex((s) => s.value === scene.value),
  ),
)
function step(delta) {
  const i = Math.min(STATIONS.length - 1, Math.max(0, index.value + delta))
  if (i !== index.value) scene.value = STATIONS[i].value
}

// Sintonizar também arrastando o ponteiro para os lados; ao largar fica na estação mais perto
const dragAt = ref(null)
const needle = computed(() => dragAt.value ?? STATIONS[index.value].at)
const nearest = (at) =>
  STATIONS.reduce((a, b) => (Math.abs(b.at - at) < Math.abs(a.at - at) ? b : a))
function tuneDrag(event) {
  if (event.target.closest('.estacao')) return
  const el = event.currentTarget
  const at = (e) => {
    const r = el.getBoundingClientRect()
    return Math.min(96, Math.max(4, ((e.clientX - r.left) / r.width) * 100))
  }
  el.setPointerCapture(event.pointerId)
  dragAt.value = at(event)
  const move = (e) => (dragAt.value = at(e))
  const up = () => {
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
    const station = nearest(dragAt.value).value
    if (station !== scene.value) scene.value = station
    dragAt.value = null
  }
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
}
// A roda do rato muda uma estação de cada vez
let lastWheel = 0
function tuneWheel(event) {
  const now = Date.now()
  if (now - lastWheel < 220) return
  lastWheel = now
  step((event.deltaY || event.deltaX) > 0 ? 1 : -1)
}
// Setas do teclado: a estação escolhida fica com o foco
function tuneKeys(event) {
  const delta = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
  if (!delta) return
  event.preventDefault()
  step(delta)
  const dial = event.currentTarget
  nextTick(() => dial.querySelector('.escolhida')?.focus())
}

// Volumes: um botão redondo por linha; a lâmpada por baixo liga e desliga o som
const MIXER = [
  {
    label: 'Música',
    muted: () => music.muted,
    mute: () => (music.muted = !music.muted),
    volume: () => music.volume,
    set: (v) => {
      music.volume = v
      music.muted = false
    },
  },
  {
    label: 'Ambiente',
    muted: () => ambience.muted,
    mute: () => (ambience.muted = !ambience.muted),
    volume: () => ambience.volume,
    set: (v) => {
      ambience.volume = v
      ambience.muted = false
    },
  },
  {
    label: 'Efeitos',
    muted: () => !soundOn.value,
    mute: toggleSound,
    volume: () => soundVolume.value,
    set: (v) => {
      soundVolume.value = v
      if (!soundOn.value) toggleSound()
    },
    // Ao largar o volume ouve-se um lance, para se saber como fica
    preview: () => playSound('move'),
  },
]

const STEP = 0.05
const clamp = (v) => Math.round(Math.min(1, Math.max(0, v)) / STEP) * STEP
// O botão roda de -135° (mínimo) a 135° (máximo)
const angle = (row) => -135 + row.volume() * 270

// Arrastar (para cima ou para a direita sobe), a roda do rato ou as setas do teclado
function drag(row, event) {
  const el = event.currentTarget
  el.setPointerCapture(event.pointerId)
  const startX = event.clientX
  const startY = event.clientY
  const startV = row.volume()
  const move = (e) => row.set(clamp(startV + (e.clientX - startX + startY - e.clientY) / 120))
  const up = () => {
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
    row.preview?.()
  }
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
}
function wheel(row, event) {
  row.set(clamp(row.volume() + (event.deltaY < 0 ? STEP : -STEP)))
}
function keys(row, event) {
  const v = row.volume()
  const next = {
    ArrowUp: v + STEP,
    ArrowRight: v + STEP,
    ArrowDown: v - STEP,
    ArrowLeft: v - STEP,
    Home: 0,
    End: 1,
  }[event.key]
  if (next === undefined) return
  event.preventDefault()
  row.set(clamp(next))
}

// Teclas de marfim: tocar/pausa fica carregada enquanto toca
function playKey() {
  playSound('pick')
  if (music.playing) pauseMusic()
  else playMusic()
}
function nextKey() {
  playSound('pick')
  nextTrack()
}

const onAir = computed(() => music.playing || !!ambience.scene)

// Aberta: fixa em cima ao centro, por baixo da barra; a página escurece e fica parada.
// No jogo escurece menos, para se continuar a ver o tabuleiro e o relógio.
const button = ref(null)
const radio = ref(null)
const top = ref(0)
const inGame = computed(() => route.name === 'game')

function lockPage(lock) {
  const html = document.documentElement
  // Sem a barra de scroll a página não salta para o lado
  html.style.paddingRight = lock ? `${window.innerWidth - html.clientWidth}px` : ''
  html.style.overflow = lock ? 'hidden' : ''
}
function place() {
  const bar = button.value?.closest('header')?.getBoundingClientRect()
  top.value = Math.max(bar?.bottom ?? 0, 0) + 12
}
function toggle() {
  open.value ? close() : show()
}
async function show() {
  place()
  lockPage(true)
  open.value = true
  await nextTick()
  radio.value?.focus()
}
function close() {
  if (!open.value) return
  open.value = false
  lockPage(false)
  button.value?.focus()
}
function escape(event) {
  if (event.key === 'Escape') close()
}
// Ao mudar de página fecha
watch(() => route.fullPath, close)

onMounted(() => {
  document.addEventListener('keydown', escape)
  window.addEventListener('resize', place)
})
onUnmounted(() => {
  document.removeEventListener('keydown', escape)
  window.removeEventListener('resize', place)
  if (open.value) lockPage(false)
  clearTimeout(tuneTimer)
})
</script>

<template>
  <div>
    <!-- Na barra: um rádio pequeno; no ar, a escala acende -->
    <button
      ref="button"
      type="button"
      class="flex items-center hover:text-white"
      :class="onAir ? 'text-gold' : ''"
      title="Telefonia: música e sons de ambiente"
      aria-label="Telefonia: música e sons de ambiente"
      :aria-expanded="open"
      @click="toggle"
    >
      <svg viewBox="0 0 24 24" class="size-5" fill="none" aria-hidden="true">
        <path
          d="M3.5 20.5V11a8.5 8.5 0 0 1 17 0v9.5z"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linejoin="round"
        />
        <path
          d="M7 11.5a5 5 0 0 1 10 0"
          stroke="currentColor"
          stroke-width="1.2"
          stroke-dasharray="1.2 1.6"
        />
        <rect
          x="6.5"
          y="14.5"
          width="11"
          height="3"
          rx=".6"
          :fill="onAir ? 'currentColor' : 'none'"
          stroke="currentColor"
          stroke-width="1.2"
          :class="{ 'no-ar': onAir }"
        />
      </svg>
    </button>

    <Teleport to="body">
      <!-- A página escurece, num tom quente; carregar no escuro fecha -->
      <Transition name="escuro">
        <div v-if="open" class="escuro" :class="{ 'no-jogo': inGame }" @click="close" />
      </Transition>
      <Transition name="abrir">
        <div
          v-if="open"
          ref="radio"
          class="telefonia fixed inset-x-0 z-[71] mx-auto w-[22rem] max-w-[calc(100vw-1.5rem)] text-foreground outline-none"
          :class="{ 'no-ar': onAir, sintonizar: tuning, 'a-tocar': music.playing }"
          :style="{ top: `${top}px` }"
          role="dialog"
          aria-modal="true"
          aria-label="Telefonia"
          tabindex="-1"
        >
          <!-- Altifalante: tecido atrás das ripas de madeira, e a chapa com o nome -->
          <div class="coluna">
            <div class="tecido">
              <span v-for="i in 4" :key="i" class="ripa" />
            </div>
            <p class="chapa">Telefonia</p>
          </div>

          <!-- Escala de vidro: as estações são os sons de ambiente; setas dos lados -->
          <div class="sintonia">
            <button
              type="button"
              class="seta-sintonia"
              aria-label="Estação anterior"
              title="Estação anterior"
              :disabled="index === 0"
              @click="step(-1)"
            >
              <svg
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="size-5"
                aria-hidden="true"
              >
                <path d="M12.6 4.3 7 10.1l5.8 5.6" />
              </svg>
            </button>
            <div
              class="escala"
              :class="{ 'a-arrastar': dragAt !== null }"
              role="radiogroup"
              aria-label="Som de ambiente"
              @pointerdown="tuneDrag"
              @wheel.prevent="tuneWheel"
              @keydown="tuneKeys"
            >
              <div class="nomes">
                <button
                  v-for="s in STATIONS"
                  :key="s.value"
                  type="button"
                  role="radio"
                  :aria-checked="scene === s.value"
                  :aria-label="s.value ? s.label : 'Desligado'"
                  class="estacao"
                  :class="{ escolhida: scene === s.value }"
                  :style="{ left: `${s.at}%` }"
                  @click="scene = s.value"
                >
                  {{ s.label }}
                </button>
              </div>
              <div class="riscos" />
              <div class="numeros" aria-hidden="true">
                <span v-for="n in SCALE" :key="n">{{ n }}</span>
              </div>
              <span class="onda" aria-hidden="true">OM</span>
              <span class="ponteiro" :style="{ left: `${needle}%` }" aria-hidden="true" />
            </div>
            <button
              type="button"
              class="seta-sintonia"
              aria-label="Estação seguinte"
              title="Estação seguinte"
              :disabled="index === STATIONS.length - 1"
              @click="step(1)"
            >
              <svg
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="size-5"
                aria-hidden="true"
              >
                <path d="M7.4 4.3 13 10.2l-5.7 5.5" />
              </svg>
            </button>
          </div>

          <!-- Olho mágico e o que está a tocar -->
          <div class="flex items-center gap-3 px-4 pt-3">
            <span class="olho" aria-hidden="true"><span /></span>
            <div class="min-w-0 flex-1 leading-tight">
              <p class="text-[11px] tracking-[.14em] text-[#e9dcc0]/70 uppercase">
                Guitarra portuguesa
              </p>
              <p class="truncate font-heading text-[15px] font-semibold text-[#f6ecd6]">
                {{ currentTrack().title }}
              </p>
              <p class="text-xs text-[#e9dcc0]/70">
                {{ currentTrack().bought ? 'da tua coleção' : 'instrumental' }}
              </p>
            </div>
          </div>

          <!-- Teclas de marfim -->
          <div class="teclas">
            <button
              type="button"
              class="tecla"
              :class="{ carregada: music.playing }"
              :aria-pressed="music.playing"
              @click="playKey"
            >
              <svg viewBox="0 0 16 16" class="size-3" aria-hidden="true">
                <path v-if="music.playing" d="M4 3h3v10H4zM9 3h3v10H9z" fill="currentColor" />
                <path v-else d="M4.5 2.5v11l9-5.5z" fill="currentColor" />
              </svg>
              {{ music.playing ? 'pausa' : 'tocar' }}
            </button>
            <button type="button" class="tecla" @click="nextKey">
              <svg viewBox="0 0 16 16" class="size-3" aria-hidden="true">
                <path d="M2.5 3v10l6-5zM8.5 3v10l6-5z" fill="currentColor" />
              </svg>
              seguinte
            </button>
          </div>

          <!-- Botões de volume, com a lâmpada que liga e desliga cada um -->
          <div class="botoes">
            <div v-for="row in MIXER" :key="row.label" class="flex flex-col items-center gap-1.5">
              <div
                class="botao"
                :class="{ calado: row.muted() }"
                role="slider"
                tabindex="0"
                :aria-label="`Volume: ${row.label}`"
                aria-valuemin="0"
                aria-valuemax="100"
                :aria-valuenow="Math.round(row.volume() * 100)"
                :title="`${row.label}: arrasta para rodar`"
                @pointerdown.prevent="drag(row, $event)"
                @wheel.prevent="wheel(row, $event)"
                @keydown="keys(row, $event)"
                @keyup="row.preview?.()"
              >
                <span class="tampa" :style="{ rotate: `${angle(row)}deg` }" />
              </div>
              <button
                type="button"
                class="lampada"
                :class="{ acesa: !row.muted() }"
                :aria-pressed="!row.muted()"
                :title="row.muted() ? 'Ligar o som' : 'Sem som'"
                @click="row.mute()"
              >
                <span aria-hidden="true" />{{ row.label }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
/* Móvel de nogueira; o arco fica na abertura do altifalante */
.telefonia {
  padding-bottom: 14px;
  border-radius: 10px;
  background:
    repeating-linear-gradient(
      100deg,
      rgb(255 255 255 / 0.025) 0 2px,
      transparent 2px 7px,
      rgb(0 0 0 / 0.05) 7px 9px,
      transparent 9px 15px
    ),
    linear-gradient(170deg, #7a4a2a, #5a3319 55%, #45260f);
  box-shadow:
    inset 0 0 0 2px #8a5a35,
    inset 0 0 0 5px #3b200d,
    inset 0 2px 0 6px rgb(255 220 170 / 0.12),
    0 16px 36px rgb(20 12 5 / 0.45);
}
/* Página escurecida por trás */
.escuro {
  position: fixed;
  inset: 0;
  z-index: 70;
  background: radial-gradient(ellipse at 50% 20%, rgb(40 24 10 / 0.45), rgb(22 12 4 / 0.72));
  backdrop-filter: saturate(0.7);
}
.escuro.no-jogo {
  background: rgb(30 18 8 / 0.3);
  backdrop-filter: none;
}
.escuro-enter-active {
  transition: opacity 0.45s ease-out;
}
.escuro-leave-active {
  transition: opacity 0.25s ease-in;
}
.escuro-enter-from,
.escuro-leave-to {
  opacity: 0;
}

/* Altifalante */
.coluna {
  position: relative;
  margin: 18px 18px 0;
  padding-bottom: 12px;
}
.tecido {
  display: flex;
  height: 92px;
  justify-content: space-evenly;
  overflow: hidden;
  border-radius: 50% 50% 6px 6px / 58px 58px 6px 6px;
  background:
    repeating-linear-gradient(45deg, rgb(90 60 30 / 0.28) 0 1px, transparent 1px 3px),
    repeating-linear-gradient(-45deg, rgb(90 60 30 / 0.28) 0 1px, transparent 1px 3px),
    radial-gradient(ellipse at 50% 30%, #e8d4a6, #c9ab72 70%, #a98a52);
  box-shadow:
    inset 0 3px 8px rgb(40 20 5 / 0.55),
    0 1px 0 rgb(255 220 170 / 0.18);
}
.a-tocar .tecido {
  animation: altifalante 0.42s ease-in-out infinite alternate;
}
.ripa {
  width: 7px;
  height: 100%;
  border-radius: 3px;
  background: linear-gradient(90deg, #4a2a13, #6e4224 45%, #3e220e);
  box-shadow: 0 0 4px rgb(0 0 0 / 0.4);
}
.chapa {
  position: absolute;
  bottom: 0;
  left: 50%;
  translate: -50% 0;
  padding: 2px 14px 1px;
  border-radius: 3px;
  background: linear-gradient(180deg, #f3dc9a, #c99a3e 55%, #a77a26);
  color: #4a3410;
  font: 700 0.72rem/1.4 var(--font-heading);
  letter-spacing: 0.32em;
  text-transform: uppercase;
  text-shadow: 0 1px 0 rgb(255 240 200 / 0.6);
  box-shadow:
    0 2px 3px rgb(0 0 0 / 0.45),
    inset 0 0 0 1px rgb(90 60 15 / 0.5);
}

/* Escala de vidro: acende quando há alguma coisa no ar */
.sintonia {
  display: flex;
  align-items: center;
  gap: 2px;
  margin: 12px 8px 0;
}
.seta-sintonia {
  display: grid;
  width: 26px;
  height: 52px;
  flex: none;
  place-items: center;
  border-radius: 4px;
  color: #e9dcc0;
  transition:
    color 0.15s,
    translate 0.15s;
}
.seta-sintonia:hover:not(:disabled) {
  color: #fff3d0;
}
.seta-sintonia:first-child:hover:not(:disabled) {
  translate: -2px 0;
}
.seta-sintonia:last-child:hover:not(:disabled) {
  translate: 2px 0;
}
.seta-sintonia:disabled {
  opacity: 0.3;
}
.seta-sintonia:focus-visible {
  outline: 2px solid #f3c96a;
}
.escala {
  position: relative;
  height: 74px;
  flex: 1;
  cursor: ew-resize;
  touch-action: none;
  user-select: none;
  border-radius: 5px;
  background: linear-gradient(180deg, #d8ccb0, #c2b494);
  box-shadow:
    inset 0 0 0 2px #b8913f,
    inset 0 0 0 4px #2b1a0b,
    inset 0 6px 12px rgb(0 0 0 / 0.35);
  overflow: hidden;
  transition:
    background 0.6s,
    filter 0.6s;
  filter: saturate(0.6) brightness(0.8);
}
.no-ar .escala {
  background: radial-gradient(ellipse at 50% 60%, #ffe6a8, #f3c96a 60%, #d9a441);
  filter: none;
  animation: aquecer 0.9s ease-out;
}
/* Reflexo do vidro */
.escala::after {
  content: '';
  position: absolute;
  inset: 4px 4px 55%;
  border-radius: 3px 3px 40% 40%;
  background: linear-gradient(rgb(255 255 255 / 0.28), transparent);
  pointer-events: none;
}
.nomes {
  position: absolute;
  inset: 8px 8px auto;
  height: 22px;
}
.estacao {
  position: absolute;
  top: 0;
  translate: -50% 0;
  padding: 2px 2px 0;
  color: #4b3518;
  font: 600 0.68rem var(--font-heading);
  white-space: nowrap;
  transition: color 0.2s;
}
.estacao:hover {
  color: var(--brick);
}
.estacao.escolhida {
  color: #1d1208;
  font-weight: 800;
}
.estacao:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 1px;
}
.riscos {
  position: absolute;
  inset: 32px 10px auto;
  height: 12px;
  background:
    repeating-linear-gradient(90deg, #4b3518 0 1px, transparent 1px 4.4%) 0 0 / 100% 12px no-repeat,
    repeating-linear-gradient(90deg, #4b3518 0 1px, transparent 1px 1.1%) 0 6px / 100% 6px no-repeat,
    linear-gradient(#4b3518, #4b3518) 0 11px / 100% 1px no-repeat;
}
.numeros {
  position: absolute;
  inset: 48px 10px auto;
  display: flex;
  justify-content: space-between;
  color: #5d4423;
  font: 0.6rem var(--font-sans);
  letter-spacing: 0.04em;
}
.onda {
  position: absolute;
  right: 9px;
  bottom: 5px;
  color: #5d4423;
  font: 700 0.55rem var(--font-sans);
  letter-spacing: 0.12em;
}
/* Ponteiro vermelho: desliza até à estação, com um pequeno balanço */
.ponteiro {
  position: absolute;
  top: 6px;
  bottom: 6px;
  width: 2px;
  margin-left: -1px;
  background: #b3241c;
  box-shadow: 0 0 3px rgb(179 36 28 / 0.6);
  transition: left 0.8s cubic-bezier(0.34, 1.45, 0.5, 1);
}
.a-arrastar .ponteiro {
  transition: none;
}

/* Olho mágico: verde aceso no ar, fecha ao sintonizar e respira com a música */
@property --abertura {
  syntax: '<angle>';
  inherits: true;
  initial-value: 70deg;
}
.olho {
  --abertura: 70deg;
  display: grid;
  width: 34px;
  height: 34px;
  flex: none;
  place-items: center;
  border-radius: 50%;
  background: radial-gradient(circle, #23301f, #0d140b 70%);
  box-shadow:
    0 0 0 2px #b8913f,
    0 0 0 4px #2b1a0b,
    inset 0 2px 4px rgb(0 0 0 / 0.6);
  transition: --abertura 0.6s ease-out;
}
.olho span {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background:
    radial-gradient(circle, #0d140b 0 4px, transparent 4.5px),
    conic-gradient(
      from calc(var(--abertura) / -2),
      #0d140b 0 var(--abertura),
      #3a5a2e var(--abertura) calc(var(--abertura) + 6deg),
      #4f7a3c calc(var(--abertura) + 6deg)
    );
  opacity: 0.45;
  transition: opacity 0.6s;
}
.no-ar .olho {
  --abertura: 40deg;
}
.no-ar .olho span {
  background:
    radial-gradient(circle, #0d140b 0 4px, transparent 4.5px),
    conic-gradient(
      from calc(var(--abertura) / -2),
      #0d140b 0 var(--abertura),
      #8dff8a var(--abertura) calc(var(--abertura) + 6deg),
      #4fe36a calc(var(--abertura) + 6deg)
    );
  opacity: 1;
  filter: drop-shadow(0 0 4px rgb(90 255 120 / 0.7));
}
.a-tocar .olho {
  animation: respirar 1.6s ease-in-out infinite;
}
.sintonizar .olho {
  animation: sintonia 0.9s ease-out;
}

/* Teclas de marfim */
.teclas {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin: 14px 16px 0;
  padding: 6px;
  border-radius: 4px;
  background: #24140a;
  box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.6);
}
.tecla {
  display: flex;
  height: 34px;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border-radius: 2px 2px 4px 4px;
  background: linear-gradient(180deg, #fbf5e6, #e6dbc0 70%, #d4c5a1);
  box-shadow:
    0 5px 0 #a8946c,
    0 6px 6px rgb(0 0 0 / 0.5);
  color: #5b4a35;
  font: 700 0.72rem var(--font-sans);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  translate: 0 -4px;
  transition:
    translate 0.08s,
    box-shadow 0.08s;
}
.tecla:active,
.tecla.carregada {
  translate: 0 -1px;
  box-shadow:
    0 2px 0 #a8946c,
    0 2px 3px rgb(0 0 0 / 0.5);
}
.tecla.carregada {
  color: var(--brick);
}
.tecla:focus-visible {
  outline: 2px solid #f3c96a;
  outline-offset: 2px;
}

/* Botões de baquelite */
.botoes {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  margin: 14px 16px 0;
}
.botao {
  position: relative;
  width: 50px;
  height: 50px;
  border-radius: 50%;
  background:
    repeating-conic-gradient(rgb(0 0 0 / 0.35) 0 4deg, transparent 4deg 12deg),
    radial-gradient(circle at 40% 35%, #6b4a33, #2c1a0e 70%);
  box-shadow:
    0 3px 5px rgb(0 0 0 / 0.55),
    inset 0 1px 1px rgb(255 220 180 / 0.25);
  cursor: grab;
  touch-action: none;
}
.botao::before {
  /* marcas à volta: mínimo e máximo */
  content: '';
  position: absolute;
  inset: -6px;
  border-radius: 50%;
  background: conic-gradient(
    from -135deg,
    rgb(233 220 192 / 0.55) 0 1.5deg,
    transparent 1.5deg 268.5deg,
    rgb(233 220 192 / 0.55) 268.5deg 270deg,
    transparent 270deg
  );
  mask: radial-gradient(circle, transparent 28px, #000 29px);
}
.tampa {
  position: absolute;
  inset: 8px;
  border-radius: 50%;
  background: radial-gradient(circle at 40% 35%, #8a6446, #3a2414 75%);
  box-shadow: inset 0 -2px 3px rgb(0 0 0 / 0.5);
  transition: rotate 0.12s ease-out;
}
.tampa::after {
  /* risco que mostra o volume */
  content: '';
  position: absolute;
  top: 3px;
  left: 50%;
  width: 3px;
  height: 11px;
  margin-left: -1.5px;
  border-radius: 2px;
  background: #f1e6cc;
}
.botao.calado {
  filter: brightness(0.75);
}
.botao:focus-visible {
  outline: 2px solid #f3c96a;
  outline-offset: 4px;
}
.lampada {
  display: flex;
  align-items: center;
  gap: 5px;
  color: #e9dcc0;
  font-size: 0.72rem;
  letter-spacing: 0.06em;
}
.lampada span {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #3a2a1a;
  box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.6);
  transition:
    background 0.25s,
    box-shadow 0.25s;
}
.lampada.acesa span {
  background: radial-gradient(circle at 40% 35%, #fff2c2, #f3b23a 70%);
  box-shadow: 0 0 6px rgb(243 178 58 / 0.85);
}
.lampada:not(.acesa) {
  color: rgb(233 220 192 / 0.55);
}

/* Ícone na barra: a escala pisca devagar quando há alguma coisa no ar */
svg .no-ar {
  animation: luz 2.4s ease-in-out infinite;
}

/* Abrir e fechar: desdobra-se de cima para baixo, como uma persiana */
.abrir-enter-active {
  transition:
    clip-path 0.32s cubic-bezier(0.2, 0.9, 0.3, 1),
    opacity 0.15s;
}
.abrir-leave-active {
  transition:
    clip-path 0.18s ease-in,
    opacity 0.18s ease-in;
}
.abrir-enter-from,
.abrir-leave-to {
  clip-path: inset(-12px -40px 100% -40px);
  opacity: 0;
}
.abrir-enter-to,
.abrir-leave-from {
  clip-path: inset(-12px -40px -60px -40px);
}

@keyframes aquecer {
  from {
    filter: saturate(0.4) brightness(0.55);
  }
  60% {
    filter: saturate(0.9) brightness(1.08);
  }
}
@keyframes altifalante {
  to {
    box-shadow:
      inset 0 3px 8px rgb(40 20 5 / 0.55),
      inset 0 0 18px rgb(255 230 170 / 0.25),
      0 1px 0 rgb(255 220 170 / 0.18);
  }
}
@keyframes respirar {
  50% {
    --abertura: 22deg;
  }
}
@keyframes sintonia {
  0% {
    --abertura: 110deg;
  }
  25% {
    --abertura: 70deg;
    opacity: 0.6;
  }
  40% {
    opacity: 1;
  }
  55% {
    --abertura: 90deg;
    opacity: 0.7;
  }
  100% {
    --abertura: 40deg;
    opacity: 1;
  }
}
@keyframes luz {
  50% {
    opacity: 0.55;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ponteiro,
  .tampa,
  .olho,
  .escala {
    transition: none;
  }
  .no-ar .escala,
  .a-tocar .tecido,
  .a-tocar .olho,
  .sintonizar .olho,
  svg .no-ar {
    animation: none;
  }
}
</style>
