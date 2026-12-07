# Alterações depois da entrega intermédia

O que mudámos na plataforma desde a entrega intermédia. Para cada alteração: porque foi feita (segundo o enunciado), o que mudou e como se testa.

Para pôr tudo a correr, ver o [`guia.md`](guia.md). As contas de teste têm todas a password `password`: `admin@example.com` (administrador), `test@example.com`, `second@example.com`, `player1@example.com` e `player2@example.com`.

---

## 1. O servidor WS passa a saber quem é cada jogador

**Porquê.** O servidor WS aceitava o nome e o id que o browser lhe mandava, sem confirmar nada. Qualquer pessoa podia fazer-se passar por outro jogador, o que não pode acontecer quando há Peões, rating e prémios em jogo.

**O que mudou.**
- Ao ligar-se ao servidor WS, o browser envia o token que recebeu no login.
- O servidor WS pergunta à API de quem é esse token. Se o token for inválido ou a conta estiver bloqueada, a pessoa entra como convidado.
- Fazer login ou logout volta a ligar o socket com a conta certa. Se o jogador estava a meio de um jogo, volta a ele sozinho.

**Ficheiros principais.** `websockets/events/connection.js`, `websockets/events/game.js`, `frontend/src/stores/socket.js`.

**Como testar.**
1. Entrar com `test@example.com` e abrir o Chat: aparece "Connected".
2. Numa janela anónima, entrar com `second@example.com`. Os dois aparecem na lista do chat e conseguem trocar mensagens.
3. Na consola do browser, ligar com um token inventado: `io('http://localhost:3000', { auth: { token: 'falso' } })`. O servidor responde com `user: null`, ou seja, convidado.
4. A meio de um jogo, carregar em F5. O jogador volta ao jogo com a mesma cor.

---

## 2. Só o servidor WS grava jogos

**Porquê.** Qualquer jogador com sessão iniciada podia criar jogos na API ou mudar o vencedor de um jogo. Isso estragava as estatísticas, o ranking e os prémios.

**O que mudou.**
- Os jogadores deixaram de poder criar ou alterar jogos e partidas pela API. Continuam a poder consultá-los.
- Quem grava os jogos é o servidor WS, porque é ele que valida todos os lances. Para isso usa uma senha só dele, o `WS_API_TOKEN`.

**Ficheiros principais.** `api/routes/api.php`, `api/app/Http/Controllers/GameController.php`, `api/app/Http/Controllers/MatchController.php`.

**Como testar.**
- `cd api && php artisan test`. O teste "jogadores não podem criar nem alterar jogos e partidas" confirma que esses pedidos são recusados.
- À mão: com o token de um jogador, `PATCH /api/games/1` responde `405`.

---

## 3. A base de dados não se perde no cluster

**Porquê.** O ficheiro SQLite estava dentro do contentor da API, por isso sempre que o pod reiniciava a base de dados ficava vazia. O enunciado pede que a versão em produção tenha dados. Além disso, faltava configurar no cluster o `WS_API_TOKEN`, por isso os jogos não ficavam gravados.

**O que mudou.**
- A base de dados está num volume próprio, que sobrevive aos reinícios do pod.
- Sempre que a API arranca, as migrations correm sozinhas. Só aplicam o que é novo, sem apagar dados.
- O `WS_API_TOKEN` está guardado num secret do Kubernetes, fora do git. A API e o servidor WS vão lá buscá-lo.
- O `just kubectl-update` deixou de apagar o deployment, porque isso apagava também o volume. Agora só aplica as alterações e reinicia os pods.

**Ficheiros principais.** `deployment/kubernetes-laravel.yml`, `deployment/kubernetes-ws.yml`, `justfile`.

**Como testar.** Os passos de deploy estão no [`guia.md`](guia.md), secção 3.
1. `kubectl -n dad-group-37 get pods`: os pods todos em `1/1 Running`. `kubectl -n dad-group-37 get pvc`: o volume `laravel-db` em `Bound`.
2. Entrar no site, reiniciar a API (`kubectl -n dad-group-37 rollout restart deployment/laravel-app`) e voltar a entrar. Se o login funciona, os dados não se perderam.
3. Jogar um jogo casual até ao fim entre duas contas. O jogo aparece em `GET /api/games?mine=1`.

---

## 4. A sessão mantém-se depois de um refresh

**Porquê.** O token só existia na memória da página. Um F5 ou abrir o site noutro separador fazia logout, e quem estivesse a jogar perdia o jogo.

**O que mudou.**
- O token fica guardado no browser (`localStorage`) e é apagado no logout.
- Quando o site abre, confirma na API se o token ainda é válido. Se for, a sessão continua; se não for, é apagado.
- Se a API disser que o token já não vale (conta apagada, por exemplo), o site termina a sessão.

**Ficheiros principais.** `frontend/src/stores/auth.js`, `frontend/src/lib/api.js`, `frontend/src/main.js`.

**Como testar.**
1. Entrar com `test@example.com` e carregar em F5. O nome continua na barra de cima.
2. A meio de um jogo, carregar em F5. O jogador volta ao jogo.
3. Nas DevTools (Application, Local Storage), mudar o `damas-token` para outro valor e carregar em F5. O site abre sem sessão.
4. Fazer logout e F5. A sessão continua terminada.

---

## 5. Carteira de Peões

**Porquê.** O enunciado pede uma moeda virtual para pagar as inscrições dos jogos competitivos e dos torneios. Os jogadores compram e levantam essa moeda pelo gateway de pagamentos, com uma taxa de 10% nas duas operações, e têm de ver o histórico de movimentos.

