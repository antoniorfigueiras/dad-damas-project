# Dama Lusa

Plataforma online de Damas Portuguesas, com as regras da Federação Portuguesa de Damas (FPD). Projeto de Desenvolvimento de Aplicações Distribuídas (Engenharia Informática, ESTG/IPLeiria, 2026/27), grupo 37.

Dá para jogar contra outra pessoa, contra o bot ou em torneios, e para assistir a jogos ao vivo. Os jogos competitivos e os torneios pagam-se em Coroas, a moeda da plataforma, e contam para o rating.

Outros documentos desta pasta:
- [`ficheiros.md`](ficheiros.md): ferramentas usadas e o que faz cada ficheiro;
- [`validacao.md`](validacao.md): testes feitos e como os repetir;
- [`guia.md`](guia.md): correr no PC e fazer deploy no cluster.

---

## 1. Aspeto

| | |
|---|---|
| Nome | Dama Lusa: "dama" é a peça coroada, "lusa" porque são as damas portuguesas (tabuleiro 8×8, regras da FPD) |
| Inspiração | um clube de damas português: parede caiada, azulejo azul e branco, letreiros pintados das lojas antigas, barras pintadas das casas do Alentejo, calçada, tabuleiro e relógio de madeira, folha de jogo escrita à mão |
| Logótipo | um azulejo pintado à mão com uma dama (peça com coroa) ao centro (`components/layout/AppLogo.vue` e `public/favicon.svg`, em SVG) |
| Títulos das páginas | letreiro pintado na parede: letras romanas (Bodoni Moda) em azul, com uma pincelada ocre por baixo (`components/layout/PageHeader.vue`) |
| Letras | Bodoni Moda no nome do site e nos títulos das páginas, Source Serif 4 nos outros títulos, Source Sans 3 no resto, JetBrains Mono nos relógios, Kalam (letra de mão) na folha de jogo |
| Tabuleiro | madeira, moldura escura, casas escuras numeradas de 1 a 32 como nas folhas de jogo da FPD, a dama são duas peças empilhadas com uma coroa gravada |
| Cartões e formulários | papel do clube, como os impressos: cantos retos, um filete por dentro, títulos em maiúsculas espaçadas com um filete duplo por baixo. Os campos só têm a linha por baixo, como numa ficha. Nas opções lado a lado (modo, abertura, ritmo, ambiente) a escolhida fica circulada à mão a azul; nas que são caixas (cor das peças, meio de pagamento) as outras ficam a tracejado |
| Resultados | carimbos: Vitória a verde, Derrota a vermelho, Empate a azul |
| Moeda | Coroas, com uma moeda dourada ao lado do valor |
| Peças de clube | cartazes num quadro de cortiça nos torneios, talão na carteira, cartão de sócio no perfil, avisos em bilhetes de papel presos com fita, nas páginas vazias uma fila de azulejos com um a faltar |
| Animações | curtas: as páginas aparecem em 200 ms, os carimbos batem, o saldo de Coroas conta até ao valor novo, o relógio pisca nos últimos 10 s, as mensagens sobem, as mesas do lobby entram e saem devagar, ao passar numa mesa livre a cadeira vazia afasta-se e numa mesa a decorrer aparece uma cadeira para quem quer ver, um encontro do torneio que muda acende a dourado, os cartazes dos torneios caem no quadro um a um e o pionés entra depois, as peças caem nas casas quando o jogo começa, na promoção cai uma segunda peça por cima, o cartão do campeão bate como um carimbo, as peças capturadas levantam e saem para o lado de quem as apanhou, o lance novo é escrito na folha letra a letra, a bandeira do relógio cai quando acaba o tempo, o saco de papel sobe para o balcão da loja, os botões descem 1 px ao carregar, enquanto uma página carrega uma peça salta de casa em casa (também ao abrir o site, antes de a sessão carregar). Quem tem "reduzir movimento" ligado no sistema não as vê |
| Barra de cima e rodapé | barra de cima azul, com o logótipo e o nome pintado; cercadura de azulejos por baixo; no fundo da página, calçada em ondas, pedra branca e preta |
| Azulejos, parede e calçada | desenhos em SVG em `frontend/src/assets/identidade/`: azulejos pintados à mão (o traço treme um pouco), com vidrado e juntas; a parede caiada com reboco leve; a pincelada; a calçada com pedras tortas, cada uma com luz e sombra |

Cores, definidas em `frontend/src/index.css`:

