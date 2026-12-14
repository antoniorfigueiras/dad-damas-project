// Sons do jogo, feitos na hora com a Web Audio API
import { ref, watch } from 'vue'

const STORAGE_KEY = 'damas-sound'
const VOLUME_KEY = 'damas-sound-volume'

// Ligar/desligar e o volume dos efeitos
export const soundOn = ref(localStorage.getItem(STORAGE_KEY) !== 'off')
export const soundVolume = ref(Number(localStorage.getItem(VOLUME_KEY) ?? 0.8))

export function toggleSound() {
  soundOn.value = !soundOn.value
  localStorage.setItem(STORAGE_KEY, soundOn.value ? 'on' : 'off')
}

watch(soundVolume, (volume) => {
  localStorage.setItem(VOLUME_KEY, String(volume))
  if (out) out.gain.value = volume
})

let ctx = null
let out = null // todos os sons passam por aqui, para o volume
function audio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    out = ctx.createGain()
    out.gain.value = soundVolume.value
    out.connect(ctx.destination)
  }
  // O browser só deixa tocar depois de a pessoa interagir com a página
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

// Pancada de madeira
function knock(c, t, { freq = 170, band = 1600, gain = 0.45, length = 0.08 } = {}) {
  const size = Math.floor(c.sampleRate * length)
  const buffer = c.createBuffer(1, size, c.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < size; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / size) ** 4

  const noise = c.createBufferSource()
  noise.buffer = buffer
  const filter = c.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = band
  filter.Q.value = 1.2
  const noiseGain = c.createGain()
  noiseGain.gain.value = gain
  noise.connect(filter).connect(noiseGain).connect(out)
  noise.start(t)

  const body = c.createOscillator()
  body.frequency.setValueAtTime(freq, t)
  body.frequency.exponentialRampToValueAtTime(freq * 0.5, t + length)
  const bodyGain = c.createGain()
  bodyGain.gain.setValueAtTime(gain * 0.8, t)
  bodyGain.gain.exponentialRampToValueAtTime(0.001, t + length * 1.5)
  body.connect(bodyGain).connect(out)
  body.start(t)
  body.stop(t + length * 1.6)
}

function tone(c, t, freq, length, gain = 0.12) {
  const osc = c.createOscillator()
  osc.type = 'triangle'
  osc.frequency.value = freq
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, t + length)
  osc.connect(g).connect(out)
  osc.start(t)
  osc.stop(t + length + 0.05)
}

// Moeda
function metal(c, t, freq, gain = 0.06, decay = 0.35) {
  for (const [ratio, level] of [
    [1, 1],
    [2.76, 0.6],
    [5.4, 0.35],
    [8.93, 0.2],
  ]) {
    const osc = c.createOscillator()
    osc.frequency.value = freq * ratio
    const g = c.createGain()
    g.gain.setValueAtTime(gain * level, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay / ratio ** 0.3)
    osc.connect(g).connect(out)
    osc.start(t)
    osc.stop(t + decay + 0.05)
  }
}

