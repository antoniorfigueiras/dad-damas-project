# Ferramentas e ficheiros

Para que serve cada ferramenta que usámos e o que faz cada ficheiro do projeto. Para perceber primeiro o que é a plataforma, ver o [`projeto.md`](projeto.md).

---

## 1. Ferramentas

### API (`api/`)
| Ferramenta | Para que a usamos |
|---|---|
| PHP 8.5 e Laravel 13 | a API REST |
| Laravel Sanctum | os tokens de login (cada login gera um token, que o site manda em todos os pedidos) |
| SQLite | a base de dados, num só ficheiro |
| Pest | os testes automáticos da API |
| Composer | instalar as dependências do PHP |

### Servidor WS (`websockets/`)
| Ferramenta | Para que a usamos |
|---|---|
| Node.js | corre o servidor |
| Socket.IO 4 | a ligação em tempo real com o browser (lances, lobby, chat, convites) |
| `node --test` | os testes do motor do jogo e das aberturas (vem com o Node, não precisa de instalar nada) |
| nodemon | reinicia o servidor sozinho quando se muda o código (`npm run dev`) |
| Bun | corre o servidor dentro do contentor, no cluster |

### Site (`frontend/`)
| Ferramenta | Para que a usamos |
|---|---|
| Vue 3 e Vite | o site e o servidor de desenvolvimento |
| Vue Router | as páginas e o redirecionamento para o login |
| Pinia | os stores, onde fica o estado partilhado (sessão, jogo, chat, carteira) |
| axios | os pedidos à API |
| socket.io-client | a ligação ao servidor WS |
| Tailwind CSS 4 | o estilo das páginas |
| shadcn-vue (com reka-ui, class-variance-authority e cn) | os componentes base: botões, cartões, campos, avatar, avisos |
| tw-animate-css | as animações de entrada das páginas e dos cartões |
| @lucide/vue | os ícones |
| @vueuse/core | a janela de escolher ficheiro, na foto de perfil |
| vue-sonner | os avisos no canto do ecrã (convites para jogar) |
| Web Audio API (do próprio browser) | os sons do jogo, gerados na hora, sem ficheiros de áudio |
| ESLint, oxlint e Prettier | verificar e formatar o código |

### Deploy
| Ferramenta | Para que a usamos |
|---|---|
| Docker | uma imagem para cada parte: FrankenPHP para a API, nginx para o site, Bun para o servidor WS |
| Kubernetes | corre as três partes no cluster da ESTG |
| Registry da ESTG | onde ficam as imagens (`registry-172.22.21.115.sslip.io`) |
| just | atalhos para os comandos de build, push e deploy (`justfile`) |

### Serviços de fora
| Serviço | Para que o usamos |
|---|---|
| Gateway de pagamentos da cadeira | compras e levantamentos de Coroas (`https://dad-payments-api.vercel.app`) |
| Google Fonts | as letras Source Serif 4, Source Sans 3, JetBrains Mono e Kalam |

---

## 2. Raiz do projeto

| Ficheiro | O que é |
|---|---|
| `README.md` | apresentação curta e arranque rápido |
| `justfile` | atalhos do `just` para build, push e deploy |
| `database_schema.png` | o esquema da base de dados de que partimos |
| `docs/` | esta documentação |
| `deployment/` | Dockerfiles e ficheiros do Kubernetes (ver a secção 6) |

---

## 3. API (`api/`)

### Controllers (`app/Http/Controllers/`)
Recebem os pedidos, validam os dados e respondem. O trabalho mais pesado está nos serviços.

| Ficheiro | O que faz |
|---|---|
| `AuthController.php` | registo, login e logout. Uma conta bloqueada não entra |
| `UserController.php` | o próprio perfil: ver, mudar dados e password, foto, apagar a conta |
| `WalletController.php` | saldo, transações, compras e levantamentos |
| `ShopController.php` | a loja: catálogo, compras e o tabuleiro e as peças em uso |
| `GameController.php` | lista de jogos (com filtros) e detalhe de um jogo com os lances, para o replay. Os jogos casuais só os veem os dois jogadores |
| `MatchController.php` | consulta da tabela `matches` (vinha do esquema inicial) |
| `TournamentController.php` | lista, detalhe, inscrição e, para o administrador, criar, começar, cancelar e dar vitória por falta de comparência |
| `WsGameController.php` | pedidos que só o servidor WS pode fazer: início, fim e interrupção dos jogos |
| `SettingsController.php` | as regras públicas: moeda, taxa, inscrição e prémio dos competitivos |
| `StatisticsController.php` | totais da plataforma, rankings e estatísticas do próprio jogador |

