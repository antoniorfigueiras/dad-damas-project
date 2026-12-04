# Alterações após a entrega intermédia

Registo das alterações feitas à plataforma depois da entrega intermédia, com o motivo de cada uma (em relação ao enunciado), o que muda na aplicação e como testar.

Contas de teste do seeder (password `password`): `test@example.com`, `second@example.com`, `player1@example.com`, `player2@example.com`.

---

## 1. Autenticação dos sockets com token Sanctum

**Problema.** O servidor WebSocket aceitava o utilizador enviado pelo cliente (`socket.emit('login', { id, name })`) sem o verificar. Qualquer pessoa podia fazer-se passar por outro jogador, o que não é aceitável quando há jogos competitivos, ranking e moedas (enunciado, secção 3).

**O que mudou.**
- O cliente envia o token Sanctum no handshake do Socket.IO (`io(url, { auth: { token } })`).
- O servidor WS valida o token com `GET /api/users/me` antes de aceitar a ligação (middleware `io.use`). Token inválido, expirado ou de uma conta bloqueada → ligação anónima (pode jogar como convidado).
- O servidor responde com o evento `session` `{ user }`; o frontend usa esse utilizador, não o que tem guardado.
- Login/logout no frontend voltam a ligar o socket com/sem token. Ao religar, o jogador volta automaticamente aos jogos em curso.

**Ficheiros.** `websockets/server.js`, `websockets/events/connection.js`, `websockets/events/game.js`, `websockets/GAME_EVENTS.md`, `frontend/src/stores/socket.js`, `frontend/src/stores/auth.js`.

**Como testar.**
1. Correr API, WS e frontend localmente (ver `README.md`). O WS usa `API_URL` (por omissão `http://localhost:8000`).
2. Fazer login com `test@example.com` → em "WebSockets Test" aparece `Connected` e o chat fica disponível.
3. Numa janela anónima, login com `second@example.com` → os dois aparecem na lista e trocam mensagens.
4. Na consola do browser: `io('http://localhost:3000', { auth: { token: 'falso' } })` → recebe `session` com `user: null`.
5. Iniciar um jogo, fazer refresh à página do jogo a meio → o jogador volta ao jogo com a mesma cor.

---

## 2. Jogos e partidas só podem ser gravados pelo servidor WS

**Problema.** Qualquer utilizador autenticado podia criar jogos (`POST /api/games`) e alterar resultados (`PATCH /api/games/{id}`, por exemplo mudar o `winner_user_id`), o mesmo para `/api/matches`. Isto comprometia estatísticas, ranking e prémios.

**O que mudou.**
- Removidas as rotas `POST`/`PATCH` de `/api/games` e `/api/matches` e os métodos `store`/`update` dos controllers.
- A única forma de gravar um jogo é `POST /api/ws/games`, protegida pelo token de serviço `WS_API_TOKEN`, que só o servidor WS conhece. O servidor WS é autoritativo (valida todos os lances com o motor de regras FPD), por isso é também quem grava o resultado.
- As rotas de leitura (`GET /api/games`, `GET /api/games/{id}`, `GET /api/matches`, ...) mantêm-se.

**Ficheiros.** `api/routes/api.php`, `api/app/Http/Controllers/GameController.php`, `api/app/Http/Controllers/MatchController.php`, `api/tests/Feature/ApiTest.php`.

**Como testar.**
- `cd api && php artisan test` (PHP 8.2+). O teste "jogadores não podem criar nem alterar jogos e partidas" confirma que essas rotas respondem `405` e que o vencedor não muda.
- Manualmente: com um token de jogador, `PATCH /api/games/1` → `405 Method Not Allowed`.

---

## 3. Base de dados persistente e segredo partilhado no Kubernetes

**Problema.**
- O ficheiro SQLite estava dentro do contentor do Laravel: sempre que o pod era recriado a base de dados era apagada. O enunciado (secção 5) exige que a instância em produção tenha dados realistas.
- O `WS_API_TOKEN` não estava configurado no cluster, por isso o servidor WS não gravava os jogos terminados.

