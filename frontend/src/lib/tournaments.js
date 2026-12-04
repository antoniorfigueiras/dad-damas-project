export const TOURNAMENT_STATUS = {
  Open: { label: 'Inscrições abertas', variant: 'default' },
  Running: { label: 'A decorrer', variant: 'secondary' },
  Finished: { label: 'Terminado', variant: 'outline' },
  Cancelled: { label: 'Cancelado', variant: 'destructive' },
}

export const TOURNAMENT_SIZES = [4, 8, 16]

export function roundName(round, rounds) {
  if (round === rounds) return 'Final'
  if (round === rounds - 1) return 'Meias-finais'
  if (round === rounds - 2) return 'Quartos de final'
  return `Ronda ${round}`
}

export function tournamentTime(t) {
  return `${Math.round(t.time_base_seconds / 60)} + ${t.time_increment_seconds}`
}

// Situação de um jogador no torneio
export function playerResult(player, tournament) {
  if (player.final_position === 1) return 'Campeão'
  if (player.final_position === 2) return 'Finalista'
  if (player.final_position === 3) return 'Meias-finais'
  if (player.eliminated_round === tournament.rounds - 2) return 'Eliminado nos quartos'
  if (player.eliminated_round) return `Eliminado na ronda ${player.eliminated_round}`
  return tournament.status === 'Running' ? 'Em prova' : 'Inscrito'
}
