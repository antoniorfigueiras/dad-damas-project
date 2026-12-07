// Textos do histórico de jogos (valores de end_reason gravados pela API)
export const END_REASONS = {
  CaptureAll: 'todas as peças capturadas',
  Blocked: 'sem jogadas legais',
  Resignation: 'desistência',
  Timeout: 'tempo esgotado',
  Forfeit: 'abandono',
  DrawAgreement: 'acordo mútuo',
  ThreefoldRepetition: 'posição repetida três vezes',
  TwentyMoveRule: 'regra dos 20 lances',
  Forcada12Moves: 'a «Forçada» não foi vencida',
  InsufficientMaterial: 'só uma dama de cada lado',
}

export const GAME_MODES = { Casual: 'Casual', Ranked: 'Competitivo', Tournament: 'Torneio' }

export const GAME_TYPES = { Classic: 'Clássico', Rapid: 'Rápido', Blitz: 'Blitz' }

export const playerName = (p) => (p ? (p.nickname ?? p.name) : 'Conta apagada')

// Resultado do jogo do ponto de vista de um jogador
export function resultFor(game, userId) {
  if (game.status === 'Playing') return { label: 'A decorrer', variant: 'secondary' }
  if (game.status === 'Interrupted') return { label: 'Interrompido', variant: 'outline' }
  if (game.is_draw) return { label: 'Empate', variant: 'secondary' }
  if (game.winner_user_id === userId) return { label: 'Vitória', variant: 'default' }
  return { label: 'Derrota', variant: 'destructive' }
}

// Variação de rating do jogador (só competitivos e torneios)
export function ratingChangeFor(game, userId) {
  const change =
    game.player1_user_id === userId ? game.player1_rating_change : game.player2_rating_change
  if (change === null || change === undefined) return ''
  return change > 0 ? `+${change}` : String(change)
}
