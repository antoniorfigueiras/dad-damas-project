// Loja: nomes e desenhos dos tabuleiros e das peças, e as músicas.
// Os preços e o que cada jogador tem vêm da API (GET /shop).

export const TIERS = ['Grátis', 'Básico', 'Intermédio', 'Premium']

const S = 44 // casa
const B = S * 8 // tabuleiro
export const FRAME = 12 // moldura
const W = B + FRAME * 2

// Números ao acaso, mas sempre os mesmos (os padrões não mudam de cada vez que se desenham)
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const f = (n) => +n.toFixed(2)
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)

// ---------- Materiais dos tabuleiros ----------
// Textura feita com ruído: uma base entre duas cores (c0 a c1) e manchas por cima
function tex(id, opts) {
  const { size = B, type = 'fractalNoise', freq, oct = 3, seed = 1, table, c0, c1 } = opts
  const { rot = 0, layers = [], extra = '' } = opts
  const [r0, g0, b0] = rgb(c0)
  const [r1, g1, b1] = rgb(c1)
  let fl = `<filter id="${id}-x" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
    <feTurbulence type="${type}" baseFrequency="${freq}" numOctaves="${oct}" seed="${seed}" stitchTiles="stitch"/>
    <feComponentTransfer><feFuncR type="table" tableValues="${table ?? '0 .15 .5 .85 1'}"/></feComponentTransfer>
    <feColorMatrix type="matrix" values="${f(r1 - r0)} 0 0 0 ${f(r0)} ${f(g1 - g0)} 0 0 0 ${f(g0)} ${f(b1 - b0)} 0 0 0 ${f(b0)} 0 0 0 0 1" result="base"/>`
  layers.forEach((l, i) => {
    const [r, g, b] = rgb(l.color)
    fl += `<feTurbulence type="fractalNoise" baseFrequency="${l.freq}" numOctaves="${l.oct ?? 2}" seed="${l.seed ?? i + 7}" stitchTiles="stitch"/>
      <feColorMatrix type="matrix" values="0 0 0 0 ${f(r)} 0 0 0 0 ${f(g)} 0 0 0 0 ${f(b)} 1 0 0 0 0"/>
      <feComponentTransfer><feFuncA type="table" tableValues="${l.table}"/></feComponentTransfer>
      <feComposite in2="${i ? `l${i - 1}` : 'base'}" operator="over" result="l${i}"/>`
  })
  fl += '</filter>'
  const tr = rot ? ` transform="rotate(${rot} ${size / 2} ${size / 2})"` : ''
  return `${fl}<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><rect width="${size}" height="${size}" filter="url(#${id}-x)"${tr}/>${extra}</pattern>`
}

// Grãos apertados de vários tons (cortiça aglomerada, pintas do granito).
// Os que passam da borda repetem-se do outro lado, para o padrão não ter costuras
function grains(id, base, colors, rnd, n, size, rmin, rmax) {
  let s = `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><rect width="${size}" height="${size}" fill="${base}"/>`
  for (let i = 0; i < n; i++) {
    const r = rmin + rnd() * (rmax - rmin)
    const ry = r * (0.55 + rnd() * 0.45)
    const x = rnd() * size
    const y = rnd() * size
    const c = colors[Math.floor(rnd() * colors.length)]
    const a = Math.floor(rnd() * 180)
    const xs = [x, ...(x < r ? [x + size] : x > size - r ? [x - size] : [])]
    const ys = [y, ...(y < r ? [y + size] : y > size - r ? [y - size] : [])]
    for (const px of xs) {
      for (const py of ys) {
        s += `<ellipse cx="${f(px)}" cy="${f(py)}" rx="${f(r)}" ry="${f(ry)}" fill="${c}" transform="rotate(${a} ${f(px)} ${f(py)})"/>`
      }
    }
  }
  return s + '</pattern>'
}

// Pedras da calçada: grelha torta, cada pedra com luz e sombra
function stones(id, colors, gap, rnd, n = 10) {
  const T = S * 2
  const step = T / n
  const jit = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => [(rnd() - 0.5) * step * 0.3, (rnd() - 0.5) * step * 0.3]),
  )
  const P = (i, j) => [i * step + jit[i % n][j % n][0], j * step + jit[i % n][j % n][1]]
  let s = `<pattern id="${id}" width="${T}" height="${T}" patternUnits="userSpaceOnUse"><rect width="${T}" height="${T}" fill="${gap}"/>`
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]
      const cx = q.reduce((a, p) => a + p[0], 0) / 4
      const cy = q.reduce((a, p) => a + p[1], 0) / 4
      const c = colors[Math.floor(rnd() * colors.length)]
      // As da última fila e coluna passam a borda: repetem-se do outro lado
      const shifts = [[0, 0]]
      if (i === n - 1) shifts.push([-T, 0])
      if (j === n - 1) shifts.push([0, -T])
      if (i === n - 1 && j === n - 1) shifts.push([-T, -T])
      for (const [dx, dy] of shifts) {
        const pts = q
          .map(([x, y]) => `${f(cx + (x - cx) * 0.84 + dx)},${f(cy + (y - cy) * 0.84 + dy)}`)
          .join(' ')
        s += `<polygon points="${pts}" fill="${c}" stroke="${c}" stroke-width="1.2" stroke-linejoin="round"/><polygon points="${pts}" fill="url(#${id}-sh)" stroke="url(#${id}-sh)" stroke-width="1.2" stroke-linejoin="round"/>`
      }
    }
  }
  return (
    s +
    `</pattern><linearGradient id="${id}-sh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></linearGradient>`
  )
}

// Veio da madeira: anéis escuros com espaços desiguais
const RINGS = [3, 7, 10, 16, 19, 25, 31, 34, 40, 45]
const LATE = [2, 8, 15, 24, 30, 39, 44]
const WOOD = {
  oct: 3,
  table: Array.from({ length: 48 }, (_, i) =>
    f(RINGS.includes(i) ? 0.15 : LATE.includes(i) ? 0.55 : 0.85 + 0.15 * Math.sin(i)),
  ).join(' '),
}
// Moldura de madeira: veio na horizontal (cima e baixo) e na vertical (lados)
const woodFrame = (c0, c1) =>
  tex('P-f', { ...WOOD, size: W, freq: '0.002 0.04', seed: 2, c0, c1 }) +
  tex('P-fv', { ...WOOD, size: W, freq: '0.002 0.04', seed: 3, rot: 90, c0, c1 })

