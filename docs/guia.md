# Guia: correr localmente, testar e fazer deploy

Plataforma de Damas Portuguesas do grupo 37 (DAD 2026/27).

| Componente | Pasta | Tecnologia | Local | Produção (VPN ESTG) |
|---|---|---|---|---|
| API REST | `api/` | Laravel 13 + SQLite | http://localhost:8000 | http://api-dad-group-37-172.22.21.253.sslip.io |
| Servidor WebSocket | `websockets/` | Node.js + Socket.IO (Bun em produção) | http://localhost:3000 | http://ws-dad-group-37-172.22.21.253.sslip.io |
| Frontend SPA | `frontend/` | Vue 3 + Vite | http://localhost:5173 | http://web-dad-group-37-172.22.21.253.sslip.io |

Como as peças comunicam:
- O frontend fala com a API (HTTP, token Sanctum) e com o servidor WS (Socket.IO, o mesmo token no handshake).
- O servidor WS valida os tokens na API (`GET /api/users/me`) e grava os jogos na API (`/api/ws/...`) com um token de serviço partilhado, `WS_API_TOKEN`.
- A API chama o gateway de pagamentos da cadeira (`https://dad-payments-api.vercel.app`).

---

## 1. Correr localmente

### Requisitos
- PHP 8.5 com as extensões `pdo_sqlite`, `mbstring`, `openssl`, `curl`, `fileinfo` e Composer
- Node.js 24.12+ (ou 22.18+)

### 1.1 API (Laravel)
```bash
cd api
composer install
cp .env.example .env
php artisan key:generate
```
No `api/.env`, definir um segredo partilhado com o servidor WS (qualquer texto longo e aleatório):
```ini
WS_API_TOKEN=um-segredo-qualquer-local
```
Criar a base de dados com dados de teste e arrancar:
```bash
php artisan migrate --seed      # responder "yes" para criar database/database.sqlite
php artisan serve               # http://localhost:8000
```
Para recomeçar com a base de dados limpa: `php artisan migrate:fresh --seed`.

### 1.2 Servidor WebSocket
```bash
cd websockets
npm install
cp .env.example .env            # pôr o mesmo WS_API_TOKEN do api/.env
npm run dev                     # http://localhost:3000, reinicia ao alterar ficheiros
```
Sem a API a correr, os logins no socket falham (fica tudo como convidado). Sem `WS_API_TOKEN`, os jogos não são gravados na base de dados.

### 1.3 Frontend (Vue)
```bash
cd frontend
npm install
npm run dev                     # http://localhost:5173
```
Os URLs da API e do WS vêm de `frontend/.env.development` (local) e `frontend/.env.production` (build para o cluster).

### Contas de teste
Password `password` em todas:

| Email | Tipo |
|---|---|
| `admin@example.com` | administrador (cria e gere torneios) |
| `test@example.com` | jogador |
| `second@example.com` | jogador |
| `player1@example.com` | jogador |
| `player2@example.com` | jogador |

Para jogar contra outra pessoa no mesmo PC, usar uma janela normal e uma janela anónima (ou dois browsers), cada uma com a sua conta.

---

## 2. Testes

### 2.1 Testes automáticos
```bash
# API: autenticação, carteira, jogos, estatísticas (o gateway é simulado)
cd api && php artisan test

# Motor de regras FPD (lances, capturas, empates, ...)
cd websockets && npm test

# Frontend: build e lint
cd frontend && npm run build && npx eslint src
```

### 2.2 Testes manuais principais
| Funcionalidade | Passos | Resultado esperado |
|---|---|---|
| Login + sessão | Login com `test@example.com`, F5 | Continua com sessão iniciada |
| Chat em tempo real | 2 janelas, 2 contas, "WebSockets Test" | Mensagens chegam à outra janela |
| Jogo casual | Janela A: Jogar → Casual → Criar. Janela B: Entrar | Jogo começa; só se aceitam lances legais |
| Captura obrigatória | Numa posição com captura, tentar um lance simples | O lance é recusado |
| Espectador | Janela C (pode ser convidado) → "Ao vivo" → Assistir | Vê os lances em tempo real |
| Bot | Jogar → vs Bot → nível 1 a 4 | O bot responde automaticamente |
| Abandono | Fechar a janela de um jogador a meio | Ao fim de 60 s o outro ganha por abandono |
| Carteira | Carteira → Comprar 5 € por MB WAY `915785345` | +45 Peões e transação no histórico |
| Gateway recusa | Comprar com MB WAY `901645932` | Mensagem de erro e o saldo não muda |
| Torneio | `admin@example.com`: Torneios → criar com 4 jogadores. 2 jogadores inscrevem-se, admin "Começar agora", os dois carregam em "Jogar" | O jogo começa, aparece "Ao vivo" no lobby e o vencedor fica campeão com o prémio |

Os passos detalhados de cada alteração estão em [`alteracoes.md`](alteracoes.md).

---

## 3. Deploy no Kubernetes da ESTG

### Requisitos
- VPN do IPLeiria ligada (ou rede da ESTG)
- Docker Desktop com o registry inseguro configurado (Settings → Docker Engine):
  ```json
  "insecure-registries": ["registry-172.22.21.115.sslip.io"]
  ```