**Como funciona.**
- A moeda chama-se **Peões**. 1 € vale 10 Peões.
- **Comprar:** paga-se de 1 a 99 € e recebe-se o valor em Peões menos 10%. Por exemplo, 10 € dão 90 Peões.
- **Levantar:** recebe-se de 1 a 99 € e paga-se o valor em Peões mais 10%. Por exemplo, levantar 10 € custa 110 Peões. A taxa é cobrada em Peões porque o gateway só aceita euros inteiros.
- Os administradores não têm carteira.
- Os valores estão em `api/config/wallet.php`.

**O que mudou.**
- Cada jogador tem um saldo, e cada movimento fica registado: compras, levantamentos, inscrições, prémios e reembolsos.
- O saldo nunca fica negativo, mesmo com dois pedidos ao mesmo tempo.
- Numa compra, os Peões só entram depois de o gateway aceitar o pagamento.
- Num levantamento, os Peões saem logo, para não poderem ser gastos duas vezes. Se o gateway recusar, voltam para o saldo.
- As referências de pagamento (MB WAY, PayPal, IBAN, MB e Visa) são validadas também na API, antes de chamar o gateway.
- Nova página **Carteira**, com o saldo, o formulário de compra e de levantamento e o histórico com filtro por tipo. Antes de confirmar, mostra quantos Peões se recebem ou quanto custa.

**Ficheiros principais.** `api/app/Services/Wallet.php`, `api/app/Services/PaymentGateway.php`, `api/app/Http/Controllers/WalletController.php`, `frontend/src/pages/wallet/WalletPage.vue`.

**Como testar.**
- Automático: `cd api && php artisan test`. O `WalletTest` usa um gateway simulado.
- À mão, com o gateway real da cadeira e a conta `test@example.com`:
  1. Comprar 5 € por MB WAY `915785345`. O saldo fica com 45 Peões e a compra aparece no histórico.
  2. Comprar por MB WAY `901645932`, uma conta que não existe no gateway. Aparece um erro e o saldo não muda.
  3. Comprar 6 € por MB WAY `915785345`. O gateway recusa, porque o MB WAY tem um limite de 5 €.
  4. Escrever uma referência inválida, como `12345`. O botão fica desativado.
  5. Levantar 2 € para o IBAN `PT50123456781234567812349`. Custa 22 Peões.
  6. Levantar para o IBAN `XX50123456781234567812349`. O gateway recusa, o levantamento fica "Falhado" e os Peões voltam ao saldo.
  7. Tentar levantar mais do que se tem. Aparece "Saldo insuficiente".

---

## 6. Jogos competitivos

**Porquê.** O enunciado diz que os jogos competitivos têm inscrição paga, que o vencedor recebe um prémio e que só os jogos competitivos e os torneios mexem no ranking. Diz também que estes jogos são sempre públicos.

**Como funciona.**
- Cada jogador paga **10 Peões** quando o jogo começa.
- Quem ganha recebe **18 Peões**: os 20 do pote menos 10% para a plataforma.
- Num empate, os dois recebem a inscrição de volta.
- O rating segue o sistema **Elo**. Todos começam com 1200. Entre dois jogadores com o mesmo rating, quem ganha sobe 16 e quem perde desce 16. Ganhar a alguém muito mais forte dá mais pontos; ganhar a alguém muito mais fraco dá poucos. O rating nunca desce abaixo de 100.
- Os jogos casuais ficam gravados, mas não mexem no rating.
- Os jogos competitivos têm sempre relógio. Sem relógio, um jogador podia prender o outro para sempre.
- Os valores estão em `api/config/games.php`.

**O que mudou.**
- O jogo passa a ser registado na API quando **começa**, porque é nesse momento que se cobra a inscrição. Se um dos jogadores não tiver saldo, ninguém paga e o jogo não começa.
- Quando o jogo acaba, a API paga o prémio ou devolve as inscrições e atualiza o rating. Se o servidor WS mandar o resultado duas vezes, o prémio só é pago uma vez.
- Se o servidor WS for abaixo a meio de um jogo, ao voltar marca esses jogos como interrompidos e devolve as inscrições. Ninguém perde Peões por uma falha do servidor.
- No lobby aparecem o rating e o saldo do jogador, as condições do jogo competitivo e um aviso quando não há Peões suficientes.
- No jogo aparecem o rating de cada um e, no fim, quanto se ganhou ou perdeu em Peões e em rating.
- O ranking de rating (`GET /api/leaderboards`) só mostra jogadores que já fizeram jogos competitivos.

**Ficheiros principais.** `api/app/Services/GameService.php`, `api/app/Http/Controllers/WsGameController.php`, `websockets/events/game.js`, `websockets/game/persist.js`, `frontend/src/pages/game/LobbyPage.vue`, `frontend/src/pages/game/GamePage.vue`.

**Como testar.**
- Automático: `cd api && php artisan test` (o `RankedGameTest`).
- À mão, com a API, o WS e o frontend a correr e o mesmo `WS_API_TOKEN` na API e no WS:
  1. Janela A com `test@example.com` e janela anónima B com `second@example.com`. Os dois compram pelo menos 10 Peões.
  2. A: Jogar, Competitivo, Criar. O jogo aparece a B com "inscrição 10 Peões".
  3. B entra. O jogo começa e os dois ficam com menos 10 Peões.
  4. A desiste. A perde 16 pontos de rating; B ganha 16 e recebe 18 Peões.
  5. Com um jogador sem Peões, o botão Criar fica desativado e aparece o aviso.
  6. Começar um jogo competitivo, parar o servidor WS e voltar a arrancá-lo. O jogo fica interrompido e os dois recebem os 10 Peões de volta.

---

## 7. Torneios

**Porquê.** O enunciado pede torneios com inscrição paga e prémios para os melhores classificados. Os torneios são criados e geridos pelos administradores, os jogos contam para o rating e qualquer pessoa pode assistir.

