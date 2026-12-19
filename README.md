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

## URLs em produção (VPN/Intranet ESTG)

- Frontend: http://web-dad-group-37-172.22.21.253.sslip.io
- API: http://api-dad-group-37-172.22.21.253.sslip.io
- WebSockets: http://ws-dad-group-37-172.22.21.253.sslip.io

## Arranque rápido (local)

Requisitos: **PHP 8.5 + Composer** e **Node.js 22.18+ / 24.12+**.

1. **API** (`http://localhost:8000`):
```bash
cd api
composer install
cp .env.example .env
php artisan key:generate
php artisan storage:link
```
Definir um valor qualquer para `WS_API_TOKEN` em `api/.env` e arrancar:
```bash
php artisan migrate --seed
php artisan serve
```

2. **Servidor WebSocket** (`http://localhost:3000`):
```bash
cd websockets
npm install
cp .env.example .env
```
Colocar o **mesmo** `WS_API_TOKEN` em `websockets/.env` e arrancar:
```bash
npm run dev
```

3. **Frontend** (`http://localhost:5173`):
```bash
cd frontend
npm install
npm run dev
```

Detalhes, testes e deploy em [`docs/guia.md`](docs/guia.md).

Contas de teste (password `password`): `admin@example.com` (administrador), `test@example.com` (a da apresentação, com 5000 Coroas), `second@example.com`, `player1@example.com`, `player2@example.com`. Para testar depressa: `teste1@example.com` a `teste4@example.com`, que no jogo têm botões para ganhar, perder ou empatar logo.

## Sons

Os sons do jogo são gerados no browser, com a Web Audio API (`frontend/src/lib/sounds.js`). Não usam ficheiros de áudio.

### Telefonia (`musica/faixa-01` a `faixa-09`)
Alexandre Bateiras, álbum "Canções da Lua Nova", faixas 1, 2, 4, 5, 7, 8, 9, 10 e 11, no [Free Music Archive](https://freemusicarchive.org/music/Alexandre_Bateiras/Canes_da_Lua_Nova/). Licença [CC BY-NC-ND 3.0](https://creativecommons.org/licenses/by-nc-nd/3.0/).

### Músicas da loja (`musica/loja-01` a `loja-08`)
Vídeos do YouTube, com a licença padrão do YouTube: os direitos são dos autores e das editoras.

| Ficheiro | Música | Vídeo | Canal |
|---|---|---|---|
| `loja-01` | Uma Casa Portuguesa | [2w1i2s4nhUk](https://www.youtube.com/watch?v=2w1i2s4nhUk) | Custódio Castelo |
| `loja-02` | Maria Lisboa | [3ZRryuDEs30](https://www.youtube.com/watch?v=3ZRryuDEs30) | Custódio Castelo |
| `loja-03` | Verdes Anos | [pFNz3W6-ZYA](https://www.youtube.com/watch?v=pFNz3W6-ZYA) | Edições Valentim de Carvalho (Carlos Paredes) |
| `loja-04` | Lisboa Menina e Moça | [PayW0E9F67g](https://www.youtube.com/watch?v=PayW0E9F67g) | Embaixador da guitarra portuguesa (António Chainho) |
| `loja-05` | Canção do Mar | [R0YKq3aak0s](https://www.youtube.com/watch?v=R0YKq3aak0s) | Fernando Bandolim |
| `loja-06` | Gaivota | [0RBwhoFEbJY](https://www.youtube.com/watch?v=0RBwhoFEbJY) | Nuno Fontes Guitarist |
| `loja-07` | Estranha Forma de Vida | [I9FSyskxzIM](https://www.youtube.com/watch?v=I9FSyskxzIM) | Custódio Castelo |
| `loja-08` | Povo que Lavas no Rio | [Doxp1Xc2Y8s](https://www.youtube.com/watch?v=Doxp1Xc2Y8s) | Pedro Bagulho |

### Ambientes (`ambiente/`)
Vídeos do YouTube, com a licença padrão do YouTube: os direitos são dos autores.

| Ficheiro | Vídeo | Canal |
|---|---|---|
| `lisboa` | [aqevs6jLdJI](https://www.youtube.com/watch?v=aqevs6jLdJI) | HP Walking Tours |
| `porto` | [NnP6zIlhek8](https://www.youtube.com/watch?v=NnP6zIlhek8) | Narramundos |
| `nazare` | [ig1QdXG4Bwo](https://www.youtube.com/watch?v=ig1QdXG4Bwo) | Sonic Earth Sounds |
| `sintra` | [5n0EAfqzjrE](https://www.youtube.com/watch?v=5n0EAfqzjrE) | On The Moon – Filming Nature |
| `alentejo` | [CtfsHB7Aa-4](https://www.youtube.com/watch?v=CtfsHB7Aa-4) | Somewhere Never |
