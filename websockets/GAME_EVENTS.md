# Eventos de Jogo (Servidor WebSocket)

Os eventos cliente → servidor aceitam callback com `{ ok: true, ... }` ou `{ ok: false, error }`, menos `game:lobby-leave`, `game:leave` e `game:spectate-leave`, que não respondem:

```js
socket.emit('game:move', { gameId, from: 10, path: [14] }, (res) => {
  if (!res.ok) console.error(res.error)
})
```

## Identidade
| Evento | Payload | Notas |
|---|---|---|
| handshake | `io(url, { auth: { token } })` | token Sanctum validado no servidor com `GET /api/users/me`; o servidor responde com `session` `{ user }` e reconecta o jogador aos seus jogos em curso. Login/logout no cliente = voltar a ligar o socket com/sem token |
| `game:guest` | `{ guestId, name? }` | jogadores convidados (anónimos); `guestId` guardado em `localStorage` |

## Cliente → Servidor
| Evento | Payload |
|---|---|
| `game:lobby` | – (entra na sala do lobby e recebe `game:lobby`) |
| `game:lobby-leave` | – |
| `game:create` | `{ mode: 'casual'\|'ranked'\|'bot', color: 'w'\|'b'\|'random', isPublic, timeControl: { base, increment } \| null, botLevel: 1-4, opening: 'free'\|'2-move'\|'3-move' }` → ack `{ gameId, color }` – `opening` só conta no casual e no bot: o jogo começa depois dos lances de uma abertura sorteada das regras da FPD (ficam no `history`) |
| `game:join` | `{ gameId }` → ack `{ gameId, color }` – num convite só o convidado pode entrar |
| `game:rematch` | `{ gameId }` (jogo terminado, não de torneio) → ack `{ gameId, color }` – jogo novo com o mesmo adversário, modo, ritmo e abertura, e as cores trocadas. Contra o bot começa logo; contra uma pessoa fica à espera dela (convite). Se o adversário já pediu a desforra, devolve o jogo dele |
| `game:challenge` | `{ userId, mode: 'casual'\|'ranked', timeControl, color, opening }` → ack `{ gameId, color }` – desafia um utilizador online (só com sessão iniciada); cria um convite |
| `game:decline` | `{ gameId }` – o convidado recusa a desforra ou o desafio |
| `game:tournament` | `{ matchId }` → ack `{ gameId, color }` – abre (ou reutiliza) o jogo de um encontro de torneio; só para os dois jogadores do encontro. O jogo começa quando os dois estão na página do jogo |
| `game:leave` | `{ gameId }` – o jogador saiu da página de um encontro de torneio que ainda não começou: larga o lugar até voltar a carregar em "Jogar" |
| `game:cancel` | `{ gameId }` (criador, antes de alguém entrar) |
| `game:spectate` / `game:spectate-leave` | `{ gameId }` (jogos públicos) |
| `game:get` | `{ gameId }` → ack `{ game, chat }` (`chat` = últimas 50 mensagens do chat do jogo) |
| `game:move` | `{ gameId, from, path }` – `path` = casas de destino, ex.: `[14]` ou `[18, 9]` |
| `game:resign` | `{ gameId }` |
| `game:draw-offer` | `{ gameId }` (com ≤ 8 peças e pelo menos uma dama em cada lado) |
| `game:draw-answer` | `{ gameId, accept: true\|false }` |
| `game:test-finish` | `{ gameId, result: 'win'\|'loss'\|'draw' }` – só contas de teste (`config/games.php`), contra outra conta de teste ou contra o bot: acaba o jogo já, como desistência ou empate por acordo |
| `game:chat` | `{ gameId, text }` – jogadores e espectadores com nome (conta ou convidado); até 200 caracteres, no máximo uma mensagem a cada 0,7 s; não existe nos jogos contra o bot |

## Servidor → Cliente
| Evento | Payload |
|---|---|
| `game:lobby` | lista de jogos abertos e em curso (públicos) |
| `game:state` | `{ id, mode, status, players: { w, b }, board, turn, history, lastMove, legalMoves, clocks: { w, b }, serverTime, startedAt (quando o jogo começou, no relógio do servidor) ou null, drawOffer, canOfferDraw, result, spectators, stakes: { entryFee, prize, currency } ou null, ratingChange: { w, b } ou null, replayId (id do jogo na API, depois de o resultado ficar gravado) ou null, tournament: { id, name, round, rounds, matchId } ou null, opening: { type: '2-move'\|'3-move', number } ou null, invited: { name } ou null (convite à espera do convidado), ... }` (cada jogador tem `photo_avatar_filename` (a foto de perfil, ou null); nos competitivos e de torneio tem também `rating`; `tester` diz se é uma conta de teste; `leaveAt` é a hora, no relógio do servidor, a que perde por abandono se não voltar (ou null); o bot tem `bot: true`, `botLevel` (1-4) e o nome da personagem do nível: Zé Aprendiz, D. Rosa, Sr. Fonseca e Mestre Albano) |
| `game:ended` | `{ gameId, result: { winner: 'w'\|'b'\|null, reason } }` |
| `game:player-away` | `{ gameId, color, graceMs }` |
| `game:player-back` | `{ gameId, color }` |
| `game:cancelled` | `{ gameId, reason }` – `reason: 'declined'` quando o convidado recusou o convite |
| `game:invite` | `{ gameId, kind: 'rematch'\|'challenge', from, mode, timeControl, opening }` – enviado ao convidado (a todos os separadores dele) |
| `game:invite-closed` | `{ gameId }` – o convite foi aceite, recusado ou cancelado (fecha o aviso) |
| `game:error` | `{ gameId, error }` |
| `game:chat` | `{ gameId, message: { id, name, role: 'w'\|'b'\|'spectator', text, sentAt } }` |

## Persistência na API Laravel (`game/persist.js`)
Configurar `API_URL` e `WS_API_TOKEN` no ambiente do servidor WebSocket (e `WS_API_TOKEN` no `.env` do Laravel).
Só são gravados jogos entre dois utilizadores registados:
- `POST /api/ws/games` quando o jogo começa (nos competitivos a API cobra as inscrições), `POST /api/ws/games/{id}/end` quando termina (prémio e rating) e `POST /api/ws/games/interrupt` no arranque do servidor (devolve as inscrições dos jogos perdidos; num torneio o encontro volta a poder ser jogado). `GET /api/ws/tournament-matches/{id}` dá os jogadores e o ritmo de um encontro de torneio. Todos com `Authorization: Bearer <WS_API_TOKEN>`.
