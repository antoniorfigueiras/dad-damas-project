// Textos da área de administração (pontos 17 a 20)

// Ações gravadas em admin_logs
export const ADMIN_ACTIONS = {
  block: 'Bloqueio',
  unblock: 'Desbloqueio',
  delete_user: 'Conta apagada',
  create_admin: 'Novo administrador',
  export_ledger: 'Exportação financeira',
  update_settings: 'Configuração alterada',
}

// Nomes das definições do ponto 18 (página de configuração e registo de ações)
export const SETTING_LABELS = {
  ranked_entry_fee: 'Inscrição (Coroas)',
  ranked_platform_fee_percent: 'Taxa da plataforma (%)',
  tournament_platform_fee_percent: 'Taxa da plataforma (%)',
  tournament_finalist_percent: 'Finalista (%)',
  tournament_semifinalist_percent: 'Cada semifinalista (%)',
  tournament_sizes: 'Tamanhos permitidos',
  maintenance: 'Modo manutenção',
  announcement: 'Aviso global',
  registration_open: 'Registo de novas contas aberto',
  purchases_enabled: 'Compras de Coroas ativas',
  withdrawals_enabled: 'Levantamentos ativos',
}

// Valor legível: sim/não, listas separadas por vírgulas, "—" para vazio
export function formatSettingValue(value) {
  if (value === true) return 'sim'
  if (value === false) return 'não'
  if (value === null || value === undefined || value === '') return '—'
  if (Array.isArray(value)) return value.join(', ')
  return String(value)
}

// Resumo das alterações gravadas no admin_logs ("Inscrição (Coroas): 10 → 15")
export function describeSettingChanges(changes = {}) {
  return Object.entries(changes)
    .map(
      ([key, c]) =>
        `${SETTING_LABELS[key] ?? key}: ${formatSettingValue(c.from)} → ${formatSettingValue(c.to)}`,
    )
    .join(' · ')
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
