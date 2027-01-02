# Nexus Battle — padrões de design

Este é o arquivo que qualquer pessoa ou agente lê **antes** de mexer no
visual. O root executável fica em `src/styles/design-tokens.css`; este
documento explica o porquê e como usar. A regra de leitura obrigatória está
no `AGENTS.md` da raiz do repositório.

## Direção visual

- **Preto, vermelho escuro e dourado velho** só em destaques. O game deve
  parecer game medieval dark, não site.
- **Dark sólido:** pouca transparência, gradientes escuros sólidos e fundos
  fechados. Cor identifica raridade/elemento/raça, mas sempre puxada para o
  dark; nada de neon nem botão amarelo claro com borda amarela.
- **Menos escrita, mais ícone:** ícone representa a ação e ajuda a navegar.
  Nome e número ficam visíveis; explicação maior vai para o `?` setorizado.
- **Um padrão só:** botão, box, popup e chip iguais em todo lugar. Nenhuma
  tela inventa o próprio visual.

## Root único: `src/styles/design-tokens.css`

Tudo que é importante e recorrente mora no `:root` desse arquivo:

| Grupo | Tokens | Para mudar no game inteiro |
| --- | --- | --- |
| Fonte | `--font-display`, `--font-title`, `--font-body`, `--font-ui` | trocar a família no root |
| Radius | `--radius-sm/md/lg/pill/round` e aliases `--radius-button/box/card/popup/chip/orb` | deixar bordas mais arredondadas só aqui |
| Base | `--color-bg*`, `--color-surface-*`, `--color-text-*`, dourado e vermelho | repintar a base sem caçar tela |
| Box/popup/chip | `--box-*`, `--popup-*`, `--chip-*`, `--shadow-*` | mudar caixa, popup e chip de uma vez |
| Botão | `--button-primary/secondary/danger/ghost/disabled-*` | mudar estado de botão em todo lugar |
| Raridade | `--rarity-common/rare/legendary/legacy/elite/biological` (+ `-dark`/`-edge`) | cor de raridade sempre igual |
| Elemento | `--element-*` (+ `-dark`/`-edge`) | cor de elemento sempre igual |
| Raça/povo | `--people-*` (+ `-dark`/`-edge`) | cor de povo sempre igual |
| Equipamento/escolha | `--equipment-*`, `--choice-*` | arma, escudo, armadura e subclasses |
| Recurso | `--mana-*`, `--turn-amber`, `--cooldown-amber`, `--hp-*`, `--synergy-*` | mana, turno, cooldown, HP e sinergia |
| Grau/raridade | `--grade-badge-*` | selos circulares: grau à direita, raridade à esquerda |
| Navegação/header | `--nav-*`, `--header-*` | rail fixo e header |

Regra prática: se o valor aparece em mais de um lugar ou representa um
padrão, ele é token. Cor, radius, fonte ou sombra literal fora do root só
para efeito único da cena — partícula, brilho de impacto, forma orgânica —
e nunca para botão/box/popup/chip/card.

## Radius

Plano combinado com o Humberto:

- **4px** — pequeno e botão (`--radius-sm`, `--radius-button`);
- **8px** — card e box (`--radius-md`, `--radius-card`, `--radius-box`);
- **14px** — box grande e popup (`--radius-lg`, `--radius-box-large`,
  `--radius-popup`);
- **pílula** — chip, mana, round e cooldown (`--radius-pill`,
  `--radius-chip`);
- **círculo** — orbe e ícone redondo (`--radius-round`, `--radius-orb`).

Chips podem arredondar mais; o resto, menos. Aumentar radius só se fizer
sentido — e mudando o token no root, não a tela.

## Botões

Use `src/ui/GameButton.tsx`. Não crie botão recorrente com CSS local.

- **Principal:** dourado velho **vivo**, o mesmo do “Materializar card” da
  batalha mobile (`--button-primary-bg`, gold-400 → gold-600 com texto marrom
  escuro; clareado em 27/12 noite porque o Fundir ativo estava apagado demais).
  Ativo nunca pode parecer apagado nem confundir com o cinza desabilitado.
  **Vivo já em repouso, antes do hover** — o certo é o Aprimorar da forja;
  hover só levanta um pouco, nunca é o que acende o botão. Véu/vignette de
  cena (o `particleField` do dashboard escurece bordas e rodapé) nunca fica
  sobre a ação principal: Aprimorar, Construir e Fundir ficam acima do véu
  (`position: relative; z-index: 1`), senão Construir/Fundir nascem escuros
  mesmo com o mesmo token do Aprimorar (Humberto, 27/12 noite — lembrar).
- **Secundário/ghost:** preto/cinza escuro, borda discreta.
- **Perigo:** vermelho escuro (`--button-danger-bg`), só para ação destrutiva
  ou de risco real.
- **Desabilitado:** cinza explícito (`--button-disabled-bg`), legível e
  claramente diferente do ativo. Não simule desabilitado só com opacidade.
- Custo e aviso de falta ficam **acima** do botão, nunca dentro dele.
- Popup de decisão só onde houver risco ou onde o Humberto pedir — não em
  toda decisão. Quando existir, use `DecisionPopup`, com “não mostrar
  novamente” quando o aviso puder ser dispensado.

## Identidade: raridade, elemento e raça

- **Raridade:** comum cinza, rara azul escuro, lendária roxo escuro,
  legado/elite dourado velho no topo e biológica verde escuro. A cor vai no
  fundo do que está sendo representado ou no fundo do ícone, sempre dark,
  com símbolo/ícone da raridade na cor correspondente.
- **Elemento:** ícone do elemento + cor dark própria (`--element-*`), no
  fundo da placa/orbe ou do ícone.