### Serviços (`app/Services/`)
A lógica do dinheiro e dos resultados está aqui, e não nos controllers. O seeder usa os mesmos serviços.

| Ficheiro | O que faz |
|---|---|
| `Wallet.php` | creditar e debitar Coroas. Cada movimento fica registado e o saldo nunca fica negativo, mesmo com dois pedidos ao mesmo tempo |
| `PaymentGateway.php` | valida as referências (MB WAY, PayPal, IBAN, MB, Visa) e fala com o gateway da cadeira |
| `GameService.php` | início e fim dos jogos: cobra inscrições, paga prémios, devolve no empate, calcula o Elo. O fim só é tratado uma vez |
| `TournamentService.php` | inscrições, sorteio do quadro, avanço dos vencedores, repetição nos empates e prémios |
| `Shop.php` | o que cada jogador tem, o preço dos pacotes e as compras (débito e artigos na mesma transação) |

### Outros ficheiros da API
| Ficheiro | O que faz |
|---|---|
| `app/Http/Middleware/EnsureUserIsAdmin.php` | só deixa passar administradores |
| `app/Http/Middleware/VerifyWsToken.php` | só deixa passar o servidor WS (confirma o `WS_API_TOKEN`) |
| `app/Exceptions/InsufficientCoinsException.php` | erro "X não tem N Coroas para a inscrição." |
| `app/Exceptions/PaymentFailedException.php` | erro quando o gateway recusa ou não responde |
| `app/Models/` | um modelo por tabela: `User`, `Game`, `GameMatch`, `CoinTransaction`, `Tournament`, `TournamentPlayer`, `TournamentMatch`, `UserItem` |
| `config/games.php` | Elo, rating mínimo, inscrição e prémio dos competitivos, tamanhos e prémios dos torneios |
| `config/wallet.php` | moeda, Coroas por euro, taxa, limites e endereço do gateway |
| `config/shop.php` | os artigos da loja com o preço e os pacotes com o desconto |
| `config/services.php` | onde se lê o `WS_API_TOKEN` |
| `routes/api.php` | todas as rotas da API |
| `database/migrations/` | as tabelas (ver abaixo) |
| `database/seeders/DatabaseSeeder.php` | as contas de teste. Pode correr mais do que uma vez |
| `database/seeders/DemoDataSeeder.php` | os dados de exemplo: 30 jogadores, cerca de 140 jogos, compras e 5 torneios |
| `database/seeders/data/games.json` | 180 jogos com lances reais, gerados pelo bot, usados pelo seeder |
| `tests/Feature/` | os testes automáticos (ver o [`validacao.md`](validacao.md)) |
| `deployment/Caddyfile` | configuração do servidor web dentro da imagem da API |

### Rotas da API
Todas começam por `/api`.

| Quem pode | Rotas |
|---|---|
| Qualquer pessoa | `POST /login`, `POST /register`, `GET /settings`, `GET /tournaments`, `GET /tournaments/{id}`, `GET /statistics`, `GET /leaderboards` |
| Com sessão | `POST /logout`; `GET`, `PUT` e `DELETE /users/me`; `POST` e `DELETE /users/me/photo`; `GET /users/me/statistics` |
| Com sessão (carteira) | `GET /wallet`, `GET /wallet/transactions`, `POST /wallet/purchases`, `POST /wallet/withdrawals` |
| Com sessão (jogos) | `GET /games`, `GET /games/{id}`, `GET /matches`, `GET /matches/{id}` |
| Com sessão (torneios) | `POST` e `DELETE /tournaments/{id}/registration` |
| Com sessão (loja) | `GET /shop`, `POST /shop/purchases`, `PUT /users/me/collection` |
| Administrador | `POST /tournaments`, `POST /tournaments/{id}/start`, `POST /tournaments/{id}/cancel`, `POST /tournament-matches/{id}/walkover` |
| Só o servidor WS | `GET /ws/users/{id}`, `GET /ws/tournament-matches/{id}`, `POST /ws/games`, `POST /ws/games/{id}/end`, `POST /ws/games/interrupt` |

### Tabelas
![Diagrama da base de dados](base-de-dados.png)

