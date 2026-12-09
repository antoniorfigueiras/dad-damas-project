// Sons do jogo, feitos na hora com a Web Audio API (não há ficheiros de áudio).
// Um "toc" de madeira para os lances, dois para as capturas e pequenas melodias no fim.
import { ref, watch } from 'vue'

const STORAGE_KEY = 'damas-sound'
const VOLUME_KEY = 'damas-sound-volume'

// Ligar/desligar (botão do altifalante e mute da Telefonia) e o volume dos efeitos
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

// Pancada de madeira: ruído curto filtrado + um tom grave que cai depressa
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
  // Mensagem nova no chat: duas notas baixinhas
  message: (c, t) => {
    tone(c, t, 880, 0.18, 0.07)
    tone(c, t + 0.09, 1175, 0.25, 0.07)
  },
  draw: (c, t) => [440, 554].forEach((f, i) => tone(c, t + i * 0.14, f, 0.4, 0.1)),
}

export function playSound(name) {
  if (!soundOn.value || !SOUNDS[name]) return
  try {
    const c = audio()
    SOUNDS[name](c, c.currentTime + 0.01)
  } catch {
    // Sem áudio no browser: o jogo continua sem som
  }
}