- **Raça/povo:** ícone do povo + cor dark própria (`--people-*`).
- **Card:** fundo preto/cinza escuro; orbe central na cor da raridade com o
  ícone do tipo claro e maior dentro — a forma diz o tipo, a cor diz a
  raridade. Mana é cristal azul com número claro; duração é esfera/ampulheta
  amarelo queimado com número escuro legível; turno é ampulheta amarelo
  queimado.
- **Card biológico:** no lugar de caveira, ícone da raça, do elemento ou os
  dois lado a lado quando híbrido — em todo lugar: batalha, inventário,
  deck, forja, zoom e recompensa.
- **Equipamento:** ícone existente do tipo, claro e legível sobre o fundo de
  raridade. Ícone de deck é cartas empilhadas, diferente do pergaminho.

## Componentes recorrentes

Antes de escrever CSS novo, procure o componente que já resolve:

- `GameButton` — botão principal/secundário/perigo/ghost/ícone;
- `DecisionPopup` — caixa de decisão e resultado importante;
- `DismantleConfirm` — confirmação de desmontar;
- `CardZoom` — zoom/detalhe padrão de card;
- Seletores e popups (`CardShowcase`, `DecisionPopup`,
  `DismantleConfirm`, faixa de cima do deck, relíquia criada)
  ficam **acima dos menus laterais** (`--z-selector-*`/
  `--z-popup` do root): `CardShowcase`, faixa de cima do
  deck e detalhe de card (hover desktop e pressionar mobile)
  em portal no `body` — detalhe fora do portal fica atrás do
  seletor e parece removido (30/12); popups seguem com o centro
  subindo via `:has()`. Centro z1, menus z6 (30/12). Fora da
  batalha, seletor ocupa a tela inteira acima dos menus
  (`placement="fullScreen"`, reserva `--showcase-full-top-reserve`
  para a faixa do topo): montar deck primeiro (31/12), os
  outros um por um com prints antes de seguir.
- `CardShowcase` — mostrador que sobe com os cards (batalha sem
  filtros, pois os slots filtram; build/aprimorar e montagem de
  deck com busca/filtros; receitas da forja no mesmo
  slide), com navegação curta na vertical, indicador de custo
  (mana/HP) sempre no card e explicação mais larga que o card,
  em linhas curtas com ícone + número (custo, duração, atributo
  por linha, reação, habilidade biológica), no hover desktop
  acima do card e, no mobile, pressionando ao lado da carta
  (`usePressPreview`/`CardPressPreview` compartilhados:
  clicar seleciona direto em decks, aprimorar, batalha e
  receitas — sem fluxo clicar→detalhe→selecionar; detalhe
  mobile é só pressionando, soltou fechou e o clique do
  soltar não seleciona; arrastar para rolar cancela);
  sem cards, mostra slot de card vazio (`EmptyCardSlot`) com
  ícone e rótulo curto, nunca parágrafo explicando; vazio por
  filtro/busca avisa “Filtro aplicado” no slot com botão
  “Limpar filtros” que limpa e traz os cards de volta; na
  batalha, sem backdrop para os slots seguirem clicáveis,
  tocar fora fecha o mostrador — menos em card, slot,
  detalhe e botão, que têm ação própria; clicar numa
  habilidade (inclusive biológica) fecha o mostrador antes
  da ação; fecha sozinho
  também quando acontece uma evolução e quando, depois de
  materializar, nenhum card mostrado continua jogável
  (mana para card de mana, HP para o pacto biológico —
  card de outro slot fora do filtro não segura aberto);
- Aba Decks: acima dos boxes, ícones de equipamento (elmo,
  peitoral, manoplas, perneiras, arma e escudo) abrem balão
  curto com stats permitidos e reação da peça. Três boxes do
  mesmo tamanho usando todo o espaço do painel central, um
  por deck, com
  total de cards, quantos de cada tipo (ícones dos slots
  maiores em 3 colunas x 2 linhas, zero apagado) e quantos
  de cada custo de mana igual aos tipos: grade fixa de
  5 colunas x 2 linhas (custos 1 a 9 e a célula HP dos
  biológicos), cristal azul com o gasto dentro como no card
  e a quantidade embaixo, zero apagado -- linha por custo
  quebrava o box com vários gastos. Clicar num box
  abre dois mostradores: embaixo o `CardShowcase` com busca
  e filtros só com ícones, aberto para ir escolhendo; em
  cima o deck sendo montado em cards de verdade (sem opção
  de tirar em cima; tirar a seleção é no de baixo: clicar
  no card já selecionado tira, e o botão de menos também),
  com a quantidade de cada tipo com ícones apenas no de
  cima -- a carta escolhida sobe para ele e Salvar deck
  (principal vivo) fecha os dois. Fechar com mudança não salva pede
  decisão; desmontar cópia sobrando segue no ícone sob o
  card, atrás do aviso;
- `CardFilterPopup` — filtro padrão com chips;
- `CardIconFilters` — filtros do mostrador só com ícones, igual
  aos slots sem a caixa do slot: equipamento pela forma,
  raridade pela gema e biológica com todas/raça/elemento/
  híbrida pelos ícones de identidade; nome no `aria-label`/
  `title`, não escrito na tela;
- Boxes de reação, vitória e derrota seguem o mesmo popup
  dark sólido do root: topo vermelho escuro na reação/derrota
  e dourado velho na vitória, ícone em orbe, recompensa/custo
  em chips com ícone, opção de reação como box 8px com ação
  principal viva 4px, “Não reagir” secundário e revanche no
  `GameButton` principal — pouca escrita, sem recorte antigo.
  Reação do elmo diz sempre **“Anular desvio das perneiras”**
  (card, janela e histórico; ajuda curta: só perneiras, não
  Instinto/Ilusão/escudo) — nunca só “anular desvio”;
