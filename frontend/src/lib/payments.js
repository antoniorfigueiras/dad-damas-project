// Métodos aceites pelo gateway de pagamentos (Anexo A do enunciado).
// A API valida o mesmo; aqui serve só para avisar o utilizador antes de submeter.
export const PAYMENT_TYPES = {
  MBWAY: {
    label: 'MB WAY',
    placeholder: '915785345',
    hint: '9 dígitos, começa por 9',
    pattern: /^9\d{8}$/,
  },
  PAYPAL: {
    label: 'PayPal',
    placeholder: 'nome@exemplo.com',
    hint: 'email da conta PayPal',
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  IBAN: {
    label: 'IBAN',
    placeholder: 'PT50123456781234567812349',
    hint: '2 letras seguidas de 23 dígitos',
    pattern: /^[A-Z]{2}\d{23}$/,
  },
  MB: {
    label: 'Multibanco',
    placeholder: '45634-123456789',
    hint: 'entidade (5 dígitos) - referência (9 dígitos)',
    pattern: /^\d{5}-\d{9}$/,
  },
  VISA: {
    label: 'Visa',
    placeholder: '4321567812345678',
    hint: '16 dígitos, começa por 4',
    pattern: /^4\d{15}$/,
  },
}

export const TRANSACTION_LABELS = {
  Purchase: 'Compra',
  Withdrawal: 'Levantamento',
  EntryFee: 'Inscrição',
  Prize: 'Prémio',
  Refund: 'Reembolso',
  Bonus: 'Bónus',
  Shop: 'Loja',
}

export const STATUS_LABELS = {
  Pending: 'Pendente',
  Completed: 'Concluída',
  Failed: 'Falhada',
}

export function isValidReference(type, reference) {
  return PAYMENT_TYPES[type]?.pattern.test(reference) ?? false
}