- `kubectl` com o ficheiro de configuração do grupo em `~/.kube/config`; `kubectl get pods` deve responder sem erros
- Opcional: [`just`](https://github.com/casey/just) para usar os atalhos do `justfile` (os comandos equivalentes estão abaixo)
- O ficheiro `api/.env.production` (não está no git; pedir a quem fez o primeiro deploy):
  ```ini
  APP_KEY=base64:...        # php artisan key:generate --show
  APP_DEBUG=false
  APP_URL=http://api-dad-group-37-172.22.21.253.sslip.io
  ```

### 3.1 Primeiro deploy (cluster sem a base de dados persistente)
```bash
# 1. Segredo partilhado Laravel <-> WS (gerar um valor aleatório, ex.: openssl rand -hex 32)
kubectl -n dad-group-37 create secret generic app-secrets --from-literal=WS_API_TOKEN=<valor>

# 2. Build e push das 3 imagens
just laravel-build && just laravel-push
just ws-build && just ws-push
just vue-build && just vue-push

# 3. Só se ainda existir o deployment da entrega intermédia (sem volume):
kubectl -n dad-group-37 delete deployment laravel-app

# 4. Aplicar tudo
kubectl apply -f deployment/

# 5. Esperar que tudo fique 1/1 Running e o volume Bound
kubectl -n dad-group-37 get pods
kubectl -n dad-group-37 get pvc

# 6. Popular a base de dados (só uma vez, com a base de dados vazia)
just laravel-seed
```
As migrations correm sozinhas sempre que o pod do Laravel arranca (`initContainer` `migrate`), por isso não é preciso correr `migrate` à mão.

### 3.2 Atualizar depois de alterações ao código
```bash
# Build + push apenas das partes que mudaram
just laravel-build && just laravel-push     # se mudou api/
just ws-build && just ws-push               # se mudou websockets/
just vue-build && just vue-push             # se mudou frontend/

# Aplicar e reiniciar os pods (vão buscar as imagens novas)
just kubectl-update
```
Nunca usar `kubectl delete -f deployment/`: apagava o volume e a base de dados.

### 3.3 Comandos sem `just`
| Atalho | Comando |
|---|---|
| `just laravel-build` | `docker build -t registry-172.22.21.115.sslip.io/dad-group-37/api:v1.0.0 --platform linux/amd64 -f ./deployment/DockerfileLaravel ./api` |
| `just laravel-push` | `docker push registry-172.22.21.115.sslip.io/dad-group-37/api:v1.0.0` |
| `just ws-build` | `docker build -t registry-172.22.21.115.sslip.io/dad-group-37/ws:v1.0.0 --platform linux/amd64 -f ./deployment/DockerfileWS ./websockets` |
| `just ws-push` | `docker push registry-172.22.21.115.sslip.io/dad-group-37/ws:v1.0.0` |
| `just vue-build` | `docker build -t registry-172.22.21.115.sslip.io/dad-group-37/web:v1.0.0 --platform linux/amd64 -f ./deployment/DockerfileVue ./frontend` |
| `just vue-push` | `docker push registry-172.22.21.115.sslip.io/dad-group-37/web:v1.0.0` |
| `just kubectl-update` | `kubectl apply -f deployment` e `kubectl -n dad-group-37 rollout restart deployment/laravel-app deployment/websocket-server deployment/vue-app` |
| `just laravel-seed` | `kubectl -n dad-group-37 exec deploy/laravel-app -- php artisan db:seed --force` |

### 3.4 Verificar o deploy
1. Abrir http://web-dad-group-37-172.22.21.253.sslip.io no Chrome (com VPN).
2. Login com `test@example.com` / `password`.
3. Abrir uma janela anónima com `second@example.com` e jogar um jogo casual até ao fim (um dos jogadores desiste).
4. Confirmar que o jogo foi gravado: o pedido `GET /api/games?mine=1` devolve-o.
5. Reiniciar o Laravel (`kubectl -n dad-group-37 rollout restart deployment/laravel-app`) e confirmar que o login continua a funcionar (os dados persistem).

### 3.5 Problemas comuns
| Sintoma | Causa / solução |
|---|---|
| Pod `CreateContainerConfigError` | Falta o secret `app-secrets` (passo 1 do 3.1) |
| Pod do Laravel preso em `Init` | Ver o erro das migrations: `kubectl -n dad-group-37 logs deploy/laravel-app -c migrate` |
| `kubectl` liga a `127.0.0.1` | O ficheiro tem de ser `~/.kube/config` (sem extensão) |
| `docker push` tenta HTTPS | Falta o registry em `insecure-registries`, ou desativar o containerd para imagens (Settings → General) |
| Jogos não aparecem na base de dados | Ver `kubectl -n dad-group-37 logs deploy/websocket-server`; confirmar que o secret existe |
| Compras falham sempre com 503 | O pod do Laravel não chega ao gateway (sem acesso à internet a partir do cluster) |
| Ver logs | `kubectl -n dad-group-37 logs deploy/<laravel-app\|websocket-server\|vue-app>` |