**Como funciona.**
- Eliminação direta, com quadros de **4, 8 ou 16** jogadores.
- A inscrição paga-se no momento em que o jogador se inscreve. Quem sai antes de o torneio começar recebe-a de volta, e o mesmo acontece a todos se o torneio for cancelado.
- O quadro é sorteado quando o torneio começa. Começa sozinho quando fica completo, ou antes, se o administrador quiser, desde que haja pelo menos 2 inscritos.
- Se faltarem jogadores para completar o quadro, alguns passam a primeira ronda sem jogar.
- Num empate, o jogo repete-se com as cores trocadas. Se voltar a empatar, passa quem jogou com as pretas.
- Se um jogador não aparecer, o administrador pode dar a vitória ao outro.
- Prémios: a plataforma fica com 10% do que se juntou nas inscrições. Do resto, o finalista recebe 30%, cada semifinalista derrotado recebe 10% e o campeão fica com o que sobra. Por exemplo, com 8 jogadores a 10 Peões juntam-se 80; a plataforma fica com 8 e sobram 72. O campeão recebe 37, o finalista 21 e cada semifinalista 7.
- Cada jogo do torneio conta para o rating, como nos competitivos.
- Os valores estão em `api/config/games.php`.

**O que mudou.**
- Novas tabelas para os torneios, os inscritos e os encontros do quadro.
- A API trata da inscrição, do sorteio, de fazer avançar o vencedor de cada encontro e de pagar os prémios no fim.
- Só os administradores podem criar, começar e cancelar torneios. O seeder tem agora a conta `admin@example.com`.
- O jogo de cada encontro abre-se a partir da página do torneio, com os lugares já guardados para os dois jogadores. Começa quando os dois estão na página do jogo. Toda a gente pode assistir.
- Nova página **Torneios**, com a lista de torneios e, para o administrador, o formulário para criar um. Cada torneio tem a sua página com os prémios, os inscritos, o quadro e o botão "Jogar" para o encontro do jogador. A página atualiza-se a cada 5 segundos.

**Ficheiros principais.** `api/app/Services/TournamentService.php`, `api/app/Http/Controllers/TournamentController.php`, `websockets/events/game.js`, `frontend/src/pages/tournaments/TournamentsPage.vue`, `frontend/src/pages/tournaments/TournamentPage.vue`.

**Como testar.**
- Automático: `cd api && php artisan test` (o `TournamentTest`).
- À mão, com a API, o WS e o frontend a correr:
  1. Com `admin@example.com`, criar em Torneios o torneio "Taça de teste", com inscrição de 10 e 4 jogadores.
  2. `test@example.com` e `second@example.com`, cada um com pelo menos 10 Peões, inscrevem-se. O saldo de cada um desce 10.
  3. O admin carrega em "Começar agora". Como só há dois inscritos, o quadro fica só com a final.
  4. Os dois jogadores carregam em "Jogar", e o jogo começa quando os dois estão na página. Numa terceira janela o jogo aparece em "Ao vivo" e no quadro, com o botão "Assistir".
  5. Um dos jogadores desiste. O torneio termina, o campeão recebe 13 Peões e o finalista 5.
  6. Repetir, mas acabar o jogo empatado. O encontro volta a estar disponível com as cores trocadas. Atenção que só se pode propor empate perto do fim, com 8 peças ou menos e uma dama de cada lado.

---

## 8. Aspeto novo

**Porquê.** A entrega intermédia ainda tinha o aspeto de teste, com o título "DAD Intermediate Submission" e o menu "Testing".

**O que mudou.**
- A plataforma passou a chamar-se **Dama Lusa** e tem logótipo próprio.
- Cores novas: fundo creme, azul de azulejo e madeira no tabuleiro.
- Barra de cima nova, com Jogar, Torneios, Chat, Carteira, o saldo em Peões e o nome do utilizador. O menu "Testing" saiu, e o site abre diretamente no lobby.
- O tabuleiro passou a ser de madeira e as peças têm relevo.
- As páginas entram com uma pequena animação.

**Ficheiros principais.** `frontend/src/index.css`, `frontend/src/components/layout/NavBar.vue`, `frontend/src/components/game/DamasBoard.vue`.

**Como testar.** `cd frontend && npm run dev` e passar pelas páginas Jogar, Torneios, Carteira e por um jogo.

---

## 9. Páginas de login e registo

**Porquê.** O login ainda era feito na página de teste da entrega intermédia ("Laravel Test"), e não havia forma de criar conta no site. O enunciado pede que qualquer pessoa se possa registar para jogar com conta.

**O que mudou.**
- Página **Entrar** (`/login`), com email e password. Depois de entrar, volta à página onde a pessoa estava (por exemplo, o torneio) ou vai para o lobby.
- Página **Criar conta** (`/register`), com nome, nickname, email e password. Os erros aparecem por baixo de cada campo, em português (email ou nickname já usados, password curta, passwords diferentes).
- Quem já tem sessão e abre estas páginas vai direto para o lobby. Quem abre uma página que precisa de sessão, como a Carteira, vai para o login e volta para lá depois.
- A barra de cima mostra "Entrar" ou, com sessão, o nome e um botão "Sair".
- A página de teste "Laravel Test" saiu.

**Ficheiros principais.** `frontend/src/pages/auth/LoginPage.vue`, `frontend/src/pages/auth/RegisterPage.vue`, `frontend/src/router/index.js`, `frontend/src/components/layout/NavBar.vue`, `api/app/Http/Controllers/AuthController.php`.

