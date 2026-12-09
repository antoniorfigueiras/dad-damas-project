// Os ambientes da Telefonia. Os ficheiros estão em public/audio/ambiente, todos com o
// mesmo volume (-26 LUFS); aqui acerta-se o nível de cada som em relação ao fundo (1 = igual).
// every: segundos entre duas vezes (ao acaso entre os dois); gain: volume ao acaso; pan: quão
// para os lados pode soar (0 = ao centro, 1 = todo de um lado).
const PARDAIS = ['pardais-1.m4a', 'pardais-2.m4a', 'pardais-3.m4a', 'pardais-4.m4a']
const POMBOS = ['pombos-1.m4a', 'pombos-2.m4a', 'pombos-3.m4a']
const GAIVOTAS = ['gaivotas-1.m4a', 'gaivotas-2.m4a', 'gaivota-3.m4a']

const CAMPAINHA = ['eletrico-1.m4a', 'eletrico-2.m4a']
// Raros: passam de vez em quando, como na vida real
const AMOLADOR = { files: ['amolador.m4a'], every: [240, 540], gain: [0.25, 0.45], pan: 0.9 }
const FAMILY_FROST = { files: ['family-frost.m4a'], every: [300, 720], gain: [0.15, 0.3], pan: 0.9 }

export const SCENES = {
  jardim: {
    label: 'Jardim',
    bed: 'jardim-fundo.m4a',
    tone: 9000,
    space: 0.12,
    roomSeconds: 1,
    events: [
      { files: PARDAIS, every: [15, 40], gain: [0.3, 0.6], pan: 0.8 },
      { files: POMBOS, every: [30, 70], gain: [0.3, 0.5], pan: 0.7 },
      { files: GAIVOTAS, every: [60, 150], gain: [0.12, 0.25], pan: 0.9 },
      FAMILY_FROST,
      AMOLADOR,
    ],
  },
  cafe: {
    label: 'Café',
    bed: 'cafe-fundo.m4a',
    tone: 10000,
    space: 0.2,
    roomSeconds: 1.4,
    events: [
      {
        files: ['chavena-1.m4a', 'chavena-2.m4a', 'chavena-3.m4a'],
        every: [8, 22],
        gain: [0.3, 0.7],
        pan: 0.7,
      },
      { files: ['colher-1.m4a', 'colher-2.m4a'], every: [25, 60], gain: [0.25, 0.45], pan: 0.6 },
      { files: ['maquina-cafe.m4a'], every: [60, 150], gain: [0.2, 0.35], pan: 0.4 },
      // Um rádio ao longe com o relato do golo do Éder (Euro 2016)
      { files: ['relato-eder.m4a'], every: [420, 900], gain: [0.15, 0.25], pan: 0.6 },
    ],
  },
  rua: {
    label: 'Rua',
    bed: 'rua-fundo.m4a',
    tone: 8500,
    space: 0.15,
    roomSeconds: 1.2,
    events: [
      { files: CAMPAINHA, every: [50, 120], gain: [0.2, 0.4], pan: 0.8 },
      { files: GAIVOTAS, every: [40, 100], gain: [0.15, 0.3], pan: 0.9 },
      { files: POMBOS, every: [40, 100], gain: [0.2, 0.4], pan: 0.8 },
      { files: ['sino.m4a'], every: [200, 400], gain: [0.15, 0.25], pan: 0.5 },
      AMOLADOR,
      FAMILY_FROST,
    ],
  },
  eletrico: {
    label: 'Elétrico',
    bed: 'eletrico-fundo.m4a',
    tone: 9000,
    space: 0.08,
    roomSeconds: 0.8,
    events: [
      { files: CAMPAINHA, every: [30, 80], gain: [0.3, 0.5], pan: 0.5 },
      { files: GAIVOTAS, every: [90, 200], gain: [0.1, 0.2], pan: 0.9 },
    ],
  },
  miradouro: {
    label: 'Miradouro',
    bed: 'miradouro-fundo.m4a',
    tone: 9000,
    space: 0.15,
    roomSeconds: 1.4,
    events: [
      { files: GAIVOTAS, every: [25, 70], gain: [0.2, 0.4], pan: 0.9 },
      { files: CAMPAINHA, every: [90, 200], gain: [0.12, 0.25], pan: 0.8 },
      { files: ['sino.m4a'], every: [150, 300], gain: [0.15, 0.25], pan: 0.5 },
      { files: POMBOS, every: [45, 110], gain: [0.2, 0.35], pan: 0.8 },
      AMOLADOR,
    ],
  },
}

