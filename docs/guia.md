# Guia do projeto

Como pôr a plataforma a correr no nosso PC, como testar e como fazer deploy no cluster da ESTG.

## Como está organizado

O projeto tem três partes, cada uma na sua pasta:

| Parte | Pasta | O que faz | Local | Produção (com VPN) |
|---|---|---|---|---|
| API | `api/` | Laravel com SQLite. Guarda utilizadores, jogos, carteira e torneios | http://localhost:8000 | http://api-dad-group-37-172.22.21.253.sslip.io |
| Servidor WS | `websockets/` | Node.js com Socket.IO. Corre os jogos em tempo real, o bot e o chat | http://localhost:3000 | http://ws-dad-group-37-172.22.21.253.sslip.io |
| Frontend | `frontend/` | Vue 3. É o site que o jogador abre no browser | http://localhost:5173 | http://web-dad-group-37-172.22.21.253.sslip.io |

Como falam entre si:
- O frontend faz login na API e recebe um token. Usa esse token nos pedidos à API e também quando liga ao servidor WS.
- O servidor WS pergunta à API de quem é o token, para saber quem é o jogador.
- Quando um jogo começa ou acaba, o servidor WS avisa a API, que grava o jogo e trata dos Peões e do rating. Para isso usa uma senha só dele, o `WS_API_TOKEN`, que tem de ser igual na API e no servidor WS.
- As compras e levantamentos de Peões passam pelo gateway de pagamentos da cadeira.

---

## 1. Correr no nosso PC