**Como testar.**
1. Carregar em "Entrar" e depois em "Regista-te". Criar uma conta nova. Fica logo com sessão iniciada e vai para o lobby.
2. Tentar criar outra conta com o mesmo email ou nickname. Aparece o erro por baixo do campo.
3. Carregar em "Sair" e entrar outra vez com a mesma conta.
4. Sem sessão, abrir `/wallet`. Vai para o login e, depois de entrar, volta à Carteira.
5. Com sessão, abrir `/login`. Vai para o lobby.

---

## 10. Perfil com foto

**Porquê.** O enunciado pede que cada jogador possa ver e mudar o seu perfil (nome, nickname, email, password e foto) e apagar a conta. A tabela `users` já tinha a coluna `photo_avatar_filename`, mas não havia forma de carregar uma foto.

**Como funciona a foto.** Seguimos o Lab06 da cadeira: a foto é guardada no disco `public` do Laravel, na pasta `storage/app/public/photos`, e fica acessível em `/storage/photos/<ficheiro>` através do `storage:link`. No lab o upload era feito em dois pedidos (enviar o ficheiro e depois associá-lo ao utilizador); aqui é feito num só, como o lab sugere nos desafios opcionais. Assim ninguém consegue mudar a foto de outra pessoa.

**O que mudou.**
- `POST /api/users/me/photo` recebe a foto (JPG, PNG ou GIF, até 2 MB), guarda-a e apaga a anterior. `DELETE /api/users/me/photo` remove-a.
- Para mudar a password passa a ser preciso indicar a atual.
- Um administrador não pode apagar a própria conta. Quando um jogador apaga a conta, a foto também é apagada.
- As mensagens de erro do perfil estão em português.
- Nova página **Perfil** (`/profile`), aberta ao carregar no nome na barra de cima:
  - foto, com pré-visualização antes de guardar e botão para a remover;
  - nome, nickname e email;
  - mudança de password;
  - resumo com rating, Peões, jogos e vitórias;
  - apagar a conta (só para jogadores, pede a password).
- A foto aparece também na barra de cima. Sem foto, aparece a inicial do nome.
- Depois de mudar o nome ou o nickname, o socket volta a ligar, para o chat e os jogos usarem logo o nome novo.
- No cluster, as fotos ficam no mesmo volume da base de dados, por isso não se perdem quando o pod reinicia. A imagem da API cria o `storage:link` no build.

**Ficheiros principais.** `api/app/Http/Controllers/UserController.php`, `api/routes/api.php`, `deployment/DockerfileLaravel`, `deployment/kubernetes-laravel.yml`, `frontend/src/pages/profile/ProfilePage.vue`, `frontend/src/components/layout/UserAvatar.vue`, `frontend/src/stores/auth.js`.

**Como testar.**
- Automático: `cd api && php artisan test` (o `ProfileTest`).
- À mão (correr antes `php artisan storage:link` na pasta `api`):
  1. Entrar com `test@example.com` e carregar no nome, na barra de cima.
  2. "Escolher foto", escolher uma imagem, ver a pré-visualização e carregar em "Guardar foto". A foto aparece no perfil e na barra.
  3. Escolher um ficheiro com mais de 2 MB. Aparece "A foto tem no máximo 2 MB."
  4. Mudar o nickname e guardar. No Chat, o nome novo aparece na lista.
  5. Tentar mudar a password com a password atual errada. Aparece "A password atual está errada."
  6. Com `admin@example.com`, o cartão "Apagar conta" não aparece.
  7. Com uma conta nova, apagar a conta. Volta ao lobby sem sessão e já não é possível entrar com ela.

---

## 11. Correções no arranque dos jogos de torneio

**Porquê.** Numa revisão ao servidor WS encontrámos três problemas no arranque dos jogos, que nos torneios aconteciam quase sempre.

**O que mudou.**
- **O segundo jogador ficava só a assistir.** Quando o segundo jogador carregava em "Jogar", a página do jogo pedia para entrar enquanto o servidor ainda estava a registar o jogo na API. O servidor recusava, a página passava a modo espectador e o relógio desse jogador corria sem ele poder jogar. Agora quem já tem lugar no jogo entra sempre.
- **Sair da página não largava o lugar.** Se um jogador abria o encontro e voltava à página do torneio, o jogo começava quando o adversário chegasse, com o relógio dele a correr sem estar lá. Agora, ao sair da página de um encontro que ainda não começou, o lugar fica livre até voltar a carregar em "Jogar". Um lugar reservado em que o jogador não está na página também já não o impede de jogar outros jogos.
- **Fechar o separador a meio de um pedido à API.** O servidor ligava ao jogo uma ligação que já tinha fechado, e o jogador ficava "ligado" para sempre: nunca perdia por abandono. Agora isso é verificado depois de cada pedido à API. Quem sair enquanto o jogo está a ser registado tem os 60 s normais para voltar, contados a partir do início do jogo.

**Ficheiros principais.** `websockets/events/game.js`, `frontend/src/stores/game.js`, `websockets/GAME_EVENTS.md`.

**Como testar.** Com a API, o WS e o frontend a correr e um torneio de 2 jogadores já começado (ver a secção 7):
1. Os dois jogadores carregam em "Jogar" quase ao mesmo tempo. Os dois ficam a jogar, nenhum fica a assistir.
2. Repetir, mas o primeiro jogador volta à página do torneio antes de o segundo carregar em "Jogar". O jogo não começa; começa quando o primeiro voltar a carregar em "Jogar".
3. Com o primeiro jogador à espera na página do jogo, o segundo (que ainda não abriu o encontro) consegue criar um jogo casual no lobby.

---

## 12. Correções na API: contas apagadas e arranque dos torneios

**Porquê.** Numa revisão à API encontrámos problemas com contas apagadas a meio de um jogo e com o arranque automático dos torneios.

