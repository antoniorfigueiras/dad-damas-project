// Telefonia: guitarra portuguesa a tocar enquanto se navega. Um só leitor para a app toda,
// por isso a música não pára ao mudar de página. Só começa depois de um clique (regra dos browsers).
import { reactive, watch } from 'vue'

// Alexandre Bateiras, "Canções da Lua Nova" (CC BY-NC-ND 3.0), convertidas para AAC 64 kbps
export const TRACKS = [
  { file: 'bateiras-01.m4a', title: 'Porto Largo' },
  { file: 'bateiras-02.m4a', title: 'Canção de Alvito' },
  { file: 'bateiras-04.m4a', title: 'Dança das Estevas' },
  { file: 'bateiras-05.m4a', title: 'Bolorina' },
  { file: 'bateiras-07.m4a', title: 'Canção da Ribeira' },
  { file: 'bateiras-08.m4a', title: 'Variações sobre um tema melancólico' },
  { file: 'bateiras-09.m4a', title: 'Tributo' },
  { file: 'bateiras-10.m4a', title: 'O Regresso' },
  { file: 'bateiras-11.m4a', title: 'Valsa em Fá# menor' },
]

const PREFS_KEY = 'damas-telefonia-musica'
const saved = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}')

export const music = reactive({
  playing: false,
  index: saved.index ?? Math.floor(Math.random() * TRACKS.length),
  volume: saved.volume ?? 0.5,
  muted: saved.muted ?? false,
  // Num jogo nosso a música fica mais baixa, para se ouvirem os lances
  ducked: false,
})

watch(
  () => ({ index: music.index, volume: music.volume, muted: music.muted }),
  (prefs) => localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)),
)

let audio = null
const src = (i) => `/audio/musica/${TRACKS[i].file}`
const level = () => (music.muted ? 0 : music.volume * (music.ducked ? 0.5 : 1))

function player() {
  if (!audio) {
    audio = new Audio()
    audio.preload = 'none'
    audio.addEventListener('ended', nextTrack)
  }
  return audio
}

export function currentTrack() {
  return TRACKS[music.index]
}

export function playMusic() {
  const a = player()
  if (!a.src.endsWith(src(music.index))) a.src = src(music.index)
  a.volume = level()
  a.play()
    .then(() => (music.playing = true))
    .catch(() => (music.playing = false))
}

export function pauseMusic() {
  audio?.pause()
  music.playing = false
}

export function nextTrack() {
  music.index = (music.index + 1) % TRACKS.length
  if (audio) audio.src = src(music.index)
  if (music.playing) playMusic()
}

watch(
  () => [music.volume, music.muted, music.ducked],
  () => {
    if (audio) audio.volume = level()
  },
)