| Cor | Valor | Onde aparece |
|---|---|---|
| Cal | `#f2eee5` | fundo (a parede) |
| Vidrado | `#fffdf8` | cartões |
| Tinta | `#1d2433` | texto |
| Azul de azulejo | `#1f4f8f` | barra de cima, botões, links, azulejos, títulos |
| Madeira clara / escura | `#ecd3a6` / `#7b4a28` | casas do tabuleiro |
| Dourado | `#d9a441` | Coroas, último lance, peças que podem jogar e casas de destino, quem tem a vez no relógio, pincelada dos títulos, separador ativo |
| Verde | `#3f7a55` | vitórias, valores a ganhar |
| Vermelho tijolo | `#b8432c` | erros, Desistir, derrotas, relógio nos últimos 10 s |

---

## 2. Tipos de utilizador

| | Convidado | Jogador | Administrador |
|---|---|---|---|
| Como entra | escreve um nome no lobby | regista-se e faz login | conta do seeder (`admin@example.com`) |
| Casual e contra o bot | sim | sim | sim |
| Competitivo e torneios | não | sim, paga em Coroas | não (não tem Coroas nem se inscreve) |
| Assistir a jogos públicos | sim | sim | sim |
| Chat do jogo | sim | sim | sim |
| Chat entre jogadores e desafios | não | sim | sim |
| Histórico, replay, carteira | não, os jogos de convidados não ficam guardados | sim | não aparecem na barra de cima |
| Perfil com foto | não | sim | sim, sem poder apagar a conta |
| Gerir torneios (criar, começar, cancelar, vitória por falta de comparência) | não | não | sim |

O nome do convidado fica guardado no browser (`damas-guest`).

---

## 3. Regras do jogo

O motor está em `websockets/game/engine.js`.

| Regra | Artigo FPD | Como funciona |
|---|---|---|
| Tabuleiro | 2 | 8×8, só as 32 casas escuras. Casa 1 no canto inferior direito das Brancas. A diagonal da 1 à 32 é o "rio" |
| Posição inicial | 6.3 | Brancas nas casas 1 a 12, Pretas de 21 a 32. Começam as Brancas |
| Peão | 3.1, 3.4 | anda uma casa para a frente na diagonal e só captura para a frente. Na última fila passa a dama e o lance acaba |
| Dama | 3.5, 3.6 | anda e captura à distância, pode parar em qualquer casa livre depois da peça capturada, não salta duas peças seguidas |
| Captura obrigatória | 3.3 | havendo captura, tem de se capturar |
| Quantidade e qualidade | 3.7 | escolhe-se a captura com mais peças; em empate, a que leva mais damas |
| Peças capturadas | 3.8 | só saem no fim do lance e não podem ser saltadas duas vezes |
| Proposta de empate | 9.6 | só com 8 peças ou menos e pelo menos uma dama de cada lado. Jogar um lance cancela a proposta |

Notação: `11-15` num lance simples, `10x19x28` numa captura (todas as casas onde a peça pousa).

Ganha quem capturar todas as peças do adversário ou o deixar sem lances. Também se ganha por desistência, tempo esgotado ou abandono do adversário.

Empates (Art. 3.9):
- a mesma posição três vezes, com o mesmo jogador a jogar;
- 20 lances de cada lado sem capturas nem movimentos de peões, quando cada lado tem 4 peças ou menos e pelo menos uma dama;
- a Forçada: três damas contra uma não ganham em 12 lances, contados desde que uma delas ocupa o rio;
- uma dama contra uma dama;
- acordo entre os dois.

Aberturas sorteadas (Apêndice A): nos jogos casuais e contra o bot pode escolher-se uma abertura a 2 lances (43 na lista da FPD) ou a 3 lances (301). O servidor sorteia o número e joga esses lances antes de o jogo começar. Competitivos e torneios começam sempre com abertura livre.

---

## 4. Modos de jogo

| Modo | Quem joga | Coroas | Rating | Fica guardado |
|---|---|---|---|---|
| Casual | duas pessoas, com conta ou convidados | não | não | só se os dois tiverem conta |
| Competitivo | duas pessoas com conta | inscrição de 10, o vencedor recebe 18 | sim | sim |
| Contra o bot | uma pessoa | não | não | não |
| Torneio | os dois jogadores de um encontro do quadro | pagos na inscrição do torneio | sim | sim |

