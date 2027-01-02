# Nexus Battle — regras para agentes

## Design: leitura obrigatória antes de qualquer mudança visual

Antes de criar ou alterar qualquer tela, componente, CSS, ícone, cor, fonte,
borda, botão, box, popup, chip ou animação visual, leia **nesta ordem**:

1. `docs/padroes-design.md` — o padrão visual combinado com o Humberto.
2. `src/styles/design-tokens.css` — o root único de variáveis do game.
3. Os componentes recorrentes que já resolvem o caso em `src/ui/`
   (por exemplo `GameButton`, `DecisionPopup`, `CardZoom`, `HelpTip`,
   `CardShowcase`, `CardFilterPopup`, `RelicDisc`/`RelicPick`, `GradeBadge`, `RarityBadge`,
   `GameNav`/`GameHeader` e os ícones
   de `src/ui/icons.tsx`).

Não faça design “de qualquer jeito” nem recrie um padrão local para uma tela.

### Regras que não podem ser quebradas

- **Um root só:** cor, radius, fonte, sombra, botão, box, popup, chip,
  raridade, elemento, raça/povo, equipamento e recurso recorrente vivem em
  `src/styles/design-tokens.css`. Para mudar o visual importante do game
  inteiro, altere o token no root — não espalhe valores pelas telas.
- **Nada solto:** não use cor, `border-radius`, `font-family` ou sombra
  recorrente hardcoded fora do root. Use `var(--...)`. Valor literal fora do
  root só é aceito para efeito único daquela cena (partícula, impacto, forma
  orgânica), nunca como padrão de componente.
- **Componente antes de CSS novo:** botão recorrente é `GameButton`; decisão
  com risco é `DecisionPopup`; zoom de card é `CardZoom`; explicação curta é
  `HelpTip`; ícone recorrente vem de `src/ui/icons.tsx`. Se faltar uma
  variante, evolua o componente/token compartilhado em vez de copiar estilo.
- **Dark sólido:** preto, vermelho escuro e dourado velho em destaque. Pouca
  transparência e gradientes escuros sólidos; cor de identidade identifica,
  mas continua dark.
- **Radius pelo plano:** 4px pequeno/botão, 8px card/box, 14px box
  grande/popup, chip em pílula e orbe circular. Aumentar só quando fizer
  sentido e mudando o token, não a tela.
- **Botão principal vivo:** mesmo dourado vivo do “Materializar card” da
  batalha mobile, **vivo já em repouso, antes do hover** — o certo é o
  Aprimorar da forja; hover só levanta um pouco. Véu/vignette de cena nunca
  fica sobre a ação principal (o `particleField` do dashboard apagava
  Construir/Fundir no rodapé/borda). Desabilitado é cinza explícito e
  legível; nunca deixe um botão ativo apagado nem simule desabilitado só
  baixando a opacidade.
- **Ícone e cor com significado:** raridade, elemento e raça/povo sempre com
  ícone e cor dark próprios, no fundo do que está sendo representado ou no
  fundo do ícone. Card biológico mostra raça, elemento ou os dois quando
  híbrido — nunca caveira como identidade do card.
- **Grau e raridade sempre no selo:** onde grau aparece em placa, box
  ou círculo, ele mora no `GradeBadge` circular meio dentro / meio
  fora do canto superior direito (relíquia e habilidade, batalha
  incluída); raridade de relíquia mora no `RarityBadge`, mesmo
  desenho, no canto superior esquerdo. Reserve respiro para os selos
  nunca serem cortados nem escondidos. Círculo de relíquia/anexo é
  circular de verdade, nunca oval, com pouca informação dentro.
