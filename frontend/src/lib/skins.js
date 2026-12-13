import { ref } from 'vue'

export const BOARD_SKINS = {
  nogueira: {
    label: 'Nogueira Clássica',
    frame: 'border-[#5c361e]',
    light: 'bg-[#eddcc0]',
    dark: 'bg-[#8c5432]',
    numColor: 'text-amber-200/70',
  },
  azulejo: {
    label: 'Azulejo Português',
    frame: 'border-[#1a365d]',
    light: 'bg-[#f1f5f9]',
    dark: 'bg-[#2b5b9e]',
    numColor: 'text-sky-100/80',
  },
  oliveira: {
    label: 'Oliveira & Pedra',
    frame: 'border-[#36453b]',
    light: 'bg-[#e9ece6]',
    dark: 'bg-[#5c7356]',
    numColor: 'text-emerald-100/75',
  },
}

export const PIECE_SKINS = {
  torneada: {
    label: 'Marfim & Ébano (Torneada)',
    white:
      'bg-[radial-gradient(circle_at_35%_30%,#ffffff_0%,#f5efe2_55%,#d6cbb5_100%)] border-[#c5b69a] text-amber-600 shadow-[0_3px_4px_rgba(0,0,0,0.35),inset_0_2px_2px_rgba(255,255,255,0.9),inset_0_0_0_4px_rgba(214,203,181,0.45),inset_0_0_0_7px_rgba(255,255,255,0.65)]',
    black:
      'bg-[radial-gradient(circle_at_35%_30%,#4b5563_0%,#1f2937_55%,#0f172a_100%)] border-[#090d16] text-amber-400 shadow-[0_3px_4px_rgba(0,0,0,0.45),inset_0_2px_2px_rgba(255,255,255,0.2),inset_0_0_0_4px_rgba(15,23,42,0.65),inset_0_0_0_7px_rgba(75,85,99,0.35)]',
  },
  minimal: {
    label: 'Clássica Lisa',
    white:
      'bg-[radial-gradient(circle_at_35%_30%,#fffdf6,#e6d8b8)] border-black/15 text-amber-600 shadow-[0_3px_0_#b39d73]',
    black:
      'bg-[radial-gradient(circle_at_35%_30%,#4b4642,#161412)] border-white/15 text-amber-400 shadow-[0_3px_0_#0b0a09]',
  },
  porcelana: {
    label: 'Porcelana & Cobalto',
    white:
      'bg-[radial-gradient(circle_at_30%_25%,#ffffff_0%,#e0f2fe_70%,#bae6fd_100%)] border-[#7dd3fc] text-[#1a365d] shadow-[0_3px_4px_rgba(15,23,42,0.3),inset_0_0_0_5px_rgba(255,255,255,0.85)]',
    black:
      'bg-[radial-gradient(circle_at_30%_25%,#2563eb_0%,#1e3a8a_65%,#172554_100%)] border-[#0f172a] text-amber-300 shadow-[0_3px_4px_rgba(15,23,42,0.45),inset_0_0_0_5px_rgba(59,130,246,0.3)]',
  },
}

export const selectedBoardSkin = ref(localStorage.getItem('skin_board') || 'nogueira')
export const selectedPieceSkin = ref(localStorage.getItem('skin_piece') || 'torneada')

export function setBoardSkin(key) {
  if (!BOARD_SKINS[key]) return
  selectedBoardSkin.value = key
  localStorage.setItem('skin_board', key)
}

export function setPieceSkin(key) {
  if (!PIECE_SKINS[key]) return
  selectedPieceSkin.value = key
  localStorage.setItem('skin_piece', key)
}