### Relógio
Tempo base mais uns segundos por cada lance jogado. O lobby tem 3+2, 5+3, 10+5 (minutos + segundos) e "Sem relógio". Os competitivos têm sempre relógio. Os jogos contra o bot não têm. O servidor de jogo classifica cada jogo como Blitz, Rápido ou Clássico a partir do ritmo, e a API confirma que o valor é um destes.

### Abandono
Quem fecha a página a meio do jogo tem 60 segundos para voltar, senão perde. O adversário vê a contagem, mesmo que recarregue a página ou só entre depois. Se o servidor de jogo reiniciar a meio, a página do jogo diz que o jogo foi interrompido (e, nos competitivos, que a inscrição foi devolvida).

### Público ou privado
Competitivos e torneios são sempre públicos. No casual escolhe-se. Um jogo privado só se abre com a ligação.

### Bot
Quatro níveis. O 1 joga ao acaso; o 2, o 3 e o 4 veem 2, 4 e 6 meias-jogadas à frente (minimax com cortes alfa-beta). Na avaliação, uma dama vale 3 peões, e os peões avançados e as casas do centro valem um pouco mais. Aceita empate se não tiver mais peças do que o jogador.

Cada nível é uma personagem do café, com nome e retrato desenhado numa moldura oval: Zé Aprendiz, D. Rosa, Sr. Fonseca e Mestre Albano (do 1 ao 4).

---

## 5. Coroas, rating e prémios

Valores em `api/config/wallet.php`, `api/config/games.php` e `api/config/shop.php`.

### Carteira
- 1 € = 10 Coroas. Compra-se e levanta-se de 1 a 99 €, em euros inteiros.
- Taxa de 10% nas duas operações: comprar 10 € dá 90 Coroas, levantar 10 € custa 110 Coroas.
- Pagamento pelo gateway da cadeira: MB WAY, PayPal, IBAN, Multibanco ou Visa.
- Fica registado cada movimento (compra, levantamento, inscrição, prémio, reembolso, loja). O saldo não pode ficar negativo.

### Loja
- Tabuleiros, peças e músicas. A Madeira e as Clássicas vêm com todas as contas.
- Cada compra fica na carteira como movimento da loja.
- Pacotes com 15% de desconto (a Coleção completa tem 25%). Paga-se só o que falta, arredondado às 5 Coroas. Um pacote só se vende se faltarem pelo menos 2 artigos.
- Só se pode usar um tabuleiro ou peças que se tenha. Os administradores não compram.
- Os tabuleiros e as peças são desenhados em SVG no browser (`lib/shop.js`), com o material de cada um: veio da madeira, grão da cortiça, tecido da toalha, granito, relva, azulejo pintado, pedras da calçada, veios do mármore. As peças têm espessura, sombra e brilho.

| Artigo | Preço (Coroas) |
|---|---|
| Tabuleiros | Cortiça 60, Tasca 80, Mesa de jardim 100, Relvado 120, Azulejo 180, Calçada portuguesa 220, Mármore de Estremoz 250 |
| Peças | Cortiça 40, Caricas 50, Petiscos 60, Escudos 100, Bolas 120, Faiança 180, Barcelos 200 |
| Músicas | 8 de guitarra portuguesa, 40 cada |
| Pacotes | um tabuleiro com as peças a condizer (7 pacotes), as 8 músicas (Fado) e tudo (Coleção completa) |

### Competitivos
- Cada jogador paga 10 Coroas quando o jogo começa. Se um não tiver saldo, o jogo não começa e ninguém paga.
- O vencedor recebe 18 (20 do pote menos 10% para a plataforma). No empate, os dois recebem a inscrição de volta.
- Se o servidor WS for abaixo a meio, ao voltar marca o jogo como interrompido e devolve as inscrições.

### Rating
Elo, a começar em 1200, com K = 32. Com ratings iguais, quem ganha sobe 16 e quem perde desce 16. Nunca desce abaixo de 100. Só os competitivos e os torneios contam.

### Torneios
- Eliminação direta, 4, 8 ou 16 jogadores. Só o administrador cria.
- A inscrição paga-se ao inscrever e é devolvida a quem sai antes do início ou se o torneio for cancelado.
- O quadro é sorteado no início: quando fica completo, ou antes, se o administrador o começar (com 2 inscritos no mínimo). Se faltarem jogadores, alguns passam a primeira ronda sem jogar.
- Empate: repete-se com as cores trocadas. Segundo empate: passa quem jogou com as Pretas.
- Prémios: 10% das inscrições ficam para a plataforma. Do resto, 30% para o finalista, 10% para cada semifinalista derrotado e o que sobra para o campeão. Exemplo com 8 jogadores a 10 Coroas: 80 no total, 72 para prémios, campeão 37, finalista 21, semifinalistas 7 cada.