| Tabela | O que guarda |
|---|---|
| `users` | contas: tipo (A administrador, P jogador), nickname, foto, bloqueado, saldo de Coroas, rating. As contas apagadas ficam marcadas (soft delete), para o histórico dos outros não se estragar |
| `games` | cada jogo: jogadores (`player1` joga de Brancas), modo, ritmo, abertura, resultado, motivo, lances, capturas, inscrição e variação de rating |
| `user_items` | o que cada jogador comprou na loja (ex.: `board:azulejo`) e a transação em que pagou |
| `coin_transactions` | cada movimento de Coroas: tipo (inclui `Shop`, as compras na loja), estado, euros, método e referência de pagamento, jogo ou torneio a que se refere |
| `tournaments` | torneios: inscrição, tamanho, ritmo, estado, vencedor |
| `tournament_players` | inscritos em cada torneio: ronda em que saíram, posição final, prémio |
| `tournament_matches` | encontros do quadro: ronda, posição, jogadores, vencedor, jogo, repetições |
| `matches` | vinha do esquema inicial (partidas com vários jogos). A API deixa consultá-la, mas os jogos da plataforma não a preenchem |
| `admin_logs` | ações dos administradores: quem fez, ação, utilizador afetado, motivo e pormenores |
| `settings` | definições da plataforma (chave e valor) e quem as mudou |
| `personal_access_tokens` | os tokens do Sanctum |

---

## 4. Servidor WS (`websockets/`)

| Ficheiro | O que faz |
|---|---|
| `index.js` | arranca o servidor e pede à API para interromper os jogos que ficaram a meio |
| `server.js` | cria o servidor Socket.IO e liga os três grupos de eventos |
| `api.js` | faz os pedidos à API. Nunca lança erro, devolve sempre `{ ok, status, data }` |
| `events/connection.js` | quando alguém se liga: confirma o token na API, mantém a lista de quem está online |
| `events/chat.js` | o chat privado entre jogadores |
| `events/game.js` | tudo o que é jogo: lobby, criar e entrar, lances, relógios, empates, desistências, abandono, espectadores, chat do jogo, desforra, desafios e torneios |
| `game/engine.js` | o motor das regras da FPD. Não depende de nada: recebe uma posição e devolve os lances legais e a posição seguinte |
| `game/bot.js` | o bot (minimax com cortes alfa-beta, 4 níveis) |
| `game/openings.js` | as 43 aberturas a 2 lances e as 301 a 3 lances da FPD, e o código que as joga |
| `game/persist.js` | avisa a API do início e do fim de cada jogo, e volta a tentar se a API não responder |
| `state/connection.js` | quem está online (uma pessoa pode ter vários separadores abertos) |
| `state/games.js` | os jogos em memória; um jogo terminado sai ao fim de 5 minutos |
| `game/engine.test.js`, `game/openings.test.js` | os testes (ver o [`validacao.md`](validacao.md)) |
| `scripts/gerar-jogos-seed.js` | gera o `games.json` do seeder, com o bot a jogar contra ele próprio. Dá sempre os mesmos jogos |
| `GAME_EVENTS.md` | a lista completa dos eventos do jogo, com o que cada um recebe e devolve |
| `.env.example` | as variáveis: `PORT`, `API_URL`, `WS_API_TOKEN` |

### Eventos principais
| Evento | Para quê |
|---|---|
| `session`, `users` | o servidor diz quem somos e quem está online |
| `chat-message` | mensagem privada entre dois jogadores |
| `game:guest` | entrar como convidado, com um nome |
| `game:lobby` | receber a lista de jogos abertos e ao vivo |
| `game:create`, `game:join`, `game:cancel` | criar, entrar e cancelar um jogo |
| `game:spectate`, `game:get` | assistir e pedir o estado de um jogo |
| `game:move` | jogar um lance |
| `game:resign`, `game:draw-offer`, `game:draw-answer` | desistir e propor ou responder a empate |
| `game:chat` | mensagem no chat do jogo |
| `game:rematch`, `game:challenge`, `game:decline` | desforra, desafio e recusar um convite |
| `game:tournament`, `game:leave` | abrir o jogo de um encontro do torneio e largar o lugar |
| `game:state`, `game:ended` | o servidor manda o estado do jogo e o resultado |
| `game:player-away`, `game:player-back` | um jogador saiu ou voltou |
| `game:invite`, `game:invite-closed`, `game:cancelled` | convites e jogos cancelados |

---

## 5. Site (`frontend/src/`)

