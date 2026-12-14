// Loja: nomes e desenhos dos tabuleiros e das peças, e as músicas.
// Os preços e o que cada jogador tem vêm da API (GET /shop).

export const TIERS = ['Grátis', 'Básico', 'Intermédio', 'Premium']

const S = 44 // casa
const B = S * 8 // tabuleiro
export const FRAME = 12 // moldura
const W = B + FRAME * 2

// Números ao acaso, mas sempre os mesmos (os padrões não mudam de cada vez que se desenham)
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

function speckles(id, base, dots, rnd, n = 70, size = 60) {
  let s = `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><rect width="${size}" height="${size}" fill="${base}"/>`
  for (let i = 0; i < n; i++) {
    s += `<circle cx="${(rnd() * size).toFixed(1)}" cy="${(rnd() * size).toFixed(1)}" r="${(0.4 + rnd() * 1.3).toFixed(2)}" fill="${dots[i % dots.length]}" opacity="${(0.35 + rnd() * 0.5).toFixed(2)}"/>`
  }
  return s + '</pattern>'
}

// Pedras da calçada
function cobbles(id, stone, gap, rnd) {
  let s = `<pattern id="${id}" width="${S}" height="${S}" patternUnits="userSpaceOnUse"><rect width="${S}" height="${S}" fill="${gap}"/>`
  const stones = [
    [0, 0, 13, 10],
    [14, 0, 15, 11],
    [30, 0, 14, 10],
    [0, 11, 10, 12],
    [11, 12, 14, 11],
    [26, 11, 18, 12],
    [0, 24, 15, 10],
    [16, 24, 12, 11],
    [29, 23, 15, 11],
    [0, 35, 12, 9],
    [13, 36, 16, 8],
    [30, 35, 14, 9],
  ]
  for (const [x, y, w, h] of stones) {
    s += `<rect x="${x + 1}" y="${y + 1}" width="${w - 1.6}" height="${h - 1.6}" rx="3.5" fill="${stone}" opacity="${(0.82 + rnd() * 0.18).toFixed(2)}"/>`
  }
  return s + '</pattern>'
}

// Veios do mármore
function veins(id, base, vein, rnd) {
  let s = `<pattern id="${id}" width="${S * 2}" height="${S * 2}" patternUnits="userSpaceOnUse"><rect width="${S * 2}" height="${S * 2}" fill="${base}"/>`
  for (let i = 0; i < 4; i++) {
    const y = rnd() * S * 2
    s += `<path d="M0 ${y.toFixed(0)} C ${S * 0.6} ${(y - 20 + rnd() * 40).toFixed(0)}, ${S * 1.2} ${(y - 20 + rnd() * 40).toFixed(0)}, ${S * 2} ${(y - 10 + rnd() * 20).toFixed(0)}" stroke="${vein}" stroke-width="${(0.6 + rnd() * 1.2).toFixed(1)}" fill="none" opacity="${(0.35 + rnd() * 0.4).toFixed(2)}"/>`
  }
  return s + '</pattern>'
}