---

## 6. Como as partes trabalham juntas

| Parte | Pasta | Tecnologia | Responsável por |
|---|---|---|---|
| API | `api/` | Laravel, SQLite | contas, jogos gravados, carteira, torneios |
| Servidor WS | `websockets/` | Node.js, Socket.IO | jogos em tempo real, bot, chats |
| Site | `frontend/` | Vue 3 | o que se vê no browser |

```
                 login, carteira, histórico, torneios
     Browser  ───────────────────────────────────────►  API (Laravel)
    (Vue 3)                                               ▲      │
        │      lances, lobby, chat (tempo real)           │      │ pagamentos
        └──────────────────────────────► Servidor WS ─────┘      ▼
                                        (Socket.IO)        Gateway da cadeira
                                     início e fim de cada jogo
```

1. O site faz login na API e recebe um token.
2. O site liga-se ao servidor WS com esse token, e o servidor WS pergunta à API de quem é.
3. Os lances vão para o servidor WS, que os valida com o motor e manda a posição nova aos dois jogadores e aos espectadores.
4. Quando um jogo entre duas contas começa e acaba, o servidor WS avisa a API. A API cobra as inscrições, paga os prémios, atualiza o rating e grava os lances.

Decisões que tomámos:
- Os jogadores não conseguem criar nem alterar jogos pela API. Só o servidor WS grava jogos, com uma senha só dele (`WS_API_TOKEN`, igual na API e no servidor WS).
- Se o fim de um jogo chegar duas vezes à API, a segunda é ignorada, para o prémio não ser pago duas vezes.
- No cluster, a base de dados e as fotos ficam num volume próprio, que não se perde quando o pod reinicia.
- O token fica guardado no browser, por isso um F5 não termina a sessão. Se a API não responder quando o site abre, o site tenta outra vez de 10 em 10 segundos.
- Jogos a decorrer, lobby, chat privado e chat dos jogos existem só na memória do servidor WS. Um jogo terminado fica lá 5 minutos (para mostrar o resultado e permitir a desforra) e depois só existe na API.

---

## 7. Páginas

Em todas as páginas, a barra de cima tem: logótipo, Jogar, Torneios e, para jogadores, Histórico, Carteira e Loja. À direita, a Telefonia (um rádio), o rating (leva ao Perfil), o saldo em Coroas, a foto e o nome (levam ao Perfil) e Sair; sem sessão, Entrar. Quando o saldo sobe ouvem-se moedas a cair; quando desce, uma moeda (na Loja, a caixa registadora).

Os convites para jogar (desforra ou desafio) aparecem no canto superior direito, em qualquer página, com Aceitar e Recusar. Os avisos são bilhetes de papel presos com fita.

### Jogar (`/lobby`, ou `/`)
- Sem sessão nem nome: pede um nome de convidado, ou para iniciar sessão.
- Abrir mesa (criar um jogo):
  - modo: Casual, Competitivo ou Bot;
  - jogar com: Brancas, Ao acaso ou Pretas;
  - abertura: Livre, 2 lances ou 3 lances (sorteada; não aparece no competitivo);
  - ritmo (3+2, 5+3, 10+5 ou sem relógio), ou nível do bot (1 a 4, com a cara e o nome do bot);
  - "Pública", só no casual.
- No competitivo mostra a inscrição e o prémio. Sem Coroas suficientes, o botão fica desativado e aparece um link para comprar.
- Mesas livres: cada jogo à espera é uma mesa de café vista de cima, com o tabuleiro e as peças de quem a vê. Carregar na mesa é sentar-se. Por baixo: quem está à espera, a cor dele, o modo, o ritmo, a inscrição e a abertura. Quem não pode sentar-se vê a mesa esbatida e o motivo (falta o nome de convidado, ou o jogo é competitivo e não há sessão). Sem mesas livres aparece uma mesa vazia, com as cadeiras encostadas e uma chávena.
- A decorrer: os jogos públicos como mesas mais pequenas, com os dois nomes, o modo, o ritmo e quantas pessoas estão a ver. Carregar na mesa é assistir. O tabuleiro destas mesas é só decoração: o lobby não recebe a posição dos jogos. Sem jogos aparece também a mesa vazia.
- No telemóvel fica tudo numa coluna. Se ao entrar já há alguém à espera, as mesas livres aparecem antes de Abrir mesa; a ordem não muda enquanto se está na página, para o formulário não saltar.
- Se a ligação ao servidor de jogo cair, aparece um aviso por cima.