- **Navegação fixa:** rail à esquerda sempre igual (Início em cima,
  itens sem esticar/centralizar; Alquimista, Nexian, Inventário;
  Batalha mora no menu da direita do início, que só tem esse botão),
  centro troca, direita é o contexto sem voltar/trocar, atalhos 1-4
  e última aba lembrada. Header sem indicador de caminho, com imagem
  pequena do guerreiro à esquerda do nome. Início sem nome/stats no
  centro: personagens maiores e só o botão de pontos; humano
  do tamanho do nexian estágio I, nexian cresce por estágio
  (I–IV, `--home-duo-*`), pés no chão do painel web e mobile.
  Inventário com
  menu direito em linhas, só filtros por ícone ao lado do input
  de busca numa linha só no topo do centro (sem funil
  decorativo, sem botão DEV, sem botão abrindo popup), itens com fundo dark
  da raridade e espaço entre relíquias. Tela do player sem pontos do
  humano no centro e sem decks: nome ao lado da imagem e botão
  Começar do zero atrás de decisão. Filtros de ícone um do
  lado do outro numa linha só; item/relíquia do inventário
  mais dark, gradiente da raridade para o preto
  (`--rarity-*-item-bg`), relíquias usando todo o espaço do painel com gap maior que os selos meio fora somados (grau/raridade nunca se tocam);
  Batalha no topo do menu do início e a dupla maior e
  centralizada no centro; área central do player no mesmo
  padrão das outras áreas centrais (borda/radius/sombra/
  fundo, sem eixo x). Seletor de relíquias com gap largo
  na trilha (`--showcase-track-gap-wide`): grau/raridade
  meio fora nunca se sobrepõem entre vizinhas. Boxes de deck usando todo o painel, tipos em
  3 colunas x 2 linhas com ícone maior (`--deck-type-icon`) e
  gasto de mana em 5 colunas x 2 linhas (custos 1 a 9 + HP),
  cristal com o gasto dentro como no card e quantidade
  embaixo (`--deck-mana-orb`). Menu do nexian diz Treinar
  (curto, sem vazar) e os stats do treinamento preenchem
  todo o painel central, grade esticando em 2 colunas x
  4 linhas com boxes mais altos. Progresso com linhas um
  pouco mais altas, chip de buff clicável mostrando a origem
  e ícone de stat maior (`--stat-icon-orb`) no Progresso e
  no Treinar; clicar num stat do Progresso abre embaixo o que
  ele faz (dano/esquiva/ordem/resistência e bruto → efetivo do
  teto suave), clicar noutro troca e no mesmo fecha. Acima dos
  boxes de deck, ícones de equipamento (elmo, peitoral,
  manoplas, perneiras, arma e escudo) abrem balão curto com
  stats permitidos e reação da peça. Aba Evolução do nexian (Fase 8): centro é só
  preview de todos os estágios (não alcançados em silhueta),
  stats numa caixa só, requisitos noutra caixa só e botão
  apenas "Evoluir"; quem evolui é o nexian da esquerda, que
  vem à frente da tela com luzes, troca de arte e volta ao
  canto (sem duplicar a evolução no centro); com a chave DEV, o
  controle de nível de teste (presets 1/15/35/60/80 máx, overlay
  sem tocar no save real) aparece na Evolução e no player.
  Esquadra de suportes (Fase 9): no início, dois círculos a
  partir do canto superior esquerdo do painel central, nome do
  suporte ao lado (nunca a categoria), nível no selo superior
  direito e cooldown no inferior direito, meio fora e sem tocar
  no vizinho; botão Suporte em Nexian > Habilidades abre o mesmo
  componente. Seleção simples: primeiro o tipo (Disparo
  Elemental, Quebra, Muralha, Restauração, Debuff Elemental,
  Ritmo, Impulso, Ajuste -- ícone SVG próprio de cada um em
  `SupportIcon`), depois só os nexians que têm esse suporte;
  Ajuste escolhe o atributo entre os dois passos. Ícone, título
  e frase curta, detalhe escondido no clique do ?, menos boxes.
  Principal não é suporte, mesmo nexian não repete ("Suporte em
  uso em outro nexian") e mesma categoria só com ação/elemento/
  atributo diferente; nível do suporte é base da raridade
  (1/3/5/7) + grau - 1. Em batalha (Fase 10): mesmos círculos
  abaixo dos efeitos ativos e acima da mana, nos dois lados;
  clique ativa, pressionar/hover mostra detalhe; um suporte por
  turno antes da habilidade principal, sem custo, cooldown 3
  (Ajuste 4), turno só passa na habilidade principal. O nexian
  de suporte entra em cena, aplica o efeito e sai, com animação
  e som; reduced-motion suaviza o trajeto, nunca apaga a entrada.
  Muralha é vida extra ao lado do HP do principal, separada do
  escudo de card e sem acumular outra Muralha. Ajuste com várias
  habilidades relacionadas em cooldown escolhe nas próprias
  placas, sem popup. IA usa suporte depois dos cards e antes da
  habilidade; inimigo de treinamento espelha a esquadra do
  jogador (sem suporte do jogador, sem suporte inimigo).
  Modo História (Fase 11): botão História no menu da direita
  do início, ao lado de Batalha; mapa de nós do capítulo
  (atual dourado, concluída com estrelas, bloqueada cinza com
  cadeado), diálogo curto pulável (máx. 3 falas antes, 2
  depois), estrelas ao vivo no topo da batalha (tocar mostra
  objetivos), fim roteirizado por fase e recompensa no cartão
  de fim. Progressão trava deck/forja/relíquias/suporte até a
  fase que abre cada um (save antigo e DEV não fecham nada):
  capítulo 2 abre Construir (6), Fundir (7) e suporte com a
  Amber no exame final (10, nível 10 pelo XP do mapa);
  capítulo 3 abre o segundo slot de suporte (13) e fecha no
  duelo com Tharok levando o Ignis ao nível 15 (evolução
  permanente);
  elenco sem arte usa placeholder honesto de silhueta +
  elemento, nunca arte de outro nexian. Capítulo 4 (Fase 12):
  O Renegado (humano ex-alquimista, conceito A) testa com
  mercenários e foge no acordo do nó 20; nome/arte dele ficam
  para criar com Humberto (silhueta honesta) e a criação
  biológica continua nível 30 até ele decidir antecipar.
  História (revisão 30/12): fundo + resumo primeiro na caixa;
  depois conversa de 4-5 falas que respondem uma à outra
  (sem monólogo), balão ACIMA do elenco com cauda para quem
  fala (`StorySpeech`), elenco fixo da conversa em cena e
  silhueta com nome se a arte do patch faltar — introdução,
  pré-batalha e fim de missão. Introdução nova em 4 partes
  do Humberto (30/12, sem Ronan): o dia do ritual (resumo do
  grande dia + conversa com Mira), o chamado com suspense
  (resumo termina na onda de energia: cena escurece, só a
  Pedra brilha e Ignis fora de tela; caixa separada
  `arrivalText` para a descida pegando fogo, pousa e só então
  fala; reduced-motion encurta, não apaga), o vínculo
  (resposta de Aren, caixa `glowText` com Aren brilhando sem
  recuar e resumo de fechamento `closingText` depois do
  brilho: sonho como primeiro passo) e a transição para a
  Academia (só resumo:
  destino, desafios, alianças, perigos, verdadeiro significado
  da sinergia). Caixa de resumo só onde ele indicou; o resto
  é só diálogo. Elenco da história protagonista
  (`--story-cast-*`: desktop 52dvh, mobile paisagem 52dvh,
  fim de missão compacto maior), sem cobrir caixa/botões/
  nomes. Aren é um só (30/12): a arte
  nova (`AREN_ART` em `src/ui/nexianArt.ts`) vale para história,
  início, batalha (orbe humano dos detalhes), header e perfil;
  o Aren antigo (`alchemist-male`) saiu e ninguém referencia
  mais -- o masculino do jogador é o Aren, a feminina mantém a
  alquimista própria, e o save guarda só o gênero. Quem fala ou é
  mencionado aparece em tela com nome; recompensa de missão
  não informa moeda, só materiais diferentes. Batalha 30/12:
  aviso de velocidade sem valor acima dos cards/skills, só
  quando a ordem muda por velocidade ("Ordem alterada: X agora
  está mais rápido") ou no movimento extra ("X tem mais um
  movimento por causa de sua velocidade superior"), fechando
  sozinho — nunca todo round; sem ícones flutuantes sobre o
  nexian (sem marcador de turno, sem efeito orbitando): efeito
  explícito no corpo ao aplicar e a cada tick (todos, cor/ícone
  de origem + nome) e ícone abaixo do life; evolução temporária
  à frente no padrão da aba Evolução, card em todo o slot,
  slots do oponente no turno dele (entra/sai pela direita) e
  sob demanda fora dele pelo botão minimalista de olho — mana
  do oponente escondida junto, horizontal acima dos slots;
  mana do jogador horizontal logo acima dos slots dele,
  cristais ~dobro; seta de eficácia dentro/no ícone do
  elemento (canto superior esquerdo do orbe, sem tocar o selo
  de grau); detalhe no CardZoom, detalhes do nexian só
  amplificação E/F + base→buffado clicável, stats sem negrito
  menores e sem precisão nos chips de cima (só PRE); reação no
  slot com ícone da peça pulsando junto do nome mais baixo,
  sem detalhe de card durante a reação; clique no slot reage
  direto (01/01, ele não gostou da caixinha de análise: ícone
  de reação menor e texto curto com o número principal — elmo
  "Evitar desvio", peitoral "Evitar crítico ~N", manoplas
  "Contra-atacar ~N de dano", perneiras "Desviar N% de
  chance", escudo "Absorver N de dano"; caixinha só para
  escolher entre vários escudos na mão, miniatura com pool
  fora do card e clique no card reage (mais de dois: carrossel
  rolável com dois inteiros e metade do terceiro visíveis e
  navegação minimalista nas laterais), um só reage direto
  igual aos outros; botão Detalhes ao lado do Não reagir põe
  os ícones de todas as peças que reagem em cima, na ordem
  dos slots, com só uma explicação por vez abaixo (reação
  aberta com cor/bg dourados; ao abrir mostra a primeira
  aberta na ordem dos ícones — uma só, a dela — e clicar em
  outro ícone troca, fechando a anterior) com
  custo/resultado/consequência, peitoral mostrando dano com
  crítico e depois de quebrar) e Não reagir mantém; sem VS no
  topo da batalha, round/ordem
  no topo; sem detalhe de suporte em batalha, histórico
  no box de fim; mobile com slots, skills e ordem menores.
  Topo da batalha (01/01): sem info "provável"; histórico é
  ícone à esquerda da placa do inimigo, espelhando manual +
  menu ao lado da placa do jogador; plaquinhas de turno como
  antes (figura, nome e vel, ×2 da ação extra na plaquinha) e
  round no topo; quem desce são as estrelas da história
  (`--battle-story-stars-top`), abaixo deles, para não
  cobrirem as infos;
  Fechar box é sempre o ✕ no canto superior direito
  (`--box-close-*`); sair da batalha é ghost minimalista, sem
  competir com a ação principal, e o box de sair usa o mesmo
  design dos outros popups (`--popup-*`, sem canto cortado).
  Playtest 30/12 (2ª rodada): suportes um pouco mais para
  baixo; deck na altura dos slots e
  mana centralizada acima de deck+slots; olho dos slots do
  oponente acima das skills no canto direito, apertável;
  Instinto com disco grande da pata Ferani; padding/margin/
  gap na escala `--space-1..5` do root. Playtest mobile
  30/12 (3ª rodada): skill com tudo dentro do box — orbe do
  elemento contido à esquerda (seta de eficácia no canto
  superior esquerdo dele), nome/detalhe no meio, dano em cima
  e cooldown embaixo à direita com respiro para o selo de
  grau; nexians mais perto no mobile; suportes menores no
  mobile com margin da lateral; slots do oponente abertos no
  mobile (olho ou turno dele) escondem os suportes dele —
  fechar traz de volta; efeitos sob o life menores,
  começando sempre da lateral da tela para dentro. Selos da
  skill no mobile (4ª rodada): grau, dano e cooldown meio
  fora/meio dentro, um pouco mais para dentro, pouco gap;
  dano à esquerda do grau, cooldown na ponta inferior
  esquerda. Reação do elmo sempre
  "Anular desvio das perneiras" (só perneiras, não
  Instinto/Ilusão/escudo). Menu lateral direito do player sem scroll no
  eixo x: só o y rola e os títulos cabem na lateral compacta
  sem corte.
  Solicitações úteis de reação (30/12): crítico e desvio natural
  (cálculo/Instinto/Ilusão) são verificados antes de pedir
  reação — golpe que já desviaria não solicita nada; peitoral
  só em crítico que acertaria, perneira/manopla/escudo só em
  golpe que acertaria, elmo só no desvio da perneira. Escudo
  equipado usa o pool; reação é só de escudo não equipado, com
  mana sobrando e sem comer o próximo turno, ativa com espaço
  ou arma para descartar e inativa com escudo nos dois slots;
  sem símbolo de reação no card; perneira nunca tem debuff de
  velocidade. Precisão acima de 100 (01/01): cada ponto cancela
  1 de vel só no desvio natural, sem cortar essa parcela abaixo
  da metade; Instinto/Ilusão e reação das perneiras não mudam. Seletores/popups acima dos menus laterais
  (`--z-selector-*`): `CardShowcase`, faixa de cima do deck e detalhe
  de card (hover/pressionar) em portal no `body` — detalhe
  fora do portal fica atrás do seletor (forja 30/12);
  centro z1, menus z6. Menu: Relíquias manopla, Forja martelo, Decks
  cards, Nexian cabeça do Drakony; raças são cabeças (dragão,
  lobo, inseto com ferrões, chifres, guelras+gota, alongada de
  fumaça) no `PeopleIcon` único.
- **Painel central sem eixo x:** o centro nunca rola para o lado; só o
  eixo y rola e o conteúdo encolhe/quebra dentro do painel.
- **Pouca escrita:** ícone representa a ação; texto curto só quando ajuda a
  navegar. Explicação maior fica atrás do `?`/`HelpTip`, setorizada e curta.
  Popup de decisão só onde houver risco ou onde o Humberto pedir.
- **Verificação visual real:** confira desktop 1280×800 e mobile paisagem
  844×390, com `prefers-reduced-motion`, sem scroll de página e sem erro de
  console. Visual só fecha depois do playtest do Humberto; merge só com
  aprovação explícita dele.

Se um pedido visual conflitar com este arquivo, pare e confirme com o
Humberto antes de implementar. Se o padrão mudar, atualize
`docs/padroes-design.md`, os tokens e os testes no mesmo PR.

## Capítulo 1 da história (30/12)
- Inimigos estágio I nível 1-3, sinergia travada em 30: ninguém evolui no capítulo 1 (permanente só nível 15; Amber da fase 10 também estágio I).
- 3 estrelas simples jogando normal; recompensa completa o deck (escudo, peitoral, manoplas, perneiras + Martelo básico grau I, arma + receita) e tutorial pós-recompensa usa o que ganhou (editar deck, aprimorar, relíquia, construir).
- Edran/Tharok explicam dentro da batalha (storyCoach): personagem grande em cena com balão e passo atual, UM passo por vez respeitando mana/turno. Fase 1 (31/12) é roteiro com véu escuro recortando só a área do passo (`--tutorial-*`, alvo medido na tela, resto bloqueado), quem ensina ~80% da altura no lado oposto ao recorte: habilidade passa o turno (Tharok à esquerda, só skills) -> oponente age sem véu -> reação de escudo com a mana que sobrou (Tharok à direita, só slots+mana, sem Não reagir; mana sobe de 1 em 1 e escudo sobrepõe arma descartando) -> stats no detalhe antes da arma (Entendi) -> arma pelo deck (só arma materializa, seletor fecha) -> stats depois -> ataque final encerra a missão. Núcleo garante o roteiro (`tutorialPhase1`): jogador abre rounds 1-2 e o primeiro golpe da Amber acerta sem crítico para a janela sempre abrir. Fases 2-5 seguem o coach em cena com alvo pulsando. Conversa pós-fase tem fundo próprio da fase com véu dark e elenco compacto — arena nunca vaza atrás. Enredo do Drakony suspeito roubando cards com traidor dentro da Academia fecha na fase 5.
- Missão 1 (31/12): introdução e encerramento no roteiro exato do Humberto; encerramento é só diálogo (sem caixa de resumo), Kael/Storm entram em cena, e na tela de fase completa o Edran aparece de novo falando em sequência — o card do Escudo de Basalto surge na última fala e só então o botão EDITAR ARSENAL leva ao guia de montar deck. Salvar o deck exige o Escudo de Basalto dentro dele; ao salvar, Edran entrega o Manual de Batalha: ícone do manual no topo destacado abre o inventário, categorias destacadas, Manual é a primeira opção do menu direito do inventário, e o guia termina abrindo a seção Cards de equipamento e indo direto para a fase 2 (`/historia?fase=2`), sem clicar no mapa. Manual (`BattleManual`, índice de seções) também abre pelo ícone na batalha.
- Missão 2 (31/12): aula de reações com o mesmo véu recortando só o clique certo — peitoral + ataque, Storm perneiras + crítico garantido (peitoral quebra), elmo + manoplas + ataque, desvio das perneiras garantido (elmo anula), Storm card + golpe (manopla contra-ataca) e Edran interrompe no diálogo exato; núcleo garante o roteiro (`tutorialPhase2`), IA do Storm roteirizada, sem Não reagir e só a peça da lição materializa/reage. Recompensa: peitoral/manopla/perneira + material/moeda para aprimorar um card do deck até 30% e relíquia comum ao grau III (3 fragmentos + 300 moedas); box de fim só com IR PARA O APRIMORAR (missões 1-2 sem outra opção). Guia do Edran continua na forja (aprimorar até 30%: diálogo no canto superior, destaque primeiro no botão do deck — qualquer card do deck — e depois de escolher no botão Aprimorar, apertar quantas vezes forem necessárias), fala de sinergia, relíquias uma de cada grau I no inventário sem equipar, equipar as três e evoluir uma ao grau III, pronto para a próxima fase. Forja aprimorar e relíquias abrem na missão 2.
- Missões 3-5 (31/12, roteiro exato): fase 3 Drakony desconhecido foge (ninguém vence), Mira acha card da academia e Tharok ensina habilidades — box só com TREINAR, guia nas habilidades (treinar qualquer uma até o grau II, depois trocar uma, materiais da missão, diálogo no topo e destaque nos botões); fase 4 Rivalidade sem limites, luta real sem interrupção, sinergia destravada começando em 70 dos dois lados para a evolução temporária aparecer, coach explicando o ganho; fase 5 O esconderijo, vencer o Drakony na caverna e ele revela que só transporta a carga do contrabando. Construir abre na fase 6.
- Aprimorar (31/12): botão no lugar de sempre na coluna de análise — abaixo do card ficou pior e voltou; destaque do tutorial segue o botão. Guia de relíquias: "escolha qual quiser" é ao aumentar o grau, não ao equipar; todos os diálogos da tela de relíquias no topo, sem cobrir os botões. Coach de batalha (fases 3-5) fala em balão na área dos slots do inimigo (direita, acima das skills), nunca no meio da luta. Fases 3/5: um Drakony só em cena (Desconhecido; menção genérica não cria personagem).
- Baú e ajustes (31/12): recompensa com 3+ itens diferentes vira baú (`RewardChest`, tokens `--reward-chest-*`): toque abre, itens do comum para o raro com o melhor por último, toque pula, RECOLHER libera tutorial/ações; 1-2 itens diretos. Pose larga (Drakony quadrúpede deitado) tem escala própria (`--nexian-pose-wide-scale`, `nexianPoseWide`) para ocupar o palco como a pose em pé. Coach/diálogo sem fala meta (nada de "é tutorial/não perde/luta de verdade"). Guia de habilidades destaca também o botão de confirmar Treinar/Trocar, avança só com grau subindo de verdade e avisa que trocar sorteia a raridade e volta ao grau I; guias têm ✕ para fechar. Derrota em missão mostra dicas com botões Ver deck/Forja/Habilidades. Missões: personagens no topo do detalhe, estrelas com seta abrindo objetivos, iniciar sempre visível (sticky). Repetir fase concluída não traz tutorial (batalha, coach e pós-fase só na primeira conclusão) e o box volta às opções normais.
- Identidade e início (31/12 noite): nome/sexo escolhidos na criação valem na história — roteiro diz Aren Voss, em tela entra o nome do jogador (`personalizeStoryText/Line`, `StorySpeech`/`StoryCharacterFigure`) e a arte do sexo (masculino Aren, feminina alquimista). Criação oferece Começar pelo tutorial (vai direto à história) ou Pular tutorial (`tutorialSkipped`: sistemas abertos, deck de iniciante liberado, missões sem diálogo/explicação e batalha normal sem interrupção/fuga/coach/tutorial pós-fase). Baú só na primeira vez da missão; repetir paga drop direto menor escalando com a fase, treino sem baú. Baú especial do capítulo: 3★ em todas as fases paga uma vez (`chapterStarChest`: moedas + fragmentos + essência + metal raro, escalando por capítulo; progresso ★ no mapa). Drakony largo (`--nexian-pose-wide-scale`) só no palco da batalha (`battlePose`); diálogo/menu da missão voltam ao tamanho anterior. Guia de habilidades começa trocando (raridade sorteada, volta grau I) e depois treina até o grau II. Treinamento: botão BATALHA só depois do segundo nó (`trainingUnlocked`), oponentes só nexians já apresentados na história. Primeira ida ao início com tutorial: Edran explica os pontos ganhos ao subir de nível (`StoryPointsGuide`, uma vez).
- Altura dos personagens da história (31/12): Aren, Ignis, Mira, Amber, Kael e Storm com a mesma altura visual; Edran um pouco maior, Tharok o maior (`--story-character-height-*` base/tall/biggest no root, `storyCharacterSize` no `StoryCharacterFigure`). Altura é da arte, nunca limitada pela largura da coluna; pés na mesma linha, placa sobre os pés, margem transparente de Aren/Ignis compensada (`--story-art-trim-*`) e elenco cheio encolhendo junto (`--story-cast-scale-*`). Vale introdução, missão 1, tutorial e encerramento inclusive.
- Ignis fixo e animação de habilidade (31/12 noite): criação não escolhe nexian — parceiro é sempre o Ignis (história/elemento/falas dele; outros entram depois como suporte/desbloqueio), tela mostra "SEU PARCEIRO" com specs dele. Trocar habilidade explode na placa na cor da raridade sorteada (`SkillFx`, tokens `--skill-fx-*`): comum flash simples, rara anel, lendária anel duplo, elite raios dourados, partículas/duração crescendo com a raridade. Treinar é outro efeito: colunas de luz douradas subindo, mais colunas/faíscas conforme o grau novo. Melhorar grau da relíquia segue o mesmo padrão do treino (`RelicGradeFx`, tokens `--relic-fx-*`): colunas douradas no círculo crescendo do grau II para o III, anel duplo no III. Reduced-motion encurta/simplifica, nunca apaga.
- Fases 6+ em breve (31/12, fechamento do PR #47): jogável só o capítulo 1 (1-5); da fase 6 em diante o mapa mostra "Em breve" sem título/spoiler, bloqueada no núcleo (`STORY_PLAYABLE_THROUGH`/`storyStageComingSoon` em `storyStageUnlocked`) — vale mapa, URL direta `?fase=` e botão Próxima fase (some no fim da fase 5), mesmo com anterior concluída, save antigo ou tutorial pulado. Conteúdo dos capítulos 2-4 continua no código, só não abre.

## Builds do alquimista (01/01)
- Alcunha vem do deck usado em batalha, sem build secundária;
  três decks, três alcunhas. Grau I: 3 cartas da peça a 30%+;
  II: 4 a 50%+; III: 5, uma a 100% e outras a 70%+. Com mais
  de uma conquistada no deck, botão Ativar escolhe qual vale e
  a escolha persiste naquele deck (`buildPiece` no slot);
  batalha lê a escolha, e se ela deixar de estar conquistada
  cai para a de maior grau. Alcunha acompanha o primeiro nome
  em todo rótulo (`displayName`: "Humberto, Defensor"), sem
  alterar nome salvo nem falas da história.
- Aba Decks: só o deck ativo no painel, em `fit-content`
  (altura do próprio conteúdo, sem esticar para acompanhar
  as especializações; teto da área com miolo rolando no Y),
  mana na grade de 5
  colunas escondendo só custos ausentes (ícones de tipo nunca
  somem; box rola no Y, nunca X). Botão Trocar deck no topo,
  extremo direito ao lado dos ícones de reação: esconde as
  especializações e mostra os três decks para escolher, sem
  frase de deck em batalha. Quadro "Especializações" + só o
  número; item é ícone + alcunha + selo redondo do grau (sem
  nome da peça nem cartas válidas), barra e só a próxima
  exigência embaixo. Clicar abre detalhes com todos os graus,
  atual e próximo destacados, futuros apagados, ✕ superior
  direito.
- Efeitos e números em `src/core/services/AlchemistBuilds.ts`.
- Diálogo do tutorial na área de deck (02/01): a tela rola
  no eixo Y (roda do mouse e arrastar no toque), nunca no X.
  Painel com área do deck em altura mínima
  (`--deck-story-guide-area-min*`), diálogo dentro da faixa
  de cima durante a montagem (nunca atrás do seletor em tela
  cheia), faixa rolando no Y com Salvar fixo, reserva do
  diálogo no seletor (`--deck-story-guide-editor-reserve*`),
  alvo do passo com anel dourado; balão fixo dos guias
  seguintes deixa o gesto atravessar, só botões capturam.
