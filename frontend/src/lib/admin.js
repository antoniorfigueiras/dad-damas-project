// Textos da área de administração (pontos 17 a 20)

// Ações gravadas em admin_logs
export const ADMIN_ACTIONS = {
  block: 'Bloqueio',
  unblock: 'Desbloqueio',
  delete_user: 'Conta apagada',
  create_admin: 'Novo administrador',
  export_ledger: 'Exportação financeira',
}

export const USER_TYPES = { A: 'Administrador', P: 'Jogador' }

// Estado de uma conta: apagada > bloqueada > ativa
export function userStatus(user) {
  if (user.deleted_at) return { label: 'Apagada', variant: 'outline' }
  if (user.blocked) return { label: 'Bloqueada', variant: 'destructive' }
  return { label: 'Ativa', variant: 'secondary' }
}

export const formatDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) : '—'

// Junta as mensagens de erro do Laravel (validação ou abort) num só texto
export function apiError(e, fallback = 'Não foi possível concluir a operação.') {
  const data = e.response?.data
  if (data?.errors) return Object.values(data.errors).flat().join(' ')
  return data?.message ?? fallback
}