### Jogo (`/game/<id>`)
- Tabuleiro:
  - joga-se clicando na peça e depois no destino, ou arrastando a peça;
  - ficam marcadas as peças que podem jogar (anel dourado) e as casas de destino (sombreadas, com um ponto dourado); a peça escolhida fica numa moldura creme. As marcas têm um contorno escuro, para se verem em todos os tabuleiros;
  - numa captura em cadeia pode clicar-se logo na casa final;
  - vira-se para quem joga com as Pretas.
- Animações e som:
  - o lance do adversário anda salto a salto e as peças capturadas levantam e saem para o lado de quem as apanhou; os lances animam-se um de cada vez (o do bot espera que o nosso acabe);
  - quando o jogo começa, as peças caem nas casas, da última fila de cada lado para a frente;
  - na promoção cai outra peça por cima, como se faz a dama no tabuleiro a sério;
  - há sons para mover, capturar, promover e para o fim do jogo; desligam-se nos Efeitos da Telefonia;
  - nos jogos com relógio ouve-se o botão do relógio depois de cada lance e, nos nossos últimos 10 s, um tic-tac;
  - quando acaba o tempo, cai a bandeira do relógio de quem perdeu, com um estalo;
  - no cartão do fim, o carimbo bate com um baque.
- Por cima e por baixo do tabuleiro, a plaquinha de cada jogador: foto (ou iniciais; o bot tem a cara da sua personagem), a cor com que joga, nome, rating e as peças que capturou, desenhadas com as peças escolhidas no Perfil.
- Relógio de clube: caixa de madeira, dois mostradores com ponteiros (as 12 são o fim do tempo), a bandeira que o ponteiro levanta nos últimos 3 minutos e cai no fim, e plaquinhas de latão com o nome e o tempo certo. O botão de quem tem a vez fica levantado. Por baixo, o incremento. No telemóvel, cada tempo aparece numa plaquinha ao lado do nome do jogador, com um mostrador pequeno (ponteiros e bandeira): de latão para quem tem a vez, creme para quem espera, como o botão carregado. O tempo de quem perdeu por tempo fica a vermelho.
- Cartão do estado: "A tua vez" ou "Vez de X", o número do lance e, quando há, "Captura obrigatória". Por baixo, todas as ações numa barra, conforme o momento:
  - à espera de adversário: Copiar ligação e a ligação cancelar jogo (num convite, "À espera que X aceite o convite." e cancelar convite);
  - a jogar: Propor empate, com um ½ escrito à mão, e Desistir, com uma bandeira branca; quando o adversário propõe empate, aparece no cartão com Aceitar e Recusar;
  - no fim, depois de fechar o cartão do resultado: Voltar ao lobby, Desforra (uma peça branca e uma preta a trocar de lugar) e a ligação Rever jogo.
- Contas de teste (`teste1` a `teste4@example.com`): no fundo do cartão do estado, "Conta de teste" abre os botões Ganhar, Perder e Empatar, contra outra conta de teste ou contra o bot.
- Conversa do jogo para jogadores e espectadores, num caderno pautado: uma mensagem por linha, as nossas a azul. Tem mensagens rápidas ("Bom jogo!", "Boa jogada!", "Obrigado!"). Não existe contra o bot nem enquanto se espera pelo adversário.
- Folha de jogo, um impresso do clube com os lances escritos à mão a caneta azul e o último marcado. O lance novo aparece letra a letra, com o som de um lápis. Os lances feitos com uma dama têm uma coroa (também no replay).
- No fim aparece por cima do tabuleiro um cartão com:
  - o resultado ("Ganhaste!", "Perdeste" ou "Empate") e o motivo;
  - a variação de rating e as Coroas ganhas ou perdidas;
  - os botões Desforra, Voltar ao lobby e Ver o tabuleiro.

  Quando o jogo fica gravado aparece também Rever jogo.
- O título do separador passa a "A tua vez" quando estamos noutra aba. Sair a meio do jogo pede confirmação.