// Os ids dos padrões começam por "P-"; cada desenho troca-os por um prefixo só seu
export const BOARDS = [
  {
    id: 'madeira',
    name: 'Madeira',
    tier: 0,
    cover: '#7b4a28',
    text: 'O de sempre: madeira clara e escura, com o veio à vista e envernizada.',
    defs: () =>
      tex('P-l', {
        ...WOOD,
        freq: '0.0018 0.022',
        seed: 4,
        c0: '#cfa46c',
        c1: '#efd3a2',
        layers: [{ freq: '0.03 0.9', color: '#8a5a2b', table: '0 0 0 .25 .45' }],
      }) +
      tex('P-d', {
        ...WOOD,
        freq: '0.0018 0.022',
        seed: 9,
        rot: 90,
        c0: '#5b2f15',
        c1: '#8b5530',
        layers: [{ freq: '0.03 0.9', color: '#2a1206', table: '0 0 0 .3 .5' }],
      }) +
      woodFrame('#3a1d0c', '#5f3518'),
    frame: 'url(#P-f)',
    frameV: 'url(#P-fv)',
    light: 'url(#P-l)',
    dark: 'url(#P-d)',
    cellLine: 'rgba(40,18,4,.35)',
    gloss: 0.16,
    num: 'rgba(236,211,166,.6)',
  },
  {
    id: 'cortica',
    name: 'Cortiça',
    tier: 1,
    cover: '#8a5a36',
    text: 'Cortiça aglomerada, natural e tostada, numa moldura de madeira.',
    defs: (rnd) =>
      grains(
        'P-l',
        '#c99a62',
        ['#d2a46c', '#c4945b', '#d9ae78', '#bd8b52', '#cfa068', '#a87a45'],
        rnd,
        420,
        40,
        0.5,
        1.5,
      ) +
      grains(
        'P-d',
        '#6e4728',
        ['#77502f', '#664024', '#7f5735', '#5c3a20', '#6a4429'],
        rnd,
        420,
        40,
        0.5,
        1.5,
      ) +
      woodFrame('#3a1d0c', '#5f3518'),
    frame: 'url(#P-f)',
    frameV: 'url(#P-fv)',
    light: 'url(#P-l)',
    dark: 'url(#P-d)',
    cellLine: 'rgba(30,15,5,.3)',
    num: 'rgba(240,215,180,.7)',
  },
  {
    id: 'tasca',
    name: 'Tasca',
    tier: 1,
    cover: '#c23b30',
    text: 'A toalha aos quadrados vermelhos e brancos, numa mesa de madeira.',
    defs: () =>
      `<pattern id="P-l" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#f7f3ec"/><rect width="3" height="1" fill="#d9cfc0" opacity=".5"/><rect width="1" height="3" fill="#fff"/><rect x="1" y="1" width="1" height="1" fill="#e6ddd0" opacity=".6"/></pattern>
       <pattern id="P-d" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#bf2f26"/><rect width="3" height="1" fill="#8e1d16" opacity=".6"/><rect width="1" height="3" fill="#d8483d" opacity=".7"/><rect x="1" y="1" width="1" height="1" fill="#a3241c" opacity=".6"/></pattern>
       <filter id="P-wr" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="2" seed="5"/><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -.22 0 0 0 .13"/></filter>` +
      woodFrame('#5a3418', '#86552d'),
    frame: 'url(#P-f)',
    frameV: 'url(#P-fv)',
    light: 'url(#P-l)',
    dark: 'url(#P-d)',
    // Pano um pouco ondulado
    overlay: `<rect width="${B}" height="${B}" filter="url(#P-wr)"/>`,
    num: 'rgba(255,238,232,.75)',
  },
  {
    id: 'jardim',
    name: 'Mesa de jardim',
    tier: 2,
    cover: '#6e6a64',
    text: 'Granito com as casas gravadas na pedra, como as mesas dos jardins.',
    defs: (rnd) => {
      const granite = (id, c0, c1, dots, size = B) =>
        grains(`${id}g`, 'transparent', dots, rnd, 300, 40, 0.35, 1.3) +
        tex(id, {
          size,
          freq: '0.05',
          seed: id.length * 3,
          c0,
          c1,
          extra: `<rect width="${size}" height="${size}" fill="url(#${id}g)"/>`,
        })
      return (
        granite('P-l', '#b3aea4', '#cfcac0', [
          '#2a2724',
          '#f7f4ee',
          '#8c8378',
          '#6d665e',
          '#ffffff',
          '#a39587',
        ]) +
        granite('P-d', '#625e58', '#7a756e', [
          '#1c1a18',
          '#a9a49b',
          '#3b3734',
          '#8c7e70',
          '#d2cdc4',
        ]) +
        granite('P-f', '#97928a', '#b2ada4', ['#2a2724', '#e9e5dd', '#6d665e', '#8c8378'], W)
      )
    },
    frame: 'url(#P-f)',
    light: 'url(#P-l)',
    dark: 'url(#P-d)',
    engraved: true,
    num: 'rgba(250,248,242,.95)',
  },
  {
    id: 'relvado',
    name: 'Relvado',
    tier: 2,
    cover: '#2c5e2a',
    text: 'Relva cortada às riscas e as linhas do campo pintadas a giz.',
    defs: () =>
      tex('P-l', {
        freq: '0.25 0.03',
        seed: 3,
        c0: '#6fae4b',
        c1: '#93cc68',
        layers: [
          { freq: '0.9 0.12', color: '#3f7d2e', table: '0 0 0 0 .4 .9' },
          { freq: '0.9 0.12', seed: 19, color: '#b8e08e', table: '0 0 0 0 0 .5 .8' },
        ],
      }) +
      tex('P-d', {
        freq: '0.25 0.03',
        seed: 8,
        c0: '#2f6a2a',
        c1: '#4b8b3c',
        layers: [
          { freq: '0.9 0.12', color: '#1e4a1b', table: '0 0 0 0 .4 .9' },
          { freq: '0.9 0.12', seed: 23, color: '#79b05a', table: '0 0 0 0 0 .5 .8' },
        ],
      }),
    frame: '#24511f',
    frameLine: 'rgba(250,250,240,.85)',
    light: 'url(#P-l)',
    dark: 'url(#P-d)',
    overlay: `<g fill="none" stroke="#fbfbf3" stroke-opacity=".75" stroke-width="2.2" stroke-dasharray="9 .6 5 .8"><line x1="0" y1="${B / 2}" x2="${B}" y2="${B / 2}"/><circle cx="${B / 2}" cy="${B / 2}" r="${S * 1.1}"/>
      <rect x="${B / 2 - S * 1.6}" y="0" width="${S * 3.2}" height="${S * 1.2}"/><rect x="${B / 2 - S * 1.6}" y="${B - S * 1.2}" width="${S * 3.2}" height="${S * 1.2}"/></g><circle cx="${B / 2}" cy="${B / 2}" r="2.5" fill="#fff" opacity=".8"/>`,
    num: 'rgba(240,250,235,.7)',
  },
  {
    id: 'azulejo',
    name: 'Azulejo',
    tier: 3,
    cover: '#1f4f8f',
    text: 'Azulejos pintados à mão: brancos com flores azuis e azuis com estrelas.',
    defs: () => {
      const ink = '#1d3f8f'
      const h = S / 2
      // Azulejo branco: quartos de flor nos cantos (juntam-se em flores inteiras) e um botão ao meio
      const quarter = (cx, cy, a) => {
        let p = ''
        for (let k = 0; k < 3; k++) {
          const ang = ((a + k * 45) * Math.PI) / 180
          const x = f(cx + Math.cos(ang) * 8)
          const y = f(cy + Math.sin(ang) * 8)
          p += `<ellipse cx="${x}" cy="${y}" rx="6" ry="2.8" transform="rotate(${a + k * 45} ${x} ${y})"/>`
        }
        return p
      }
      const light = `<g fill="${ink}" filter="url(#P-wob)">${quarter(0, 0, 0)}${quarter(S, 0, 90)}${quarter(S, S, 180)}${quarter(0, S, 270)}
        <circle cx="0" cy="0" r="3.2"/><circle cx="${S}" cy="0" r="3.2"/><circle cx="0" cy="${S}" r="3.2"/><circle cx="${S}" cy="${S}" r="3.2"/>
        <path d="M${h} ${h - 7} Q${h + 2} ${h - 2} ${h + 7} ${h} Q${h + 2} ${h + 2} ${h} ${h + 7} Q${h - 2} ${h + 2} ${h - 7} ${h} Q${h - 2} ${h - 2} ${h} ${h - 7}Z" opacity=".85"/></g>
        <circle cx="${h}" cy="${h}" r="1.8" fill="#e2a72e" filter="url(#P-wob)"/>`
      // Azulejo azul: estrela de oito pontas em branco, pintado à volta
      const star = Array.from({ length: 16 }, (_, i) => {
        const rr = i % 2 ? 7 : 15
        const a = (i / 16) * Math.PI * 2 - Math.PI / 2
        return `${f(h + rr * Math.cos(a))},${f(h + rr * Math.sin(a))}`
      }).join(' ')
      const dark = `<g filter="url(#P-wob)"><rect x="1.5" y="1.5" width="${S - 3}" height="${S - 3}" fill="url(#P-ink)"/>
        <polygon points="${star}" fill="#f6f4ee"/><circle cx="${h}" cy="${h}" r="4.2" fill="${ink}" opacity=".85"/><circle cx="${h}" cy="${h}" r="1.6" fill="#e2a72e"/>
        <path d="M3 3 L10 3 M3 3 L3 10 M${S - 3} 3 L${S - 10} 3 M${S - 3} 3 L${S - 3} 10 M3 ${S - 3} L10 ${S - 3} M3 ${S - 3} L3 ${S - 10} M${S - 3} ${S - 3} L${S - 10} ${S - 3} M${S - 3} ${S - 3} L${S - 3} ${S - 10}" stroke="#f6f4ee" stroke-width="1.2" opacity=".7"/></g>`
      const glaze = `<rect width="${S}" height="${S}" fill="url(#P-glz)"/>`
      return `<filter id="P-wob" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".18" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="1.6"/></filter>
        <radialGradient id="P-glz" cx=".3" cy=".25" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".07"/></radialGradient>
        ${tex('P-ink', { size: S, freq: '0.12', seed: 2, c0: '#163476', c1: '#2f55aa' })}
        <pattern id="P-l" width="${S}" height="${S}" patternUnits="userSpaceOnUse"><rect width="${S}" height="${S}" fill="#f6f4ee"/>${light}${glaze}</pattern>
        <pattern id="P-d" width="${S}" height="${S}" patternUnits="userSpaceOnUse"><rect width="${S}" height="${S}" fill="#f6f4ee"/>${dark}${glaze}</pattern>`
    },
    frame: '#1d3f8f',
    frameLine: '#f6f4ee',
    light: 'url(#P-l)',
    dark: 'url(#P-d)',
    cellLine: '#cfcabd',
    gloss: 0.1,
    num: 'rgba(247,244,236,.85)',
  },
  {
    id: 'calcada',
    name: 'Calçada portuguesa',
    tier: 3,
    cover: '#3d3b38',
    text: 'Calçada de calcário branco e basalto, pedra a pedra, como nos passeios.',
    defs: (rnd) =>
      stones('P-l', ['#ece6d8', '#e4ddcc', '#f2eee4', '#ddd4c0', '#e8e1d0'], '#b3a993', rnd) +
      stones('P-d', ['#3e3c39', '#474441', '#363431', '#4f4c47'], '#22211f', rnd) +
      tex('P-f', {
        size: W,
        freq: '0.3',
        seed: 5,
        c0: '#9b9486',
        c1: '#c4bdae',
        layers: [{ freq: '0.6', color: '#5d574d', table: '0 0 0 0 0 0 .4 .8' }],
      }),
    frame: 'url(#P-f)',
    light: 'url(#P-l)',
    dark: 'url(#P-d)',
    num: 'rgba(239,234,223,.75)',
  },
  {
    id: 'marmore',
    name: 'Mármore de Estremoz',
    tier: 3,
    cover: '#a47f33',
    text: 'Mármore rosa de Estremoz e mármore cinzento, polidos, numa moldura de latão.',
    defs: () =>
      tex('P-l', {
        type: 'turbulence',
        freq: '0.006 0.012',
        oct: 5,
        seed: 12,
        table: '0 .3 .7 .92 1 1 1 1 1 1',
        c0: '#946256',
        c1: '#f6eee7',
        layers: [{ freq: '0.015', oct: 3, color: '#ecd0c4', table: '0 0 .35 .6 .35 0' }],
      }) +
      tex('P-d', {
        type: 'turbulence',
        freq: '0.006 0.012',
        oct: 5,
        seed: 17,
        table: '1 .75 .35 .1 0 0 0 0 0 0',
        c0: '#454948',
        c1: '#e4e2da',
        layers: [{ freq: '0.015', oct: 3, color: '#383b3a', table: '0 .3 .55 .3 0' }],
      }) +
      `<linearGradient id="P-f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6c877"/><stop offset=".25" stop-color="#a57b2c"/><stop offset=".5" stop-color="#dcbb66"/><stop offset=".75" stop-color="#94691f"/><stop offset="1" stop-color="#d4b15c"/></linearGradient>`,
    frame: 'url(#P-f)',
    light: 'url(#P-l)',
    dark: 'url(#P-d)',
    gloss: 0.18,
    num: 'rgba(243,235,228,.7)',
  },
]