**O que mudou.**
- **Não se pode apagar a conta a meio de um jogo ou de um torneio.** Quem tiver um jogo a decorrer, estiver inscrito num torneio por começar ou ainda estiver em prova num torneio recebe uma mensagem a explicar porquê. Antes, o jogo ficava preso em "Playing" quando acabava, e num torneio o encontro ficava bloqueado e o torneio nunca terminava.
- **Contas apagadas continuam a receber o que lhes é devido.** As contas apagadas ficam na base de dados (soft delete), mas a carteira e o fim dos jogos ignoravam-nas. Os prémios e reembolsos ficavam no histórico sem chegar ao saldo. Agora chegam.
- **Uma conta apagada não pode começar jogos.**
- **A interrupção dos jogos não para no primeiro erro.** Quando o servidor WS reinicia, pede à API para interromper os jogos em curso e devolver as inscrições. Se um desses jogos desse erro, os seguintes ficavam por interromper. Agora cada jogo é tratado à parte.
- **Torneio completo por dois jogadores ao mesmo tempo.** Os dois pedidos tentavam começar o torneio e um deles recebia um erro, apesar de o jogador ter ficado inscrito e de ter pago. Agora recebe o torneio já a decorrer.
- Corrigido o teste da mudança de password, que fazia login a meio do teste e dava erro.

**Ficheiros principais.** `api/app/Http/Controllers/UserController.php`, `api/app/Services/Wallet.php`, `api/app/Services/GameService.php`, `api/app/Services/TournamentService.php`, `api/app/Http/Controllers/WsGameController.php`, `api/app/Models/Game.php`.

**Como testar.**
- Automático: `cd api && php artisan test`. Testes novos: "não se apaga a conta durante um jogo nem com um torneio por acabar" (`ProfileTest`) e "jogador com a conta apagada continua a receber prémios e reembolsos" (`RankedGameTest`).
- À mão: inscrever `test@example.com` num torneio e, no Perfil, tentar apagar a conta. Aparece a mensagem a pedir para sair do torneio primeiro.

---

## 13. Pequenas correções

**Porquê.** Problemas menores encontrados nas revisões ao código.

**O que mudou.**
- **Sessão com a API em baixo.** Quem abria o site enquanto a API estava em baixo (por exemplo, durante um deploy) ficava sem sessão. Agora a sessão só termina se a API disser que o token já não é válido. Se a API não responder, o site tenta de novo de 10 em 10 segundos.
- **Carteira depois de sair.** Depois de sair e entrar com outra conta no mesmo separador, aparecia por um momento a carteira da conta anterior. Agora os dados da carteira são apagados ao sair.
- **Bot.** Quando havia vários lances com a mesma nota, o bot sorteava entre eles, mas por causa dos cortes na pesquisa alguns desses lances eram na verdade piores. Numa comparação com uma pesquisa completa, em 780 escolhas o bot antigo escolheu um lance pior 102 vezes; agora não escolhe nenhum.
- **Jogos presos depois de um deploy.** Quando o servidor WS arranca, pede à API para interromper os jogos que ficaram a meio. Desistia ao fim de cerca de 50 segundos, e num deploy a API pode demorar mais a voltar. Agora tenta durante 10 minutos. O envio do resultado de um jogo também tenta durante mais tempo: passou de cerca de 12 segundos para pouco mais de um minuto.
- **Sair de um torneio e vitória por falta de comparência.** Liam o estado antes de o alterar. Passam a usar um UPDATE condicional, como o resto do código, para não haver problemas se o torneio ou o jogo começarem ao mesmo tempo.

**Ficheiros principais.** `frontend/src/stores/auth.js`, `frontend/src/stores/wallet.js`, `websockets/game/bot.js`, `websockets/game/persist.js`, `api/app/Services/TournamentService.php`.

**Como testar.**
- `cd api && php artisan test`: os testes dos torneios cobrem a saída e a vitória por falta de comparência.
- `cd websockets && npm test`.
- Sessão: entrar, parar a API (`php artisan serve`) e fazer F5. O site continua com sessão. Voltar a arrancar a API: em menos de 10 segundos aparece outra vez o nome na barra de cima.
- Carteira: entrar com `test@example.com`, abrir a Carteira, sair, entrar com `second@example.com` e abrir a Carteira. Só aparecem os dados da segunda conta.

---

## 14. Histórico de jogos com replay

**Porquê.** O enunciado pede que cada jogador veja os jogos que já jogou e possa rever um jogo lance a lance. A API já guardava os lances de cada jogo (`moves_notation`), mas o site não os mostrava.

**O que mudou.**
- **Página Histórico** (`/history`, só para jogadores com sessão). Mostra os jogos do jogador, 15 por página, com a data, o adversário, a cor com que jogou, o modo e o tipo, o resultado, o número de lances e quanto o rating subiu ou desceu. Dá para filtrar por modo (casual, competitivo, torneio).
- **Página de replay** (`/history/<id>`, botão "Rever"). Mostra o tabuleiro e deixa andar para a frente e para trás nos lances, saltar para o início ou para o fim, reproduzir sozinho e virar o tabuleiro. Também dá para usar as setas do teclado ou carregar num lance da lista. O último lance fica marcado no tabuleiro. Se o jogador jogou com as pretas, o tabuleiro aparece do lado dele.
- O replay refaz o jogo a partir da posição inicial com os lances guardados (`frontend/src/lib/replay.js`). Comparámos com o motor do servidor WS em 300 jogos (mais de 22 000 lances) e as posições batem todas certo.
- **API.**
  - A lista de jogos (`GET /api/games`) aceita o filtro `mode` e deixou de enviar os lances de cada jogo, que só fazem falta no replay.
  - O detalhe de um jogo (`GET /api/games/<id>`) passou a ser privado nos jogos casuais: só os dois jogadores e os administradores o veem. Os jogos competitivos e de torneio continuam públicos.

