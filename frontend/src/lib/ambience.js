// Sons de ambiente da Telefonia: gravações de 2 horas em sítios de Portugal, sem música.
// Cada vez começa num ponto ao acaso e no fim volta ao início. Só toca depois de um clique.
import { reactive, watch } from 'vue'

// Os ficheiros estão em public/audio/ambiente (AAC mono a 32 kbps, -26 LUFS)
export const AMBIENCES = [
  { id: 'lisboa', label: 'Lisboa' },
  { id: 'porto', label: 'Porto' },
  { id: 'nazare', label: 'Nazaré' },
  { id: 'sintra', label: 'Sintra' },
  { id: 'alentejo', label: 'Alentejo' },
]
const LENGTH = 7200 // segundos de cada gravação

const PREFS_KEY = 'damas-telefonia-ambiente'
const saved = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}')

export const ambience = reactive({
  scene: null,
  volume: saved.volume ?? 0.5,
  muted: saved.muted ?? false,
})

let audio = null
const level = () => (ambience.muted ? 0 : ambience.volume)

watch(
  () => ({ volume: ambience.volume, muted: ambience.muted }),
  (prefs) => {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
    if (audio) audio.volume = level()
  },
)

// Escolhe o ambiente (ou null para desligar)
export function setAmbience(id) {
  ambience.scene = id
  if (!id) return audio?.pause()
  if (!audio) {
    audio = new Audio()
    audio.loop = true
  }
  // "#t=" começa a meio da gravação, sem descarregar o princípio
  const start = Math.floor(Math.random() * (LENGTH - 300))
  audio.src = `/audio/ambiente/${id}.m4a#t=${start}`
  audio.volume = level()
  // Mudar de estação depressa cancela a anterior (AbortError): isso não desliga o ambiente
  audio.play().catch((e) => {
    if (e.name !== 'AbortError' && ambience.scene === id) ambience.scene = null
  })
}