**O que mudou.**
- `PersistentVolumeClaim` `laravel-db` (1 GiB, `longhorn`) montado em `/data`; o Laravel usa `DB_DATABASE=/data/database.sqlite`.
- `initContainer` `migrate`: em cada arranque cria o ficheiro se não existir e corre `php artisan migrate --force` (aplica migrations novas sem apagar dados).
- Estratégia `Recreate` no Laravel: o volume só pode estar montado num pod de cada vez.
- Secret `app-secrets` com o `WS_API_TOKEN`, usado pelo Laravel e pelo servidor WS. O valor não fica no git.
- `justfile`: o `kubectl-update` deixou de fazer `kubectl delete -f deployment` (apagava o volume) e passou a fazer `apply` + `rollout restart`. Novas receitas `kubectl-secret` e `laravel-seed`.

**Ficheiros.** `deployment/kubernetes-laravel.yml`, `deployment/kubernetes-ws.yml`, `justfile`.

**Deploy (uma vez).**
```bash
# 1. Criar o segredo (gerar um valor aleatório, por ex. com: openssl rand -hex 32)
just kubectl-secret <valor-gerado>

# 2. Build e push das imagens (api, ws e web mudaram nas tarefas 1 a 3)
just laravel-build && just laravel-push
just ws-build && just ws-push
just vue-build && just vue-push

# 3. O deployment antigo do Laravel não tinha estratégia Recreate; apagar só esse deployment
#    (não tinha dados persistentes) e aplicar tudo
kubectl -n dad-group-37 delete deployment laravel-app
kubectl apply -f deployment/

# 4. Popular a base de dados (só na primeira vez, com a BD vazia)
just laravel-seed
```

**Como testar.**
1. `kubectl -n dad-group-37 get pods` → todos `1/1 Running`; `kubectl -n dad-group-37 get pvc` → `laravel-db` `Bound`.
2. Login no frontend com `test@example.com`, depois `kubectl -n dad-group-37 rollout restart deployment/laravel-app`. Quando o pod voltar, o login continua a funcionar (os dados não se perderam).
3. Jogar um jogo casual entre `test@example.com` e `second@example.com` até ao fim (por exemplo, um desiste). `GET /api/games?mine=1` com o token de um deles mostra o jogo gravado.
4. Logs do WS sem erros de gravação: `kubectl -n dad-group-37 logs deploy/websocket-server`.

---

## 4. Sessão mantida depois de refresh

**Problema.** O token ficava só em memória: um refresh da página (ou abrir o link noutro separador) fazia logout, e quem estava a meio de um jogo perdia a ligação como jogador registado.

**O que mudou.**
- O token é guardado em `localStorage` (`damas-token`) no login e apagado no logout.
- Ao arrancar, a aplicação repõe a sessão antes de mostrar a primeira página: valida o token com `GET /api/users/me` e volta a ligar o socket com ele. Token inválido → é apagado e a aplicação abre sem sessão.
- Se a API responder `401` a qualquer pedido (token revogado, conta apagada), a sessão é terminada também no frontend e no socket.
- O logout limpa a sessão local mesmo que o pedido à API falhe.
- O cliente axios passou para `frontend/src/lib/api.js`, para ser usado pelas próximas stores.

**Ficheiros.** `frontend/src/lib/api.js`, `frontend/src/stores/auth.js`, `frontend/src/main.js`.

**Como testar.**
1. Login com `test@example.com` → fazer refresh (F5) → o nome continua na barra de navegação e "WebSockets Test" mostra o chat.
2. A meio de um jogo contra outro utilizador, fazer refresh → volta ao jogo com a mesma cor.
3. Em DevTools → Application → Local Storage, alterar `damas-token` para um valor qualquer e fazer refresh → a aplicação abre sem sessão e a chave é apagada.
4. Logout → a chave `damas-token` desaparece e um refresh mantém a sessão terminada.