### Conversas (no canto de todas as páginas)
Precisa de sessão. As mensagens não ficam guardadas.
- No computador:
  - no canto inferior direito há a aba "Conversas", vermelha e com a boca de um marco do correio, com quantos estão online e um selo com as mensagens por ler; ao carregar abre a lista "Online", com a foto (ou a inicial) de cada jogador e um selo em quem mandou mensagens;
  - escolher um jogador abre a conversa numa janela como um bilhete-postal: cabeçalho vermelho com um selo com uma peça para desafiar, minimizar e fechar. O selo abre no topo da conversa um postal de convite (modo, cor, ritmo e abertura) e a janela cresce enquanto está aberto. As mensagens ficam escritas no papel pautado, uma por linha, as nossas a azul;
  - fica aberta uma conversa de cada vez (duas em ecrãs com 1900 px ou mais), para não tapar o tabuleiro; as minimizadas ficam como envelopes com a foto e o nome por cima da aba, com um selo quando há mensagens por ler;
  - uma mensagem nova toca um som e, se não houver conversa com quem a mandou, aparece o envelope dessa pessoa.
- No telemóvel: uma aba vermelha pequena no canto, com o selo das mensagens por ler, abre as conversas no ecrã inteiro (lista e conversa, com Voltar). No jogo e no replay só aparece quando há mensagens por ler, para não tapar os botões por baixo do tabuleiro.
- Durante um jogo nosso, as mensagens só aumentam o número, sem som nem envelope.
- As conversas abertas mantêm-se ao mudar de página e ao recarregar (as mensagens não).
- Com mensagens por ler, o título do separador começa pelo número, por exemplo "(2) Dama Lusa".
- O endereço antigo `/chat` abre o lobby com a lista aberta.

### Telefonia (na barra de cima)
Música e sons de ambiente enquanto se navega. Existe para todos, com ou sem sessão.
- O ícone (um rádio pequeno) abre a Telefonia por cima da página, que escurece num tom quente e fica parada até se fechar (no escuro, com Esc ou no ícone). No jogo escurece menos, para se ver o tabuleiro. O rádio desdobra-se de cima para baixo, por baixo da barra. Quando há música ou ambiente a tocar, o ícone fica dourado e a escala dele pisca devagar.
- É um rádio de válvulas: móvel de nogueira, altifalante com tecido e ripas de madeira, chapa de latão, escala de vidro, olho mágico, teclas de marfim e botões de baquelite. A escala acende quando há alguma coisa no ar; o olho mágico fica verde, fecha a piscar ao mudar de estação e respira com a música.
- Guitarra portuguesa: 9 faixas instrumentais com o nome de cada música, com as teclas Tocar/Pausa (fica carregada enquanto toca) e Seguinte. A seguinte é escolhida ao acaso (também no fim de uma faixa), fora das que tocaram há pouco: com 9 faixas, uma faixa só volta depois de tocarem pelo menos 4 outras.
- As músicas compradas na Loja entram no mesmo sorteio, com "Da tua coleção" por baixo do nome.
- Som de ambiente: as estações da escala (desl., Lisboa, Porto, Nazaré, Sintra, Alentejo). Muda-se carregando no nome, nas setas dos lados, arrastando o ponteiro vermelho (fica na estação mais perto), com a roda do rato ou com as setas do teclado; o ponteiro desliza até à estação. São gravações de 2 horas feitas nesses sítios, sem música:

  | Ambiente | O que se ouve |
  |---|---|
  | Lisboa | um passeio a pé pelas ruas da cidade |
  | Porto | um passeio a pé pelas ruas da cidade |
  | Nazaré | o mar |
  | Sintra | um ribeiro na serra, com pássaros |
  | Alentejo | grilos, à noite |

  - Ao escolher um ambiente ouve-se primeiro um rádio a sintonizar (com os efeitos ligados).
  - Cada vez que se escolhe um ambiente começa num ponto ao acaso da gravação. No fim volta ao princípio.
- Volumes: Música, Ambiente e Efeitos (os sons do jogo e das mensagens), cada um com um botão redondo que roda (arrastar, roda do rato ou setas do teclado) e uma lâmpada por baixo que liga e desliga o som. Desligar guarda o volume que lá estava; mexer no volume volta a ligar. Ao largar o volume dos Efeitos ouve-se um lance.
- A música continua ao mudar de página. Durante um jogo nosso baixa para metade, para se ouvirem os lances.
- O browser não deixa tocar som sem um clique, por isso nada começa sozinho. Ficam guardados no browser a faixa, os três volumes e os mutes.
- Ficheiros em `frontend/public/audio`: a música em AAC a 64 kbps; os ambientes em AAC mono a 32 kbps (cerca de 30 MB cada), todos ao mesmo volume (-26 LUFS).

