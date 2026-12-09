// Título do separador: "(2) A tua vez · Dama Lusa"
// O número são as mensagens por ler; o estado vem da página do jogo
const APP_TITLE = document.title
let unread = 0
let status = ''

function render() {
  document.title = `${unread ? `(${unread}) ` : ''}${status ? `${status} · ` : ''}${APP_TITLE}`
}

export function setUnreadTitle(count) {
  unread = count
  render()
}

export function setStatusTitle(text) {
  status = text
  render()
}