// Os créditos aparecem no fim do painel da Telefonia
const CC0 = 'CC0'
const YOUTUBE = 'YouTube'
const fs = (path) => `https://freesound.org/people/${path}/`
const yt = (id) => `https://www.youtube.com/watch?v=${id}`
export const AMBIENCE_CREDITS = [
  {
    title: 'Quiet Moments at Jardim da Estrela',
    author: 'Erkan Demiriz',
    url: yt('4Nb7YwqNqNs'),
    licence: YOUTUBE,
  },
  {
    title: 'Ambience: Portuguese Cafe 1',
    author: 'Sheyvan',
    url: fs('Sheyvan/sounds/520497'),
    licence: CC0,
  },
  {
    title: 'At_the_cafe_in_Lisbon',
    author: 'martats',
    url: fs('martats/sounds/156980'),
    licence: CC0,
  },
  { title: 'in_cafe_3', author: 'martats', url: fs('martats/sounds/156982'), licence: CC0 },
  { title: 'in_cafe_4', author: 'martats', url: fs('martats/sounds/156983'), licence: CC0 },
  {
    title: 'Lisbon Street Sounds for 3 Hours',
    author: 'WalkYou',
    url: yt('bu2rZk610LU'),
    licence: YOUTUBE,
  },
  {
    title: 'The REAL Sounds of Lisbon: Tram 28 Full Route',
    author: 'Portugal Up Close',
    url: yt('xlh9h7UYctQ'),
    licence: YOUTUBE,
  },
  {
    title: 'Quiet Morning in Alfama',
    author: 'EarthBeat Soundscapes',
    url: yt('0r7gwD2To1Y'),
    licence: YOUTUBE,
  },
  {
    title: 'Flauta de Amolador - Lisboa',
    author: 'hcv242',
    url: fs('hcv242/sounds/581728'),
    licence: CC0,
  },
  {
    title: 'Golo Éder - Relato Antena1 | Portugal 1-0 França',
    author: 'Paulinho_26 (Antena 1)',
    url: yt('TH0tiUfyNDw'),
    licence: YOUTUBE,
  },
  {
    title: 'Quem se recorda deste som? (Family Frost)',
    author: 'Torres Vedras Antiga',
    url: yt('PLbixakxH40'),
    licence: YOUTUBE,
  },
  { title: 'Sparrows in Liege', author: 'kooii', url: fs('kooii/sounds/737994'), licence: CC0 },
  {
    title: 'Sparrows in shrubs',
    author: 'bunting',
    url: fs('bunting/sounds/451301'),
    licence: CC0,
  },
  {
    title: 'Pidgeons cooing city park',
    author: 'pawsound',
    url: fs('pawsound/sounds/154865'),
    licence: CC0,
  },
  {
    title: 'Pigeon walking and cooing',
    author: '5ro4',
    url: fs('5ro4/sounds/701282'),
    licence: CC0,
  },
  {
    title: 'Seagulls short',
    author: 'Lydmakeren',
    url: fs('Lydmakeren/sounds/510917'),
    licence: CC0,
  },
  {
    title: 'Seagull 2 fx',
    author: 'Snapper4298',
    url: fs('Snapper4298/sounds/166710'),
    licence: CC0,
  },
  { title: 'Seagull single call', author: 'steaq', url: fs('steaq/sounds/263786'), licence: CC0 },
  { title: 'Church bell, distant', author: 'TRP', url: fs('TRP/sounds/717443'), licence: CC0 },
  {
    title: 'Cup and Saucer 2',
    author: 'bowlingballout',
    url: fs('bowlingballout/sounds/568758'),
    licence: CC0,
  },
  {
    title: 'Tea cup set down 2',
    author: 'TheHiraHira',
    url: fs('TheHiraHira/sounds/460241'),
    licence: CC0,
  },
  { title: 'TeaCup44', author: 'ahill86', url: fs('ahill86/sounds/206171'), licence: CC0 },
  { title: 'Stirring coffee', author: 'keweldog', url: fs('keweldog/sounds/181716'), licence: CC0 },
  {
    title: 'Tea stir',
    author: 'sidequesting',
    url: fs('sidequesting/sounds/494083'),
    licence: CC0,
  },
  {
    title: 'Espresso Machine (Automatic)',
    author: 'BageBoy',
    url: fs('BageBoy/sounds/402845'),
    licence: CC0,
  },
  { title: 'Tram bell', author: 'AmazingRolo', url: fs('AmazingRolo/sounds/448366'), licence: CC0 },
  {
    title: '11-3 Tram bell',
    author: '16HPanskaWillheimova_Sara',
    url: fs('16HPanskaWillheimova_Sara/sounds/497561'),
    licence: CC0,
  },
]