### Torneios (`/tournaments`)
- Os torneios aparecem como cartazes num quadro de cortiça. Ao abrir a página caem um a um (os primeiros 8) e cada pionés entra com um toque. Cada cartaz tem:
  - um carimbo com o estado: Inscrições abertas, A decorrer, Terminado ou Cancelado;
  - jogadores inscritos, ritmo e inscrição;
  - o prémio do campeão ou, no fim, o nome do campeão;
  - um botão (Ver e inscrever, Ver quadro, Ver resultados ou Ver torneio).
- Sem torneios, o quadro fica só com pioneses e cantos rasgados de cartazes antigos.
- O administrador tem também o formulário Novo torneio: nome, descrição, inscrição, jogadores, minutos e segundos por lance.

### Torneio (`/tournaments/<id>`)
Atualiza-se a cada 5 segundos.
- No topo: nome, jogadores, ritmo, inscrição, as Coroas no pote e um carimbo com o estado (a decorrer mostra também a ronda).
- A tua próxima partida: o adversário e o botão Jogar ou Voltar ao jogo.
- Inscrição, enquanto está aberto: Inscrever-me ou Sair do torneio. O administrador tem Começar agora e Cancelar torneio.
- Prémios do campeão, do finalista e dos semifinalistas.
- Jogadores: situação de cada um (Inscrito, Em prova, Eliminado, Campeão, …) e prémio; os eliminados ficam riscados e o campeão tem uma coroa.
- Quadro: os nomes escritos à mão em linhas, com traços a ligar cada ronda à seguinte. Quem passa fica circulado e quem sai fica a cinzento. Antes do sorteio aparecem os lugares vazios a ponteado. Tem a marca "Repetição" e, nos jogos a decorrer, o carimbo "Ao vivo" e a ligação "assistir". O administrador tem um botão WO para dar a vitória por falta de comparência. Num torneio terminado, o campeão fica no fim do quadro, com coroa e fita.

### Histórico (`/history`)
Jogos do jogador num registo de papel pautado, 15 por página, com os filtros Todos, Competitivos, Casuais e Torneios. Cada linha tem:
- dia (Hoje, Ontem ou a data), hora e número de lances;
- adversário, modo, ritmo e a peça da cor com que se jogou;
- um carimbo cheio com o resultado (verde, vermelho ou azul);
- variação de rating escrita à mão, a azul quando sobe e a vermelho quando desce.

A linha inteira abre o replay; ao passar o rato fica sombreada e aparece "rever". No computador há colunas com títulos; no telemóvel cada jogo ocupa duas linhas. As páginas mudam com "anterior" e "seguinte".

Sem jogos guardados aparece uma fila de azulejos com um a faltar.

### Replay (`/history/<id>`)
- No título: os dois jogadores e um carimbo cheio com o resultado de quem está a ver.
- Por cima e por baixo do tabuleiro, cada jogador na mesma plaquinha do jogo; as peças capturadas mudam com o lance que se está a ver.
- Por baixo do tabuleiro, uma tira de papel com as setas desenhadas à mão (início, anterior, seguinte, fim), reproduzir num botão redondo vermelho, uma linha a tinta com um risco por lance onde uma peça mostra o lance que se está a ver (dá para a arrastar) e a contagem escrita à mão. Por baixo, o lance mostrado e "virar o tabuleiro". As setas do teclado também funcionam, e dá para carregar num lance da folha de jogo.
- Ao lado, a ficha "O jogo": os dois jogadores com a cor de cada um e o marcador escrito à mão (brancas primeiro: 1 – 0, 0 – 1 ou ½ – ½), como acabou, e depois a data e a duração, o modo e a abertura.

### Carteira (`/wallet`)
- Saldo, com o valor em euros.
- Comprar ou Levantar, num impresso de balcão:
  - escolhe-se a operação (circulada à mão), o método, a referência (validada enquanto se escreve) e o valor, escritos à caneta;
  - antes de confirmar mostra as contas (valor × câmbio e a taxa do clube) e, por baixo de um traço duplo, quantas Coroas se recebem ou quanto sai do saldo.
- Movimentos num talão, com filtro por tipo e o saldo no fim. As transações pendentes ou falhadas têm o estado por baixo; as falhadas ficam riscadas.

