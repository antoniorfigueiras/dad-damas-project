# O que foi validado

Como confirmámos que a plataforma faz o que deve: os testes automáticos, as verificações que fizemos uma vez com scripts, e os testes à mão, por área. Para cada teste à mão está escrito como o repetir e o que deve acontecer.

Para pôr tudo a correr antes de testar, ver o [`guia.md`](guia.md). As contas de teste têm todas a password `password`:

| Conta | Para quê |
|---|---|
| `admin@example.com` | administrador (torneios) |
| `test@example.com` | jogador com histórico, carteira e torneios já jogados (a melhor para ver dados) |
| `second@example.com`, `player1@example.com`, `player2@example.com` | outros jogadores |
| `teste1@example.com` a `teste4@example.com` | contas de teste: começam com 1000 Coroas e no jogo têm, em "Conta de teste" no cartão do estado, os botões Ganhar, Perder e Empatar, para acabar logo um jogo contra outra conta de teste ou contra o bot (também nos torneios) |

Para testar com dois jogadores no mesmo PC: uma janela normal e outra anónima, cada uma com a sua conta.

---

## 1. Testes automáticos

```bash
cd api && php artisan test                                        # API
cd websockets && npm test                                         # motor do jogo e aberturas
cd frontend && npm run build                                      # o site compila
cd frontend && npx eslint src --ignore-pattern "src/components/ui/**"   # o código do site segue as regras
```

### API: 67 casos (Pest)
Usam uma base de dados em memória, por isso não mexem na nossa. O gateway de pagamentos é simulado. Precisam de PHP 8.5.

| Ficheiro | O que confirma |
|---|---|
| `ApiTest.php` (6) | registo, login, perfil e logout; só as contas de teste vêm marcadas como tal; uma conta bloqueada não entra; os jogadores não conseguem criar nem alterar jogos; as rotas do servidor WS pedem o token certo; estatísticas e rankings |
| `WalletTest.php` (16) | a compra credita o valor menos 10%; 9 referências ou valores inválidos são recusados sem chamar o gateway; um pagamento recusado não mexe no saldo; o levantamento debita o valor mais 10%; sem saldo é recusado; levantamento recusado devolve as Coroas; cada um só vê a sua carteira; administradores não compram |
| `RankedGameTest.php` (11) | prémio e Elo certos; inscrição cobrada aos dois; sem saldo o jogo não começa e ninguém paga; o prémio e o rating só são aplicados uma vez; empate devolve as inscrições; o vencedor tem de ser um dos jogadores; casuais não mexem em nada; reinício do servidor WS interrompe e devolve; contas apagadas continuam a receber; ranking só com quem jogou competitivos |
| `TournamentTest.php` (12) | só administradores criam; repartição do pote; inscrição paga e arranque com o quadro completo; sem saldo não há inscrição; sair e cancelar devolvem; com 3 jogadores há um isento; torneio jogado até ao fim com prémios; empate repete com cores trocadas e ao segundo passam as Pretas; o jogo só começa com o encontro pronto; jogo interrompido volta a "pronto"; vitória por falta de comparência |
| `ProfileTest.php` (5) | a foto nova substitui a antiga; só imagens até 2 MB; mudar a password pede a atual; não se apaga a conta a meio de um jogo ou torneio; apagar a conta apaga a foto e um administrador não apaga a sua |
| `ShopTest.php` (15) | os artigos gratuitos já vêm com a conta; comprar debita e fica na carteira como Loja; não se compra o que já se tem nem o que é gratuito; sem saldo nada muda; artigos e pacotes que não existem são recusados; o pacote cobra só o que falta, com desconto arredondado aos 5; pacote com só um artigo em falta não se vende; a Coleção completa tem 25%; só se usa o que se tem; administradores não compram; a loja pede sessão |
| `HistoryTest.php` (2) | o histórico mostra só os meus jogos, sem os lances, e filtra por modo; o detalhe traz os lances e um jogo casual só o veem os jogadores |

### Servidor WS: 24 testes (`node --test`)
Última execução: 24 passam, 0 falham.

| Ficheiro | O que confirma |
|---|---|
| `engine.test.js` (18) | numeração do tabuleiro e do rio; posição inicial com 7 lances possíveis; captura obrigatória; peões não capturam para trás; captura múltipla; lei da quantidade; lei da qualidade; a dama captura à distância e para em qualquer casa livre; a dama não salta peças seguidas; a dama muda de direção numa captura; chegar à última fila acaba a captura e promove; movimento simples para a última fila promove; lances ilegais recusados; sem lances perde; capturar a última peça ganha; repetição tripla empata; desistência; proposta de empate só no fim |
| `openings.test.js` (6) | há 43 + 301 aberturas, como na FPD; todas se jogam a partir da posição inicial; a numeração bate com a tabela; o "14x18" mal escrito na tabela passa a 14x21; o sorteio dá uma abertura válida; escolher uma abertura pelo número |