**Ficheiros principais.** `api/app/Http/Controllers/GameController.php`, `frontend/src/pages/history/HistoryPage.vue`, `frontend/src/pages/history/ReplayPage.vue`, `frontend/src/lib/replay.js`, `frontend/src/lib/history.js`, `frontend/src/components/game/MoveHistory.vue`.

**Como testar.**
- Automático: `cd api && php artisan test`. Os testes novos estão em `HistoryTest`.
- À mão: jogar um jogo casual até ao fim entre duas contas (os jogos contra o bot e com convidados não ficam guardados) e abrir o Histórico. Para acabar mais depressa, um dos jogadores pode desistir. O jogo aparece com o resultado certo. Carregar em "Rever" e andar pelos lances com as setas: no fim, o tabuleiro tem de ficar igual ao do fim do jogo.

---

## 15. Chat em português

**Porquê.** A página do chat ainda era a página de teste do início do projeto: chamava-se "WebSockets Test", mostrava o endereço do servidor e tinha os textos em inglês. E quem estava noutra página não sabia que tinha recebido mensagens.

**O que mudou.**
- A página passou a chamar-se Chat e está toda em português. O endereço é agora `/chat` (o antigo `/websockets` reencaminha para lá).
- Na barra de cima, ao lado de "Chat", aparece o número de mensagens por ler.
- Uma mensagem de alguém só deixa de contar como "por ler" se tiveres a conversa com essa pessoa aberta na página do Chat. Antes, se saísses do Chat com uma conversa aberta, as mensagens dessa pessoa não apareciam como novas.

**Ficheiros principais.** `frontend/src/pages/chat/ChatPage.vue`, `frontend/src/components/chat/`, `frontend/src/stores/socket.js`, `frontend/src/components/layout/NavBar.vue`.

**Como testar.** Duas janelas com contas diferentes. Na janela A ficar na página Jogar; na janela B abrir o Chat e mandar uma mensagem para A. Na janela A aparece o número 1 ao lado de "Chat". Ao abrir a conversa, o número desaparece.

---

## 16. Saldo de Peões sempre certo na barra de cima

**Porquê.** O saldo que aparece na barra de cima só era atualizado quando se abria a página Jogar. Depois de comprar Peões na Carteira, ou depois de um jogo competitivo ou de torneio, a barra continuava a mostrar o saldo antigo.

**O que mudou.**
- Depois de uma compra ou de um levantamento, a barra mostra logo o saldo novo.
- Nos jogos competitivos e de torneio, o saldo é atualizado quando o jogo começa (a inscrição já foi paga) e quando o resultado fica gravado na API (prémio ou reembolso).

**Ficheiros principais.** `frontend/src/stores/wallet.js`, `frontend/src/stores/game.js`.

**Como testar.** Comprar 5 € de Peões na Carteira: o número na barra de cima muda logo. Jogar um jogo competitivo entre duas contas: a barra desce quando o jogo começa e, no fim, sobe para quem ganhou.

---

## 17. Melhorias na página do jogo

**Porquê.** Um jogador que saísse da página a meio do jogo (por exemplo, ao carregar em "Torneios") continuava no jogo com o relógio a contar. Num jogo privado não havia forma fácil de voltar, e acabava por perder sem dar por isso. Também não havia forma de passar do fim do jogo para o replay.

**O que mudou.**
- **Sair a meio do jogo pede confirmação.** Vale tanto para os links do site como para fechar ou recarregar o separador.
- **"A tua vez" no título do separador**, para se ver quando estamos noutra aba.
- **Relógio a vermelho** nos últimos 10 segundos de quem está a jogar.
- **Botão "Rever jogo"** no fim do jogo, que abre o replay no Histórico. Só aparece depois de o resultado ficar gravado na API, para o replay não abrir sem lances. Para isso, o servidor WS passou a enviar no estado do jogo o campo `replayId` (o id do jogo na API, preenchido depois de o resultado ficar gravado).

**Ficheiros principais.** `frontend/src/pages/game/GamePage.vue`, `frontend/src/components/game/PlayerBar.vue`, `websockets/events/game.js`, `websockets/GAME_EVENTS.md`.

**Como testar.**
- Jogo casual entre duas contas. A meio do jogo, carregar em "Torneios": aparece a pergunta e, ao cancelar, continuamos no jogo.
- Mudar para outro separador: quando for a nossa vez, o título passa a "A tua vez · Dama Lusa".
- Num jogo de 1 minuto, deixar o relógio chegar aos 10 segundos: fica vermelho.
- No fim do jogo aparece "Rever jogo", que abre o replay desse jogo.
- `cd websockets && npm test`.

---

## 18. Página "não encontrada"

**Porquê.** Um endereço que não existia (por exemplo `/abc`) mostrava uma página em branco, só com a barra de cima.

**O que mudou.** Esses endereços mostram agora a mensagem "Página não encontrada" e um botão para o lobby.

**Ficheiros principais.** `frontend/src/pages/NotFoundPage.vue`, `frontend/src/router/index.js`.

**Como testar.** Abrir http://localhost:5173/abc.

---

## 19. Seeder com dados de exemplo

**Porquê.** O seeder só criava cinco contas de teste e dez utilizadores sem jogos, por isso o histórico, a carteira e os torneios apareciam vazios. Além disso, no cluster não se podia voltar a correr o seeder, porque falhava com os emails repetidos, e assim a conta de administrador nunca chegava a ser criada lá.

**O que mudou.**
- O seeder cria 30 jogadores com nomes portugueses e, ao longo dos últimos 90 dias:
  - cerca de 140 jogos casuais e competitivos, mais três competitivos interrompidos;
  - compras e levantamentos de Peões, com referências válidas para cada método de pagamento;
  - cinco torneios: três terminados (de 4, 8 e 16 jogadores), um cancelado e um com inscrições abertas.
