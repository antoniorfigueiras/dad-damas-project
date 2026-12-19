import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { toast } from 'vue-sonner'
import router from '@/router'
import { emitAck, socket, MODE_LABELS, timeLabel, openingLabel } from '@/lib/gameClient'
import { playSound } from '@/lib/sounds'
import { useAuthStore } from '@/stores/auth'

const GUEST_STORAGE_KEY = 'damas-guest'

function randomId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
}

function readSavedGuest() {
  try {
    return JSON.parse(localStorage.getItem(GUEST_STORAGE_KEY)) || null
  } catch {
    return null
  }
}

export const useGameStore = defineStore('game', () => {
  // Identidade de convidado
  const guestName = ref(readSavedGuest()?.name ?? null)

  // Lobby
  const lobbyGames = ref([])
  const myActiveGame = ref(null)
  const inLobby = ref(false)

  // Jogo ativo
  const activeGameId = ref(null)
  const game = ref(null)
  const myColor = ref(null)
  const receivedAt = ref(0)
  const error = ref('')
  const cancelledGameId = ref(null)
  const chat = ref([])

  const waitingGames = computed(() => lobbyGames.value.filter((g) => g.status === 'waiting'))
  const liveGames = computed(() =>
    lobbyGames.value.filter((g) => g.status === 'playing' && g.isPublic),
  )
  const isPlayer = computed(() => myColor.value !== null)

  // ---------- Convidados ----------
  async function becomeGuest(name) {
    error.value = ''
    const guest = readSavedGuest() || { guestId: randomId() }
    guest.name = name?.trim() || guest.name
    const res = await emitAck('game:guest', guest)
    if (res.ok) {
      guest.name = res.name
      localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(guest))
      guestName.value = res.name
    } else {
      error.value = res.error
    }
    return res
  }

  function restoreGuest() {
    const guest = readSavedGuest()
    return guest ? emitAck('game:guest', guest) : Promise.resolve({ ok: false })
  }

  // ---------- Lobby ----------
  async function joinLobby() {
    inLobby.value = true
    await restoreGuest()
    const res = await emitAck('game:lobby')
    myActiveGame.value = res.ok ? (res.myGame ?? null) : null
  }

  function leaveLobby() {
    inLobby.value = false
    socket.emit('game:lobby-leave')
  }

  async function createGame(options) {
    error.value = ''
    const res = await emitAck('game:create', options)
    if (!res.ok) {
      error.value = res.error
      if (res.gameId) myActiveGame.value = { id: res.gameId }
    }
    return res
  }

  // Abre o jogo de um encontro de torneio (o servidor reserva os lugares aos dois jogadores)
  async function playTournamentMatch(matchId) {
    error.value = ''
    const res = await emitAck('game:tournament', { matchId })
    if (!res.ok) error.value = res.error
    return res
  }

  // ---------- Jogo ativo ----------
  function interruptedText(g) {
    const text = 'O jogo foi interrompido porque o servidor de jogo reiniciou.'
    if (g.tournament) return `${text} O encontro do torneio volta a estar pronto para jogar.`
    if (g.mode === 'ranked') return `${text} A inscrição foi devolvida.`
    return text
  }

  async function enterGame(gameId) {
    activeGameId.value = gameId
    cancelledGameId.value = null
    error.value = ''
    await restoreGuest()

    const joined = await emitAck('game:join', { gameId })
    if (joined.ok) {
      myColor.value = joined.color
    } else {
      myColor.value = null
      const watched = await emitAck('game:spectate', { gameId })
      if (!watched.ok) {
        // O jogo que estava aberto desapareceu: o servidor de jogo reiniciou
        const lost = game.value?.id === gameId ? game.value : null
        if (lost?.status === 'ended') return watched
        game.value = null
        error.value = lost ? interruptedText(lost) : watched.error
        return watched
      }
    }

    const res = await emitAck('game:get', { gameId })
    if (res.ok) {
      chat.value = res.chat ?? []
      applyState(res.game)
      // Não conseguiu entrar num jogo à espera (ex.: sem Coroas para a inscrição): mostra porquê.
      // Sem sessão nem nome de convidado, quem explica é a janela "Entrar no jogo"
      const identified = useAuthStore().isLoggedIn || !!guestName.value
      if (!joined.ok && res.game.status === 'waiting' && identified) error.value = joined.error
    } else {
      error.value = res.error
    }
    return res
  }

  function leaveGame() {
    if (activeGameId.value && !isPlayer.value) {
      socket.emit('game:spectate-leave', { gameId: activeGameId.value })
    } else if (game.value?.tournament && game.value.status === 'waiting') {
      // Encontro de torneio que ainda não começou: larga o lugar até voltar a carregar em "Jogar"
      socket.emit('game:leave', { gameId: activeGameId.value })
    }
    activeGameId.value = null
    game.value = null
    myColor.value = null
    error.value = ''
    chat.value = []
  }

  function applyState(state) {
    if (state.id !== activeGameId.value) return
    const before = game.value
    game.value = state
    receivedAt.value = Date.now()

    // As Coroas mudaram (inscrição paga ao começar, prémio quando o resultado fica gravado): atualiza o saldo da barra
    const started = state.status === 'playing' && before?.status !== 'playing'
    const saved = state.ratingChange && !before?.ratingChange
    const authStore = useAuthStore()
    if ((state.stakes || state.tournament) && authStore.isLoggedIn && (started || saved)) {
      authStore.fetchUser().catch(() => {})
    }
  }

  async function sendMove(from, path) {
    error.value = ''
    const res = await emitAck('game:move', { gameId: activeGameId.value, from, path })
    if (!res.ok) error.value = res.error
    return res
  }

  async function resign() {
    error.value = ''
    const res = await emitAck('game:resign', { gameId: activeGameId.value })
    if (!res.ok) error.value = res.error
    return res
  }

  async function offerDraw() {
    error.value = ''
    const res = await emitAck('game:draw-offer', { gameId: activeGameId.value })
    if (!res.ok) error.value = res.error
    else if (res.accepted === false) error.value = 'O bot recusou a proposta de empate.'
    return res
  }

  // Contas de teste: acaba o jogo já ('win' | 'loss' | 'draw')
  async function testFinish(result) {
    error.value = ''
    const res = await emitAck('game:test-finish', { gameId: activeGameId.value, result })
    if (!res.ok) error.value = res.error
    return res
  }

  async function answerDraw(accept) {
    error.value = ''
    const res = await emitAck('game:draw-answer', { gameId: activeGameId.value, accept })
    if (!res.ok) error.value = res.error
    return res
  }

  function sendChat(text) {
    return emitAck('game:chat', { gameId: activeGameId.value, text })
  }

  // Desforra no fim do jogo: devolve o id do jogo novo (ou do que o adversário já criou)
  async function rematch() {
    error.value = ''
    const res = await emitAck('game:rematch', { gameId: activeGameId.value })
    if (!res.ok) error.value = res.error
    return res
  }

  // Desafio a um jogador online (formulário no chat)
  function challenge(userId, options) {
    return emitAck('game:challenge', { userId, ...options })
  }

  async function cancelGame() {
    error.value = ''
    const res = await emitAck('game:cancel', { gameId: activeGameId.value })
    if (!res.ok) error.value = res.error
    return res
  }

  // ---------- Listeners Socket.IO (registados uma única vez na store) ----------
  socket.on('connect', () => {
    if (inLobby.value) joinLobby()
    else if (activeGameId.value) enterGame(activeGameId.value)
    else if (readSavedGuest()) restoreGuest()
  })

  socket.on('game:lobby', (list) => {
    lobbyGames.value = list
  })

  socket.on('game:state', (state) => {
    applyState(state)
  })

  socket.on('game:cancelled', ({ gameId, reason }) => {
    if (gameId !== activeGameId.value) return
    if (reason === 'declined')
      toast(`${game.value?.invited?.name ?? 'O adversário'} recusou o convite.`)
    cancelledGameId.value = gameId
  })

  // Convite para uma desforra ou um desafio: toca a sineta e fica no ecrã até se responder
  socket.on('game:invite', (invite) => {
    playSound('bell')
    const details = [MODE_LABELS[invite.mode], timeLabel(invite.timeControl)]
    if (invite.opening) details.push(openingLabel(invite.opening.type, invite.opening.number))
    toast(
      `${invite.from} ${invite.kind === 'rematch' ? 'pede uma desforra' : 'desafia-te para um jogo'}`,
      {
        id: invite.gameId,
        description: details.join(' · '),
        duration: Infinity,
        action: {
          label: 'Aceitar',
          onClick: () => router.push({ name: 'game', params: { id: invite.gameId } }),
        },
        cancel: {
          label: 'Recusar',
          onClick: () => emitAck('game:decline', { gameId: invite.gameId }),
        },
      },
    )
  })

  socket.on('game:invite-closed', ({ gameId }) => toast.dismiss(gameId))

  socket.on('game:chat', ({ gameId, message }) => {
    if (gameId === activeGameId.value) chat.value.push(message)
  })

  socket.on('game:error', ({ gameId, error: msg }) => {
    if (gameId === activeGameId.value) error.value = msg
  })

  return {
    guestName,
    lobbyGames,
    myActiveGame,
    waitingGames,
    liveGames,
    game,
    myColor,
    isPlayer,
    receivedAt,
    error,
    cancelledGameId,
    chat,
    becomeGuest,
    restoreGuest,
    joinLobby,
    leaveLobby,
    createGame,
    playTournamentMatch,
    enterGame,
    leaveGame,
    sendMove,
    resign,
    offerDraw,
    answerDraw,
    testFinish,
    cancelGame,
    sendChat,
    rematch,
    challenge,
  }
})