### Site
- `npm run build`: compila sem erros.
- `eslint` no nosso código: sem erros. Os componentes base gerados pelo shadcn-vue (`src/components/ui/`) dão 7 erros da regra que pede nomes com duas palavras (`Button`, `Card`, …). São ficheiros gerados, por isso ficam de fora da verificação.

---

## 2. Verificações feitas uma vez

Coisas que confirmámos com scripts, fora dos testes automáticos.

| O que confirmámos | Como |
|---|---|
| O replay do site chega às mesmas posições que o motor do servidor | 300 jogos, mais de 22 000 lances, comparados posição a posição |
| O bot nunca escolhe um lance pior por causa dos cortes na pesquisa | 780 escolhas comparadas com uma pesquisa completa; antes da correção falhava 102 vezes, agora nenhuma |
| Os 180 jogos do seeder são todos válidos | cada lance passado pelo motor, e o replay comparado com o motor |
| Aberturas, convites, desforras e chat do jogo funcionam de ponta a ponta | vários clientes Socket.IO ligados ao servidor WS, com uma API simulada |
| As animações correm e desligam-se com "reduzir movimento" | no Chrome: o carimbo e a entrada da página aparecem no histórico, o saldo passa de 245 para 345 em cerca de 600 ms, e com `prefers-reduced-motion: reduce` a duração fica a 0 |
| Nenhuma página sai para fora do ecrã no telemóvel | capturas a 390 px de largura das páginas Jogar, jogo, Carteira e torneio |

---

## 3. Testes à mão

### Contas e sessão
| O que testar | Como | O que deve acontecer |
|---|---|---|
| Registo | Entrar, "Regista-te", preencher | Fica logo com sessão e vai para o lobby |
| Email repetido | Criar outra conta com o mesmo email ou nickname | Erro por baixo do campo |
| Sessão após F5 | Entrar com `test@example.com` e carregar em F5 | Continua com sessão |
| Token inválido | Nas DevTools, mudar o `damas-token` no Local Storage e F5 | O site abre sem sessão |
| API em baixo | Entrar, parar a API e F5; depois voltar a arrancá-la | A sessão mantém-se; em menos de 10 s o nome volta à barra |
| Página protegida | Sem sessão, abrir `/wallet` | Vai para o login e, depois de entrar, volta à Carteira |
| Identidade no servidor WS | Na consola: `io('http://localhost:3000', { auth: { token: 'falso' } })` | O servidor responde `user: null` (convidado) |

### Perfil
| O que testar | Como | O que deve acontecer |
|---|---|---|
| Foto | Carregar no nome, "mudar foto" na foto do cartão, escolher o ficheiro e "guardar" | A foto aparece no perfil e na barra de cima |
| Foto grande | Escolher um ficheiro com mais de 2 MB | "A foto tem no máximo 2 MB." |
| Nickname novo | Mudar o nickname e abrir as Conversas noutra conta | O nome novo aparece logo na lista |
| Password | Mudar com a password atual errada | "A password atual está errada." |
| Apagar conta a meio | Inscrito num torneio, tentar apagar a conta | Mensagem a pedir para sair do torneio primeiro |
| Apagar conta | Com uma conta nova, apagar | Volta ao lobby sem sessão e já não entra com ela |