// ---------- Peças ----------
// Cada desenho recebe o centro (x, y), o raio, se é branca e se é dama.
// As peças têm espessura: o lado vê-se por baixo da face e a sombra cai no tabuleiro
let uid = 0
const nextId = (p) => `${p}${++uid}`

const CROWN = (x, y, s, fill) =>
  `<path transform="translate(${f(x - s / 2)} ${f(y - s / 2)}) scale(${f(s / 24)})" d="M3 18 L2 7 L7.5 11 L12 4 L16.5 11 L22 7 L21 18 Z M3 20 H21" fill="${fill}" stroke="${fill}" stroke-width="1.2" stroke-linejoin="round"/>`
// Coroa em relevo: sombra por baixo e luz por cima
const EMBOSS = (x, y, s, fill, dark = 'rgba(0,0,0,.45)', light = 'rgba(255,255,255,.55)') =>
  CROWN(x + s * 0.03, y + s * 0.04, s, dark) +
  CROWN(x - s * 0.02, y - s * 0.03, s, light) +
  CROWN(x, y, s, fill)

// Sombra no tabuleiro
const shadow = (x, y, rx, ry = rx) =>
  `<ellipse cx="${f(x + rx * 0.1)}" cy="${f(y + ry * 0.16)}" rx="${f(rx * 1.05)}" ry="${f(ry)}" fill="#000" opacity=".18"/><ellipse cx="${f(x + rx * 0.05)}" cy="${f(y + ry * 0.08)}" rx="${f(rx * 1.01)}" ry="${f(ry * 0.99)}" fill="#000" opacity=".25"/>`