---

## 5. Peões e carteira (compras e levantamentos)

**Enunciado.** Secção 3: jogos competitivos e torneios pagam inscrição numa moeda virtual; os jogadores compram moeda e levantam através do gateway de pagamentos, com uma taxa fixa de 10% em ambas as operações; os jogadores gerem a carteira e veem o histórico de transações. Anexo A: validação de `type`, `reference` e `value` também na plataforma.

**Regras definidas pelo grupo.**
- Moeda: **Peões**. Taxa de câmbio: **1 € = 10 Peões**.
- **Compra:** o jogador paga V € (inteiro de 1 a 99) e recebe V × 10 Peões menos 10%. Ex.: 10 € → 90 Peões (a plataforma fica com 1 €).
- **Levantamento:** o jogador recebe V € (inteiro de 1 a 99) e paga V × 10 Peões mais 10%. Ex.: receber 10 € custa 110 Peões. A taxa é cobrada em Peões porque o gateway só aceita valores inteiros em euros.
- Os administradores não têm carteira.
- Os valores estão em `api/config/wallet.php` (passam para as definições do administrador numa tarefa seguinte).

**O que mudou.**
- Base de dados: coluna `users.coins_balance` e tabela `coin_transactions` (tipo, estado, Peões com sinal, euros, taxa em euros, método e referência de pagamento, jogo associado). Os tipos `EntryFee`, `Prize`, `Refund` e `Bonus` já ficam preparados para os jogos competitivos e torneios.
- `App\Services\Wallet`: todas as alterações ao saldo passam por aqui, sempre com a transação registada na mesma transação da BD. O débito é um `UPDATE` condicional (`coins_balance >= custo`), por isso pedidos em simultâneo nunca deixam o saldo negativo.
- `App\Services\PaymentGateway`: validação das referências (MBWAY, PAYPAL, IBAN, MB, VISA) e chamadas a `/api/payments` e `/api/withdraws`. Erros: `422` do gateway → `422` com a mensagem; gateway em baixo → `503`; outro erro → `502`.
- Compra: só depois de o gateway aceitar é que o saldo é creditado.
- Levantamento: o saldo é debitado primeiro (transação `Pending`) para não poder ser gasto duas vezes; se o gateway recusar, a transação fica `Failed` e o saldo é reposto; se aceitar, fica `Completed`.
- Endpoints (autenticados): `GET /api/wallet`, `GET /api/wallet/transactions?type=`, `POST /api/wallet/purchases`, `POST /api/wallet/withdrawals` (corpo `{ type, reference, value }`).
- Frontend: página **Carteira** (`/wallet`, só com sessão iniciada) com saldo, formulário de compra/levantamento (mostra quantos Peões recebe ou quanto custa antes de confirmar, valida a referência enquanto se escreve) e histórico paginado com filtro por tipo. Ligação "Carteira" na barra de navegação para jogadores.

**Ficheiros.** `api/database/migrations/2026_12_04_100000_create_coin_transactions_table.php`, `api/config/wallet.php`, `api/app/Models/CoinTransaction.php`, `api/app/Models/User.php`, `api/app/Services/Wallet.php`, `api/app/Services/PaymentGateway.php`, `api/app/Exceptions/PaymentFailedException.php`, `api/app/Http/Controllers/WalletController.php`, `api/routes/api.php`, `api/tests/Feature/WalletTest.php`, `api/.env.example`, `frontend/src/lib/payments.js`, `frontend/src/stores/wallet.js`, `frontend/src/pages/wallet/WalletPage.vue`, `frontend/src/router/index.js`, `frontend/src/components/layout/NavBar.vue`.

