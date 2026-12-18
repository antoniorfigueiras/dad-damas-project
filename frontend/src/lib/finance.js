// Ponto 20 — ajudas da área financeira (formatação, período por omissão e download do CSV)
import { api } from '@/lib/api'

const eurFormat = new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' })
const intFormat = new Intl.NumberFormat('pt-PT')

export const formatEuros = (value) => eurFormat.format(Number(value ?? 0))
export const formatNumber = (value) => intFormat.format(Number(value ?? 0))

// "2026-11" → "nov. 2026"
export function monthLabel(month) {
  const [year, m] = month.split('-').map(Number)
  return new Date(year, m - 1, 1).toLocaleDateString('pt-PT', { month: 'short', year: 'numeric' })
}

// Data no formato do <input type="date"> (AAAA-MM-DD), na hora local
function isoDate(date) {
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 10)
}

// Por omissão: os últimos 30 dias, sem as contas de teste (igual à API)
export function defaultPeriod() {
  const to = new Date()
  const from = new Date()
  from.setDate(to.getDate() - 29)
  return { from: isoDate(from), to: isoDate(to), includeTests: false }
}

// Parâmetros do período no formato que a API espera
export const periodParams = (period) => ({
  from: period.from,
  to: period.to,
  include_tests: period.includeTests ? 1 : 0,
})

// O CSV precisa do token, por isso não pode ser um link simples:
// pede-se o ficheiro pela API e cria-se um link temporário para o descarregar
export async function downloadLedgerCsv(params) {
  const response = await api.get('/admin/finance/transactions/export', {
    params,
    responseType: 'blob',
  })
  const disposition = response.headers['content-disposition'] ?? ''
  const filename = disposition.match(/filename="?([^"]+)"?/)?.[1] ?? 'livro-razao.csv'

  const url = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