// Os ids dos padrões começam por "P-"; cada desenho troca-os por um prefixo só seu
export const BOARDS = [
  {
    id: 'madeira',
    name: 'Madeira',
    tier: 0,
    cover: '#7b4a28',
    text: 'O de sempre: madeira clara e escura.',
    defs: () => `<pattern id="P-f" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="#4a2a16"/><rect x="9" width="4" height="22" fill="#55311a"/><rect x="13" width="9" height="22" fill="#43260f"/></pattern>
      <pattern id="P-d" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(10)"><rect width="9" height="9" fill="#7b4a28"/><rect width="3" height="9" fill="#000" opacity=".05"/></pattern>`,
    frame: 'url(#P-f)',
    light: '#ecd3a6',
    dark: 'url(#P-d)',
    num: 'rgba(236,211,166,.55)',
  },
  {
    id: 'cortica',
    name: 'Cortiça',
    tier: 1,
    cover: '#8a5a36',
    text: 'Cortiça natural e cortiça tostada.',
    defs: (rnd) =>
      speckles('P-l', '#d8b386', ['#9c6f41', '#b8875a', '#efd2a8'], rnd, 140) +
      speckles('P-d', '#7a4b2a', ['#3f2614', '#a8723f'], rnd, 140) +
      speckles('P-f', '#4f321d', ['#2d1b0e', '#7a5233'], rnd, 140),
    frame: 'url(#P-f)',
    light: 'url(#P-l)',
    dark: 'url(#P-d)',
    num: 'rgba(240,215,180,.6)',
  },
  {
    id: 'tasca',
    name: 'Tasca',
    tier: 1,
    cover: '#c23b30',
    text: 'A toalha aos quadrados vermelhos e brancos, numa mesa de madeira.',
    defs: () => `<pattern id="P-l" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#f8f4ee"/><rect width="4" height="1" fill="#c23b30" opacity=".06"/><rect width="1" height="4" fill="#c23b30" opacity=".06"/></pattern>
      <pattern id="P-d" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#c23b30"/><rect width="4" height="1" fill="#fff" opacity=".1"/><rect width="1" height="4" fill="#5a0f0a" opacity=".12"/></pattern>
      <pattern id="P-f" width="26" height="26" patternUnits="userSpaceOnUse"><rect width="26" height="26" fill="#7a4e2c"/><rect x="10" width="5" height="26" fill="#86583a"/><rect x="18" width="8" height="26" fill="#6c4325"/></pattern>`,
    frame: 'url(#P-f)',
    light: 'url(#P-l)',
    dark: 'url(#P-d)',
    num: 'rgba(255,238,232,.7)',
  },
  {
    id: 'jardim',
    name: 'Mesa de jardim',
    tier: 2,
    cover: '#6e6a64',
    text: 'Granito com as casas gravadas, como as mesas dos jardins.',
    defs: (rnd) =>
      speckles('P-l', '#bdb8ae', ['#8e8981', '#e2ded6', '#6d6963'], rnd, 160) +
      speckles('P-d', '#77726b', ['#55514c', '#a19c94'], rnd, 160) +
      speckles('P-f', '#8f8a81', ['#6e6a63', '#b6b1a8'], rnd, 160),
    frame: 'url(#P-f)',
    light: 'url(#P-l)',
    dark: 'url(#P-d)',
    num: 'rgba(230,226,218,.6)',
    engraved: true,
  },
  {
    id: 'relvado',
    name: 'Relvado',
    tier: 2,
    cover: '#2c5e2a',
    text: 'Relva cortada às riscas e as linhas do campo.',
    defs: () => `<pattern id="P-l" width="${S}" height="${S}" patternUnits="userSpaceOnUse"><rect width="${S}" height="${S}" fill="#86c25c"/><rect width="${S}" height="${S / 2}" fill="#fff" opacity=".06"/></pattern>
      <pattern id="P-d" width="${S}" height="${S}" patternUnits="userSpaceOnUse"><rect width="${S}" height="${S}" fill="#3e7d35"/><rect width="${S}" height="${S / 2}" fill="#fff" opacity=".05"/></pattern>`,
    frame: '#2c5e2a',
    frameLine: '#f4f4ef',
    light: 'url(#P-l)',
    dark: 'url(#P-d)',
    num: 'rgba(240,250,235,.6)',
    overlay: `<g fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"><line x1="0" y1="${B / 2}" x2="${B}" y2="${B / 2}"/><circle cx="${B / 2}" cy="${B / 2}" r="${S * 1.1}"/>
      <rect x="${B / 2 - S * 1.6}" y="0" width="${S * 3.2}" height="${S * 1.2}"/><rect x="${B / 2 - S * 1.6}" y="${B - S * 1.2}" width="${S * 3.2}" height="${S * 1.2}"/></g><circle cx="${B / 2}" cy="${B / 2}" r="2.5" fill="#fff" opacity=".7"/>`,
  },
  {
    id: 'azulejo',
    name: 'Azulejo',
    tier: 3,
    cover: '#1f4f8f',
    text: 'Casas pintadas como azulejo azul e branco.',
    defs: () => `<pattern id="P-l" width="${S}" height="${S}" patternUnits="userSpaceOnUse"><rect width="${S}" height="${S}" fill="#f7f4ec"/>
        <path d="M0 9 A9 9 0 0 0 9 0 M${S - 9} 0 A9 9 0 0 0 ${S} 9 M${S} ${S - 9} A9 9 0 0 0 ${S - 9} ${S} M9 ${S} A9 9 0 0 0 0 ${S - 9}" stroke="#1f4f8f" stroke-width="2" fill="none" opacity=".55"/></pattern>
      <pattern id="P-d" width="${S}" height="${S}" patternUnits="userSpaceOnUse"><rect width="${S}" height="${S}" fill="#1f4f8f"/>
        <path d="M${S / 2} 6 L${S - 6} ${S / 2} L${S / 2} ${S - 6} L6 ${S / 2}Z" stroke="#f7f4ec" stroke-width="1.4" fill="none" opacity=".5"/>
        <circle cx="${S / 2}" cy="${S / 2}" r="4" fill="#f7f4ec" opacity=".5"/></pattern>`,
    frame: '#f4f1ea',
    frameLine: '#1f4f8f',
    light: 'url(#P-l)',
    dark: 'url(#P-d)',
    num: 'rgba(247,244,236,.7)',
  },
  {
    id: 'calcada',
    name: 'Calçada portuguesa',
    tier: 3,
    cover: '#3d3b38',
    text: 'Pedras de calcário branco e basalto, como nos passeios.',
    defs: (rnd) =>
      cobbles('P-l', '#efeadf', '#b9b2a4', rnd) +
      cobbles('P-d', '#474542', '#76726b', rnd) +
      speckles('P-f', '#9a958c', ['#7d786f', '#b8b3a9'], rnd, 120),
    frame: 'url(#P-f)',
    light: 'url(#P-l)',
    dark: 'url(#P-d)',
    num: 'rgba(239,234,223,.6)',
  },
  {
    id: 'marmore',
    name: 'Mármore de Estremoz',
    tier: 3,
    cover: '#a47f33',
    text: 'Mármore rosado e mármore cinzento, moldura de latão.',
    defs: (rnd) =>
      veins('P-l', '#f3ebe4', '#c99e93', rnd) +
      veins('P-d', '#5b5e5d', '#d6d6d0', rnd) +
      `<linearGradient id="P-f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8b768"/><stop offset=".5" stop-color="#a47f33"/><stop offset="1" stop-color="#d1ad5c"/></linearGradient>`,
    frame: 'url(#P-f)',
    light: 'url(#P-l)',
    dark: 'url(#P-d)',
    num: 'rgba(243,235,228,.55)',
  },
]

