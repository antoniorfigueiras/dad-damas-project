// Telefonia: guitarra portuguesa a tocar enquanto se navega. Um só leitor para a app toda,
// por isso a música não pára ao mudar de página. Só começa depois de um clique (regra dos browsers).
import { reactive, ref, watch } from 'vue'

// Faixas de guitarra portuguesa instrumental, em AAC a 64 kbps
export const TRACKS = [
  'Porto Largo',
  'Canção de Alvito',
  'Dança das Estevas',
  'Bolorina',
  'Canção da Ribeira',
  'Variações Sobre um Tema Melancólico',
  'Tributo',
  'O Regresso',
  'Valsa em Fá# Menor',
].map((title, i) => ({ file: `faixa-0${i + 1}.m4a`, title }))

// Músicas compradas na loja: juntam-se às faixas, depois delas
const bought = ref([])
const playlist = () => [...TRACKS, ...bought.value]

export function setBoughtSongs(songs) {
  bought.value = songs.map((s) => ({ file: s.file, title: s.name, bought: true }))
  if (music.index >= playlist().length) music.index = 0
}

const PREFS_KEY = 'damas-telefonia-musica'
const saved = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}')

export const music = reactive({
  playing: false,
  // As compradas só se conhecem depois de entrar: ao abrir começa numa das faixas
  index: saved.index < TRACKS.length ? saved.index : Math.floor(Math.random() * TRACKS.length),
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
const src = (i) => `/audio/musica/${playlist()[i].file}`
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
  return playlist()[music.index] ?? TRACKS[0]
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

// A seguinte é ao acaso, fora das que tocaram há pouco (metade da lista)
const recent = []
function randomIndex() {
  const n = playlist().length
  recent.push(music.index)
  while (recent.length > Math.floor(n / 2)) recent.shift()
  const free = [...Array(n).keys()].filter((i) => !recent.includes(i))
  return free.length ? free[Math.floor(Math.random() * free.length)] : music.index
}

export function nextTrack() {
  music.index = randomIndex()
  if (audio) audio.src = src(music.index)
  if (music.playing) playMusic()
}

watch(
  () => [music.volume, music.muted, music.ducked],
  () => {
    if (audio) audio.volume = level()
  },
)