### Jogo
| O que testar | Como | O que deve acontecer |
|---|---|---|
| Jogo casual | A: Jogar, Casual, Abrir mesa. B: carregar na mesa de A | O jogo começa e só aceita lances válidos |
| Captura obrigatória | Com uma captura possível, tentar um lance simples | O lance é recusado |
| Arrastar e clicar | Arrastar uma peça para uma casa marcada; depois clicar na peça e no destino | Os dois funcionam; largada fora de uma casa válida, a peça volta |
| Captura em cadeia | Contra o bot, fazer uma captura dupla | A peça salta casa a casa, com som, e as capturadas desaparecem |
| Som | Altifalante na barra do cartão do estado | Os sons param, e continuam desligados depois de recarregar |
| Peças arrumadas | Abrir um jogo contra o bot, ou esperar que alguém se sente | As peças caem nas casas, da última fila de cada lado para a frente, com toques de madeira. Ao recarregar a meio do jogo não volta a acontecer |
| Relógio | Jogar um lance num jogo com relógio | Depois do toque do lance ouve-se o botão do relógio (também no lance do adversário) |
| Tic-tac | Deixar o nosso relógio descer abaixo dos 10 s | Um tic ou tac por segundo, enquanto o relógio pisca |
| Promoção | Levar uma peça à última fila (ou rever um jogo com promoção) | Cai outra peça por cima e as duas ficam dama, com a coroa |
| Carimbo | Acabar um jogo | O carimbo Vitória, Derrota ou Empate bate no cartão com um baque |
| Sineta | B pede uma desforra a A | O aviso aparece a A com uma sineta |
| Foto | Jogar com uma conta que tenha foto | A foto aparece ao lado do tabuleiro, no lugar das iniciais |
| Bots do café | Abrir uma mesa contra o bot e mudar o nível | Cada nível mostra a cara e o nome (Zé Aprendiz, D. Rosa, Sr. Fonseca e Mestre Albano); no jogo aparecem ao lado do tabuleiro |
| Capturadas | Capturar uma peça, depois deixar o adversário capturar | A peça capturada levanta e sai para o lado de quem a apanhou (as nossas para baixo, as do adversário para cima), sem atravessar o tabuleiro |
| Bandeira | Jogo de 30 s; o adversário deixa acabar o tempo | Cai a bandeira do relógio dele, com um estalo; a nossa não cai |
| Folha de jogo | Jogar um lance; depois recarregar a página | O lance aparece letra a letra, com o som de um lápis; ao recarregar não volta a escrever |
| Coroas na folha | Rever um jogo com uma dama | Os lances feitos com a dama têm uma coroa |
| Proposta de empate | Com muitas peças no tabuleiro | O botão está desativado (só com 8 peças ou menos e uma dama de cada lado) |
| Fim do jogo | Desistir | Aparece a ficha do resultado com o marcador e o carimbo, o botão Desforra e a ligação Voltar ao lobby |
| Rever jogo | No fim de um jogo entre duas contas | Aparece "Rever jogo" e abre o replay |
| Sair a meio | Durante um jogo, carregar em "Torneios" | Pede confirmação |
| Abandono | Fechar a janela de um jogador a meio; o outro recarrega a página | O outro vê a contagem (também depois de recarregar), o aviso sai se o primeiro voltar e passado 60 s ganha |
| F5 a meio | Carregar em F5 durante o jogo | Volta ao jogo, com a mesma cor |
| Vez noutra aba | Mudar de separador e esperar pela nossa vez | O título passa a "A tua vez · Dama Lusa" |
| Relógio | Jogo de 3+2, deixar o relógio chegar aos 10 s | O tempo na plaquinha fica vermelho e pisca |
| Assistir | Terceira janela (pode ser convidado): carregar na mesa em A decorrer | Vê os lances em tempo real |
| Chat do jogo | Escrever nas duas janelas e na do espectador | As mensagens aparecem em todas, com Brancas, Pretas ou espectador; recarregar não as apaga |
| Bot | Modo Bot, níveis 1 a 4 | O bot joga sozinho |
| Abertura sorteada | Contra o bot, Abertura "3 lances" | O tabuleiro já tem 3 lances jogados e a vez é das Pretas |
| Desforra | No fim de um jogo entre duas contas, A carrega em "Desforra" | B recebe o aviso; ao aceitar, o jogo começa com as cores trocadas |
| Desafio | A: Conversas, escolher B, o selo com a peça (Desafiar), "Enviar convite"; B recusa | A volta ao lobby com "B recusou o convite." |
| Telemóvel | DevTools em modo telemóvel (390 px): Jogar, jogo, Carteira, torneio | Nada sai do ecrã |
| Mesas primeiro no telemóvel | A 390 px: B abre uma mesa; A entra em Jogar | Em A, Mesas livres aparece antes de Abrir mesa; sem mesas, Abrir mesa vem primeiro e não salta quando alguém abre uma |

### Jogos competitivos
Com o mesmo `WS_API_TOKEN` na API e no servidor WS.