// ---------- Peças ----------
// Cada desenho recebe o centro (x, y), o raio, se é branca e se é dama
const CROWN = (x, y, s, fill) =>
  `<path transform="translate(${x - s / 2} ${y - s / 2}) scale(${s / 24})" d="M3 18 L2 7 L7.5 11 L12 4 L16.5 11 L22 7 L21 18 Z M3 20 H21" fill="${fill}" stroke="${fill}" stroke-width="1.2" stroke-linejoin="round"/>`

let uid = 0
const nextId = (p) => `${p}${++uid}`

export const PIECES = [
  {
    id: 'classicas',
    name: 'Clássicas',
    tier: 0,
    text: 'As de sempre: creme e preto, coroa dourada.',
    draw: (x, y, r, w, king) => {
      const g = nextId('pc')
      return `<defs><radialGradient id="${g}" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="${w ? '#fffdf6' : '#4b4642'}"/><stop offset="1" stop-color="${w ? '#e6d8b8' : '#161412'}"/></radialGradient></defs>
        <circle cx="${x}" cy="${y + 2.5}" r="${r}" fill="${w ? '#b39d73' : '#0b0a09'}"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${g})" stroke="${w ? 'rgba(0,0,0,.1)' : 'rgba(255,255,255,.1)'}" stroke-width="2"/>
        ${king ? CROWN(x, y, r, w ? '#d97706' : '#fbbf24') : ''}`
    },
  },
  {
    id: 'cortica',
    name: 'Cortiça',
    tier: 1,
    text: 'Rolhas cortadas: cortiça natural e cortiça preta, com aro.',
    draw: (x, y, r, w, king) => {
      const id = nextId('pk')
      const dots = w ? ['#9c6f41', '#f5dcb6'] : ['#0f0c0a', '#5e4c40']
      return `<defs>${speckles(id, w ? '#e2bf8e' : '#2b2420', dots, seeded(w ? 11 : 13), 60, 30)}</defs>
        <circle cx="${x}" cy="${y + 3}" r="${r}" fill="${w ? '#9c7447' : '#2d1b0e'}"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/>
        <circle cx="${x}" cy="${y}" r="${r - 1.5}" fill="none" stroke="${w ? '#6b4426' : '#d9b98f'}" stroke-width="3"/>
        ${king ? CROWN(x, y, r * 0.9, w ? '#6b3f1d' : '#e0b27c') : ''}`
    },
  },
  {
    id: 'caricas',
    name: 'Caricas',
    tier: 1,
    text: 'Tampas de garrafa, como se jogava em miúdo no café.',
    draw: (x, y, r, w, king) => {
      const g = nextId('pr')
      const n = 21
      const base = w ? '#c8322b' : '#2f7a3b'
      const deep = w ? '#7d1b16' : '#17451f'
      const hi = w ? '#f08b80' : '#7cc98a'
      let skirt = ''
      let ridges = ''
      for (let i = 0; i < n * 2; i++) {
        const a = (i / (n * 2)) * Math.PI * 2
        const rr = i % 2 ? r * 0.9 : r
        skirt += `${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)} `
      }
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.PI / n
        ridges += `<line x1="${(x + r * 0.74 * Math.cos(a)).toFixed(1)}" y1="${(y + r * 0.74 * Math.sin(a)).toFixed(1)}" x2="${(x + r * 0.9 * Math.cos(a)).toFixed(1)}" y2="${(y + r * 0.9 * Math.sin(a)).toFixed(1)}" stroke="${deep}" stroke-width="1.6" stroke-linecap="round"/>`
      }
      return `<defs><radialGradient id="${g}" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="${hi}"/><stop offset=".55" stop-color="${base}"/><stop offset="1" stop-color="${deep}"/></radialGradient></defs>
        <polygon points="${skirt}" fill="#00000050" transform="translate(0 2.5)"/><polygon points="${skirt}" fill="${base}" stroke="${deep}" stroke-width="1"/>${ridges}
        <circle cx="${x}" cy="${y}" r="${r * 0.74}" fill="url(#${g})" stroke="${deep}" stroke-width="1.2"/>
        <circle cx="${x}" cy="${y}" r="${r * 0.6}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.2"/>
        <path d="M${x - r * 0.5} ${y - r * 0.2} A${r * 0.55} ${r * 0.55} 0 0 1 ${x + r * 0.1} ${y - r * 0.55}" stroke="#fff" stroke-opacity=".5" stroke-width="2" fill="none" stroke-linecap="round"/>
        ${king ? CROWN(x, y, r * 0.8, '#fff') : ''}`
    },
  },
  {
    id: 'petiscos',
    name: 'Petiscos',
    tier: 1,
    text: 'Tremoços contra azeitonas, como no balcão da tasca.',
    draw: (x, y, r, w, king) => {
      const g = nextId('pp')
      if (w) {
        return `<defs><radialGradient id="${g}" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#f9e59a"/><stop offset=".7" stop-color="#e4bb3c"/><stop offset="1" stop-color="#b98a1c"/></radialGradient></defs>
          <circle cx="${x}" cy="${y + 2.5}" r="${r}" fill="#00000045"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${g})" stroke="#a87b1a" stroke-width="1"/>
          <ellipse cx="${x + r * 0.78}" cy="${y}" rx="${r * 0.12}" ry="${r * 0.26}" fill="#9c6f12" opacity=".8"/>
          <ellipse cx="${x - r * 0.3}" cy="${y - r * 0.35}" rx="${r * 0.32}" ry="${r * 0.16}" fill="#fff" opacity=".45" transform="rotate(-25 ${x - r * 0.3} ${y - r * 0.35})"/>
          ${king ? CROWN(x, y, r * 0.85, '#7a4f0c') : ''}`
      }
      return `<defs><radialGradient id="${g}" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#5e4a63"/><stop offset=".6" stop-color="#2a1f2e"/><stop offset="1" stop-color="#110c14"/></radialGradient></defs>
        <ellipse cx="${x}" cy="${y + 2.5}" rx="${r}" ry="${r * 0.86}" fill="#00000055" transform="rotate(-20 ${x} ${y})"/>
        <ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.86}" fill="url(#${g})" transform="rotate(-20 ${x} ${y})"/>
        <circle cx="${x + r * 0.82}" cy="${y - r * 0.28}" r="${r * 0.08}" fill="#0a070b"/>
        <ellipse cx="${x - r * 0.32}" cy="${y - r * 0.38}" rx="${r * 0.3}" ry="${r * 0.14}" fill="#fff" opacity=".45" transform="rotate(-30 ${x - r * 0.32} ${y - r * 0.38})"/>
        ${king ? CROWN(x, y, r * 0.85, '#e0b44a') : ''}`
    },
  },
  {
    id: 'escudos',
    name: 'Escudos',
    tier: 2,
    text: 'Moedas antigas: prata contra cobre.',
    draw: (x, y, r, w, king) => {
      const g = nextId('pe')
      const a = w ? ['#f4f4f0', '#a9aaa6', '#7c7d79'] : ['#f0b27a', '#b06a35', '#7a4220']
      return `<defs><radialGradient id="${g}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${a[0]}"/><stop offset="1" stop-color="${a[1]}"/></radialGradient></defs>
        <circle cx="${x}" cy="${y + 2.5}" r="${r}" fill="${a[2]}"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${g})"/>
        <circle cx="${x}" cy="${y}" r="${r - 1.5}" fill="none" stroke="${a[2]}" stroke-width="2.5" stroke-dasharray="1.2 1.6"/>
        <circle cx="${x}" cy="${y}" r="${r * 0.68}" fill="none" stroke="${a[2]}" stroke-width="1.2" opacity=".8"/>
        ${king ? CROWN(x, y, r * 0.9, a[2]) : `<circle cx="${x}" cy="${y}" r="${r * 0.2}" fill="none" stroke="${a[2]}" stroke-width="1.2"/>`}`
    },
  },
  {
    id: 'bolas',
    name: 'Bolas',
    tier: 2,
    text: 'Bolas de futebol: brancas e pretas. A dama tem aro dourado.',
    draw: (x, y, r, w, king) => {
      const clip = nextId('pb')
      const base = w ? '#fbfbf8' : '#1c1c1c'
      const patch = w ? '#1c1c1c' : '#f2f2ee'
      const line = w ? '#9a9a96' : '#6a6a66'
      const pent = (cx, cy, s, rot) =>
        Array.from({ length: 5 }, (_, i) => {
          const a = rot + (i / 5) * Math.PI * 2
          return `${(cx + s * Math.cos(a)).toFixed(1)},${(cy + s * Math.sin(a)).toFixed(1)}`
        }).join(' ')
      const rot = -Math.PI / 2
      const s0 = r * 0.3
      let parts = `<polygon points="${pent(x, y, s0, rot)}" fill="${patch}"/>`
      for (let i = 0; i < 5; i++) {
        const a = rot + (i / 5) * Math.PI * 2
        const vx = x + s0 * Math.cos(a)
        const vy = y + s0 * Math.sin(a)
        parts += `<line x1="${vx.toFixed(1)}" y1="${vy.toFixed(1)}" x2="${(x + r * 0.72 * Math.cos(a)).toFixed(1)}" y2="${(y + r * 0.72 * Math.sin(a)).toFixed(1)}" stroke="${line}" stroke-width="1"/>`
        parts += `<polygon points="${pent(x + r * 1.02 * Math.cos(a), y + r * 1.02 * Math.sin(a), r * 0.32, a + Math.PI)}" fill="${patch}"/>`
      }
      return `<defs><clipPath id="${clip}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath></defs>
        <circle cx="${x}" cy="${y + 2.5}" r="${r}" fill="#00000055"/><circle cx="${x}" cy="${y}" r="${r}" fill="${base}"/>
        <g clip-path="url(#${clip})">${parts}</g>
        <circle cx="${x}" cy="${y}" r="${r - 0.8}" fill="none" stroke="${king ? '#d9a441' : w ? '#bdbdb8' : '#555'}" stroke-width="${king ? 3.5 : 1.5}"/>
        ${king ? `<circle cx="${x}" cy="${y}" r="${r * 0.42}" fill="#d9a441"/>` + CROWN(x, y, r * 0.55, '#fff') : ''}
        <circle cx="${x - r * 0.35}" cy="${y - r * 0.4}" r="${r * 0.16}" fill="#fff" opacity="${w ? 0.5 : 0.2}"/>`
    },
  },
  {
    id: 'faianca',
    name: 'Faiança',
    tier: 3,
    text: 'Louça portuguesa: branca e amarela, pintadas a azul.',
    draw: (x, y, r, w, king) => {
      const base = w ? '#fbf9f3' : '#e9b62f'
      const ink = '#1f4f8f'
      let petals = ''
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        const px = (x + r * 0.3 * Math.cos(a)).toFixed(1)
        const py = (y + r * 0.3 * Math.sin(a)).toFixed(1)
        petals += `<ellipse cx="${px}" cy="${py}" rx="${(r * 0.17).toFixed(1)}" ry="${(r * 0.09).toFixed(1)}" transform="rotate(${((a * 180) / Math.PI).toFixed(0)} ${px} ${py})" fill="${ink}"/>`
      }
      return `<circle cx="${x}" cy="${y + 2.5}" r="${r}" fill="#00000045"/><circle cx="${x}" cy="${y}" r="${r}" fill="${base}" stroke="#fff" stroke-width="1.5"/>
        <circle cx="${x}" cy="${y}" r="${r - 2.5}" fill="none" stroke="${ink}" stroke-width="1.6"/><circle cx="${x}" cy="${y}" r="${r - 5.5}" fill="none" stroke="${ink}" stroke-width=".8" stroke-dasharray="2 2"/>
        ${king ? CROWN(x, y, r * 0.85, ink) : petals + `<circle cx="${x}" cy="${y}" r="${r * 0.1}" fill="${ink}"/>`}
        <circle cx="${x - r * 0.35}" cy="${y - r * 0.4}" r="${r * 0.14}" fill="#fff" opacity=".35"/>`
    },
  },
  {
    id: 'barcelos',
    name: 'Barcelos',
    tier: 3,
    text: 'Pintadas como o galo de Barcelos: fundo preto ou branco com pintas de cor.',
    draw: (x, y, r, w, king) => {
      const base = w ? '#f7f2e6' : '#1b1a19'
      const cols = ['#d6332b', '#f2b51d', '#2f8a4a', '#2a63b8']
      let dots = ''
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2
        dots += `<circle cx="${(x + r * 0.66 * Math.cos(a)).toFixed(1)}" cy="${(y + r * 0.66 * Math.sin(a)).toFixed(1)}" r="${(r * 0.12).toFixed(1)}" fill="${cols[i % 4]}"/>`
      }
      return `<circle cx="${x}" cy="${y + 2.5}" r="${r}" fill="#00000055"/><circle cx="${x}" cy="${y}" r="${r}" fill="${base}" stroke="#d6332b" stroke-width="2.5"/>${dots}
        ${king ? CROWN(x, y, r * 0.8, '#d6332b') : `<path transform="translate(${x - r * 0.25} ${y - r * 0.24}) scale(${r / 40})" d="M10 18 C0 10 2 0 10 6 C18 0 20 10 10 18Z" fill="#d6332b"/>`}`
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
      if (b.engraved) {
        cells += `<rect x="${c * S + 0.5}" y="${R * S + 0.5}" width="${S - 1}" height="${S - 1}" fill="none" stroke="#3e3a35" stroke-opacity=".55" stroke-width="1"/>`
      }
      if (dark && numbers) {
        const n = (7 - R) * 4 + Math.floor((7 - c) / 2) + 1
        cells += `<text x="${c * S + 3}" y="${R * S + 10}" font-size="8" fill="${b.num}" font-family="sans-serif">${n}</text>`
      }
    }
  }
  let ps = ''
  if (pieces) {
    const p = piecesById(pieces)
    const at = ([R, c]) => [c * S + S / 2, R * S + S / 2]
    const r = S * 0.39
    for (const sq of SAMPLE.b) ps += p.draw(...at(sq), r, false, false)
    for (const sq of SAMPLE.w) ps += p.draw(...at(sq), r, true, false)
    ps +=
      p.draw(...at(SAMPLE.kings.b), r, false, true) + p.draw(...at(SAMPLE.kings.w), r, true, true)
  }
  const line = b.frameLine
    ? `<rect x="3" y="3" width="${W - 6}" height="${W - 6}" fill="none" stroke="${b.frameLine}" stroke-width="2"/><rect x="6.5" y="6.5" width="${W - 13}" height="${W - 13}" fill="none" stroke="${b.frameLine}" stroke-width="1"/>`
    : ''
  return fix(`<svg viewBox="0 0 ${W} ${W}" width="100%" height="100%" style="display:block"><defs>${b.defs(seeded(7))}</defs>
    <rect width="${W}" height="${W}" rx="5" fill="${b.frame}"/>${line}<g transform="translate(${FRAME} ${FRAME})">${cells}${b.overlay ?? ''}${ps}</g></svg>`)
}

// Uma peça em SVG (w, W, b ou B), à medida do círculo; a sombra sai para fora.
// Guarda-se o desenho de cada uma, porque o jogo desenha muitas
const pieceCache = new Map()
export function pieceSvg(piecesId, piece) {
  const key = `${piecesId}:${piece}`
  if (!pieceCache.has(key)) {
    const white = piece === 'w' || piece === 'W'
    const king = piece === 'W' || piece === 'B'
    const body = piecesById(piecesId).draw(28, 28, 22, white, king)
    pieceCache.set(
      key,
      `<svg viewBox="6 6 44 44" width="100%" height="100%" style="display:block;overflow:visible">${body}</svg>`,
    )
  }
  return pieceCache.get(key)
}

// Parte da moldura na largura do tabuleiro (para pôr as casas do jogo por cima do desenho)
export const FRAME_PERCENT = (FRAME / W) * 100
