// Reconstrói as posições de um jogo a partir da notação dos lances ("11-15", "22x15x6")
import { COORDS, squareAt } from './board.js'

export function initialBoard() {
  const board = Array(33).fill(null)
  for (let s = 1; s <= 12; s++) board[s] = 'w'
  for (let s = 21; s <= 32; s++) board[s] = 'b'
  return board
}

// Peça adversária saltada entre duas casas da mesma diagonal (a dama pode saltar de longe)
function capturedBetween(board, from, to) {
  const [r1, c1] = COORDS[from]
  const [r2, c2] = COORDS[to]
  const dr = Math.sign(r2 - r1)
  const dc = Math.sign(c2 - c1)
  for (let r = r1 + dr, c = c1 + dc; r !== r2; r += dr, c += dc) {
    const sq = squareAt(r, c)
    if (board[sq]) return sq
  }
  return null
}

// Aplica um lance; devolve o novo tabuleiro e o lance no formato do DamasBoard
export function applyNotation(board, notation) {
  const capture = notation.includes('x')
  const squares = notation.split(capture ? 'x' : '-').map(Number)
  const [from, ...path] = squares
  const next = [...board]
  const piece = next[from]
  next[from] = null

  // As peças capturadas só saem no fim do lance (FPD), por isso procuram-se todas primeiro
  const captured = []
  if (capture) {
    for (let i = 0; i < path.length; i++) {
      captured.push(capturedBetween(next, squares[i], path[i]))
    }
    captured.forEach((sq) => (next[sq] = null))
  }

  const to = path[path.length - 1]
  const lastRow = piece === 'w' ? 7 : piece === 'b' ? 0 : null
  next[to] = lastRow !== null && COORDS[to][0] === lastRow ? piece.toUpperCase() : piece

  return { board: next, move: { from, to, path, captured } }
}

// Lista de posições: a inicial e a seguinte a cada lance
export function replayPositions(history) {
  const positions = [{ board: initialBoard(), move: null }]
  for (const notation of history ?? []) {
    positions.push(applyNotation(positions[positions.length - 1].board, notation))
  }
  return positions
}