### Loja (`/shop`)
Uma papelaria portuguesa: toldo às riscas, tabuleta "Papelaria do Clube" e os artigos numa montra de vidro. As regras e os preços estão na secção 5.
- Separadores: Tudo, Pacotes, Tabuleiros, Peças e Músicas, escritos sobre uma linha pontilhada; o escolhido fica circulado à mão.
- Em Tudo há uma prateleira por categoria, que se arrasta para o lado (ou com as setas). Nos outros separadores os artigos ficam em prateleiras de 4.
- Cada artigo tem a etiqueta do preço, pendurada na borda da prateleira, e um autocolante com o escalão (Básico, Intermédio, Premium). Os tabuleiros vêm numa caixa de jogo, as peças num saco, as músicas numa cassete com o nome e os pacotes embrulhados em papel pardo, com o desconto.
- Só aparece o que ainda não se tem. O que já se comprou está no Perfil, em A minha coleção.
- Ao escolher um artigo, o balcão fica preso ao fundo do ecrã com o talão (saldo, quanto se paga e quanto fica) e Comprar. Sem saldo, diz quanto falta e leva à Carteira.
- Ao comprar ouve-se a caixa registadora e o artigo aparece no balcão num saco de papel, durante 3 s. Aparece também um aviso; nos tabuleiros e nas peças tem Usar já.
- Quando já se comprou tudo, a papelaria aparece fechada: estore em baixo, placa "Fechado" e um bilhete do dono.
- Os administradores não compram.

### Perfil (`/profile`)
- Cartão de sócio: número, foto, nome, nickname, rating, Coroas e tipo (Jogador ou Administrador).
- Foto com pré-visualização (JPG, PNG ou GIF até 2 MB): muda-se ou tira-se com as ligações na margem da foto, dentro do cartão.
- Jogos e vitórias.
- Dados da conta: nome, nickname e email.
- Mudar a password, que pede a atual.
- Apagar conta, que pede a password. Não deixa apagar a meio de um jogo nem com um torneio por acabar.
- A minha coleção (só jogadores): o que se comprou na Loja.
  - Escolhe-se o tabuleiro e as peças; o que está em uso fica com o nome circulado à mão e fica gravado logo.
  - Ao lado, Como fica: o tabuleiro escolhido com as peças, a meio de um jogo.
  - Cada um vê os seus jogos e replays com o que escolheu; o adversário vê o que ele escolheu. Sem sessão vê-se a Madeira com as Clássicas.
  - As músicas aparecem com "na Telefonia" circulado.

### Entrar e Criar conta (`/login`, `/register`)
Um cartão sobre uma parede de azulejos, com o formulário como um impresso do clube (Entrar e Proposta de sócio). O que se escreve nos campos aparece à mão. Os erros aparecem por baixo de cada campo. Depois de entrar volta-se à página onde se estava. Quem cria conta fica logo com sessão: bate um carimbo com o número de sócio e segue para o lobby. Em Entrar há também a nota "Joga já como convidado", que leva ao lobby.

### Página não encontrada
Qualquer endereço que não existe mostra "Página não encontrada" e o botão Ir para a sala de jogo.

---

## 8. Extras (além do enunciado)

- Chat dentro do jogo, para jogadores e espectadores.
- Conversas no canto de todas as páginas, como correio: aba de marco, envelopes, selos e bilhete-postal.
- Aberturas sorteadas da lista da FPD (43 a 2 lances e 301 a 3 lances), no casual e contra o bot.
- Desforra no fim do jogo, com cores trocadas e a mesma abertura, e desafios a partir do chat.
- Bot com 4 níveis.
- Replay dos jogos lance a lance.
- 60 s para voltar a um jogo depois de perder a ligação; depois disso perde por abandono.
- Lances animados salto a salto, sons do jogo gerados no browser (sem ficheiros de áudio) e peças que se arrastam.
- Ficha do resultado no fim do jogo: os dois jogadores e o marcador escrito à mão (1 – 0, 0 – 1 ou ½ – ½), um carimbo cheio (Vitória a verde, Derrota a vermelho, Empate a azul) e o rating e as Coroas ganhas ou perdidas. Desforra é o único botão; Voltar ao lobby e Ver o tabuleiro são ligações.
- Telefonia: guitarra portuguesa e sons de ambiente (Lisboa, Porto, Nazaré, Sintra, Alentejo) enquanto se navega.
- Loja com tabuleiros, peças e músicas, com pacotes e a coleção no Perfil.