| O que testar | Como | O que deve acontecer |
|---|---|---|
| Inscrição | A e B com pelo menos 10 Coroas; A cria um Competitivo e B entra | Os dois ficam com menos 10 Coroas |
| Prémio e rating | A desiste | A desce 16 de rating; B sobe 16 e recebe 18 Coroas |
| Sem saldo | Com uma conta sem Coroas, abrir Jogar e escolher Competitivo | O botão fica desativado e aparece "Saldo insuficiente" |
| Servidor WS reinicia | A meio de um competitivo, parar e voltar a arrancar o servidor WS | O jogo fica interrompido e os dois recebem as 10 Coroas; a página do jogo diz que foi interrompido e que a inscrição foi devolvida |
| Saldo na barra | Acompanhar o número de Coroas na barra de cima | Desce quando o jogo começa e sobe no fim para quem ganha |

### Carteira
Com o gateway real da cadeira e a conta `test@example.com`.

| O que testar | Como | O que deve acontecer |
|---|---|---|
| Compra | 5 € por MB WAY `915785345` | Mais 45 Coroas, com moedas a cair, e a compra aparece nas transações |
| Conta que não existe | MB WAY `901645932` | Erro, o saldo não muda |
| Acima do limite | 6 € por MB WAY `915785345` | O gateway recusa (limite de 5 € no MB WAY) |
| Referência inválida | Escrever `12345` | O botão fica desativado |
| Levantamento | 2 € para o IBAN `PT50123456781234567812349` | Custa 22 Coroas |
| Levantamento recusado | IBAN `XX50123456781234567812349` | Fica riscado no talão, com "falhada", e as Coroas voltam |
| Saldo a mais | Levantar mais do que se tem | "Saldo insuficiente" |
| Mudar de conta | Abrir a Carteira, sair, entrar com outra conta | Só aparecem os dados da segunda conta |

### Torneios
| O que testar | Como | O que deve acontecer |
|---|---|---|
| Criar | `admin@example.com`: Torneios, "Taça de teste", inscrição 10, 4 jogadores | O torneio aparece com "Inscrições abertas" |
| Inscrição | `test@example.com` e `second@example.com` inscrevem-se | O saldo de cada um desce 10, com o som de uma moeda |
| Cartazes | Abrir Torneios a partir de outra página | Os cartazes caem um a um e cada pionés entra com um toque |
| Começar mais cedo | O admin carrega em "Começar agora" | Com 2 inscritos, o quadro fica só com a final |
| Jogar | Os dois carregam em "Jogar" | O jogo começa quando os dois estão na página; numa terceira janela aparece em "Ao vivo" |
| Chegarem ao mesmo tempo | Os dois carregam em "Jogar" quase juntos | Os dois ficam a jogar, nenhum fica a assistir |
| Sair antes de começar | O primeiro volta à página do torneio antes de o segundo entrar | O jogo só começa quando o primeiro voltar a carregar em "Jogar" |
| Prémios | Um dos jogadores desiste | O torneio termina; o campeão recebe 13 Coroas e o finalista 5 |
| Empate | Acabar o jogo empatado | O encontro volta a estar disponível com as cores trocadas |
| Campeão | Abrir um torneio terminado | O campeão aparece no fim do quadro, com coroa e fita, e com coroa na lista de jogadores |
| Torneio rápido | Torneio de 4 só com `teste1` a `teste4`; em cada encontro um deles carrega em Ganhar | O quadro avança a cada jogo e no fim os prémios são pagos |

### Histórico e replay
| O que testar | Como | O que deve acontecer |
|---|---|---|
| Histórico | Acabar um jogo casual entre duas contas e abrir o Histórico | O jogo aparece com o resultado certo |
| Replay | Carregar na linha do jogo e andar pelos lances com as setas | No fim, o tabuleiro fica igual ao do fim do jogo |
| Jogo privado | Abrir `/history/<id>` de um jogo casual de outras pessoas | "Este jogo é privado." |