const SOUNDS = {
  pick: (c, t) => knock(c, t, { freq: 420, band: 3800, gain: 0.12, length: 0.03 }),
  move: (c, t) => knock(c, t),
  capture: (c, t) => {
    knock(c, t, { freq: 240, band: 2800, gain: 0.55, length: 0.06 })
    knock(c, t + 0.05, { freq: 130, band: 900, gain: 0.3 })
  },
  promote: (c, t) => {
    tone(c, t, 660, 0.2)
    tone(c, t + 0.1, 990, 0.35)
  },
  win: (c, t) => [523, 659, 784, 1047].forEach((f, i) => tone(c, t + i * 0.11, f, 0.4)),
  lose: (c, t) => [392, 330, 262].forEach((f, i) => tone(c, t + i * 0.16, f, 0.45, 0.1)),
  // Mensagem nova no chat
  message: (c, t) => {
    tone(c, t, 880, 0.18, 0.07)
    tone(c, t + 0.09, 1175, 0.25, 0.07)
  },
  draw: (c, t) => [440, 554].forEach((f, i) => tone(c, t + i * 0.14, f, 0.4, 0.1)),
  // Saldo que desce
  coin: (c, t) => {
    knock(c, t, { freq: 900, band: 6000, gain: 0.08, length: 0.01 })
    metal(c, t, 2300)
  },
  // Saldo que sobe
  coins: (c, t) => {
    let at = t
    for (let i = 0; i < 7; i++) {
      knock(c, at, { freq: 900, band: 6000, gain: 0.06, length: 0.01 })
      metal(c, at, 2000 + Math.random() * 900, 0.05 * (1 - i * 0.08), 0.3)
      at += 0.04 + Math.random() * 0.07
    }
  },
  // Pionés a entrar na cortiça
  pin: (c, t) => {
    knock(c, t, { freq: 1200, band: 5000, gain: 0.1, length: 0.012 })
    knock(c, t + 0.015, { freq: 150, band: 700, gain: 0.3, length: 0.05 })
  },
  // Botão do relógio de xadrez carregado depois do lance
  clock: (c, t) => {
    knock(c, t, { freq: 1500, band: 4200, gain: 0.16, length: 0.012 })
    knock(c, t + 0.01, { freq: 320, band: 1300, gain: 0.22, length: 0.035 })
  },
  // Últimos segundos no relógio
  tick: (c, t) => knock(c, t, { freq: 2600, band: 5200, gain: 0.07, length: 0.008 }),
  tock: (c, t) => knock(c, t, { freq: 2000, band: 4200, gain: 0.07, length: 0.008 }),
  // Sineta do clube (convites)
  bell: (c, t) => {
    metal(c, t, 1320, 0.05, 1.1)
    metal(c, t + 0.22, 1320, 0.04, 1.1)
  },
  // Carimbo no papel
  stamp: (c, t) => {
    knock(c, t, { freq: 95, band: 420, gain: 0.55, length: 0.1 })
    knock(c, t, { freq: 700, band: 2600, gain: 0.12, length: 0.02 })
  },
  // Bandeira do relógio a cair
  flag: (c, t) => {
    knock(c, t, { freq: 2400, band: 5500, gain: 0.1, length: 0.008 })
    metal(c, t + 0.12, 1700, 0.035, 0.25)
    knock(c, t + 0.12, { freq: 600, band: 2400, gain: 0.12, length: 0.02 })
  },
  // Lápis na folha de jogo
  pencil: (c, t) => {
    for (let i = 0; i < 4; i++) {
      knock(c, t + i * 0.07, { freq: 3000, band: 6500, gain: 0.025, length: 0.045 })
    }
  },
  // Caixa registadora da papelaria
  till: (c, t) => {
    knock(c, t, { freq: 140, band: 900, gain: 0.25, length: 0.12 })
    metal(c, t + 0.1, 2100, 0.06, 0.9)
  },
  // Rádio a sintonizar
  tune: (c, t) => {
    const length = 0.7
    const size = Math.floor(c.sampleRate * length)
    const buffer = c.createBuffer(1, size, c.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1
    const noise = c.createBufferSource()
    noise.buffer = buffer
    const filter = c.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 6
    filter.frequency.setValueAtTime(600, t)
    filter.frequency.exponentialRampToValueAtTime(3200, t + length * 0.6)
    filter.frequency.exponentialRampToValueAtTime(1200, t + length)
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.05)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    noise.connect(filter).connect(g).connect(out)
    noise.start(t)
  },
  // Peças a serem arrumadas no tabuleiro
  setup: (c, t) => {
    for (let i = 0; i < 12; i++) {
      const at = t + i * 0.055 + Math.random() * 0.02
      knock(c, at, { freq: 180 + Math.random() * 70, band: 1700, gain: 0.16, length: 0.05 })
    }
  },
}

// delay: segundos até tocar
export function playSound(name, delay = 0) {
  if (!soundOn.value || !SOUNDS[name]) return
  try {
    const c = audio()
    SOUNDS[name](c, c.currentTime + 0.01 + delay)
  } catch {
    // Sem áudio no browser: o jogo continua sem som
  }
}