- Histórico de batalha lê em linhas ícone + nome/detalhe +
  valor à direita (`parseBattleLogMessage` em `src/ui/logText.ts`),
  nunca parágrafo corrido. Aviso de batalha **sem toast**
  (Humberto não gostou e mandou remover em 27/12): ação extra
  por velocidade é o banner antigo na cena, e efeito/mana
  insuficiente aparecem na cena e no histórico;
- Fundir relíquias: relíquia é objeto com ícone (imagem sem
  fundo quando houver arte), nunca card. Círculo grande no
  centro é a principal e o próprio selecionador (mostrador
  das receitas com as relíquias, filtros só com ícones --
  gema da raridade e forma do tipo; botão vazio diz
  "Selecionar relíquia / Fundir para alcançar outro nível");
  três
  círculos menores embaixo já em tela, desativados sem
  principal, abrem o selecionador com qualquer relíquia da
  mesma raridade da principal — escolhe os três e fecha.
  Botão Fundir é o principal vivo do root, só habilita com
  os três, chance curta acima dele (85/50/30%, joia garante o
  Legado) e sem caixa de explicação ao redor do botão -- o
  sistema de chance mora no `?` do canto direito, seletores
  grandes com respiro no desktop e no mobile (28/12) e o
  selecionador de relíquias (principal, sacrifícios e
  alquimista) com gap largo na trilha
  (`--showcase-track-gap-wide`, maior que os dois meios
  selos somados) para o grau de uma relíquia nunca
  sobrepor a raridade da vizinha;
  desabilitado cinza, diferença clara. Fundir anima o objeto brilhando:
  sucesso aumenta o brilho na nova raridade, falha apaga
  tremendo, com sons de forja; reduced-motion suaviza, não
  some. Cada cópia rola os próprios atributos (inteiro na
  faixa da raridade, porcentagem a partir da lendária) e
  mostra grau (I até 30% da faixa, II acima, III acima de
  60%) e valores onde aparece — coleção, selecionador,
  círculos e inventário (melhor cópia da pilha). Famílias:
  Manopla da Sinergia, Manopla do Fluxo (só rara+, mana),
  três Martelos, Orbe do Elemento e Orbe da Força. Ao
  fundir, a principal mantém a família e rerola na nova
  faixa; afixo não vem com a relíquia, entra depois na aba
  de relíquias do humano. Layout da relíquia: ícone de
  raridade no canto superior esquerdo e grau no selo
  circular meio fora do canto superior direito
  (selecionador, círculos e criada).
  Sucesso não é aviso de "deu certo": mostra a relíquia
  criada com animação pelo grau (I sobe, II pulsa, III
  estoura o brilho), botão Equipar levando à aba de
  relíquias e Fechar -- clique fora também fecha;
- Relíquias do alquimista (28/12): três slots redondos
  iguais ao principal do Fundir (Manopla/Martelo/Orbe),
  cada círculo o próprio selecionador já filtrado pelo
  slot, escolhendo só uma; sem lista embaixo (coleção no
  inventário, categoria Relíquias). A mesma aparência
  redonda do selecionador (`RelicDisc`/`RelicPick`: disco
  na cor dark da raridade, raridade canto superior
  esquerdo, grau no selo circular meio fora do canto
  superior direito) vale no Fundir,
  no alquimista e no inventário. Melhorar grau no botão
  Melhorar, com Fragmento de Relíquia + moedas acima do
  botão. Legado equipada abre anexo pelo grau -- II um
  círculo menor, III dois -- e só outra Legado da mesma
  categoria anexa (outra família pode), a 50% no primeiro
  e 25% no segundo;
  anexo fechado mostra o grau que abre, cinza explícito; anexo é
  círculo de verdade (nunca oval), com pouca informação dentro --
  disco + porcentagem -- e espaço para a imagem futura identificar
  a relíquia (28/12);
- Nexian (28/12): habilidades do mesmo jeito, só cores e
  boxes de treino/troca no dark sólido do root (principal
  vivo, desabilitado cinza, box 8px, botão 4px). Botões
  Treinar/Trocar dentro do box da habilidade, lado esquerdo
  (nada meio fora da placa), e o clicado fica ativo no
  principal vivo enquanto o box dele está aberto. Menu do nexian diz **Treinar**
  (nome curto, sem vazar); treinamento em duas colunas de boxes maiores (8 stats =
  4 linhas) preenchendo todo o painel central -- a grade
  estica e a altura dos stats cresce um pouco --, com o
  brilho de celebração dos 80% só no life, nunca no box.
  Progresso lê base sem buff -> build por origem (ícone de
  habilidades/relíquias/pontos/treinamento + número) -> final,
  linhas um pouco mais altas e chip de buff clicável mostrando
  pequeno de onde vem o buff; ícone de stat um pouco maior no
  Progresso e no Treinar (`--stat-icon-orb`),
  com poder, nível/EXP, identidade/passiva, evolução,
  sinergia e deck ativo em chips. Clicar num stat abre embaixo
  da linha o que ele faz (dano/esquiva/ordem/resistência e
  bruto → efetivo do teto suave); clicar noutro troca, no mesmo
  fecha. **Evolução** (Fase 8, 28/12)
  é aba do nexian: a lateral esquerda continua só o nexian e
  é nele que a evolução acontece -- ele vem para a frente da
  tela com luzes, troca de arte e volta ao canto. O centro é
  só preview das evoluções: todos os estágios, os não
  alcançados apenas em silhueta, sem duplicar o nexian
  evoluindo no centro. Amostragem dos stats numa caixa só e
  o que precisa para evoluir noutra caixa só (sem caixinhas
  internas), botão escrito apenas **Evoluir**, confirmação
  por ser irreversível; estágio máximo mostra a Sobrecarga
  Nex. Com a chave DEV
  ligada, a Evolução e a tela do player mostram o controle de
  nível de teste (`DevLevelControl`, presets 1/15/35/60/80 máx
  nos gates da evolução e no teto real), sempre no overlay:
  nível/EXP/stats reais intactos, desligar a chave volta.
  Pontos saíram do alquimista:
  botão "Pontos: N" no canto superior direito do painel
  central do início abre o menu de distribuição em todos os
  8 stats, com teto por stat (HP paga 2 por ponto). Início
  (28/12): centro sem nome nem stats, personagens maiores e
  só o botão de pontos; menu da direita do início só com o
  botão de Batalha; na dupla do início o humano tem o
  tamanho do nexian em estágio I e o nexian cresce a cada
  estágio (I–IV, alturas `--home-duo-*` no root, estágio IV
  com tamanho próprio), pés sempre ancorados no chão do
  painel no web e no mobile paisagem -- a cena usa a altura
  toda do palco, sem teto prendendo a dupla no topo (30/12).
  Na tela Nexian, o painel lateral segue a mesma ideia: estágio
  I dentro do espaço, evoluindo a arte vaza do painel
  progressivamente (larguras `--nexian-side-*` no root), com
  rail, menu de opções, nome/meta e header sempre visíveis e
  clicáveis acima da arte; o painel do alquimista fica normal,
  sem vazamento (30/12);