// Lado da peça (a espessura t), com ou sem serrilha
function side(x, y, r, t, c0, c1, ridges = 0, ridgeCol = '#000', ridgeOp = 0.5) {
  const g = nextId('sd')
  const cl = nextId('cl')
  const body = `<circle cx="${x}" cy="${f(y + t)}" r="${r}"/><rect x="${f(x - r)}" y="${y}" width="${f(2 * r)}" height="${f(t)}"/>`
  let rid = ''
  let pat = ''
  if (ridges) {
    const p = nextId('rg')
    const sp = f((2 * r) / ridges)
    pat = `<pattern id="${p}" x="${f(x - r)}" width="${sp}" height="${f(r + t)}" patternUnits="userSpaceOnUse"><rect width="${f(sp * 0.45)}" height="${f(r + t)}" fill="${ridgeCol}" opacity="${ridgeOp}"/></pattern>`
    rid = `<g fill="url(#${p})">${body}</g>`
  }
  return `<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c1}"/><stop offset=".3" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/></linearGradient>
    <clipPath id="${cl}"><rect x="${f(x - r - 1)}" y="${y}" width="${f(2 * r + 2)}" height="${f(r + t + 1)}"/></clipPath>${pat}</defs>
    <g clip-path="url(#${cl})"><g fill="url(#${g})">${body}</g>${rid}</g>`
}

// Luz da face: claro em cima à esquerda, escuro em baixo à direita
function light(x, y, r, a = 0.3, b = 0.18) {
  const g = nextId('lt')
  return `<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${a}"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${b}"/></linearGradient></defs><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${g})"/>`
}
// Brilho da aresta de cima
const rim = (x, y, r, col = '#fff', op = 0.6) =>
  `<path d="M${f(x - r * 0.93)} ${f(y - r * 0.2)} A${f(r * 0.96)} ${f(r * 0.96)} 0 0 1 ${f(x + r * 0.2)} ${f(y - r * 0.93)}" stroke="${col}" stroke-opacity="${op}" stroke-width="${f(r * 0.06)}" fill="none" stroke-linecap="round"/>`
// Sulco torneado: risca escura e risca clara logo abaixo
const groove = (x, y, r, k, dk, lt) =>
  `<circle cx="${x}" cy="${y}" r="${f(r * k)}" fill="none" stroke="${dk}" stroke-width="${f(r * 0.05)}"/><circle cx="${x}" cy="${f(y + r * 0.045)}" r="${f(r * k)}" fill="none" stroke="${lt}" stroke-width="${f(r * 0.035)}"/>`

// Dama: duas peças empilhadas, como no tabuleiro a sério, e uma coroa na de cima
const stack = (one, x, y, t, crown) =>
  one(x, y + t * 0.55, true) + one(x, y - t * 0.75, false) + (crown ? crown(x, y - t * 0.75) : '')

// Pintas de uma textura (cortiça)
function speck(id, base, dots, rnd, n, size) {
  let s = `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><rect width="${size}" height="${size}" fill="${base}"/>`
  for (let i = 0; i < n; i++) {
    const rx = 0.3 + rnd() * 1.1
    s += `<ellipse cx="${f(rnd() * size)}" cy="${f(rnd() * size)}" rx="${f(rx)}" ry="${f(rx * (0.5 + rnd() * 0.6))}" fill="${dots[i % dots.length]}" opacity="${f(0.4 + rnd() * 0.5)}"/>`
  }
  return s + '</pattern>'
}