### Páginas (`pages/`)
| Ficheiro | Página |
|---|---|
| `game/LobbyPage.vue` | Jogar |
| `game/GamePage.vue` | o jogo |
| `tournaments/TournamentsPage.vue` | lista de torneios |
| `tournaments/TournamentPage.vue` | um torneio |
| `history/HistoryPage.vue` | Histórico |
| `history/ReplayPage.vue` | replay de um jogo: plaquinhas dos jogadores, controlos e a ficha "O jogo" com o marcador |
| `wallet/WalletPage.vue` | Carteira |
| `profile/ProfilePage.vue` | Perfil |
| `shop/ShopPage.vue` | Loja (a papelaria) |
| `auth/LoginPage.vue`, `auth/RegisterPage.vue` | Entrar e Criar conta |
| `NotFoundPage.vue` | Página não encontrada |

O que se encontra em cada página está no [`projeto.md`](projeto.md), secção 7.

### Componentes (`components/`)
| Ficheiro | O que faz |
|---|---|
| `layout/NavBar.vue` | a barra de cima |
| `layout/AppLogo.vue` | o logótipo |
| `layout/AppFooter.vue` | o rodapé: o nome e, por baixo, a calçada |
| `layout/PageHeader.vue` | o título da página pintado como um letreiro, com o texto ao lado |
| `layout/ResultStamp.vue` | o carimbo de um resultado (Vitória, Derrota, Empate, …), de contorno ou cheio |
| `layout/ChoiceGroup.vue` | opções lado a lado em que só uma fica escolhida (modo, ritmo, …), circulada à mão |
| `layout/EmptyState.vue` | as páginas vazias: uma fila de azulejos com um a faltar e a frase por baixo |
| `layout/LoadingState.vue` | a carregar: uma peça a saltar numa fila de casas, com o texto à mão (o CSS está no `index.css`, porque o `index.html` usa o mesmo ao arrancar) |
| `layout/CoinIcon.vue` | a moeda das Coroas: dourada, com uma coroa cunhada e a borda serrilhada |
| `layout/RatingIcon.vue` | a medalha do clube ao lado do rating, na barra de cima |
| `layout/UserAvatar.vue` | a foto do jogador, ou a inicial se não tiver foto |
| `layout/AuthPanel.vue` | o cartão sobre azulejos das páginas Entrar e Criar conta, com o título de ficha do impresso |
| `layout/TelefoniaPanel.vue` | o ícone da barra de cima e a Telefonia, um rádio de válvulas por cima da página: escala com os ambientes, teclas da música e botões de volume (música, ambiente, efeitos) |
| `game/DamasBoard.vue` | o tabuleiro: clicar e arrastar, marcas dos lances possíveis, animações salto a salto, peças arrumadas no início, a segunda peça na promoção e as capturadas a sair para o lado de quem as apanhou. Desenhado com o tabuleiro e as peças escolhidos no Perfil |
| `game/MiniBoard.vue` | um tabuleiro pequeno, só para ver (Entrar, Criar conta e página não encontrada) |
| `game/CafeTable.vue` | uma mesa de café vista de cima para o lobby: tampo de mármore, cadeiras de palhinha e o tabuleiro do Perfil, ou vazia, só com uma chávena |
| `game/ChessClock.vue` | o relógio de clube em SVG: dois mostradores com ponteiros, a bandeira que levanta e cai, e as plaquinhas com o nome e o tempo |
| `game/PlayerBar.vue` | a plaquinha de cada jogador: foto, cor, nome, rating e peças capturadas (e o relógio, no telemóvel) |
| `game/BotFace.vue` | o retrato de cada bot do café, do nível 1 ao 4 |
| `game/MoveHistory.vue` | a folha de jogo com os lances (no jogo e no replay): o lance novo escrito letra a letra e uma coroa nos lances de dama |
| `game/GameChat.vue` | a conversa do jogo |
| `game/GameResult.vue` | a ficha do resultado no fim do jogo: marcador (1 – 0, 0 – 1 ou ½ – ½), carimbo, rating e Coroas |
| `chat/ChatUserList.vue` | lista de jogadores online |
| `chat/ChatDock.vue` | as conversas no canto de todas as páginas: aba, lista, janelas, envelopes e, no telemóvel, o ecrã inteiro |
| `chat/ChatConversation.vue` | as mensagens com um jogador e o campo para escrever |
| `chat/ChallengeForm.vue` | o postal de convite para desafiar alguém |
| `shop/ShopShelf.vue` | uma prateleira da loja, que se arrasta para o lado |
| `shop/MyCollection.vue` | A minha coleção, no Perfil: escolher o tabuleiro e as peças (o que está em uso fica circulado), e ver como fica |
| `shop/ShopArticle.vue` | um artigo da montra: caixa, saco, cassete ou embrulho, com a etiqueta do preço |
| `ui/` | os componentes base do shadcn-vue (botão, cartão, campo, etiqueta, avatar, avisos), com o aspeto de papel do clube |