**Como testar.**
- Automático: `cd api && php artisan migrate && php artisan test` → `WalletTest` cobre compra, validação de todas as referências e valores, recusa do gateway, levantamento, saldo insuficiente, reposição do saldo e acesso de administradores. O gateway é simulado com `Http::fake`.
- Manual (usa o gateway real da cadeira):
  1. Login com `test@example.com` → Carteira → Comprar, MB WAY `915785345`, 5 € → saldo 45 Peões e transação "Compra · Concluída".
  2. Comprar com MB WAY `901645932` (conta inexistente no gateway) → erro do gateway e o saldo não muda.
  3. Comprar com MB WAY `915785345` e 6 € (acima do limite MB WAY de 5 €) → recusado pelo gateway.
  4. Escrever uma referência mal formatada (ex.: `12345`) → o botão fica desativado; via API (`curl`/Postman) responde `422` sem chamar o gateway.
  5. Levantar 2 € para IBAN `PT50123456781234567812349` → custa 22 Peões, transação "Levantamento · Concluída".
  6. Levantar para IBAN `XX50123456781234567812349` → erro do gateway, transação "Falhada" e saldo reposto.
  7. Tentar levantar mais do que o saldo permite → "Saldo insuficiente".

---

## 6. Jogos competitivos: inscrição, prémio e rating Elo

**Enunciado.** Secção 3: os ranks dos jogadores são influenciados apenas por jogos competitivos a dois e por torneios; os jogos competitivos têm uma inscrição paga na moeda virtual; os vencedores recebem prémios; os jogos competitivos são sempre públicos. Secção 4: resiliência e consistência dos dados.

**Regras definidas pelo grupo.**
- Inscrição de **10 Peões** por jogador, cobrada aos dois quando o jogo começa.
- O vencedor recebe o pote menos 10% para a plataforma: **18 Peões**.
- Empate: a inscrição é devolvida aos dois.
- Rating **Elo**: todos começam com **1200**, K = 32, mínimo 100. Com ratings iguais, quem ganha sobe 16 e quem perde desce 16. Ganhar a alguém 400 pontos acima dá +29; ganhar a alguém 400 pontos abaixo dá só +3. O valor inicial é uma convenção (só a diferença entre ratings conta) e deixa margem para não chegar a valores negativos.
- Só os jogos competitivos (e, mais tarde, os de torneio) alteram o rating. Os jogos casuais ficam gravados mas não contam.
- Jogos competitivos têm sempre relógio (sem relógio, um jogador podia prender o adversário indefinidamente) e são sempre públicos.
- Valores em `api/config/games.php`.

**O que mudou.**
- Base de dados: `users.rating` (1200) e, em `games`, `mode` (`Casual`, `Ranked`, `Tournament`), `entry_fee` e a variação de rating de cada jogador.
- O jogo passa a ser registado na API quando **começa** e fechado quando **termina** (antes era gravado só no fim). É no início que a inscrição é cobrada; se um dos jogadores não tiver saldo, nada é cobrado a ninguém e o jogo não começa.
- `App\Services\GameService`: início (cobra as inscrições numa única transação da BD), fim (prémio ou reembolso + Elo) e interrupção (reembolso). O fim é idempotente: se o servidor WS repetir o pedido, o prémio não é pago duas vezes.
- Endpoints internos do servidor WS (token `WS_API_TOKEN`): `GET /api/ws/users/{id}`, `POST /api/ws/games`, `POST /api/ws/games/{id}/end`, `POST /api/ws/games/interrupt`.
- Novo endpoint público `GET /api/settings` (moeda, taxas, inscrição e prémio). `GET /api/leaderboards` passa a ter `top_ratings` (só jogadores com jogos competitivos). `GET /api/users/me/statistics` inclui o `rating`.
- Servidor WS:
  - antes de criar ou entrar num jogo competitivo, confirma na API que o jogador tem saldo; o rating de cada jogador aparece no jogo;
  - enquanto a API regista o jogo, ninguém mais pode entrar; se o criador já não tiver saldo nesse momento, o jogo é cancelado;
  - no fim, envia o resultado à API (com novas tentativas se a API estiver em baixo) e mostra a variação de rating aos jogadores e espectadores;
  - **resiliência:** os jogos vivem na memória do servidor WS. Se este reiniciar, ao arrancar pede à API para marcar como `Interrupted` os jogos que começaram antes do arranque e devolver as inscrições, para nenhum jogador perder Peões por uma falha do servidor.
  - chamadas à API concentradas em `websockets/api.js`.