export const PIECES = [
  {
    id: 'classicas',
    name: 'Clássicas',
    tier: 0,
    text: 'Torneadas, cor de marfim e pretas, com a borda serrilhada. A dama são duas peças empilhadas.',
    draw: (x, y, r, w, king) => {
      const c = w
        ? {
            a: '#fbf5e6',
            b: '#d9c7a0',
            s0: '#b59d6f',
            s1: '#86704a',
            dk: 'rgba(90,64,24,.38)',
            lt: 'rgba(255,255,255,.85)',
            crown: '#b07a12',
          }
        : {
            a: '#4a4542',
            b: '#131110',
            s0: '#262321',
            s1: '#050505',
            dk: 'rgba(0,0,0,.6)',
            lt: 'rgba(255,255,255,.16)',
            crown: '#e0ac45',
          }
      const t = r * 0.2
      const one = (x, y, sh) => {
        const g = nextId('fc')
        return `${sh ? shadow(x, y + t, r) : ''}${side(x, y, r, t, c.s0, c.s1, 40, c.s1, 0.55)}
          <defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.a}"/><stop offset="1" stop-color="${c.b}"/></linearGradient></defs>
          <circle cx="${x}" cy="${y}" r="${r}" fill="url(#${g})"/>${rim(x, y, r, '#fff', w ? 0.8 : 0.22)}
          ${groove(x, y, r, 0.8, c.dk, c.lt)}${groove(x, y, r, 0.52, c.dk, c.lt)}
          <circle cx="${f(x - r * 0.18)}" cy="${f(y - r * 0.2)}" r="${f(r * 0.3)}" fill="#fff" opacity="${w ? 0.25 : 0.06}"/>`
      }
      return king ? stack(one, x, y, t, (x, y) => EMBOSS(x, y, r * 0.6, c.crown)) : one(x, y, true)
    },
  },
  {
    id: 'cortica',
    name: 'Cortiça',
    tier: 1,
    text: 'Rolhas cortadas: cortiça natural e cortiça preta.',
    draw: (x, y, r, w, king) => {
      const t = r * 0.32
      const id = nextId('pk')
      const rnd = seeded(w ? 11 : 13)
      const pat = w
        ? speck(id, '#ecd3a6', ['#c9a06a', '#d8b582', '#f7e6c4'], rnd, 55, 24)
        : speck(id, '#241710', ['#0f0905', '#3a271a', '#4a3322'], rnd, 70, 24)
      const one = (x, y, sh) =>
        `${sh ? shadow(x, y + t, r) : ''}${side(x, y, r, t, w ? '#d9b783' : '#2a1a10', w ? '#9c764a' : '#0a0604')}
        <circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/>${light(x, y, r, 0.22, 0.25)}
        <circle cx="${x}" cy="${y}" r="${f(r - 0.6)}" fill="none" stroke="${w ? '#7a5128' : '#0d0704'}" stroke-opacity=".45" stroke-width="1.2"/>${rim(x, y, r, '#fff', w ? 0.45 : 0.15)}`
      const crown = (x, y) =>
        EMBOSS(x, y, r * 0.62, w ? '#8a5a2b' : '#b88a55', 'rgba(0,0,0,.5)', 'rgba(255,230,190,.35)')
      return `<defs>${pat}</defs>` + (king ? stack(one, x, y, t, crown) : one(x, y, true))
    },
  },
  {
    id: 'caricas',
    name: 'Caricas',
    tier: 1,
    text: 'Tampas de garrafa, como se jogava em miúdo no café.',
    draw: (x, y, r, w, king) => {
      const n = 21
      const base = w ? '#c8322b' : '#24733a'
      const deep = w ? '#6e1712' : '#0f3d1c'
      const t = r * 0.3
      const one = (x, y, sh) => {
        const g = nextId('cm')
        const g2 = nextId('cp')
        let skirt = ''
        for (let i = 0; i < n * 2; i++) {
          const a = (i / (n * 2)) * Math.PI * 2
          const rr = i % 2 ? r * 0.9 : r
          skirt += `${f(x + rr * Math.cos(a))},${f(y + rr * Math.sin(a))} `
        }
        let flutes = ''
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + Math.PI / n
          flutes += `M${f(x + r * 0.76 * Math.cos(a))} ${f(y + r * 0.76 * Math.sin(a))}L${f(x + r * 0.93 * Math.cos(a))} ${f(y + r * 0.93 * Math.sin(a))}`
        }
        return `${sh ? shadow(x, y + t, r) : ''}${side(x, y, r * 0.97, t, '#d9d9d4', '#6d6d69', n * 2, '#3a3a37', 0.55)}
          <defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f4f0"/><stop offset=".5" stop-color="#a5a5a0"/><stop offset="1" stop-color="#ececE6"/></linearGradient>
          <radialGradient id="${g2}" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="${base}"/><stop offset=".85" stop-color="${base}"/><stop offset="1" stop-color="${deep}"/></radialGradient></defs>
          <polygon points="${skirt}" fill="url(#${g})" stroke="#7a7a75" stroke-width=".6"/><polygon points="${skirt}" fill="${base}" opacity=".85"/>
          <path d="${flutes}" stroke="#000" stroke-opacity=".35" stroke-width="${f(r * 0.09)}" stroke-linecap="round"/>
          <circle cx="${x}" cy="${y}" r="${f(r * 0.76)}" fill="url(#${g2})"/>
          <circle cx="${x}" cy="${y}" r="${f(r * 0.56)}" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="${f(r * 0.07)}"/>
          <circle cx="${x}" cy="${y}" r="${f(r * 0.36)}" fill="#fff" opacity=".9"/><circle cx="${x}" cy="${y}" r="${f(r * 0.2)}" fill="${base}"/>
          ${light(x, y, r * 0.76, 0.35, 0.2)}
          <path d="M${f(x - r * 0.62)} ${f(y - r * 0.05)} A${f(r * 0.62)} ${f(r * 0.62)} 0 0 1 ${f(x + r * 0.05)} ${f(y - r * 0.62)}" stroke="#fff" stroke-opacity=".6" stroke-width="${f(r * 0.08)}" fill="none" stroke-linecap="round"/>`
      }
      const crown = (x, y) =>
        `<circle cx="${x}" cy="${y}" r="${f(r * 0.36)}" fill="#e8b23a"/>` +
        EMBOSS(x, y, r * 0.48, '#fff')
      return king ? stack(one, x, y, t, crown) : one(x, y, true)
    },
  },
  {
    id: 'petiscos',
    name: 'Petiscos',
    tier: 1,
    text: 'Tremoços contra azeitonas, como no balcão da tasca.',
    draw: (x, y, r, w, king) => {
      if (w) {
        // Tremoço: disco achatado, amarelo e ceroso, com a marca do olho de lado
        const t = r * 0.28
        const one = (x, y, sh) => {
          const g = nextId('tr')
          return `${sh ? shadow(x, y + t, r, r * 0.9) : ''}
            <ellipse cx="${x}" cy="${f(y + t)}" rx="${r}" ry="${f(r * 0.9)}" fill="#b2861c"/>
            <defs><radialGradient id="${g}" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="#fbe9a3"/><stop offset=".55" stop-color="#ecc54d"/><stop offset="1" stop-color="#c49421"/></radialGradient></defs>
            <ellipse cx="${x}" cy="${y}" rx="${r}" ry="${f(r * 0.9)}" fill="url(#${g})"/>
            <ellipse cx="${f(x + r * 0.8)}" cy="${f(y + r * 0.05)}" rx="${f(r * 0.1)}" ry="${f(r * 0.24)}" fill="#8a5f12" opacity=".75"/>
            <path d="M${f(x - r * 0.5)} ${f(y + r * 0.45)} Q${x} ${f(y + r * 0.62)} ${f(x + r * 0.5)} ${f(y + r * 0.42)}" stroke="#c4952a" stroke-width="${f(r * 0.05)}" fill="none" opacity=".6"/>
            <ellipse cx="${f(x - r * 0.3)}" cy="${f(y - r * 0.38)}" rx="${f(r * 0.34)}" ry="${f(r * 0.13)}" fill="#fff" opacity=".6" transform="rotate(-25 ${f(x - r * 0.3)} ${f(y - r * 0.38)})"/>`
        }
        const crown = (x, y) =>
          EMBOSS(x, y, r * 0.6, '#8a5a0c', 'rgba(80,50,0,.4)', 'rgba(255,250,220,.6)')
        return king ? stack(one, x, y, t, crown) : one(x, y, true)
      }
      // Azeitona: oval, roxa quase preta, muito brilhante
      const one = (x, y, sh) => {
        const g = nextId('az')
        return `${sh ? shadow(x, y + r * 0.2, r, r * 0.86) : ''}
          <defs><radialGradient id="${g}" cx=".38" cy=".32" r=".85"><stop offset="0" stop-color="#6a5170"/><stop offset=".35" stop-color="#34233a"/><stop offset=".85" stop-color="#140c17"/><stop offset="1" stop-color="#2a1b2e"/></radialGradient></defs>
          <ellipse cx="${x}" cy="${y}" rx="${r}" ry="${f(r * 0.84)}" fill="url(#${g})" transform="rotate(-20 ${x} ${y})"/>
          <circle cx="${f(x + r * 0.84)}" cy="${f(y - r * 0.3)}" r="${f(r * 0.07)}" fill="#0a060b"/>
          <ellipse cx="${f(x - r * 0.35)}" cy="${f(y - r * 0.38)}" rx="${f(r * 0.26)}" ry="${f(r * 0.1)}" fill="#fff" opacity=".85" transform="rotate(-32 ${f(x - r * 0.35)} ${f(y - r * 0.38)})"/>
          <ellipse cx="${f(x + r * 0.35)}" cy="${f(y + r * 0.45)}" rx="${f(r * 0.3)}" ry="${f(r * 0.08)}" fill="#a58bb0" opacity=".3" transform="rotate(-20 ${f(x + r * 0.35)} ${f(y + r * 0.45)})"/>`
      }
      const crown = (x, y) =>
        EMBOSS(x, y + r * 0.05, r * 0.55, '#e0b44a', 'rgba(0,0,0,.5)', 'rgba(255,255,255,.3)')
      return king ? stack(one, x, y, r * 0.4, crown) : one(x, y, true)
    },
  },
  {
    id: 'escudos',
    name: 'Escudos',
    tier: 2,
    text: 'Moedas antigas com o cifrão: prata contra cobre.',
    draw: (x, y, r, w, king) => {
      const m = w
        ? { a: '#fbfbf8', b: '#b9bab5', c: '#8d8e89', d: '#5e5f5b', s0: '#c9cac5', s1: '#6c6d68' }
        : { a: '#f6c08c', b: '#b8743c', c: '#8a4c22', d: '#5a2e12', s0: '#c27d43', s1: '#6b3613' }
      const t = r * 0.14
      const one = (x, y, sh) => {
        const g = nextId('mt')
        let dots = ''
        for (let i = 0; i < 28; i++) {
          const a = (i / 28) * Math.PI * 2
          dots += `<circle cx="${f(x + r * 0.76 * Math.cos(a))}" cy="${f(y + r * 0.76 * Math.sin(a))}" r="${f(r * 0.03)}"/>`
        }
        return `${sh ? shadow(x, y + t, r) : ''}${side(x, y, r, t, m.s0, m.s1, 60, m.d, 0.7)}
          <defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m.a}"/><stop offset=".4" stop-color="${m.b}"/><stop offset=".6" stop-color="${m.a}"/><stop offset="1" stop-color="${m.c}"/></linearGradient></defs>
          <circle cx="${x}" cy="${y}" r="${r}" fill="url(#${g})"/>
          <circle cx="${x}" cy="${y}" r="${f(r * 0.86)}" fill="none" stroke="${m.d}" stroke-opacity=".55" stroke-width="${f(r * 0.05)}"/>
          <circle cx="${x}" cy="${f(y + r * 0.03)}" r="${f(r * 0.86)}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="${f(r * 0.03)}"/>
          <g fill="${m.d}" opacity=".5">${dots}</g>${rim(x, y, r, '#fff', 0.7)}`
      }
      // O cifrão em relevo
      const mark = (x, y) => {
        const txt = (dx, dy, col) =>
          `<text x="${f(x + dx)}" y="${f(y + r * 0.3 + dy)}" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="${f(r * 0.85)}" fill="${col}">$</text>`
        return txt(0.6, 0.7, m.d) + txt(-0.5, -0.5, '#fff') + txt(0, 0, m.b)
      }
      return king
        ? stack(one, x, y, t, (x, y) => EMBOSS(x, y, r * 0.66, m.b, m.d, '#fff'))
        : one(x, y, true) + mark(x, y)
    },
  },
  {
    id: 'bolas',
    name: 'Bolas',
    tier: 2,
    text: 'Bolas de futebol: brancas e pretas. Na dama os gomos são dourados.',
    draw: (x, y, r, w, king) => {
      const clip = nextId('pb')
      const g = nextId('bs')
      const base = w ? '#fbfbf8' : '#1d1d1d'
      const patch = king ? '#d9a12e' : w ? '#1d1d1d' : '#f2f2ee'
      const line = w ? '#a4a4a0' : '#5c5c58'
      const pent = (cx, cy, s, rot) =>
        Array.from({ length: 5 }, (_, i) => {
          const a = rot + (i / 5) * Math.PI * 2
          return `${f(cx + s * Math.cos(a))},${f(cy + s * Math.sin(a))}`
        }).join(' ')
      const rot = -Math.PI / 2
      const s0 = r * 0.3
      let parts = `<polygon points="${pent(x, y, s0, rot)}" fill="${patch}"/>`
      for (let i = 0; i < 5; i++) {
        const a = rot + (i / 5) * Math.PI * 2
        parts += `<line x1="${f(x + s0 * Math.cos(a))}" y1="${f(y + s0 * Math.sin(a))}" x2="${f(x + r * 0.72 * Math.cos(a))}" y2="${f(y + r * 0.72 * Math.sin(a))}" stroke="${line}" stroke-width="${f(r * 0.04)}"/>`
        parts += `<polygon points="${pent(x + r * 1.02 * Math.cos(a), y + r * 1.02 * Math.sin(a), r * 0.34, a + Math.PI)}" fill="${patch}"/>`
      }
      return `<defs><clipPath id="${clip}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>
        <radialGradient id="${g}" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient></defs>
        ${shadow(x, y + r * 0.35, r * 0.95, r * 0.75)}
        <circle cx="${x}" cy="${y}" r="${r}" fill="${base}"/><g clip-path="url(#${clip})">${parts}</g>
        <circle cx="${x}" cy="${y}" r="${r}" fill="url(#${g})"/>
        <ellipse cx="${f(x - r * 0.36)}" cy="${f(y - r * 0.42)}" rx="${f(r * 0.2)}" ry="${f(r * 0.12)}" fill="#fff" opacity=".75" transform="rotate(-35 ${f(x - r * 0.36)} ${f(y - r * 0.42)})"/>`
    },
  },
  {
    id: 'faianca',
    name: 'Faiança',
    tier: 3,
    text: 'Louça portuguesa vidrada: branca e amarela, pintadas a azul.',
    draw: (x, y, r, w, king) => {
      const base = w ? '#fbf9f3' : '#eab531'
      const ink = '#1f448f'
      const t = r * 0.2
      const one = (x, y, sh) => {
        let petals = ''
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2
          const px = f(x + r * 0.32 * Math.cos(a))
          const py = f(y + r * 0.32 * Math.sin(a))
          petals += `<ellipse cx="${px}" cy="${py}" rx="${f(r * 0.17)}" ry="${f(r * 0.075)}" transform="rotate(${f((a * 180) / Math.PI)} ${px} ${py})" fill="${ink}" opacity="${i % 2 ? 0.75 : 0.9}"/>`
        }
        // Pinceladas: dois traços quase por cima um do outro, com tinta desigual
        const brush = (k, wd, op) =>
          `<circle cx="${x}" cy="${y}" r="${f(r * k)}" fill="none" stroke="${ink}" stroke-width="${f(r * wd)}" opacity="${op}"/><circle cx="${f(x + r * 0.015)}" cy="${f(y - r * 0.01)}" r="${f(r * (k - 0.01))}" fill="none" stroke="${ink}" stroke-width="${f(r * wd * 0.6)}" opacity=".35" stroke-dasharray="${f(r * 0.9)} ${f(r * 0.25)}"/>`
        return `${sh ? shadow(x, y + t, r) : ''}${side(x, y, r, t, base, w ? '#c9c3b2' : '#a87810')}
          <circle cx="${x}" cy="${y}" r="${r}" fill="${base}"/>
          ${brush(0.86, 0.09, 0.9)}${brush(0.66, 0.035, 0.75)}
          ${king ? '' : petals + `<circle cx="${x}" cy="${y}" r="${f(r * 0.11)}" fill="${ink}"/>`}
          ${light(x, y, r, 0.15, 0.12)}
          <ellipse cx="${f(x - r * 0.38)}" cy="${f(y - r * 0.45)}" rx="${f(r * 0.28)}" ry="${f(r * 0.11)}" fill="#fff" opacity=".8" transform="rotate(-35 ${f(x - r * 0.38)} ${f(y - r * 0.45)})"/>
          <circle cx="${f(x + r * 0.45)}" cy="${f(y + r * 0.5)}" r="${f(r * 0.05)}" fill="#fff" opacity=".6"/>`
      }
      return king ? stack(one, x, y, t, (x, y) => CROWN(x, y, r * 0.62, ink)) : one(x, y, true)
    },
  },
  {
    id: 'barcelos',
    name: 'Barcelos',
    tier: 3,
    text: 'Madeira pintada como o galo de Barcelos: fundo preto ou branco com pintas de cor.',
    draw: (x, y, r, w, king) => {
      const base = w ? '#f7f1e3' : '#1b1a19'
      const cols = ['#d6332b', '#f2b51d', '#2f8a4a', '#2a63b8']
      const t = r * 0.22
      const one = (x, y, sh) => {
        let dots = ''
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2
          const cx = x + r * 0.64 * Math.cos(a)
          const cy = y + r * 0.64 * Math.sin(a)
          dots += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.12)}" fill="${cols[i % 4]}"/><circle cx="${f(cx - r * 0.03)}" cy="${f(cy - r * 0.03)}" r="${f(r * 0.04)}" fill="#fff" opacity=".45"/>`
        }
        return `${sh ? shadow(x, y + t, r) : ''}${side(x, y, r, t, w ? '#e3dccb' : '#2a2826', w ? '#a59f90' : '#050505')}
          <circle cx="${x}" cy="${y}" r="${r}" fill="${base}"/><circle cx="${x}" cy="${y}" r="${f(r * 0.94)}" fill="none" stroke="#c8281f" stroke-width="${f(r * 0.1)}"/>${dots}
          ${king ? '' : `<path transform="translate(${f(x - r * 0.25)} ${f(y - r * 0.24)}) scale(${f(r / 40)})" d="M10 18 C0 10 2 0 10 6 C18 0 20 10 10 18Z" fill="#d6332b"/>`}
          ${light(x, y, r, w ? 0.3 : 0.16, 0.2)}${rim(x, y, r, '#fff', w ? 0.7 : 0.25)}`
      }
      return king ? stack(one, x, y, t, (x, y) => CROWN(x, y, r * 0.6, '#d6332b')) : one(x, y, true)
    },
  },
]