- Tudo passa pelos mesmos serviços da API que o site usa (carteira, jogos e torneios), com o relógio do Laravel a avançar. Por isso os saldos batem certo com as transações, o rating de cada jogador resulta dos jogos que fez e os quadros dos torneios seguem as regras normais (incluindo repetições em caso de empate e prémios no fim).
- Os jogadores têm forças diferentes e o mais forte ganha mais vezes, para os ratings ficarem espalhados.
- Os lances dos jogos são de verdade, para o replay funcionar. Foram gerados pelo bot a jogar contra ele próprio (`websockets/scripts/gerar-jogos-seed.js`) e estão em `api/database/seeders/data/games.json`. Confirmámos que os 180 jogos do ficheiro são válidos e que o replay chega às mesmas posições que o motor.
- A conta `test@example.com` entra em cerca de dois em cada cinco jogos e jogou os três torneios terminados. Fica de fora do torneio aberto, para se poder inscrever.
- O seeder pode correr mais do que uma vez. As contas de teste só são criadas se ainda não existirem, e os dados de exemplo só entram numa base de dados sem jogos. No cluster, `just laravel-seed` cria agora o administrador mesmo que a base de dados já tenha dados.
- As contas de teste passaram a ter nomes e nicknames (por exemplo "Utilizador Teste", `teste`).

**Ficheiros principais.** `api/database/seeders/DatabaseSeeder.php`, `api/database/seeders/DemoDataSeeder.php`, `api/database/seeders/data/games.json`, `websockets/scripts/gerar-jogos-seed.js`.

**Como testar.**
- `cd api && php artisan migrate:fresh --seed` (demora uns segundos). No fim aparece o número de jogadores, jogos e torneios criados.
- Entrar com `test@example.com` e abrir o Histórico (jogos com resultado, rating e replay), a Carteira (compras, inscrições e prémios) e os Torneios.
- Correr outra vez `php artisan db:seed`: aparece o aviso de que a base de dados já tem jogos e não se cria nada repetido.
- `php artisan test` continua a passar (os testes não usam o seeder).

---

## 20. Chat nos jogos

**Porquê.** Durante um jogo não havia forma de falar com o adversário: o chat geral é só entre duas pessoas e fica noutra página. É um extra que dá uso ao tempo real e faz a plataforma parecer mais viva.

**O que mudou.**
- A página do jogo tem um chat, ao lado do tabuleiro, para os dois jogadores e para quem está a assistir.
- Cada mensagem mostra o nome e se é das Brancas, das Pretas ou de um espectador.
- Os jogadores têm botões de mensagens rápidas ("Bom jogo!", "Boa jogada!", "Obrigado!").
- Quem entra a meio do jogo vê as últimas mensagens (o servidor guarda as últimas 50 de cada jogo).
- Para escrever é preciso ter nome: conta com sessão ou nome de convidado. Um espectador anónimo só lê.
- Para evitar spam: mensagens até 200 caracteres e no máximo uma a cada 0,7 segundos.
- Os jogos contra o bot não têm chat.
- As mensagens não passam pela API nem ficam na base de dados. O chat vive no servidor WS, como o próprio jogo, e desaparece quando o jogo é apagado da memória (5 minutos depois de acabar).

**Ficheiros principais.** `websockets/events/game.js`, `frontend/src/components/game/GameChat.vue`, `frontend/src/stores/game.js`, `frontend/src/pages/game/GamePage.vue`, `websockets/GAME_EVENTS.md`.

**Como testar.** Duas contas jogam um jogo casual e uma terceira janela assiste como convidado. Escrever nas três: as mensagens aparecem logo em todas, com a etiqueta certa. Recarregar a página do espectador: as mensagens anteriores continuam lá.

## 21. Aberturas sorteadas

**Porquê.** As regras da FPD (Apêndice A) têm aberturas sorteadas: os primeiros lances não são escolhidos pelos jogadores, saem de uma lista oficial. Assim o jogo não começa sempre igual e obriga a jogar posições diferentes. Ficou só no casual e contra o bot, para não mexer no rating.

**O que mudou.**
- Ao criar um jogo casual ou contra o bot há um campo "Abertura": Livre, Sorteada a 2 lances (43 aberturas) ou Sorteada a 3 lances (301 aberturas).
- O servidor sorteia o número e joga esses lances antes de o jogo começar. Os lances ficam na lista de lances como os outros, por isso o replay funciona igual.
- Depois de uma abertura a 2 lances começam as Brancas; depois de uma a 3 lances começam as Pretas. O relógio e o bot já seguem a vez certa.
- A página do jogo e a lista de jogos abertos mostram "Abertura n.º N (2 ou 3 lances)". No histórico, o replay também a mostra.
- A API guarda o tipo em `opening_type` (já existia, estava sempre a `Free`) e o número em `custom.opening_number`.
- Os jogos competitivos e de torneio continuam sempre com abertura livre.
- Nas aberturas 141 a 153 a tabela da FPD escreve "14x18", mas a captura obrigatória é 14x21. O servidor joga a captura certa.

**Ficheiros principais.** `websockets/game/openings.js` (as listas e o código que as joga), `websockets/game/openings.test.js`, `websockets/events/game.js`, `websockets/game/persist.js`, `frontend/src/pages/game/LobbyPage.vue`, `frontend/src/pages/game/GamePage.vue`, `frontend/src/pages/history/ReplayPage.vue`, `frontend/src/lib/gameClient.js`.

