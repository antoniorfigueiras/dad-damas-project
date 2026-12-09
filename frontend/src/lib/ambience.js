// Sons de ambiente da Telefonia: Jardim, Café, Rua, Elétrico e Miradouro.
// Cada ambiente tem um fundo gravado e sons soltos (chávenas, gaivotas, elétrico, …) que tocam
// ao acaso por cima, com volume, tom e lado diferentes de cada vez. O fundo toca troços ao acaso
// da gravação, com transições lentas, para nunca se ouvir o mesmo ciclo. Tudo passa pelo mesmo
// "espaço" (um eco curto e um filtro) para parecer gravado no mesmo sítio.
import { reactive, watch } from 'vue'
import { SCENES } from '@/lib/ambienceScenes'

export const AMBIENCES = Object.entries(SCENES).map(([id, scene]) => ({ id, label: scene.label }))

const PREFS_KEY = 'damas-telefonia-ambiente'
const saved = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}')

export const ambience = reactive({
  scene: null,
  volume: saved.volume ?? 0.5,
  muted: saved.muted ?? false,
})

const level = () => (ambience.muted ? 0 : ambience.volume)

watch(
  () => ({ volume: ambience.volume, muted: ambience.muted }),
  (prefs) => {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
    if (master) master.gain.setTargetAtTime(level(), ctx.currentTime, 0.1)
  },
)

const FADE = 5
const rand = (min, max) => min + Math.random() * (max - min)
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const url = (file) => `/audio/ambiente/${file}`

let ctx = null
let master = null
let running = null // { stop } do ambiente que está a tocar
const buffers = new Map()

function context() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

// Eco curto de um sítio aberto: ruído que se apaga depressa
function room(c, seconds) {
  const length = Math.floor(c.sampleRate * seconds)
  const ir = c.createBuffer(2, length, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch)
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3
  }
  const convolver = c.createConvolver()
  convolver.buffer = ir
  return convolver
}

async function load(file) {
  if (!buffers.has(file)) {
    const promise = fetch(url(file))
      .then((res) => res.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
    buffers.set(file, promise)
  }
  return buffers.get(file)
}

function start(id) {
  const scene = SCENES[id]
  const c = context()
  const timers = new Set()
  let stopped = false
  const later = (seconds, fn) => {
    const t = setTimeout(() => {
      timers.delete(t)
      fn()
    }, seconds * 1000)
    timers.add(t)
  }

  // O "sítio": filtro para a distância e um pouco de eco, partilhados por tudo
  const tone = c.createBiquadFilter()
  tone.type = 'lowpass'
  tone.frequency.value = scene.tone ?? 9000
  const dry = c.createGain()
  const wet = c.createGain()
  wet.gain.value = scene.space ?? 0.15
  const space = room(c, scene.roomSeconds ?? 1.2)
  tone.connect(dry).connect(master)
  tone.connect(space).connect(wet).connect(master)

  // Fundo: dois leitores que se revezam, cada um num troço ao acaso da gravação
  const players = [0, 1].map(() => {
    const el = new Audio(url(scene.bed))
    el.preload = 'auto'
    el.loop = true
    const gain = c.createGain()
    gain.gain.value = 0
    c.createMediaElementSource(el).connect(gain).connect(master)
    return { el, gain }
  })
  let turn = 0
  function take() {
    const { el, gain } = players[turn]
    const length = rand(50, 110)
    const begin = () => {
      el.currentTime = rand(0, Math.max(0, el.duration - length - FADE))
      el.play().catch(() => {})
      gain.gain.setTargetAtTime(scene.bedGain ?? 1, c.currentTime, FADE / 3)
    }
    if (el.readyState >= 1) begin()
    else el.addEventListener('loadedmetadata', begin, { once: true })
    later(length, () => {
      gain.gain.setTargetAtTime(0, c.currentTime, FADE / 3)
      later(FADE * 2, () => el.pause())
      turn = 1 - turn
      take()
    })
  }
  take()

  // Sons soltos: cada grupo volta a tocar ao fim de um tempo ao acaso
  for (const group of scene.events) {
    const play = async () => {
      const buffer = await load(pick(group.files))
      if (stopped) return
      const source = c.createBufferSource()
      source.buffer = buffer
      source.playbackRate.value = rand(0.94, 1.06)
      const gain = c.createGain()
      gain.gain.value = rand(...group.gain)
      const pan = c.createStereoPanner()
      pan.pan.value = rand(-(group.pan ?? 0.6), group.pan ?? 0.6)
      source.connect(gain).connect(pan).connect(tone)
      source.start()
    }
    const next = (first) =>
      later(first ? rand(1, group.every[0]) : rand(...group.every), () => {
        play()
        next(false)
      })
    next(true)
  }

  master.gain.setTargetAtTime(level(), c.currentTime, 0.6)

  return {
    id,
    stop() {
      stopped = true
      timers.forEach(clearTimeout)
      timers.clear()
      for (const { el, gain } of players) {
        gain.gain.setTargetAtTime(0, c.currentTime, 0.3)
        setTimeout(() => {
          el.pause()
          el.removeAttribute('src')
        }, 1500)
      }
    },
  }
}

// Escolhe o ambiente (ou null para desligar); só depois de um clique
export function setAmbience(id) {
  running?.stop()
  running = null
  ambience.scene = id
  if (id) running = start(id)
}