// ---------- Músicas ----------
export const SONGS = [
  { id: 'casa-portuguesa', name: 'Uma Casa Portuguesa', color: '#c23b30' },
  { id: 'maria-lisboa', name: 'Maria Lisboa', color: '#1f4f8f' },
  { id: 'verdes-anos', name: 'Verdes Anos', color: '#3f7a55' },
  { id: 'lisboa-menina', name: 'Lisboa Menina e Moça', color: '#a47f33' },
  { id: 'cancao-do-mar', name: 'Canção do Mar', color: '#2a63b8' },
  { id: 'gaivota', name: 'Gaivota', color: '#d9a441' },
  { id: 'estranha-forma', name: 'Estranha Forma de Vida', color: '#6b4428' },
  { id: 'povo-que-lavas', name: 'Povo que Lavas no Rio', color: '#2c5e2a' },
].map((song, i) => ({ ...song, file: `loja-0${i + 1}.m4a` }))

export const boardById = (id) => BOARDS.find((b) => b.id === id) ?? BOARDS[0]
export const piecesById = (id) => PIECES.find((p) => p.id === id) ?? PIECES[0]

// ---------- Desenho ----------
// Posição de exemplo, a meio de um jogo (linha de cima = 0)
const SAMPLE = {
  b: [
    [0, 2],
    [0, 6],
    [1, 1],
    [1, 5],
    [1, 7],
    [2, 2],
    [2, 4],
    [3, 3],
  ],
  w: [
    [7, 1],
    [7, 5],
    [6, 2],
    [6, 6],
    [5, 7],
    [5, 1],
    [4, 4],
    [4, 6],
  ],
  kings: { b: [5, 3], w: [2, 6] },
}