**Como testar.** `cd websockets && npm test` aplica as 344 aberturas ao motor e confirma que todas são jogáveis. À mão: criar um jogo contra o bot com "Sorteada a 3 lances". O tabuleiro já aparece com 3 lances jogados e a vez é das Pretas. Num jogo casual entre duas contas, depois de acabar, o replay no Histórico mostra a abertura.

## 22. Revanche e desafios

**Porquê.** Depois de um jogo não havia forma de jogar outra vez com a mesma pessoa: era preciso criar um jogo novo, mandar a ligação e esperar que ela entrasse antes de outro. Também não dava para convidar diretamente um jogador que estivesse online.

**O que mudou.**
- No fim de um jogo (casual, competitivo ou contra o bot) há um botão "Revanche". O jogo novo tem o mesmo modo, ritmo e abertura, e as cores trocadas, como nos encontros da FPD.
- Contra o bot a revanche começa logo. Contra uma pessoa, ela recebe um aviso no canto do ecrã com "Aceitar" e "Recusar", esteja em que página estiver.
- Se os dois carregarem em "Revanche", vão parar ao mesmo jogo.
- No Chat há um botão "Desafiar" ao lado do nome do jogador. Abre um pequeno formulário com modo (casual ou competitivo), tempo, cor e abertura (só no casual).
- Quem convida fica na página do jogo com "À espera que X aceite o convite." e pode cancelar. Se o convidado recusar, volta ao lobby com o aviso "X recusou o convite."
- Os convites não aparecem na lista de jogos abertos e só o convidado pode entrar. Se quem convidou sair da página, o convite desaparece e o aviso do convidado fecha sozinho.
- Não se pode convidar quem já está noutro jogo. Nos torneios não há revanche (os encontros são do quadro do torneio).
- Num competitivo, a inscrição continua a ser cobrada aos dois quando o jogo começa, como antes.
- Para os avisos usámos o `vue-sonner`, que já estava instalado. Montámos o `Toaster` no `App.vue`.

**Ficheiros principais.** `websockets/events/game.js` (a criação de jogos passou para uma função `setupGame`, usada no lobby, na revanche e no desafio), `frontend/src/stores/game.js`, `frontend/src/pages/game/GamePage.vue`, `frontend/src/components/chat/ChallengeForm.vue`, `frontend/src/components/chat/ChatWindow.vue`, `frontend/src/App.vue`, `websockets/GAME_EVENTS.md`.

**Como testar.** Duas janelas, uma normal e outra anónima, com duas contas. Acabar um jogo casual (por exemplo, um desiste) e carregar em "Revanche" numa janela. Na outra aparece o aviso; ao aceitar, o jogo começa com as cores trocadas. Depois, no Chat, escolher o outro jogador, "Desafiar", "Enviar desafio". Na outra janela carregar em "Recusar": a primeira volta ao lobby com o aviso.

## 23. Lances animados, resultado no fim e ecrãs pequenos

**Porquê.** Num jogo as peças mudavam de casa de uma vez: num lance do adversário, e sobretudo numa captura em cadeia, era difícil perceber o que tinha acontecido. No fim do jogo o resultado só aparecia no cartão ao lado, fácil de não ver, e no telemóvel ficava por baixo do tabuleiro. Ao ver as páginas com 390 px de largura (telemóvel), a carteira, o torneio e a barra de cima saíam do ecrã.

**O que mudou.**
- A peça do último lance anda salto a salto: em cada casa levanta, passa por cima e pousa. Numa captura em cadeia vê-se cada salto, e cada peça capturada incha um pouco e some quando é saltada. Ao pousar, a peça achata ligeiramente; quando passa a dama, a coroa aparece a rodar. Também funciona no replay, ao avançar.
- As peças podem ser arrastadas com o rato ou com o dedo, além de se clicar na peça e depois no destino. Numa captura em cadeia pode-se clicar ou largar logo na casa final (fica marcada com um círculo); quando só há um caminho, a captura completa-se sozinha. Uma peça arrastada fica logo no destino; se o servidor recusar o lance, volta ao sítio.
- Sons feitos no próprio browser com a Web Audio API (não há ficheiros de áudio): pegar na peça, lance, captura, promoção a dama, e uma pequena melodia no fim (vitória, derrota ou empate). Há um botão para ligar e desligar o som na página do jogo, e a escolha fica guardada.
- O último lance fica destacado na lista de lances.
- Se o sistema pedir menos animações (`prefers-reduced-motion`), as peças mudam logo de casa (os sons continuam).
- Quando o jogo acaba, aparece por cima do tabuleiro um cartão com "Ganhaste!", "Perdeste", "Empate" ou quem venceu (para quem assiste), o motivo, o rating e os Peões ganhos ou perdidos. Tem os botões "Revanche", "Voltar ao lobby" e "Ver o tabuleiro", que o fecha. O cartão só aparece depois de acabar a animação do último lance.
- As grelhas das páginas já não deixam um cartão ficar mais largo do que o ecrã. As tabelas largas (transações, jogadores) e o quadro do torneio passam a deslizar para o lado dentro do próprio cartão.
- Na barra de cima, os links ficam mais juntos no telemóvel e cabem todos.

**Ficheiros principais.** `frontend/src/components/game/DamasBoard.vue`, `frontend/src/lib/sounds.js`, `frontend/src/components/game/GameResult.vue`, `frontend/src/pages/game/GamePage.vue`, `frontend/src/components/layout/NavBar.vue` e as páginas com grelha (lobby, chat, perfil, torneios, carteira, replay).

**Como testar.** Jogar contra o bot e fazer uma captura dupla: a peça salta casa a casa. Desistir: aparece o cartão com o resultado por cima do tabuleiro. No browser, abrir as ferramentas de programador em modo telemóvel (390 px) e passar pelo Jogar, pelo jogo, pela Carteira e por um torneio: nada sai para fora do ecrã.