- `GradeBadge` — grau sempre num círculo meio dentro / meio fora do
  canto superior direito da placa, do box ou do círculo (relíquias no
  Fundir/alquimista/inventário/criada e habilidades no kit e na
  batalha; comparação de treino usa o mesmo círculo no fluxo). O
  dourado cresce com o grau, o nome visível da habilidade não repete
  o numeral romano e toda grade reserva respiro no topo/direita para
  o selo não ser cortado nem escondido -- no mobile, os círculos de
  relíquia encolhem e os anexos ficam abaixo da principal, visíveis.
  Na skill de batalha no mobile, grau/dano/cooldown são selos
  meio fora/meio dentro um pouco mais para dentro (pouco gap):
  dano à esquerda do grau, cooldown na ponta inferior esquerda.
  Painel central nunca rola no eixo x: só o y rola, conteúdo largo
  encolhe/quebra dentro dele. No Aprimorar, o deck ativo em batalha
  leva um ícone pequeno de deck no canto do botão da fonte;
- Navegação fixa (28/12): rail à esquerda sempre igual
  (`GameNav`: Início, Alquimista, Nexian, Inventário, ícone +
  nome curto + número do atalho 1-4), item ativo no vermelho
  escuro com dourado; Batalha saiu do rail e mora no menu da
  direita do início, que só tem esse botão. O centro troca o
  conteúdo e a direita é o contexto (seções do alquimista/
  nexian, categorias do inventário em linhas), no mesmo dark
  sólido do rail (tokens `--nav-*`) e **sem voltar/trocar** --
  o rail já leva a qualquer área; itens do rail começam em
  cima, sem esticar nem centralizar (Início no topo). Header
  no dark sólido do root, **sem indicador de caminho**:
  imagem pequena do guerreiro à esquerda do nome e saldos em
  chips pílula à direita. A última aba (área + seção) fica
  lembrada ao reabrir. Atalho de teclado nunca rouba tecla de
  campo de busca/texto. Inventário: menu direito todo em
  linhas (ícone + nome) e, no topo do painel central, só
  filtros por ícone (`CardIconFilters` nos cards) ao lado do
  input de busca, numa linha só -- sem ícone de funil
  decorativo, sem botão DEV e sem botão abrindo popup de
  filtros; todo item com
  fundo dark da própria raridade e espaço entre uma relíquia
  e outra. Tela do player: sem pontos do humano no centro e
  sem decks; nome ao lado da imagem e Começar do zero atrás
  de `DecisionPopup` (mesmo guerreiro/parceiro, progresso
  zerado). Filtros de ícone um do lado do outro, numa linha
  só (equipamento, raridade e biológica), para abrir espaço
  no painel; relíquias do inventário usando todo o espaço do
  painel (colunas esticam) com gap maior que os dois selos
  meio fora somados, para grau/raridade nunca se tocarem e todo item mais dark, em gradiente da cor da
  raridade para o preto (`--rarity-*-item-bg` no root, vale
  para o box/disco da relíquia). Batalha mora no topo do
  menu da direita do início, e a dupla fica maior e
  centralizada no painel central. A área central do player
  segue o padrão das outras áreas centrais: mesma borda,
  radius, sombra e fundo dark, sem rolagem no eixo x; o
  menu lateral direito do player também nunca rola no eixo
  x -- só o y rola e os títulos cabem na lateral compacta
  sem corte;