let boardUid = 0

// O tabuleiro todo em SVG. Sem peças fica só o fundo (o jogo põe as casas e as peças por cima)
export function boardSvg(boardId, { pieces = null, numbers = !!pieces } = {}) {
  const b = boardById(boardId)
  const pre = `tb${++boardUid}`
  const fix = (s) => s.replaceAll('#P-', `#${pre}-`).replaceAll('id="P-', `id="${pre}-`)
  let cells = ''
  for (let R = 0; R < 8; R++) {
    for (let c = 0; c < 8; c++) {
      const dark = (R + c) % 2 === 0
      cells += `<rect x="${c * S}" y="${R * S}" width="${S}" height="${S}" fill="${dark ? b.dark : b.light}"/>`
    }
  }
  // Juntas entre as casas
  if (b.cellLine) {
    let d = ''
    for (let i = 1; i < 8; i++) d += `M${i * S} 0V${B}M0 ${i * S}H${B}`
    cells += `<path d="${d}" stroke="${b.cellLine}" stroke-width="1"/>`
  }
  // Casas gravadas na pedra: sulco escuro com a aresta clara ao lado
  if (b.engraved) {
    let d = ''
    let d2 = ''
    for (let i = 0; i <= 8; i++) {
      d += `M${i * S} 0V${B}M0 ${i * S}H${B}`
      d2 += `M${i * S + 1.2} 0V${B}M0 ${i * S + 1.2}H${B}`
    }
    cells += `<path d="${d}" stroke="#25221f" stroke-opacity=".7" stroke-width="1.6"/><path d="${d2}" stroke="#fff" stroke-opacity=".3" stroke-width=".8"/>`
  }
  if (numbers) {
    for (let R = 0; R < 8; R++) {
      for (let c = 0; c < 8; c++) {
        if ((R + c) % 2) continue
        const n = (7 - R) * 4 + Math.floor((7 - c) / 2) + 1
        cells += `<text x="${c * S + 3}" y="${R * S + 10}" font-size="8" fill="${b.num}" font-family="sans-serif">${n}</text>`
      }
    }
  }
  // Moldura: nas de madeira o veio acompanha cada lado (cantos em meia-esquadria)
  let frame = `<rect width="${W}" height="${W}" rx="4" fill="${b.frame}"/>`
  if (b.frameV) {
    const F = FRAME
    frame += `<polygon points="0,0 ${F},${F} ${F},${W - F} 0,${W}" fill="${b.frameV}"/><polygon points="${W},0 ${W - F},${F} ${W - F},${W - F} ${W},${W}" fill="${b.frameV}"/>
      <path d="M0 0L${F} ${F}M${W} 0L${W - F} ${F}M0 ${W}L${F} ${W - F}M${W} ${W}L${W - F} ${W - F}" stroke="#000" stroke-opacity=".35" stroke-width=".8"/>`
  }
  if (b.frameLine) {
    frame += `<rect x="3.5" y="3.5" width="${W - 7}" height="${W - 7}" fill="none" stroke="${b.frameLine}" stroke-width="1.6"/><rect x="7" y="7" width="${W - 14}" height="${W - 14}" fill="none" stroke="${b.frameLine}" stroke-width=".8"/>`
  }
  // Aresta da moldura: luz por fora, sombra por dentro
  frame += `<rect x=".5" y=".5" width="${W - 1}" height="${W - 1}" rx="4" fill="none" stroke="#fff" stroke-opacity=".22"/><rect x="${FRAME - 0.8}" y="${FRAME - 0.8}" width="${B + 1.6}" height="${B + 1.6}" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="1.6"/>`
  // Brilho do verniz ou da pedra polida
  const gloss = b.gloss
    ? `<linearGradient id="P-gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${b.gloss}"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${b.gloss / 2}"/></linearGradient>`
    : ''
  let ps = ''
  if (pieces) {
    const p = piecesById(pieces)
    const at = ([R, c]) => [c * S + S / 2, R * S + S / 2 - 1.5]
    const r = S * 0.37
    const all = [
      ...SAMPLE.b.map((sq) => [sq, false, false]),
      ...SAMPLE.w.map((sq) => [sq, true, false]),
      [SAMPLE.kings.b, false, true],
      [SAMPLE.kings.w, true, true],
    ]
    // De cima para baixo: as peças da frente tapam o lado das de trás
    all.sort((a, z) => a[0][0] - z[0][0])
    for (const [sq, white, king] of all) ps += p.draw(...at(sq), r, white, king)
  }
  return fix(`<svg viewBox="0 0 ${W} ${W}" width="100%" height="100%" style="display:block"><defs>${b.defs(seeded(7))}${gloss}</defs>
    ${frame}<g transform="translate(${FRAME} ${FRAME})">${cells}${b.overlay ?? ''}${gloss ? `<rect width="${B}" height="${B}" fill="url(#P-gl)"/>` : ''}${ps}</g></svg>`)
}

