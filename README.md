# Projeto DAD - Grupo 37

Plataforma online de Damas Portuguesas (regras da Federação Portuguesa de Damas), projeto da unidade curricular Desenvolvimento de Aplicações Distribuídas (Engenharia Informática, ESTG/IPLeiria, 2026/27).

## Estrutura

- `api/` - API REST em Laravel (SQLite)
- `websockets/` - Servidor WebSocket (Node.js + Socket.IO): jogos em tempo real, motor de regras FPD, bot, chat
- `frontend/` - SPA em Vue 3
- `deployment/` - Dockerfiles e ficheiros Kubernetes
- `justfile` - Atalhos de build, push e deploy
- `docs/projeto.md` - O que é a plataforma: regras, modos de jogo, Coroas, torneios e o que há em cada página
- `docs/ficheiros.md` - Ferramentas usadas e o que faz cada ficheiro
- `docs/validacao.md` - Testes automáticos e testes à mão, e como repetir cada um
- `docs/guia.md` - Como correr localmente, testar e fazer deploy
- `setupEntregaIntermedia.md` - Passos usados no deploy da entrega intermédia

## URLs em produção (VPN/Intranet ESTG)

- Frontend: http://web-dad-group-37-172.22.21.253.sslip.io
- API: http://api-dad-group-37-172.22.21.253.sslip.io
- WebSockets: http://ws-dad-group-37-172.22.21.253.sslip.io

## Arranque rápido (local)

```bash
cd api && composer install && cp .env.example .env && php artisan key:generate && php artisan migrate --seed && php artisan serve
cd websockets && npm install && cp .env.example .env && npm run dev
cd frontend && npm install && npm run dev
```

Definir o mesmo `WS_API_TOKEN` em `api/.env` e `websockets/.env`. Detalhes, testes e deploy em [`docs/guia.md`](docs/guia.md).

Contas de teste (password `password`): `test@example.com`, `second@example.com`, `player1@example.com`, `player2@example.com`. Para testar depressa: `teste1@example.com` a `teste4@example.com`, que no jogo têm botões para ganhar, perder ou empatar logo.