- Esquadra de suportes (Fase 9, 29/12): no início, dois
  círculos a partir do canto superior esquerdo do painel
  central -- só imagem redonda, nome do suporte ao lado (nunca
  a categoria), nível no selo do canto superior direito do
  círculo e cooldown no inferior direito, meio fora, com gap
  maior que os meios selos somados para nunca se tocarem
  (`--support-orb-*` no root); vazio é círculo tracejado com +.
  Botão **Suporte** em Nexian > Habilidades abre o mesmo
  componente (`SupportSquadPanel`), sem caixa ao redor dos
  círculos. Seleção em dois passos, menos boxes: primeiro o
  tipo de suporte -- Disparo Elemental, Quebra, Muralha,
  Restauração, Debuff Elemental, Ritmo, Impulso e Ajuste, cada
  um com ícone SVG próprio reutilizável (`SupportIcon`,
  currentColor) usado na seleção, no slot do início e no
  detalhe --, depois só os nexians que têm esse suporte;
  Ajuste escolhe o atributo entre os passos. Ícone, título e
  frase curta; categoria, raridade/grau e explicação ficam
  escondidos atrás do clique no `?`. Principal aparece
  bloqueado como "Principal", nexian do outro slot como
  "Suporte em uso em outro nexian"; mesma categoria só com
  ação/elemento/atributo diferente. Nível do suporte: base da
  raridade (comum 1, rara 3, lendária 5, elite 7) + grau - 1.
  Sem trava de nível/build por enquanto;
- Suporte em batalha (Fase 10, 29/12): mesmos círculos do
  início abaixo dos efeitos ativos e acima da mana, nos dois
  lados (`--support-orb-size-battle*`, `--support-rail-top*` no
  root), nome ao lado, nível superior direito, cooldown
  inferior direito, tipo inferior esquerdo, gap sem selos se
  tocarem. Pronto brilha dourado vivo; recarga/espera é cinza
  explícito, nunca só opacidade. Clique ativa, pressionar
  (mobile) ou hover (desktop) mostrava balão curto — removido
  em batalha em 30/12: sem detalhe de suporte na batalha. O nexian de suporte entra em cena ao lado do
  principal, aplica o efeito com ícone/nome e sai; som por tipo
  de ação; reduced-motion mantém entrada/efeito/saída. Muralha
  aparece como chip de vida extra ao lado do HP na placa e
  cúpula no principal, separada do escudo de card. Ajuste com
  várias relacionadas acende as próprias placas para escolher,
  sem popup;
- Modo História (Fase 11, 29/12): botão **História** no menu
  da direita do início, ao lado de Batalha. Mapa de nós do
  capítulo sobre a Academia: fase atual em círculo dourado
  vivo, concluída com as estrelas embaixo, bloqueada cinza
  explícita com cadeado (`LockIcon`); detalhe da fase ao lado
  com oponente, objetivos das estrelas, recompensa em chips e
  custo de energia acima do botão. Diálogo curto pulável
  (máx. 3 falas antes, 2 depois no cartão de fim). Na batalha,
  life de estrelas no topo (`StarIcon` cheia/vazia) acende ao
  vivo; tocar mostra os objetivos. Sistema travado mostra
  cadeado honesto com a fase que abre (deck 2, forja 3,
  relíquias/sinergia 4, Construir 6, Fundir 7, suporte
  Nv.10 + exame final do capítulo 2 com a Amber, segundo
  slot de suporte 13); save
  antigo e chave DEV não fecham nada. Personagem sem arte é
  placeholder de silhueta + ícone do elemento, nunca arte de
  outro nexian;