// Uma peça em SVG isolado (Blob URL em <img>) para o browser nunca perder gradientes/clipPaths
// quando as peças se movem ou saem do DOM, e para a GPU reutilizar o desenho em cache
const pieceCache = new Map()
export function pieceSvg(piecesId, piece) {
  const key = `${piecesId}:${piece}`
  if (!pieceCache.has(key)) {
    const white = piece === 'w' || piece === 'W'
    const king = piece === 'W' || piece === 'B'
    const body = piecesById(piecesId).draw(28, 27, 20, white, king)
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0.5 0.5 55 55" width="110" height="110">${body}</svg>`
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    pieceCache.set(
      key,
      `<img src="${url}" alt="" draggable="false" style="display:block;width:125%;height:125%;max-width:none;margin:-12.5%;pointer-events:none">`,
    )
  }
  return pieceCache.get(key)
}

// Parte da moldura na largura do tabuleiro (para pôr as casas do jogo por cima do desenho)
// O tabuleiro como imagem, para as mesas do lobby: feito uma vez por tabuleiro, peças e posição
// ('inicio', 'vazio' ou 'meio') e reutilizado em todas as mesas
const imageCache = new Map()
export function boardImage(boardId, piecesId, pos) {
  const key = `${boardId}|${piecesId}|${pos}`
  if (!imageCache.has(key)) {
    let svg =
      pos === 'meio' ? boardSvg(boardId, { pieces: piecesId, numbers: false }) : boardSvg(boardId)
    if (pos === 'inicio') {
      const p = piecesById(piecesId)
      let ps = ''
      for (let R = 0; R < 8; R++) {
        for (let c = 0; c < 8; c++) {
          if ((R + c) % 2 || (R > 2 && R < 5)) continue
          ps += p.draw(c * S + S / 2, R * S + S / 2 - 1.5, S * 0.37, R >= 5, false)
        }
      }
      const i = svg.lastIndexOf('</g></svg>')
      svg = svg.slice(0, i) + ps + svg.slice(i)
    }
    svg = svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
    imageCache.set(key, URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })))
  }
  return imageCache.get(key)
}

export const FRAME_PERCENT = (FRAME / W) * 100