### Outros
| O que testar | Como | O que deve acontecer |
|---|---|---|
| Conversas | Duas contas; A abre as Conversas, escolhe B e escreve | Em B toca um som e aparece o envelope de A com o selo; ao abrir, a mensagem está lá |
| Mensagens por ler | A fica noutra aba, B manda uma mensagem | O título do separador de A passa a "(1) Dama Lusa" e a barra Conversas mostra 1 |
| Durante um jogo | A e B a jogar; C manda uma mensagem a A | Em A só aumenta o selo da aba, sem som nem envelope |
| Recarregar | Com uma conversa aberta, carregar em F5 | A conversa volta a abrir-se, vazia |
| Telefonia: música | Rádio da barra de cima, Tocar, depois Seguinte | A página escurece e o rádio abre; toca a faixa mostrada e a tecla Tocar fica carregada; Seguinte muda de faixa; o ícone fica dourado |
| Música entre páginas | Com música a tocar, ir a Torneios e depois a Carteira | A música não pára nem recomeça |
| Música no jogo | Com música a tocar, começar um jogo | A música baixa para metade; ao sair do jogo volta ao volume escolhido |
| Ambientes | Escolher Lisboa, Porto, Nazaré, Sintra e Alentejo, um de cada vez (nos nomes, nas setas ou arrastando o ponteiro) | Ouve-se um rádio a sintonizar e o ambiente começa logo, sem música; ao voltar a escolher o mesmo, começa noutro ponto da gravação |
| Desligar | Escolher Desligado e carregar em Pausa | Deixa de haver som e o rádio volta ao normal |
| Volumes | Música baixa, Ambiente sem som (mute), Efeitos no máximo; fazer um lance | A música ouve-se baixa, o ambiente não se ouve e o lance ouve-se alto |
| Preferências | Mudar a faixa, os volumes e os mutes, carregar em F5 | Fica tudo como estava; nada toca até se carregar em Tocar |
| Telemóvel | DevTools a 390 px: botão redondo, escolher um jogador, Voltar | A lista e a conversa ocupam o ecrã inteiro |
| Menos movimento | DevTools, Rendering, "prefers-reduced-motion: reduce", e abrir o Histórico | Os carimbos aparecem logo, sem animação |
| Loja | Jogador com saldo abre a Loja | Aparecem as prateleiras com o que ainda não tem; cada uma arrasta-se para o lado |
| Escolher | No topo da loja, escolher o pacote Cortiça | A página desce até ao balcão, com o talão e Comprar à vista, acima das Conversas |
| Comprar | Escolher o pacote Futebol e carregar em Comprar | O saldo desce 205, ouve-se a caixa registadora, o pacote aparece num saco de papel no balcão, aparece o aviso (um bilhete com fita) com Usar já; o Relvado e as Bolas saem da montra; na Carteira aparece um movimento Loja |
| Sem saldo | Escolher a Coleção completa sem saldo | O balcão diz quantas Coroas faltam e leva à Carteira |
| Pacote com só um em falta | Comprar as Caricas e voltar a Pacotes | O pacote Jardim deixa de aparecer |
| Papelaria fechada | Comprar tudo | A loja aparece com o estore em baixo e a placa Fechado |
| A minha coleção | Depois de comprar o pacote Futebol, ir ao Perfil e escolher o Relvado e as Bolas | Fica com o nome circulado em cada um e Como fica mostra o Relvado com as Bolas |
| Jogo com a coleção | Com o Relvado e as Bolas em uso, abrir um replay e jogar contra o bot | O tabuleiro e as peças são os escolhidos; noutra conta sem compras vê-se a Madeira com as Clássicas |
| Música comprada | Comprar a Gaivota, abrir a Telefonia e carregar em Seguinte várias vezes | A Gaivota entra no sorteio e aparece com "Da tua coleção" |
| Fotos nas Conversas | A tem foto, B não; os dois abrem as Conversas | Na janela de B aparece a foto de A; na de A aparece a inicial de B |
| Páginas vazias | Conta nova: abrir o Histórico; Jogar sem mesas livres nem jogos a decorrer | No Histórico aparece uma fila de três azulejos com o do meio a faltar; em Jogar, uma mesa de café vazia. O texto vem por baixo |
| A carregar | DevTools, Network em "Slow 4G": abrir o site e depois o Histórico, os Torneios e um replay | Ao abrir aparece "A abrir o clube…" e em cada página uma peça a saltar com o texto à mão, nunca a página em branco |
| Perfil | No computador, descer até "Apagar a conta" | O cartão de sócio acompanha o scroll ao lado dos formulários |
| Página que não existe | Abrir `http://localhost:5173/abc` | "Página não encontrada" |
| Seeder | `php artisan migrate:fresh --seed` e depois `php artisan db:seed` outra vez | Da primeira cria tudo; da segunda avisa que já há jogos e não repete nada |
| Deploy | Ver o [`guia.md`](guia.md), secção 3 | |

---

## 4. O que não tem teste automático

- As regras de empate da Forçada, dos 20 lances e de uma dama contra uma não têm teste próprio no motor.
- O bot não tem testes automáticos (só a verificação da secção 2).
- O site não tem testes de componentes. É testado à mão, com a tabela acima.
- O chat entre jogadores e o chat do jogo só foram testados à mão e com os scripts da secção 2.