- Frontend:
  - Lobby: rating e saldo do jogador, explicação da inscrição e do prémio ao escolher "Competitivo", aviso com ligação para a Carteira quando não há saldo, opção "Sem relógio" desativada nos competitivos, inscrição visível nos jogos abertos.
  - Jogo: rating de cada jogador, inscrição, variação de rating no fim e mensagem com o que se ganhou/perdeu em Peões.
  - Corrigido: quando não era possível entrar num jogo à espera (ex.: sem saldo), a página passava a modo espectador sem mostrar o motivo.

**Ficheiros.** `api/database/migrations/2026_12_05_100000_add_ranked_games.php`, `api/config/games.php`, `api/app/Services/GameService.php`, `api/app/Exceptions/InsufficientCoinsException.php`, `api/app/Http/Controllers/WsGameController.php`, `api/app/Http/Controllers/SettingsController.php`, `api/app/Http/Controllers/StatisticsController.php`, `api/app/Models/Game.php`, `api/app/Models/User.php`, `api/routes/api.php`, `api/tests/Feature/ApiTest.php`, `api/tests/Feature/RankedGameTest.php`, `websockets/api.js`, `websockets/index.js`, `websockets/events/connection.js`, `websockets/events/game.js`, `websockets/game/persist.js`, `websockets/GAME_EVENTS.md`, `frontend/src/stores/settings.js`, `frontend/src/stores/game.js`, `frontend/src/pages/game/LobbyPage.vue`, `frontend/src/pages/game/GamePage.vue`, `frontend/src/components/game/PlayerBar.vue`.

**Como testar.**
- Automático: `cd api && php artisan migrate && php artisan test` → `RankedGameTest` cobre cálculo do prémio e do Elo, cobrança das inscrições, falta de saldo (ninguém paga), prémio pago uma só vez, empate, vencedor inválido, jogos casuais sem efeito no saldo/rating, interrupção com reembolso e leaderboard de rating.
- Manual (API, WS e frontend a correr, com o mesmo `WS_API_TOKEN` em `api/.env` e `websockets/.env`):
  1. Janela A com `test@example.com`, janela anónima B com `second@example.com`. Comprar pelo menos 10 Peões em ambas (Carteira).
  2. A: Jogar → Competitivo → Criar. O lobby mostra rating 1200, saldo e as condições; o jogo aparece em B com "inscrição 10 Peões".
  3. B: Entrar → o jogo começa; os dois perderam 10 Peões (Carteira → "Inscrição").
  4. A desiste → A vê "Perdeste a inscrição de 10 Peões" e −16; B vê "Recebeste 18 Peões" e +16. Na Carteira de B aparece "Prémio +18".
  5. Repetir com um jogador sem saldo → "Precisas de 10 Peões para jogar um jogo competitivo" e o botão Criar fica desativado.
  6. Resiliência: começar um jogo competitivo, parar e voltar a arrancar o servidor WS (`npm run dev`) → o jogo fica `Interrupted` (`GET /api/games/{id}`) e os dois recebem "Reembolso +10".

## 7. Torneios

**Enunciado.** Secção 3: a plataforma organiza torneios com inscrição paga na moeda virtual; os vencedores e os vencedores de cada fase recebem prémios; os jogos competitivos e de torneio contam para o rating e são públicos (qualquer pessoa pode assistir). Os torneios são criados e geridos pelos administradores.