### O que é preciso instalar
- **PHP 8.5** e **Composer**. No Windows o mais fácil é o [Laravel Herd](https://herd.laravel.com), que traz os dois. O PHP do XAMPP é antigo (7.3) e não serve.
- **Node.js** 24 (ou 22.18 ou mais recente).

Para confirmar: `php -v` tem de mostrar 8.5. Se mostrar 7.3, o XAMPP aparece primeiro no PATH; é preciso tirá-lo de lá e abrir um terminal novo.

### API
```bash
cd api
composer install
cp .env.example .env        # só da primeira vez, senão apaga o .env que já existe
php artisan key:generate
php artisan storage:link    # para as fotos de perfil ficarem acessíveis em /storage/photos
```
No `api/.env`, escrever uma senha qualquer para o servidor WS:
```ini
WS_API_TOKEN=uma-senha-qualquer
```
Criar a base de dados com as contas de teste e os dados de exemplo, e arrancar:
```bash
php artisan migrate --seed  # responder "yes" para criar o ficheiro da base de dados
php artisan serve
```
Para apagar tudo e começar do zero: `php artisan migrate:fresh --seed`.

### Servidor WS
```bash
cd websockets
npm install
cp .env.example .env        # pôr aqui o mesmo WS_API_TOKEN da API
npm run dev
```
Se a API não estiver a correr, ninguém consegue entrar com conta (só como convidado). Se o `WS_API_TOKEN` estiver errado, os jogos não ficam gravados.

### Frontend
```bash
cd frontend
npm install
npm run dev
```
Os endereços da API e do WS estão em `frontend/.env.development` (local) e `frontend/.env.production` (cluster).

### Contas de teste
Todas com a password `password`:

| Email | Tipo |
|---|---|
| `admin@example.com` | administrador (cria e gere torneios) |
| `test@example.com` | jogador |
| `second@example.com` | jogador |
| `player1@example.com` | jogador |
| `player2@example.com` | jogador |

O seeder cria também 30 jogadores de exemplo, com a mesma password e o email `nome.apelido@example.com` (por exemplo `rui.mendes@example.com`). Há ainda cerca de 140 jogos dos últimos 90 dias, compras e levantamentos de Peões e cinco torneios: três terminados, um cancelado e um com inscrições abertas. A conta `test@example.com` aparece em muitos desses jogos e jogou os torneios terminados, por isso é a melhor para ver o histórico e a carteira.

Para jogar contra nós próprios no mesmo PC: uma janela normal e outra anónima, cada uma com a sua conta.

---

## 2. Testar

### Testes automáticos
```bash
cd api && php artisan test          # API: login, carteira, jogos, torneios, estatísticas
cd websockets && npm test           # regras do jogo: lances, capturas, empates
cd frontend && npm run build && npx eslint src
```
Os testes da API usam uma base de dados em memória, não mexem na nossa. O gateway de pagamentos é simulado.

### Testes à mão
| O que testar | Como | O que deve acontecer |
|---|---|---|
| Registo | Entrar, "Regista-te", preencher o formulário | Fica logo com sessão iniciada |
| Login | Entrar com `test@example.com` e carregar em F5 | Continua com sessão iniciada |
| Foto de perfil | Carregar no nome, "Escolher foto", "Guardar foto" | A foto aparece no perfil e na barra de cima |
| Histórico | Acabar um jogo entre duas contas (não contra o bot), abrir Histórico e carregar em "Rever" | O jogo aparece na lista e o replay acaba na mesma posição do jogo |
| Chat | Duas janelas, duas contas, página Chat | As mensagens aparecem na outra janela |
| Jogo casual | A: Jogar, Casual, Criar. B: Entrar no jogo | O jogo começa e só aceita lances válidos |
| Captura obrigatória | Com uma captura possível, tentar um lance normal | O lance é recusado |
| Assistir | Terceira janela (pode ser convidado): Ao vivo, Assistir | Vê os lances em tempo real |
| Chat do jogo | Num jogo entre duas contas, escrever no chat do jogo (também como espectador convidado) | A mensagem aparece logo nas outras janelas, com Brancas, Pretas ou espectador |
| Bot | Jogar, Treinar contra Bot, nível 1 a 4 | O bot joga sozinho |
| Lances animados | Contra o bot, fazer uma captura dupla | A peça salta casa a casa, com som, e as capturadas desaparecem |
| Arrastar peças | Arrastar uma peça para uma casa azul (e também clicar na peça e depois no destino) | O lance é jogado; largada fora de uma casa válida, a peça volta |
| Som | Botão do altifalante na página do jogo | Os sons param; depois de recarregar a página continuam desligados |
| Fim do jogo | Desistir de um jogo | Aparece por cima do tabuleiro o cartão com o resultado e os botões Revanche e Voltar ao lobby |
| Telemóvel | Ferramentas de programador, modo telemóvel (390 px): Jogar, jogo, Carteira, torneio | Nada sai para fora do ecrã |
| Revanche | No fim de um jogo entre duas contas, A carrega em "Revanche" | B recebe um aviso com Aceitar/Recusar; ao aceitar, o jogo novo começa com as cores trocadas |
| Desafio | A: Chat, escolher B, "Desafiar", "Enviar desafio" | B recebe o aviso; Recusar leva A de volta ao lobby com "B recusou o convite." |
| Abertura sorteada | Criar um jogo casual ou contra o bot com Abertura "Sorteada a 3 lances" | O jogo começa já com os lances da abertura e aparece "Abertura n.º …" em cima |
| Sair a meio do jogo | Durante um jogo, carregar em "Torneios" | Aparece uma pergunta a confirmar a saída |
| Abandono | Fechar a janela de um jogador a meio do jogo | Passado 60 s o outro ganha |
| Comprar Peões | Carteira, comprar 5 € por MB WAY `915785345` | Recebe 45 Peões e a compra aparece no histórico |
| Compra recusada | Comprar por MB WAY `901645932` | Aparece um erro e o saldo fica igual |
| Torneio | `admin@example.com` cria um torneio de 4. Dois jogadores inscrevem-se, o admin carrega em "Começar agora" e os dois carregam em "Jogar" | O jogo começa e o vencedor fica campeão com o prémio |

Cada alteração tem os seus passos de teste em [`alteracoes.md`](alteracoes.md).

---

## 3. Deploy no cluster da ESTG

### O que é preciso
- VPN do IPLeiria ligada (ou estar na rede da escola).
- Docker Desktop. Em Settings, Docker Engine, acrescentar:
  ```json
  "insecure-registries": ["registry-172.22.21.115.sslip.io"]
  ```
- `kubectl` com o ficheiro do grupo guardado em `~/.kube/config`. O comando `kubectl get pods` tem de responder sem erro.
- [`just`](https://github.com/casey/just), opcional. Os comandos sem `just` estão no fim desta secção.
- O ficheiro `api/.env.production`. Não está no git; pedir a quem fez o primeiro deploy. Tem pelo menos:
  ```ini
  APP_KEY=base64:...        # gerar com: php artisan key:generate --show
  APP_DEBUG=false
  APP_URL=http://api-dad-group-37-172.22.21.253.sslip.io
  ```

### Primeiro deploy
Só se faz uma vez.
```bash
# 1. Criar a senha partilhada entre a API e o servidor WS (um texto aleatório, por exemplo de: openssl rand -hex 32)
just kubectl-secret <senha>

# 2. Criar e enviar as três imagens
just laravel-build && just laravel-push
just ws-build && just ws-push
just vue-build && just vue-push

# 3. Só se ainda existir o deployment da entrega intermédia
kubectl -n dad-group-37 delete deployment laravel-app

# 4. Aplicar tudo
kubectl apply -f deployment/

# 5. Esperar até os pods estarem todos "1/1 Running" e o volume "Bound"
kubectl -n dad-group-37 get pods
kubectl -n dad-group-37 get pvc

# 6. Criar as contas de teste e os dados de exemplo (pode correr-se outra vez: se já houver jogos, só cria as contas que faltam)
just laravel-seed
```
As migrations correm sozinhas sempre que o pod da API arranca. Não é preciso corrê-las à mão.

### Atualizar depois de mudar código
```bash
# Criar e enviar só as imagens das partes que mudaram
just laravel-build && just laravel-push     # mudou a api/
just ws-build && just ws-push               # mudou websockets/
just vue-build && just vue-push             # mudou o frontend/

# Reiniciar os pods para irem buscar as imagens novas
just kubectl-update
```
Nunca correr `kubectl delete -f deployment/`: apaga também o volume, e com ele a base de dados.

### Comandos sem `just`
| Atalho | Comando |
|---|---|
| `just kubectl-secret <senha>` | `kubectl -n dad-group-37 create secret generic app-secrets --from-literal=WS_API_TOKEN=<senha>` |
| `just laravel-build` | `docker build -t registry-172.22.21.115.sslip.io/dad-group-37/api:v1.0.0 --platform linux/amd64 -f ./deployment/DockerfileLaravel ./api` |
| `just laravel-push` | `docker push registry-172.22.21.115.sslip.io/dad-group-37/api:v1.0.0` |
| `just ws-build` | `docker build -t registry-172.22.21.115.sslip.io/dad-group-37/ws:v1.0.0 --platform linux/amd64 -f ./deployment/DockerfileWS ./websockets` |
| `just ws-push` | `docker push registry-172.22.21.115.sslip.io/dad-group-37/ws:v1.0.0` |
| `just vue-build` | `docker build -t registry-172.22.21.115.sslip.io/dad-group-37/web:v1.0.0 --platform linux/amd64 -f ./deployment/DockerfileVue ./frontend` |
| `just vue-push` | `docker push registry-172.22.21.115.sslip.io/dad-group-37/web:v1.0.0` |
| `just kubectl-update` | `kubectl apply -f deployment` e depois `kubectl -n dad-group-37 rollout restart deployment/laravel-app deployment/websocket-server deployment/vue-app` |
| `just laravel-seed` | `kubectl -n dad-group-37 exec deploy/laravel-app -- php artisan db:seed --force` |

### Ver se o deploy ficou bem
1. Com a VPN ligada, abrir http://web-dad-group-37-172.22.21.253.sslip.io.
2. Entrar com `test@example.com`.
3. Numa janela anónima entrar com `second@example.com` e jogar um jogo casual até ao fim (basta um desistir).
4. Reiniciar a API com `kubectl -n dad-group-37 rollout restart deployment/laravel-app`. Quando voltar, o login tem de continuar a funcionar, o que mostra que a base de dados não se perdeu. Se antes tiveres posto uma foto no perfil, ela também tem de continuar lá.

### Quando alguma coisa corre mal
| O que se vê | O que fazer |
|---|---|
| Pod em `CreateContainerConfigError` | Falta a senha partilhada (passo 1 do primeiro deploy) |
| Pod da API parado em `Init` | Ver o erro das migrations: `kubectl -n dad-group-37 logs deploy/laravel-app -c migrate` |
| O `kubectl` tenta ligar a `127.0.0.1` | O ficheiro tem de se chamar exatamente `~/.kube/config`, sem extensão |
| O `docker push` falha com HTTPS | Falta o registry em `insecure-registries`. Se já lá estiver, desligar o containerd para imagens (Settings, General) |
| Os jogos não ficam gravados | Ver os logs do WS: `kubectl -n dad-group-37 logs deploy/websocket-server` |
| As compras dão sempre erro 503 | A API no cluster não está a conseguir chegar ao gateway de pagamentos |

Para ver os logs de qualquer parte: `kubectl -n dad-group-37 logs deploy/laravel-app` (ou `websocket-server`, ou `vue-app`).