### Stores (`stores/`)
| Ficheiro | O que guarda |
|---|---|
| `auth.js` | a sessão: token, utilizador, login, registo, perfil. Guarda o token no browser para aguentar um F5 |
| `socket.js` | a ligação ao servidor WS, quem está online, o chat privado e as conversas abertas no canto |
| `game.js` | o jogo atual, o lobby, o nome de convidado, os convites e o chat do jogo |
| `wallet.js` | saldo e transações; atualiza o saldo da barra de cima |
| `settings.js` | as regras públicas que vêm da API (moeda, inscrição, prémio) |
| `shop.js` | a loja: o que há, o que se tem, comprar e escolher o tabuleiro e as peças |

### Ajudas (`lib/`)
| Ficheiro | O que faz |
|---|---|
| `api.js` | o axios já com o endereço da API e o token |
| `gameClient.js` | enviar eventos ao servidor WS com resposta, os ritmos, os nomes dos modos, das aberturas e dos motivos de fim |
| `board.js` | a numeração das casas do tabuleiro |
| `shop.js` | os nomes e os desenhos (SVG) dos tabuleiros e das peças, e as músicas da loja. O tabuleiro das mesas do lobby é feito uma vez como imagem e reutilizado |
| `replay.js` | refaz as posições de um jogo a partir dos lances guardados |
| `countUp.js` | o saldo de Coroas a contar até ao valor novo |
| `history.js` | textos do histórico: resultado, modo, ritmo, variação de rating |
| `payments.js` | os métodos de pagamento e a validação das referências |
| `tournaments.js` | estados, tamanhos e nomes das rondas dos torneios |
| `sounds.js` | os sons do jogo, da mensagem nova, das moedas, dos pionés, do relógio, da sineta, do carimbo, da bandeira, do lápis, da caixa registadora e do rádio a sintonizar, o volume e o botão para os desligar |
| `title.js` | o título do separador: mensagens por ler e "A tua vez" |
| `radio.js` | a música da Telefonia: lista de faixas (mais as compradas na loja), um só leitor para o site todo, volume, baixar durante o jogo |
| `ambience.js` | os sons de ambiente: a lista, um só leitor que começa num ponto ao acaso da gravação, volume |
| `avatar.js` | o endereço da foto de cada jogador |
| `utils.js` | juntar classes CSS |

### Outros
| Ficheiro | O que faz |
|---|---|
| `main.js` | arranca o site; primeiro recupera a sessão, depois mostra as páginas |
| `App.vue` | a moldura: barra de cima, página atual e os avisos |
| `index.css` | as cores, as letras, os azulejos, o letreiro dos títulos, a parede, a calçada e os avisos em bilhete |
| `assets/identidade/` | os desenhos em SVG: painel de azulejos, cercadura, azulejo que falta, parede caiada, pincelada, calçada e o círculo à mão das opções escolhidas |
| `../public/audio/musica/` | as faixas de guitarra portuguesa e as 8 músicas da loja, `loja-01` a `loja-08` (AAC, 64 kbps) |
| `../public/audio/ambiente/` | os 5 ambientes, 2 horas cada (AAC mono, 32 kbps, -26 LUFS) |
| `router/index.js` | as rotas e quais pedem sessão |
| `../.env.development`, `../.env.production` | os endereços da API e do servidor WS, no PC e no cluster |
| `../nginx.conf` | o servidor web dentro da imagem do site |

---

## 6. Deploy (`deployment/`)

| Ficheiro | O que faz |
|---|---|
| `DockerfileLaravel` | imagem da API (FrankenPHP com PHP 8.5). Liga a pasta das fotos a `/storage/photos` |
| `DockerfileWS` | imagem do servidor WS (Bun) |
| `DockerfileVue` | constrói o site e serve-o com nginx |
| `kubernetes-laravel.yml` | a API, o volume da base de dados e das fotos (1 GB), e um passo que corre as migrations antes de a API arrancar |
| `kubernetes-ws.yml` | o servidor WS, que vai buscar o `WS_API_TOKEN` ao secret |
| `kubernetes-vue.yml` | o site |
| `kubernetes-ingress.yml` | os endereços `web-`, `api-` e `ws-dad-group-37-172.22.21.253.sslip.io` |

Os passos de deploy estão no [`guia.md`](guia.md), secção 3.
