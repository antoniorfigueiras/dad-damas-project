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