- Ajustes de batalha/história (30/12): introdução nova em 4 partes
  do Humberto, sem Ronan (dia do ritual com Mira; chamado com
  suspense em três tempos — resumo termina na onda de energia
  com a cena escurecendo e só a Pedra brilhando, caixa separada
  para Ignis descer pegando fogo e pousar, só então a fala;
  vínculo com Aren respondendo, brilhando sem recuar e resumo
  final depois do brilho; transição para a Academia só em
  resumo; caixa de resumo só onde ele indicou). Aren é um só (30/12): arte nova
  única (`AREN_ART`/`playerHumanArt` em `src/ui/nexianArt.ts`)
  na história, no início, na batalha (orbe humano dos detalhes,
  rosto no topo do círculo), no header e no perfil; o Aren
  antigo (`alchemist-male`) saiu sem referência, a feminina
  mantém a alquimista própria e o save guarda só o gênero.
  Quem fala ou é mencionado aparece
  em tela com nome (`StoryCharacterFigure`), na introdução, no
  diálogo e no box de fim de missão. Recompensa de missão não
  informa moeda (padrão), só materiais diferentes/desbloqueio.
  Batalha: aviso de velocidade sem valor acima dos cards/skills,
  só quando a ordem muda por velocidade ("Ordem alterada: X
  agora está mais rápido") ou no movimento extra ("X tem mais
  um movimento por causa de sua velocidade superior"), fechando
  sozinho — nunca todo round; sem ícones flutuantes sobre o
  nexian (sem marcador de turno, sem efeito orbitando): efeito
  explícito no corpo ao aplicar e a cada tick (veneno,
  queimadura e todos os contínuos, cor/ícone de origem + nome;
  Instinto Ferani verde + garra, Ilusão Etheren com clone) e
  ícone abaixo do life; evolução temporária e Sobrecarga Nex
  vêm à frente da tela no padrão da aba Evolução
  (`src/ui/EvolutionFx`); card ocupa todo o slot equipado;
  slots do oponente no turno dele (entra/sai pela direita) e
  sob demanda fora dele pelo botão minimalista de olho
  (`EyeIcon`), mana dele escondida junto, horizontal acima dos
  slots; mana do jogador horizontal logo acima dos slots dele,
  cristais ~dobro (`--battle-mana-crystal-*`); seta de eficácia
  dentro/no ícone do elemento, canto superior esquerdo do orbe
  (cima = super eficaz, baixo = pouco eficaz, sem tocar o selo
  de grau); detalhe de card/efeito no `CardZoom`; detalhes do
  nexian só com amplificação elemental/física, stats
  base → buffado clicável, sem negrito e menores, sem precisão
  nos chips de cima (só PRE); reação no próprio slot (ícone da
  peça pulsando junto do nome mais baixo, sem detalhe de card
  durante a reação; clique no slot reage direto (01/01, sem
  caixinha de análise: ícone de reação menor, texto curto com
  o número principal — "Evitar desvio", "Evitar crítico ~N",
  "Contra-atacar ~N de dano", "Desviar N% de chance",
  "Absorver N de dano"; caixinha só para escolher entre
  vários escudos, miniatura + pool fora do card (mais de
  dois: carrossel rolável com dois inteiros e metade do
  terceiro visíveis, navegação minimalista nas laterais),
  um só reage
  direto; botão Detalhes ao lado do Não reagir põe os ícones
  de todas as peças que reagem em cima, na ordem dos slots,
  com só uma explicação por vez abaixo (reação aberta com
  cor/bg dourados; ao abrir mostra a primeira aberta na ordem
  dos ícones — uma só, a dela — e clicar em outro ícone troca,
  fechando a anterior) com custo/resultado/consequência),
  "Não reagir"
  mantém; sem VS no topo da batalha); box de
  fim (derrota incluída) tem botão Histórico acima do overlay;
  mobile com slots, skills e ordem do turno menores;
  Topo da batalha (01/01): sem info "provável"; histórico é
  ícone à esquerda da placa do inimigo, espelhando manual +
  menu ao lado da placa do jogador; plaquinhas de turno como
  antes (figura, nome e vel, ×2 da ação extra na plaquinha) e
  round no topo; quem desce são as estrelas da história
  (`--battle-story-stars-top`), abaixo deles, para não
  cobrirem as infos;
- Fechar box (30/12): **sempre o ✕ no canto superior direito**
  do box/popup/detalhe (`--box-close-*` no root), em todo lugar
  — efeito, CardZoom, detalhes da placa, histórico, sair.
  Sair da batalha é ghost minimalista no padrão atual, sem
  competir com a ação principal (Continuar é o principal vivo);
- Ajustes do playtest (30/12, 2ª rodada): suportes um pouco
  mais para baixo (`--support-rail-top*`); ícone de elemento
  da skill como antes (orbe grande vazando da placa), só a
  seta de eficácia no canto superior esquerdo dele; botão de
  deck na altura dos slots e mana centralizada no espaço
  acima de deck + slots, mesmo cristal; olho dos slots do
  oponente acima das skills, canto direito com margem pequena
  (`--battle-eye-size*`), apertável; desvio do Instinto com
  disco grande da pata Ferani + garras + rótulo maior, dono
  visível; box de sair no mesmo design dos outros popups
  (`--popup-*`, sem canto cortado). Padding/margin/gap na
  escala única `--space-1..5` (4/8/12/16/24) do root, faixa
  inferior da batalha nos `--battle-strip-*` — nada de valor
  solto por tela;
- Ajustes do playtest mobile (30/12, 3ª rodada): skill com tudo
  dentro do box — orbe do elemento contido à esquerda
  (`--battle-skill-orb*`, seta de eficácia no canto superior
  esquerdo dele), nome/detalhe no meio, dano em cima e cooldown
  embaixo à direita com respiro para o selo de grau; nexians
  mais perto no mobile paisagem; suportes de batalha menores no
  mobile (`--support-orb-size-battle-compact`) com margin da
  lateral; efeitos sob o life menores (`--battle-effect-*`),
  começando sempre da lateral da tela para dentro, nunca do
  centro do mostrador; slots do oponente abertos no mobile
  (olho ou turno dele) escondem os suportes dele, que ficavam
  no meio dos slots — fechar traz os suportes de volta;
- Tutorial em batalha da fase 1 (31/12): véu escuro
  (`--tutorial-veil`) sobre a batalha inteira recortando só
  a área do passo (alvo medido, anel dourado, resto
  bloqueado), quem ensina ~80% da altura
  (`--tutorial-figure-height*`) no lado oposto ao recorte,
  por cima do véu (`--z-tutorial-*`), balão no topo do
  mesmo lado e Entendi só nos passos de olhar stats. Turno
  do oponente: véu e professor saem. Seletor aberto: só o
  balão no topo, acima do seletor. Reduced-motion encurta
  a entrada, nunca apaga figura/véu.
- Tutorial missão 2 (31/12): mesmo véu/recorte da fase 1, só o clique certo exposto (peça da lição no seletor, peça que reage nos slots, sem Não reagir); fim de missão 1-2 só com o botão do tutorial. Guia pós-missão do Edran em cena (`StoryForgeGuide`, mesmo desenho do guia do manual): no aprimorar o diálogo fica no canto superior, destaque dourado primeiro no botão do deck (qualquer card do deck) e depois de escolher no botão Aprimorar (apertar quantas vezes forem necessárias até 30%) → sinergia → relíquias equipar/evoluir → próxima fase. Fim do tutorial 1 (manual) vai direto para a fase 2 (`/historia?fase=2`), sem clicar no mapa.
- Missões 3-5 (31/12, roteiro exato): fase 3 Drakony desconhecido foge (ninguém vence), Mira acha card da academia e Tharok ensina habilidades — box só com TREINAR, guia nas habilidades (treinar qualquer uma até o grau II, depois trocar uma, materiais da missão, diálogo no topo e destaque nos botões); fase 4 Rivalidade sem limites, luta real sem interrupção, sinergia destravada começando em 70 dos dois lados para a evolução temporária aparecer, coach explicando o ganho; fase 5 O esconderijo, vencer o Drakony na caverna e ele revela que só transporta a carga do contrabando. Construir abre na fase 6.
- Aprimorar (31/12): botão no lugar de sempre na coluna de análise — abaixo do card ficou pior e voltou; destaque do tutorial segue o botão. Guia de relíquias: "escolha qual quiser" é ao aumentar o grau, não ao equipar; todos os diálogos da tela de relíquias no topo, sem cobrir os botões. Coach de batalha (fases 3-5) fala em balão na área dos slots do inimigo (direita, acima das skills), nunca no meio da luta. Fases 3/5: um Drakony só em cena (Desconhecido; menção genérica não cria personagem).
- Baú e ajustes (31/12): recompensa com 3+ itens diferentes vira baú (`RewardChest`, tokens `--reward-chest-*`): toque abre, itens do comum para o raro com o melhor por último, toque pula, RECOLHER libera tutorial/ações; 1-2 itens diretos. Pose larga (Drakony quadrúpede deitado) tem escala própria (`--nexian-pose-wide-scale`, `nexianPoseWide`) para ocupar o palco como a pose em pé. Coach/diálogo sem fala meta (nada de "é tutorial/não perde/luta de verdade"). Guia de habilidades destaca também o botão de confirmar Treinar/Trocar, avança só com grau subindo de verdade e avisa que trocar sorteia a raridade e volta ao grau I; guias têm ✕ para fechar. Derrota em missão mostra dicas com botões Ver deck/Forja/Habilidades. Missões: personagens no topo do detalhe, estrelas com seta abrindo objetivos, iniciar sempre visível (sticky). Repetir fase concluída não traz tutorial (batalha, coach e pós-fase só na primeira conclusão) e o box volta às opções normais.
- Identidade e início (31/12 noite): nome/sexo escolhidos na criação valem na história — roteiro diz Aren Voss, em tela entra o nome do jogador (`personalizeStoryText/Line`, `StorySpeech`/`StoryCharacterFigure`) e a arte do sexo (masculino Aren, feminina alquimista). Criação oferece Começar pelo tutorial (vai direto à história) ou Pular tutorial (`tutorialSkipped`: sistemas abertos, deck de iniciante liberado, missões sem diálogo/explicação e batalha normal sem interrupção/fuga/coach/tutorial pós-fase). Baú só na primeira vez da missão; repetir paga drop direto menor escalando com a fase, treino sem baú. Baú especial do capítulo: 3★ em todas as fases paga uma vez (`chapterStarChest`: moedas + fragmentos + essência + metal raro, escalando por capítulo; progresso ★ no mapa). Drakony largo (`--nexian-pose-wide-scale`) só no palco da batalha (`battlePose`); diálogo/menu da missão voltam ao tamanho anterior. Guia de habilidades começa trocando (raridade sorteada, volta grau I) e depois treina até o grau II. Treinamento: botão BATALHA só depois do segundo nó (`trainingUnlocked`), oponentes só nexians já apresentados na história. Primeira ida ao início com tutorial: Edran explica os pontos ganhos ao subir de nível (`StoryPointsGuide`, uma vez).
- `HelpTip` — `?` de explicação curta e setorizada;
- `ManaOrb` — cristal/orbe de mana;
- `src/ui/icons.tsx` — ícones SVG do game (elemento, povo, raridade,
  equipamento, deck, pergaminho, ampulheta, cristal e ações).

Se faltar variante, evolua o componente ou o token compartilhado. Copiar o
estilo para uma tela é o que faz cada espaço parecer feito por outra pessoa.

## Como fazer uma mudança visual

1. Leia `AGENTS.md`, este arquivo e `src/styles/design-tokens.css`.
2. Reuse componente e token existentes; só crie token novo se o valor for
   recorrente ou tiver significado próprio.
3. Se o Humberto quiser outro visual geral — borda mais arredondada, outro
   dourado, fundo mais escuro — mude o root e confira o game inteiro.
4. Rode testes e build; `DesignTokens.test.ts` barra radius/fonte soltos e
   protege botão principal vivo x desabilitado cinza.
5. Confira desktop 1280×800 e mobile paisagem 844×390, com
   `prefers-reduced-motion`, sem scroll de página e sem erro de console.
6. Visual fecha no playtest do Humberto. Merge só com aprovação explícita.

Quando o padrão mudar, atualize este arquivo, os tokens e os testes no
mesmo PR.
- Reação e ícones (30/12, 4ª rodada): só solicitações úteis —
  crítico e desvio natural (cálculo, Instinto, Ilusão) são
  verificados antes de pedir reação; golpe que já desviaria
  não solicita nada, peitoral só em crítico que acertaria,
  perneira/manopla/escudo só em golpe que acertaria e elmo só
  no desvio da perneira (reembolso continua como segurança).
  Escudo equipado usa o pool; reação é só de escudo não
  equipado, paga com mana sobrando e sem comer o próximo
  turno, ativa com espaço livre ou arma para descartar
  (duas armas/duas mãos descartam) e inativa com escudo nos
  dois slots; sem símbolo de reação no card;
  perneira é o único equipamento sem debuff de velocidade
  (catálogo, criação e migração). Ícones de menu: Relíquias =
  manopla da relíquia, Forja = martelo da relíquia, Decks =
  cards, inventário Relíquias = manopla, Nexian = cabeça do
  Drakony. Raças são cabeças: Drakony dragão, Ferani lobo,
  Kheprid inseto alienígena (olhos menores, ferrões embaixo),
  Nharuk cabeça com chifres, Thalassai guelras/barbatana +
  gota na testa, Etheren cabeça alongada, olhos vazios e
  chifres de fumaça (`PeopleIcon` único).

## História: resumo, conversa e balão para quem fala (30/12)

História (revisão 30/12): primeiro o fundo com o resumo na
caixa; depois a conversa de 4-5 falas em que um responde ao
outro, sem monólogo aleatório. O balão fica **acima** do
elenco e a cauda aponta para quem está falando — nunca para
baixo, onde não há personagem. Elenco fixo da conversa em
cena, quem fala em destaque com nome; arte faltante (patch
binário pendente ou O Renegado) vira silhueta honesta com
nome, personagem nunca some. Introdução no roteiro exato do
Humberto (30/12, sem Ronan): manopla no treino, resumos só
onde ele indicou, conversa com Mira, ritual com Ignis
surgindo descendo com aura de fogo (reduced-motion encurta
a descida, não apaga) e dia seguinte com Edran/Tharok/Mira.

Elenco da história protagonista (30/12): altura nos tokens
`--story-cast-*` do root — desktop até 52dvh e mobile
paisagem até 52dvh, bem maior que o elenco perdido do print,
sem cobrir caixa, botões ou placas de nome; fim de missão
usa a versão compacta maior (`--story-cast-height-end*`).
Altura dos personagens (31/12): Aren, Ignis, Mira, Amber, Kael
e Storm têm a **mesma altura visual** em cena; Edran é um pouco
maior e Tharok é o maior deles (`--story-character-height-*`:
base 86%, Edran 93%, Tharok 100% da cena). A altura é da arte,
não da coluna — arte larga de nexian não encolhe pela largura
da coluna, pés de todos na mesma linha e placa sobre os pés.
Margem transparente da arte de Aren/Ignis compensada
(`--story-art-trim-*`, medido no alfa). Elenco cheio (4-6)
encolhe junto na mesma proporção (`--story-cast-scale-*`; no
mobile paisagem quase não encolhe). Vale introdução, missão,
tutorial (Tharok maior que Edran também sozinhos) e
encerramento/fim de missão.
- Tutorial em batalha (storyCoach): Edran/Tharok grandes em cena com balão e passo atual, um passo por vez respeitando mana/turno (nunca pede card sem mana), alvo pulsando dourado; conversa pós-fase com fundo próprio da fase e véu dark.
- Missão 1 (31/12): encerramento só diálogo no roteiro exato, sem resumo; na fase completa o professor fala em cena em sequência, o card da recompensa aparece na última fala e o botão da ação (EDITAR ARSENAL) só entra depois dela. Salvar o deck exige o escudo recebido dentro; depois Edran entrega o Manual de Batalha (`BattleManual` com índice: Batalha, Cards de equipamento com elmo/peitoral/manoplas/perneiras/arma/escudo, Habilidades, Mana e sinergia, Reações, Forja e relíquias) — ícone do manual no topo abre o inventário, Manual é a primeira opção do menu direito do inventário, destaque dourado pulsando (`--manual-highlight`) guia ícone → categorias → Manual → seção de equipamentos, e o mesmo manual abre pelo ícone ao lado do hambúrguer na batalha, fechar ✕ no canto superior direito.
- Ignis fixo e animação de habilidade (31/12 noite): criação não escolhe nexian — parceiro é sempre o Ignis (história/elemento/falas dele; outros entram depois como suporte/desbloqueio), tela mostra "SEU PARCEIRO" com specs dele. Trocar habilidade explode na placa na cor da raridade sorteada (`SkillFx`, tokens `--skill-fx-*`): comum flash simples, rara anel, lendária anel duplo, elite raios dourados, partículas/duração crescendo com a raridade. Treinar é outro efeito: colunas de luz douradas subindo, mais colunas/faíscas conforme o grau novo. Melhorar grau da relíquia segue o mesmo padrão do treino (`RelicGradeFx`, tokens `--relic-fx-*`): colunas douradas no círculo crescendo do grau II para o III, anel duplo no III. Reduced-motion encurta/simplifica, nunca apaga.
- Fases 6+ em breve (31/12, fechamento do PR #47): jogável só o capítulo 1 (1-5); da fase 6 em diante o mapa mostra "Em breve" sem título/spoiler, bloqueada no núcleo (`STORY_PLAYABLE_THROUGH`/`storyStageComingSoon` em `storyStageUnlocked`) — vale mapa, URL direta `?fase=` e botão Próxima fase (some no fim da fase 5), mesmo com anterior concluída, save antigo ou tutorial pulado. Conteúdo dos capítulos 2-4 continua no código, só não abre.

## Builds do alquimista (01/01)
- Painel de decks mostra só o deck de batalha, em
  `fit-content`: altura do próprio conteúdo, sem esticar
  para acompanhar as especializações nem deixar espaço
  vazio embaixo (teto da área, miolo rolando no Y se o
  conteúdo passar; retrato empilhado idem, cada box no seu
  conteúdo). Mana na grade
  de 5 colunas escondendo só custos ausentes, ícones de tipo
  sempre visíveis e rolagem só no Y. Botão Trocar deck no
  topo, extremo direito ao lado dos ícones de reação, esconde
  as especializações e mostra os três decks para escolher.
  Quadro "Especializações" + só o número; item ícone +
  alcunha + selo redondo do grau (`--build-*`), barra dourada
  e só a próxima exigência, sem cartas válidas. Mais de uma
  conquistada: botão Ativar escolhe a que vale, salvo no deck.
  Clicar abre detalhes com todos os graus (atual/próximo
  destacados, futuros apagados, ✕ superior direito). Alcunha
  acompanha o primeiro nome em todo rótulo. Diálogo do
  tutorial na área de deck (02/01): a tela rola no eixo Y
  (roda do mouse e arrastar no toque), nunca no X -- painel
  com altura mínima da área do deck
  (`--deck-story-guide-area-min`), diálogo dentro da faixa
  de cima na montagem com Salvar fixo no topo da faixa e
  reserva própria no seletor em tela cheia
  (`--deck-story-guide-editor-reserve`), alvo do passo com
  anel dourado (`--manual-highlight`); balão fixo dos guias
  seguintes não prende o gesto, só os botões capturam.