**Regras definidas pelo grupo.**
- Eliminação direta, quadros de **4, 8 ou 16** jogadores. O quadro é sorteado quando o torneio começa: automaticamente quando fica completo, ou antes, pelo administrador, com pelo menos 2 inscritos. Se faltarem jogadores, há **isenções** na 1.ª ronda (o isento passa logo à ronda seguinte).
- A inscrição é paga no momento da inscrição. Sair do torneio ou o torneio ser cancelado (só antes de começar) devolve a inscrição.
- Prémios no fim do torneio: a plataforma fica com 10% do pote; do resto, o **finalista** recebe 30%, cada **semifinalista** vencido 10% e o **campeão** fica com o restante. Ex.: 8 jogadores × 10 Peões = 80 → taxa 8, pote 72 → campeão 37, finalista 21, semifinalistas 7 cada.
- Cada jogo de torneio conta para o rating Elo (como nos competitivos), mas não tem prémio próprio.
- **Empate:** o jogo repete-se com as cores trocadas; se voltar a empatar, passa quem jogou com as pretas.
- Falta de comparência: o administrador pode dar a vitória a um dos jogadores de um encontro que ainda não começou.
- Valores em `api/config/games.php`.

**O que mudou.**
- Base de dados: tabelas `tournaments`, `tournament_players` (ronda de eliminação, classificação final e prémio) e `tournament_matches` (quadro: ronda, posição, jogadores, vencedor, jogo); `games.tournament_match_id` e `coin_transactions.tournament_id`.
- `App\Services\TournamentService`: inscrição (com o limite de jogadores garantido por UPDATE condicional), saída, cancelamento, sorteio do quadro, avanço do vencedor para a ronda seguinte, repetição em caso de empate e pagamento dos prémios. O `GameService` passa a tratar jogos `Tournament`: só começam se o encontro estiver pronto e com as cores do quadro; no fim aplicam o Elo e avançam o quadro; se forem interrompidos, o encontro volta a poder ser jogado.
- Middleware `EnsureUserIsAdmin` (403 para quem não é administrador) e conta `admin@example.com` no seeder.
- Endpoints:
  - públicos: `GET /api/tournaments`, `GET /api/tournaments/{id}` (jogadores, classificação, quadro e prémios);
  - jogadores: `POST` e `DELETE /api/tournaments/{id}/registration`;
  - administradores: `POST /api/tournaments`, `POST /api/tournaments/{id}/start`, `POST /api/tournaments/{id}/cancel`, `POST /api/tournament-matches/{id}/walkover`;
  - servidor WS: `GET /api/ws/tournament-matches/{id}`.
- `GET /api/leaderboards`: `top_ratings` passa a incluir quem só jogou torneios.
- Servidor WS: novo evento `game:tournament { matchId }`. Abre o jogo do encontro com os lugares reservados aos dois jogadores (cores e ritmo do torneio); o jogo começa quando os dois estão na página do jogo. Ninguém mais pode entrar como jogador, mas todos podem assistir. Se os dois abrirem o encontro ao mesmo tempo, é criado um só jogo.
- Frontend: página **Torneios** (lista e, para o administrador, formulário de criação) e página de cada torneio (informação, prémios, inscrição/saída, botão "Jogar" para o encontro do jogador, quadro com "Assistir" nos jogos a decorrer, classificação e ações do administrador). A página atualiza-se a cada 5 s. No jogo aparece o nome do torneio e a ronda, e o botão de voltar leva ao torneio.

**Ficheiros.** `api/database/migrations/2026_12_06_100000_create_tournaments_table.php`, `api/config/games.php`, `api/app/Models/Tournament.php`, `api/app/Models/TournamentPlayer.php`, `api/app/Models/TournamentMatch.php`, `api/app/Models/Game.php`, `api/app/Models/CoinTransaction.php`, `api/app/Services/TournamentService.php`, `api/app/Services/GameService.php`, `api/app/Http/Middleware/EnsureUserIsAdmin.php`, `api/app/Http/Controllers/TournamentController.php`, `api/app/Http/Controllers/WsGameController.php`, `api/app/Http/Controllers/StatisticsController.php`, `api/routes/api.php`, `api/database/seeders/DatabaseSeeder.php`, `api/tests/Feature/TournamentTest.php`, `websockets/events/game.js`, `websockets/game/persist.js`, `websockets/GAME_EVENTS.md`, `frontend/src/lib/tournaments.js`, `frontend/src/lib/gameClient.js`, `frontend/src/stores/game.js`, `frontend/src/pages/tournaments/TournamentsPage.vue`, `frontend/src/pages/tournaments/TournamentPage.vue`, `frontend/src/pages/game/GamePage.vue`, `frontend/src/router/index.js`, `frontend/src/components/layout/NavBar.vue`.

**Como testar.**
- Automático: `cd api && php artisan migrate:fresh --seed && php artisan test` → `TournamentTest` cobre criação só por administradores, repartição do pote, inscrição paga e arranque com o quadro completo, falta de saldo, saída e cancelamento com reembolso, isenções com 3 jogadores, torneio completo com prémios e rating, empate com repetição e segundo empate, cores erradas e encontro indisponível, interrupção e vitória por falta de comparência.
- Manual (API, WS e frontend a correr):
  1. `admin@example.com` → Torneios → criar "Taça de teste" com inscrição 10 e 4 jogadores.
  2. `test@example.com` e `second@example.com` (com pelo menos 10 Peões) abrem o torneio e carregam em "Inscrever-me" → o saldo desce 10 e aparecem na lista de jogadores.
  3. Admin → "Começar agora" → o quadro é sorteado (uma final com os dois).
  4. Os dois jogadores carregam em "Jogar" → o jogo começa quando ambos estão na página. Numa terceira janela, o jogo aparece em "Ao vivo" no lobby e no quadro com "Assistir".
  5. Um dos jogadores desiste → o torneio fica "Terminado"; o campeão recebe 13 Peões e o finalista 5 (2 × 10 = 20, taxa 2, pote 18), e os ratings mudam.
  6. Repetir com um empate por acordo (é preciso chegar a 8 peças ou menos, com uma dama de cada lado) → o encontro volta a "Jogar" com as cores trocadas.

## 8. Identidade visual

**Enunciado.** Interface final da aplicação (a entrega intermédia ainda tinha o aspeto de teste: "DAD Intermediate Submission" e menu "Testing").

**O que mudou.**
- Nome e logótipo: **Dama Lusa** (duas peças sobrepostas, SVG em `AppLogo.vue`).
- Cores (variáveis do tema em `index.css`): papel creme, tinta escura, azul de azulejo, madeira no tabuleiro e dourado para os Peões. Títulos em Fraunces e texto em Instrument Sans.
- Cartões e botões com contorno escuro e sombra deslocada; os botões "afundam" ao clicar.
- Barra de navegação nova (Jogar, Torneios, Chat, Carteira, saldo em Peões e nome do utilizador) com uma faixa de azulejo; o menu "Testing" saiu e `/` abre o lobby.
- Tabuleiro em madeira e peças com relevo; a peça selecionada levanta-se.
- Cada página entra com uma pequena animação de deslize.
- Conteúdo um pouco mais largo (`max-w-6xl`), para a tabela da carteira e o quadro dos torneios caberem sem cortes.

**Ficheiros.** `frontend/index.html`, `frontend/src/index.css`, `frontend/src/App.vue`, `frontend/src/router/index.js`, `frontend/src/components/layout/AppLogo.vue`, `frontend/src/components/layout/NavBar.vue`, `frontend/src/components/ui/button/index.js`, `frontend/src/components/ui/card/Card.vue`, `frontend/src/components/game/DamasBoard.vue`, `frontend/src/components/game/PlayerBar.vue`, `frontend/src/pages/game/GamePage.vue`, `frontend/src/pages/tournaments/TournamentsPage.vue`, `frontend/src/pages/tournaments/TournamentPage.vue`, `frontend/src/pages/wallet/WalletPage.vue`, `frontend/src/lib/tournaments.js`.

**Como testar.** `cd frontend && npm run dev` e percorrer Jogar, um jogo, Torneios e Carteira. Não há alterações na API nem no servidor WS.
