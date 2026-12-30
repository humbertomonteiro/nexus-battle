import { Nexians } from "../../data/NexiansData";
import { cardByName } from "../../data/NexianCards";
import { Nexian } from "../entities/Nexian";
import { balancedHumanStatPoints } from "../entities/Human";
import type { PlayerProps } from "../entities/Player";
import type {
  EquippedSkill,
  NexianProps,
  Skill,
  SkillKitState,
} from "../types/NexianTypes";
import type { NexianCard } from "../types/CardsTypes";
import type { NexianElement, People, Stats } from "../types/Types";
import { resolveEquippedSkill } from "./Skills";
import { opponentDeckForLevel, scaleNexianToLevel } from "./OpponentScaling";

/**
 * Modo História — Capítulo 1: Academia das Escamas Eternas
 * (Fase 11, Humberto 29/12). Aren já tem sinergia com Ignis;
 * o capítulo ensina o jogo em cinco fases:
 *
 * 1 Mira + Amber (mais forte que Kael) — escudo + arma e a
 *   reação do escudo; o professor interrompe.
 * 2 Kael + Storm — outros cards e reações; empate roteirizado;
 *   abre o deck.
 * 3 Nexian estágio II sem parceiro (missão de campo) — foge;
 *   abre a forja (só aprimorar).
 * 4 Edran Veyl + Tharok (estágio III) — sobreviva 3 rounds; o
 *   professor para, explica a evolução temporária, destrava a
 *   sinergia e entrega a relíquia básica.
 * 5 O mesmo drakony fugitivo, mais forte — evolução temporária
 *   em uso real; receita de arma comum garantida.
 *
 * Sinergia visível mas travada em 30 nas fases 1-3 (a evolução
 * temporária não sai cedo); destrava na fase 4. Estrelas 1-3
 * por fase, ao vivo na batalha; até a fase 4 os objetivos são
 * de aprendizado (3 estrelas garantidas jogando o tutorial).
 * Recompensa extra só ao subir de estrela pela primeira vez.
 * Primeira vez grátis; repetir custa 5 de energia. Derrota sem
 * perda. Suporte só no nível 10 ao terminar o segundo mapa,
 * ganhando a Amber — nada disso libera antes.
 *
 * Elementos (Humberto 29/12): Tharok Terra + Floresta, Amber
 * Luz + Gelo, Storm Raio + Vento. Como o Ignis, o elemento
 * secundário mora nos slots tardios do kit (libera com o
 * estágio), nunca nos dois primeiros.
 */

export type StoryStageId =
  | "cap1-fase1"
  | "cap1-fase2"
  | "cap1-fase3"
  | "cap1-fase4"
  | "cap1-fase5"
  | "cap2-fase1"
  | "cap2-fase2"
  | "cap2-fase3"
  | "cap2-fase4"
  | "cap2-fase5"
  | "cap3-fase1"
  | "cap3-fase2"
  | "cap3-fase3"
  | "cap3-fase4"
  | "cap3-fase5"
  | "cap4-fase1"
  | "cap4-fase2"
  | "cap4-fase3"
  | "cap4-fase4"
  | "cap4-fase5";

export interface StoryUnlocks {
  deck: boolean;
  forgeImprove: boolean;
  /** Construir na forja (capítulo 2, fase 6). */
  forgeCreate: boolean;
  /** Fundir relíquias na forja (capítulo 2, fase 7). */
  forgeFuse: boolean;
  relics: boolean;
  synergy: boolean;
  support: boolean;
  /** Segundo slot de suporte (capítulo 3, fase 13). */
  supportSecond: boolean;
}

export interface StoryState {
  /** Estrelas por fase (0-3), só sobem. */
  stars: Partial<Record<StoryStageId, number>>;
  /** Fases concluídas ao menos uma vez. */
  completed: StoryStageId[];
  unlocks: StoryUnlocks;
  /** Segundo mapa concluído (capítulo 2, ainda não existe). */
  secondMapCompleted: boolean;
  prologueSeen: boolean;
  /** Amber já entregue como suporte. */
  amberGranted: boolean;
  /**
   * Save antigo (pré-história): tudo que já estava aberto
   * continua aberto — a trava vale para jogo novo/reset.
   */
  legacy: boolean;
}

const LOCKED: StoryUnlocks = {
  deck: false,
  forgeImprove: false,
  forgeCreate: false,
  forgeFuse: false,
  relics: false,
  synergy: false,
  support: false,
  supportSecond: false,
};

const OPEN: StoryUnlocks = {
  deck: true,
  forgeImprove: true,
  forgeCreate: true,
  forgeFuse: true,
  relics: true,
  synergy: true,
  support: true,
  supportSecond: true,
};

/** Jogo novo / começar do zero: história do começo, travada. */
export function newStoryState(): StoryState {
  return {
    stars: {},
    completed: [],
    unlocks: { ...LOCKED },
    secondMapCompleted: false,
    prologueSeen: false,
    amberGranted: false,
    legacy: false,
  };
}

/** Save sem história (antigo): nada do que ele usa fecha. */
export function legacyStoryState(): StoryState {
  return {
    stars: {},
    completed: [],
    unlocks: { ...OPEN },
    secondMapCompleted: false,
    prologueSeen: true,
    amberGranted: false,
    legacy: true,
  };
}

const STAGE_IDS: StoryStageId[] = [
  "cap1-fase1",
  "cap1-fase2",
  "cap1-fase3",
  "cap1-fase4",
  "cap1-fase5",
  "cap2-fase1",
  "cap2-fase2",
  "cap2-fase3",
  "cap2-fase4",
  "cap2-fase5",
  "cap3-fase1",
  "cap3-fase2",
  "cap3-fase3",
  "cap3-fase4",
  "cap3-fase5",
  "cap4-fase1",
  "cap4-fase2",
  "cap4-fase3",
  "cap4-fase4",
  "cap4-fase5",
];

export function normalizeStoryState(raw: unknown): StoryState {
  if (!raw || typeof raw !== "object") return legacyStoryState();
  const data = raw as Partial<StoryState>;
  const stars: StoryState["stars"] = {};
  for (const id of STAGE_IDS) {
    const value = data.stars?.[id];
    if (typeof value === "number" && value > 0)
      stars[id] = Math.max(0, Math.min(3, Math.floor(value)));
  }
  const completed = Array.isArray(data.completed)
    ? data.completed.filter((id): id is StoryStageId =>
        STAGE_IDS.includes(id as StoryStageId)
      )
    : [];
  const unlocks = { ...LOCKED, ...(data.unlocks ?? {}) };
  // Desbloqueio acompanha a fase concluída mesmo se o save
  // gravou só metade (recompensa nunca se perde).
  if (completed.includes("cap1-fase2")) unlocks.deck = true;
  if (completed.includes("cap1-fase3")) unlocks.forgeImprove = true;
  if (completed.includes("cap1-fase4")) {
    unlocks.relics = true;
    unlocks.synergy = true;
  }
  if (completed.includes("cap2-fase1")) unlocks.forgeCreate = true;
  if (completed.includes("cap2-fase2")) unlocks.forgeFuse = true;
  if (completed.includes("cap3-fase3")) unlocks.supportSecond = true;
  const secondMapCompleted =
    Boolean(data.secondMapCompleted) || completed.includes("cap2-fase5");
  return {
    stars,
    completed,
    unlocks,
    secondMapCompleted,
    prologueSeen: Boolean(data.prologueSeen),
    amberGranted: Boolean(data.amberGranted),
    legacy: Boolean(data.legacy),
  };
}

/** Suporte: nível 10 E segundo mapa concluído (Humberto 29/12). */
export function supportUnlockReady(
  state: StoryState,
  mainLevel: number
): boolean {
  return (
    state.legacy ||
    state.unlocks.support ||
    (mainLevel >= 10 && state.secondMapCompleted)
  );
}

export interface StoryDialogueLine {
  speaker: string;
  text: string;
  /**
   * Quem a fala menciona sem citar o nome (pronome/contexto).
   * Padrão Humberto 30/12: quem fala ou é mencionado aparece
   * em tela — nome citado no texto entra sozinho pelo
   * storyCharactersInLine, contexto entra por aqui.
   */
  mentions?: string[];
}

/** Personagens que podem aparecer em tela numa fala. */
export const STORY_CHARACTERS = [
  "Aren Voss",
  "Ronan Vale",
  "Mira Sonem",
  "Kael Adller",
  "Edran Veyl",
  "Ignis",
  "Amber",
  "Storm",
  "Tharok",
  "Drakony Fugitivo",
  "Lykara",
  "Varkoth",
  "Mentis",
  "Sylphira",
  "Jeneryn",
  "O Renegado",
] as const;

const STORY_ALIASES: Record<string, string> = {
  Aren: "Aren Voss",
  Ronan: "Ronan Vale",
  Mira: "Mira Sonem",
  Kael: "Kael Adller",
  Edran: "Edran Veyl",
  professor: "Edran Veyl",
  fugitivo: "Drakony Fugitivo",
  renegado: "O Renegado",
  informante: "O Renegado",
};

/**
 * Quem aparece em tela numa fala: quem fala primeiro, depois
 * quem é mencionado (nome no texto ou mentions do contexto).
 */
export function storyCharactersInLine(line: StoryDialogueLine): string[] {
  const found: string[] = [line.speaker];
  const push = (name: string) => {
    if (!found.includes(name)) found.push(name);
  };
  for (const name of line.mentions ?? []) push(name);
  for (const name of STORY_CHARACTERS) {
    const first = name.split(" ")[0];
    if (new RegExp(`\\b${first}\\b`).test(line.text)) push(name);
  }
  for (const [alias, name] of Object.entries(STORY_ALIASES)) {
    if (new RegExp(`\\b${alias}\\b`, "i").test(line.text)) push(name);
  }
  return found;
}

/** Elenco fixo de uma conversa: todos que falam, em ordem. */
export function storyCastOf(lines: StoryDialogueLine[]): string[] {
  const cast: string[] = [];
  for (const line of lines)
    for (const name of storyCharactersInLine(line))
      if (!cast.includes(name)) cast.push(name);
  return cast.slice(0, 4);
}

export type StoryEndKind =
  | "interrupt" // professor interrompe (fase 1)
  | "draw" // empate roteirizado (fase 2)
  | "flee" // inimigo foge (fase 3)
  | "survive" // sobreviva N rounds (fase 4)
  | "win"; // quem ganhar, ganhou (fase 5)

export interface StoryStageDef {
  id: StoryStageId;
  chapter: 1 | 2 | 3 | 4;
  number: number;
  title: string;
  /** Humano do outro lado (null = nexian sem parceiro). */
  humanName: string | null;
  nexianName: string;
  /** Nível do oponente (stats escalam na curva do jogador). */
  opponentLevel: number;
  /** Estágio do nexian inimigo em campo. */
  opponentStage: number;
  endKind: StoryEndKind;
  /** Rounds a sobreviver (endKind survive; padrão 3). */
  surviveRounds?: number;
  /** Sinergia travada neste teto (null = destravada). */
  synergyCap: number | null;
  /** Deck do jogador filtrado (fase 1: só arma + escudo). */
  playerCardTypes: ("weapon" | "shield" | "armor")[] | null;
  /** Inimigo sem parceiro não materializa card nenhum. */
  enemyHasCards: boolean;
  coins: number;
  xp: number;
  materials: Record<string, number>;
  /** Objetivos das estrelas 1, 2 e 3 (texto curto). */
  starObjectives: [string, string, string];
  /** O que a fase abre, para a tela de recompensa. */
  unlockLabel: string | null;
  /** Fundo da batalha da fase (Fase 11). */
  background: string;
  /** Resumo da cena antes da conversa (Humberto 30/12). */
  summaryBefore: string;
  summaryAfter: string;
  dialogueBefore: StoryDialogueLine[];
  dialogueAfter: StoryDialogueLine[];
}

export const STORY_REPEAT_ENERGY = 5;
export const STORY_STAR_BONUS_COINS = 50;
export const STORY_SYNERGY_CAP = 30;

export const STORY_CHAPTER1: StoryStageDef[] = [
  {
    id: "cap1-fase1",
    chapter: 1,
    number: 1,
    title: "Primeiro treino",
    humanName: "Mira Sonem",
    nexianName: "Amber",
    opponentLevel: 1,
    opponentStage: 1,
    endKind: "interrupt",
    synergyCap: STORY_SYNERGY_CAP,
    playerCardTypes: ["weapon", "shield"],
    enemyHasCards: true,
    coins: 100,
    xp: 60,
    materials: { "metal-common": 2 },
    starObjectives: [
      "Completar o treino",
      "Materializar um escudo",
      "Reagir com o escudo",
    ],
    unlockLabel: null,
    background: "/assets/historia/arena-academia.webp",
    summaryBefore: "Primeiro dia na Academia. Edran limita o treino a arma e escudo para Aren e Mira aprenderem a proteger os parceiros antes de tentar vencer.",
    summaryAfter: "Edran encerra antes que o orgulho transforme treino em ferimento. O escudo de Aren segurou; Mira percebeu.",
    dialogueBefore: [
      { speaker: "Edran Veyl", text: "Arma e escudo. Hoje ninguém prova força; prova que sabe proteger o parceiro." },
      { speaker: "Mira Sonem", text: "Ouviu, Aren? Não vou pegar leve só porque é o primeiro dia." },
      { speaker: "Aren Voss", text: "Não pega. Se eu cair no treino, aprendo antes de cair de verdade." },
      { speaker: "Amber", text: "Então fique entre mim e o Ignis. Quero ver essa coragem de perto." },
      { speaker: "Ignis", text: "Ele fica. E eu não pretendo facilitar para nenhum dos dois." },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Chega. O escudo entrou na hora certa e ninguém saiu ferido." },
      { speaker: "Mira Sonem", text: "Nada mal, Aren. Você protegeu o Ignis sem hesitar." },
      { speaker: "Aren Voss", text: "Quase perdi o tempo da reação. Preciso treinar mais." },
      { speaker: "Amber", text: "Reconhecer isso já é começo. Amanhã, tente me acompanhar." },
    ],
  },
  {
    id: "cap1-fase2",
    chapter: 1,
    number: 2,
    title: "Rival à altura",
    humanName: "Kael Adller",
    nexianName: "Storm",
    opponentLevel: 1,
    opponentStage: 1,
    endKind: "draw",
    synergyCap: STORY_SYNERGY_CAP,
    playerCardTypes: null,
    enemyHasCards: true,
    coins: 150,
    xp: 70,
    materials: { "metal-common": 2 },
    starObjectives: [
      "Completar o duelo",
      "Materializar uma armadura",
      "Usar uma reação",
    ],
    unlockLabel: "Decks abertos",
    background: "/assets/historia/arena-academia.webp",
    summaryBefore: "Kael ainda lembra do ritual: Storm o escolheu diante da arena inteira. Agora quer mostrar que Aren não é o único nome comentado na Academia.",
    summaryAfter: "Nenhum dos dois cede. O empate irrita Kael, mas Edran enxerga dois rivais que vão empurrar um ao outro para cima.",
    dialogueBefore: [
      { speaker: "Kael Adller", text: "No ritual, Storm desceu para mim diante de todos. Hoje você vai entender por quê." },
      { speaker: "Aren Voss", text: "Eu estava lá, Kael. Também vi o Ignis escolher alguém sem clã." },
      { speaker: "Storm", text: "Palavras bonitas. Consegue acompanhar quando o céu começar a cair?" },
      { speaker: "Ignis", text: "Tente me atingir primeiro. Depois falamos de céu." },
      { speaker: "Edran Veyl", text: "Deck inteiro, armadura e reação. Sem destruir a arena, por favor." },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Empate. Dois rivais do mesmo tamanho — e nenhum dos dois satisfeito." },
      { speaker: "Kael Adller", text: "Não comemora, Aren. Da próxima vez, um de nós cai." },
      { speaker: "Aren Voss", text: "Então treina. Eu não vou ficar esperando você melhorar sozinho." },
      { speaker: "Storm", text: "Gostei dele, Kael. Pena que o parceiro dele também não recua." },
    ],
  },
  {
    id: "cap1-fase3",
    chapter: 1,
    number: 3,
    title: "Missão de campo",
    humanName: null,
    nexianName: "Drakony Fugitivo",
    opponentLevel: 3,
    opponentStage: 2,
    endKind: "flee",
    synergyCap: STORY_SYNERGY_CAP,
    playerCardTypes: null,
    enemyHasCards: false,
    coins: 200,
    xp: 80,
    materials: { "metal-common": 3 },
    starObjectives: [
      "Fazer o fugitivo recuar",
      "Materializar um card",
      "Terminar com Ignis acima de metade do HP",
    ],
    unlockLabel: "Forja aberta: aprimorar",
    background: "/assets/historia/campo-missao.webp",
    summaryBefore: "Pegadas recentes cercam os muros da Academia. Um Drakony estágio II, sem parceiro humano, observa os cadetes de longe demais para ser coincidência.",
    summaryAfter: "O fugitivo recua, mas para no alto da trilha e olha para Ignis antes de sumir. Não parecia medo; parecia reconhecimento.",
    dialogueBefore: [
      { speaker: "Edran Veyl", text: "Ele não tem parceiro, então não materializa cards. Mas o corpo dele basta para matar um cadete distraído." },
      { speaker: "Aren Voss", text: "A gente afasta ele sem encurralar. Se fugir, seguimos o rastro." },
      { speaker: "Ignis", text: "Ele está olhando para mim, Aren. Não para a Academia." },
      { speaker: "Aren Voss", text: "Então fica perto. Se ele veio por você, vai ter que passar por nós dois." },
    ],
    dialogueAfter: [
      { speaker: "Ignis", text: "Ele fugiu... mas olhou para trás. Como se quisesse confirmar quem eu sou." },
      { speaker: "Aren Voss", text: "Você conhece aquele Drakony?" },
      { speaker: "Ignis", text: "Não. E é isso que me incomoda." },
      { speaker: "Edran Veyl", text: "Guardem a pergunta. Por enquanto, peguem o metal e aprendam a aprimorar na forja." },
    ],
  },
  {
    id: "cap1-fase4",
    chapter: 1,
    number: 4,
    title: "A lição do professor",
    humanName: "Edran Veyl",
    nexianName: "Tharok",
    opponentLevel: 3,
    opponentStage: 3,
    endKind: "survive",
    synergyCap: null,
    playerCardTypes: null,
    enemyHasCards: true,
    coins: 250,
    xp: 90,
    materials: { "fiber-common": 2, "leather-common": 2, "relic-fragment": 1 },
    starObjectives: [
      "Completar a lição",
      "Sobreviver 2 rounds",
      "Sobreviver 3 rounds",
    ],
    unlockLabel: "Sinergia destravada · Relíquias abertas",
    background: "/assets/historia/arena-academia.webp",
    summaryBefore: "Edran coloca Aren diante de Tharok, estágio III, sem prometer vitória. A lição é sobreviver quando a diferença de estágio fecha todas as saídas fáceis.",
    summaryAfter: "Aren aguenta os três rounds. Edran finalmente destrava a sinergia e entrega a primeira relíquia: confiança também se conquista em pé.",
    dialogueBefore: [
      { speaker: "Tharok", text: "Estágio III, garoto. Não confunda ter sido escolhido com estar pronto." },
      { speaker: "Aren Voss", text: "Não confundo. Só não vou baixar a cabeça antes da primeira pancada." },
      { speaker: "Edran Veyl", text: "Sobreviva três rounds. Quero ver o que você faz quando vencer não é opção." },
      { speaker: "Ignis", text: "Então ele aprende comigo. Ninguém encosta no Aren sem passar pelo fogo." },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Você ficou de pé. Agora entende: sinergia cheia abre a evolução temporária." },
      { speaker: "Aren Voss", text: "É o que faltava contra o fugitivo." },
      { speaker: "Tharok", text: "Use com cabeça. Poder emprestado cobra o corpo depois." },
      { speaker: "Ignis", text: "Quando chegar a hora, eu aguento. Confia em mim, Aren." },
    ],
  },
  {
    id: "cap1-fase5",
    chapter: 1,
    number: 5,
    title: "O fugitivo volta",
    humanName: null,
    nexianName: "Drakony Fugitivo",
    opponentLevel: 4,
    opponentStage: 2,
    endKind: "win",
    synergyCap: null,
    playerCardTypes: null,
    enemyHasCards: false,
    coins: 400,
    xp: 120,
    materials: { "relic-fragment": 2, "scroll-weapon-common": 1 },
    starObjectives: [
      "Vencer o fugitivo",
      "Vencer com Ignis acima de metade do HP",
      "Evoluir temporariamente",
    ],
    unlockLabel: "Receita de arma comum",
    background: "/assets/historia/esconderijo-fugitivo.webp",
    summaryBefore: "O rastro termina num esconderijo entre rochas queimadas. O fugitivo voltou mais forte, e desta vez não pretende apenas observar Ignis.",
    summaryAfter: "O fugitivo cai. Na parede do esconderijo, marcas antigas cercam um símbolo que ninguém da Academia reconhece.",
    dialogueBefore: [
      { speaker: "Ignis", text: "Ele voltou. E agora não está só olhando." },
      { speaker: "Aren Voss", text: "Sinergia destravada, relíquia no braço e você comigo. A gente termina isso." },
      { speaker: "Edran Veyl", text: "Cuidado: estágio II encurralado luta pior que estágio II com saída." },
      { speaker: "Aren Voss", text: "Então não damos saída. Ignis, quando eu chamar, evolui." },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Vocês venceram um estágio II sozinhos. A Academia inteira vai ouvir isso." },
      { speaker: "Ignis", text: "E o símbolo na parede? Alguém marcou este lugar antes dele." },
      { speaker: "Aren Voss", text: "Então o fugitivo não era o começo. Era só o mensageiro." },
      { speaker: "Mira Sonem", text: "Seja quem for, agora sabe que vocês dois não recuam." },
    ],
  },
];


/**
 * Capítulo 2 — Prova da Academia (nós 6-10, Humberto 30/12).
 * Sem personagem novo: revanche com Kael abre Construir, duelo
 * inteiro com Mira abre Fundir, campo com uma Lykara existente
 * sem parceiro, prova do professor (sobreviva 4 rounds) e o
 * exame final contra Mira + Amber estágio II. O XP leva o
 * Ignis do nível 3 (fim do capítulo 1) ao 10 no exame final;
 * fechar o capítulo entrega a Amber como suporte e abre a
 * esquadra. Estrelas de desempenho justas, não garantidas.
 */
export const STORY_CHAPTER2: StoryStageDef[] = [
  {
    id: "cap2-fase1",
    chapter: 2,
    number: 6,
    title: "Revanche do rival",
    humanName: "Kael Adller",
    nexianName: "Storm",
    opponentLevel: 2,
    opponentStage: 1,
    endKind: "win",
    synergyCap: null,
    playerCardTypes: null,
    enemyHasCards: true,
    coins: 500,
    xp: 400,
    materials: { "scroll-armor-common": 1, "metal-common": 3 },
    starObjectives: [
      "Vencer Kael e Storm",
      "Vencer com Ignis acima de metade do HP",
      "Usar uma reação",
    ],
    unlockLabel: "Forja: Construir aberto",
    background: "/assets/historia/arena-academia.webp",
    summaryBefore: "O empate com Kael virou conversa nos corredores. Ele pede revanche sem professor para interromper e sem desculpa para o resultado.",
    summaryAfter: "Aren vence. Kael demora a baixar a manopla, mas reconhece: a forja da Academia também pertence a quem chegou sem sobrenome.",
    dialogueBefore: [
      { speaker: "Kael Adller", text: "Empate não me serve, Aren. Hoje um dos dois cai." },
      { speaker: "Storm", text: "Sem Edran para encerrar quando ficar interessante." },
      { speaker: "Aren Voss", text: "Você pediu a revanche. Não reclama quando eu aceitar de verdade." },
      { speaker: "Ignis", text: "Fala menos, Storm. O céu também queima." },
    ],
    dialogueAfter: [
      { speaker: "Kael Adller", text: "Você ganhou. Sem interrupção, sem desculpa... ganhou." },
      { speaker: "Aren Voss", text: "E você me obrigou a lutar melhor. Isso também conta." },
      { speaker: "Ignis", text: "Construir o próprio equipamento agora. Era o que faltava." },
      { speaker: "Kael Adller", text: "Constrói bem, então. Quero perder para uma arma decente na próxima." },
    ],
  },
  {
    id: "cap2-fase2",
    chapter: 2,
    number: 7,
    title: "Duelo inteiro",
    humanName: "Mira Sonem",
    nexianName: "Amber",
    opponentLevel: 3,
    opponentStage: 1,
    endKind: "win",
    synergyCap: null,
    playerCardTypes: null,
    enemyHasCards: true,
    coins: 600,
    xp: 500,
    materials: { "relic-fragment": 2, "fiber-rare": 1 },
    starObjectives: [
      "Vencer Mira e Amber",
      "Usar uma reação",
      "Evoluir temporariamente",
    ],
    unlockLabel: "Forja: Fundir aberto",
    background: "/assets/historia/arena-academia.webp",
    summaryBefore: "Mira não esqueceu o primeiro treino interrompido. Desta vez Amber luta sem segurar a luz, e Aren precisa provar que aprendeu a reagir.",
    summaryAfter: "Mira aceita a derrota com um sorriso raro. Os fragmentos de relíquia nas mãos de Aren apontam o próximo passo: fundir.",
    dialogueBefore: [
      { speaker: "Mira Sonem", text: "No primeiro treino, Edran parou a luta. Hoje ele só assiste." },
      { speaker: "Aren Voss", text: "Então mostra tudo, Mira. Não quero vencer uma versão contida de vocês." },
      { speaker: "Amber", text: "Luz e gelo, Aren. Se piscar, perde o Ignis de vista." },
      { speaker: "Ignis", text: "Pode vir. Eu enxergo no escuro e no brilho." },
    ],
    dialogueAfter: [
      { speaker: "Mira Sonem", text: "Você venceu de verdade. Sem professor, sem sorte." },
      { speaker: "Amber", text: "Guarde os fragmentos. Fundir relíquias exige paciência, não pressa." },
      { speaker: "Aren Voss", text: "Você está me ensinando depois de perder?" },
      { speaker: "Ignis", text: "Ela está. Presta atenção antes que ela mude de ideia." },
    ],
  },
  {
    id: "cap2-fase3",
    chapter: 2,
    number: 8,
    title: "A fera da mata",
    humanName: null,
    nexianName: "Lykara",
    opponentLevel: 7,
    opponentStage: 1,
    endKind: "win",
    synergyCap: null,
    playerCardTypes: null,
    enemyHasCards: false,
    coins: 700,
    xp: 550,
    materials: { "leather-rare": 1, "vigor-crystal": 1 },
    starObjectives: [
      "Vencer a Lykara",
      "Vencer com Ignis acima de metade do HP",
      "Evoluir temporariamente",
    ],
    unlockLabel: null,
    background: "/assets/historia/campo-missao.webp",
    summaryBefore: "Trabalhadores abandonaram a trilha depois de ouvir rosnados entre as árvores. Uma Lykara sem parceiro caça perto demais da estrada da Academia.",
    summaryAfter: "A Lykara recua para a mata. A trilha reabre, mas as marcas nas árvores mostram que ela também fugia de alguma coisa.",
    dialogueBefore: [
      { speaker: "Edran Veyl", text: "Lykara sem parceiro: rápida, territorial e sem cards do lado dela." },
      { speaker: "Aren Voss", text: "A gente expulsa sem matar. Ela não escolheu essa trilha à toa." },
      { speaker: "Ignis", text: "Ela está com medo, Aren. Medo deixa qualquer fera mais perigosa." },
      { speaker: "Aren Voss", text: "Então fica entre ela e a estrada. Eu cuido do resto." },
    ],
    dialogueAfter: [
      { speaker: "Ignis", text: "Ela recuou. Mas olha as marcas: não era só território." },
      { speaker: "Aren Voss", text: "Algo maior passou por aqui e empurrou ela para a trilha." },
      { speaker: "Edran Veyl", text: "Anotado. Amanhã é minha prova; não chegue quebrado." },
      { speaker: "Ignis", text: "Ele chega inteiro. Eu garanto." },
    ],
  },
  {
    id: "cap2-fase4",
    chapter: 2,
    number: 9,
    title: "Prova do professor",
    humanName: "Edran Veyl",
    nexianName: "Tharok",
    opponentLevel: 6,
    opponentStage: 3,
    endKind: "survive",
    surviveRounds: 4,
    synergyCap: null,
    playerCardTypes: null,
    enemyHasCards: true,
    coins: 800,
    xp: 600,
    materials: { "metal-rare": 1, "scroll-shield-rare": 1 },
    starObjectives: [
      "Completar a prova",
      "Sobreviver 3 rounds",
      "Sobreviver 4 rounds",
    ],
    unlockLabel: null,
    background: "/assets/historia/arena-academia.webp",
    summaryBefore: "A prova de Edran não pede vitória, pede permanência: quatro rounds contra Tharok, estágio III, sem fugir da arena nem da própria limitação.",
    summaryAfter: "Aren passa. Tharok reconhece a mudança e Edran marca o exame final contra Mira e Amber já no estágio II.",
    dialogueBefore: [
      { speaker: "Tharok", text: "Quatro rounds contra um estágio III. Sem fugir, sem implorar pausa." },
      { speaker: "Aren Voss", text: "Da última vez foram três. Você está aumentando a lição ou a confiança?" },
      { speaker: "Edran Veyl", text: "Os dois. Se passar, enfrenta Mira no exame final." },
      { speaker: "Ignis", text: "Então passamos. E depois buscamos a Amber para o nosso lado." },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Passou. Amanhã, Mira e Amber sem segurar a mão." },
      { speaker: "Aren Voss", text: "E se eu vencer?" },
      { speaker: "Tharok", text: "A Amber luta ao seu lado como suporte. Se merecer." },
      { speaker: "Ignis", text: "Merecemos. Só falta provar na arena." },
    ],
  },
  {
    id: "cap2-fase5",
    chapter: 2,
    number: 10,
    title: "Exame final",
    humanName: "Mira Sonem",
    nexianName: "Amber",
    opponentLevel: 6,
    opponentStage: 2,
    endKind: "win",
    synergyCap: null,
    playerCardTypes: null,
    enemyHasCards: true,
    coins: 1000,
    xp: 800,
    materials: {
      "scroll-weapon-rare": 1,
      "relic-fragment": 2,
      "elemental-essence": 1,
    },
    starObjectives: [
      "Vencer o exame final",
      "Vencer com Ignis acima de metade do HP",
      "Evoluir temporariamente",
    ],
    unlockLabel: "Suporte aberto · Amber na esquadra",
    background: "/assets/historia/arena-academia.webp",
    summaryBefore: "Exame final. Mira e Amber chegam em estágio II, e a recompensa não é só aprovação: é Amber lutando ao lado de Ignis como suporte.",
    summaryAfter: "A arena aplaude de pé. Amber atravessa o campo e para ao lado de Ignis: a esquadra de Aren finalmente começa.",
    dialogueBefore: [
      { speaker: "Mira Sonem", text: "Exame final, Aren. Amber já está no estágio II e eu não vou facilitar." },
      { speaker: "Aren Voss", text: "Não facilita. Se eu passar, quero saber que foi de verdade." },
      { speaker: "Amber", text: "Vença, e eu luto ao lado do Ignis como suporte." },
      { speaker: "Ignis", text: "Então vem, Amber. Mostra essa luz toda." },
      { speaker: "Edran Veyl", text: "Comecem. E lembrem: exame também é caráter." },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Aprovado. A esquadra de suporte está aberta para você." },
      { speaker: "Amber", text: "Conte comigo, Aren. E você também, Ignis." },
      { speaker: "Aren Voss", text: "Bem-vinda à equipe, Amber." },
      { speaker: "Ignis", text: "Só não tenta me apagar com esse brilho todo." },
    ],
  },
];


/**
 * Capítulo 3 — Rastro do informante (nós 11-15, surpresa
 * 30/12). Elenco existente sem parceiro: Varkoth, Mentis,
 * Sylphira e Jeneryn rondando a Academia a mando de alguém.
 * Drops biológicos entram (fragmento/núcleo/receita), o
 * segundo slot de suporte abre na fase 13 e o duelo de
 * verdade com Edran + Tharok fecha levando o Ignis ao
 * nível 15 — porta da evolução permanente estágio 2.
 */
export const STORY_CHAPTER3: StoryStageDef[] = [
  {
    id: "cap3-fase1",
    chapter: 3,
    number: 11,
    title: "Sombra no esconderijo",
    humanName: null,
    nexianName: "Varkoth",
    opponentLevel: 10,
    opponentStage: 1,
    endKind: "win",
    synergyCap: null,
    playerCardTypes: null,
    enemyHasCards: false,
    coins: 1100,
    xp: 750,
    materials: { "corrupted-fragment": 3, "scroll-biological-weapon-people": 1 },
    starObjectives: [
      "Vencer Varkoth",
      "Vencer com Ignis acima de metade do HP",
      "Usar uma reação",
    ],
    unlockLabel: "Receita biológica de arma",
    background: "/assets/historia/esconderijo-fugitivo.webp",
    summaryBefore: "No esconderijo do fugitivo, um cheiro novo mistura trevas e fogo. Varkoth vigia a Academia, e no chão há fragmentos que não deveriam existir.",
    summaryAfter: "Varkoth foge deixando fragmento biológico para trás. Alguém está transformando partes de nexians em arma — e quer ser notado.",
    dialogueBefore: [
      { speaker: "Ignis", text: "Trevas e fogo... alguém mandou esse Varkoth vigiar a Academia." },
      { speaker: "Aren Voss", text: "Então ele responde depois da luta. Quem mandou você?" },
      { speaker: "Edran Veyl", text: "Cuidado. Nexian sem parceiro encurralado não negocia, morde." },
      { speaker: "Aren Voss", text: "Não vou encurralar. Só vou fechar a saída até ele falar." },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Fragmento biológico no rastro dele. Isso é arma de gente grande." },
      { speaker: "Aren Voss", text: "Alguém está usando nexians como mensageiros e material." },
      { speaker: "Ignis", text: "E ele não estava sozinho. Tem mais cheiro na mata." },
      { speaker: "Edran Veyl", text: "Então seguimos o rastro antes que apaguem o resto." },
    ],
  },
  {
    id: "cap3-fase2",
    chapter: 3,
    number: 12,
    title: "Ferrão na trilha",
    humanName: null,
    nexianName: "Mentis",
    opponentLevel: 11,
    opponentStage: 1,
    endKind: "win",
    synergyCap: null,
    playerCardTypes: null,
    enemyHasCards: false,
    coins: 1200,
    xp: 800,
    materials: { "elemental-core": 3, "fiber-rare": 1 },
    starObjectives: [
      "Vencer Mentis",
      "Evoluir temporariamente",
      "Vencer com Ignis acima de metade do HP",
    ],
    unlockLabel: null,
    background: "/assets/historia/campo-missao.webp",
    summaryBefore: "A trilha amanhece com marcas de ferrão nas árvores. Mentis, um Kheprid de veneno e vento, espera onde a estrada estreita.",
    summaryAfter: "Mentis cai e deixa núcleos elementais. Não é saque comum: é matéria-prima para armas biológicas.",
    dialogueBefore: [
      { speaker: "Edran Veyl", text: "Kheprid na trilha: veneno, vento e ferrão rápido. Não deixe encostar." },
      { speaker: "Ignis", text: "Rápido ele é. Mas eu também sou." },
      { speaker: "Aren Voss", text: "Amber cobre o lado cego. Ignis, não persegue sozinho." },
      { speaker: "Edran Veyl", text: "Boa. Quem manda neles quer vocês separados." },
    ],
    dialogueAfter: [
      { speaker: "Ignis", text: "Núcleo elemental... estão montando armas biológicas." },
      { speaker: "Edran Veyl", text: "E usando nexians sem parceiro como mensageiros." },
      { speaker: "Aren Voss", text: "Mensageiro de quem, Edran?" },
      { speaker: "Ignis", text: "De alguém que conhece a Academia por dentro." },
    ],
  },
  {
    id: "cap3-fase3",
    chapter: 3,
    number: 13,
    title: "Ilusão na arena",
    humanName: null,
    nexianName: "Sylphira",
    opponentLevel: 12,
    opponentStage: 1,
    endKind: "win",
    synergyCap: null,
    playerCardTypes: null,
    enemyHasCards: false,
    coins: 1300,
    xp: 850,
    materials: { "elemental-essence": 2, "relic-fragment": 2 },
    starObjectives: [
      "Vencer Sylphira",
      "Usar uma reação",
      "Evoluir temporariamente",
    ],
    unlockLabel: "Segundo slot de suporte aberto",
    background: "/assets/historia/arena-academia.webp",
    summaryBefore: "Uma Etheren surge dentro da própria arena, entre os alvos de treino. Sylphira não veio lutar por território; veio testar a esquadra de Aren.",
    summaryAfter: "Sylphira desaparece na ilusão, mas Aren lutou com Amber ao lado sem perder o ritmo. Edran libera o segundo slot de suporte.",
    dialogueBefore: [
      { speaker: "Mira Sonem", text: "Uma Etheren dentro da arena, Aren. Ilusão é o truque dela." },
      { speaker: "Aren Voss", text: "Amber, fica no meu lado esquerdo. Ignis, não ataca o primeiro vulto." },
      { speaker: "Amber", text: "Eu seguro um lado. Você precisa aprender a confiar em dois suportes." },
      { speaker: "Ignis", text: "Confio. Só não gosto de lutar contra sombra." },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Você lutou com a Amber ao lado e venceu. Segundo slot liberado." },
      { speaker: "Mira Sonem", text: "Agora sua esquadra é de verdade." },
      { speaker: "Aren Voss", text: "Então quem mandou a Sylphira já sabe disso também." },
      { speaker: "Amber", text: "Que saiba. Não estamos mais sozinhos." },
    ],
  },
  {
    id: "cap3-fase4",
    chapter: 3,
    number: 14,
    title: "Muralha viva",
    humanName: null,
    nexianName: "Jeneryn",
    opponentLevel: 13,
    opponentStage: 1,
    endKind: "win",
    synergyCap: null,
    playerCardTypes: null,
    enemyHasCards: false,
    coins: 1400,
    xp: 900,
    materials: { "metal-rare": 2, "vigor-crystal": 1 },
    starObjectives: [
      "Vencer Jeneryn",
      "Vencer com Ignis acima de metade do HP",
      "Evoluir temporariamente",
    ],
    unlockLabel: null,
    background: "/assets/historia/campo-missao.webp",
    summaryBefore: "Jeneryn bloqueia a estrada como uma muralha viva. Terra pura, defesa absurda e o mesmo cheiro de fragmento biológico no rastro.",
    summaryAfter: "A muralha quebra, mas o rastro esfria. Ignis sente o corpo mudar: nível quinze não é só número, é porta.",
    dialogueBefore: [
      { speaker: "Ignis", text: "Terra pura, defesa de muralha. Isso vai demorar." },
      { speaker: "Aren Voss", text: "Então quebramos com calma. Sem gastar tudo no primeiro golpe." },
      { speaker: "Edran Veyl", text: "Quem manda neles está comprando tempo com o corpo dos outros." },
      { speaker: "Ignis", text: "Tempo para quê? É isso que eu quero saber." },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "O rastro esfriou. Quem manda neles sabe se esconder." },
      { speaker: "Ignis", text: "Mas eu sinto... estou perto de mudar de verdade." },
      { speaker: "Aren Voss", text: "Evolução permanente?" },
      { speaker: "Edran Veyl", text: "Antes, um duelo de verdade. Contra mim e o Tharok." },
    ],
  },
  {
    id: "cap3-fase5",
    chapter: 3,
    number: 15,
    title: "Duelo de verdade",
    humanName: "Edran Veyl",
    nexianName: "Tharok",
    opponentLevel: 4,
    opponentStage: 3,
    endKind: "win",
    synergyCap: null,
    playerCardTypes: null,
    enemyHasCards: true,
    coins: 1800,
    xp: 1000,
    materials: { "drakony-scale": 10, "elemental-essence": 5 },
    starObjectives: [
      "Vencer Edran e Tharok",
      "Vencer com Ignis acima de metade do HP",
      "Evoluir temporariamente",
    ],
    unlockLabel: "Ignis nível 15: evolução permanente",
    background: "/assets/historia/arena-academia.webp",
    summaryBefore: "Sem sobreviver, sem interrupção: Aren precisa vencer Edran e Tharok, estágio III, para provar que Ignis está pronto para evoluir de verdade.",
    summaryAfter: "Tharok baixa a cabeça em respeito. Ignis sente as escamas pedirem outra forma: o estágio II espera na tela de evolução.",
    dialogueBefore: [
      { speaker: "Tharok", text: "Sem sobreviver desta vez, garoto. Vença um estágio III." },
      { speaker: "Aren Voss", text: "Você me ensinou a ficar de pé. Agora vou mostrar que aprendi a avançar." },
      { speaker: "Edran Veyl", text: "Se vencer, o Ignis está pronto para evoluir de verdade." },
      { speaker: "Ignis", text: "Então não segura a mão, Tharok. Eu também não vou segurar." },
    ],
    dialogueAfter: [
      { speaker: "Tharok", text: "Você venceu. O estágio II espera o Ignis na tela de evolução." },
      { speaker: "Ignis", text: "Aren... eu sinto o corpo pedindo a mudança." },
      { speaker: "Aren Voss", text: "Então mudamos juntos. Como sempre." },
      { speaker: "Edran Veyl", text: "E depois voltamos ao rastro. Quem usa nexians não parou." },
    ],
  },
];


/**
 * Capítulo 4 — O renegado (nós 16-20, Fase 12). Conceito A
 * aprovado no contexto: humano ex-alquimista, informante dos
 * dois lados e ligado às armas biológicas. Ele não luta de
 * cara: testa Aren com mercenários nexianos contratados e só
 * aparece no nó final, onde foge depois de propor um acordo.
 * Nome próprio e arte ficam para criar com Humberto; em tela
 * ele é "O Renegado", silhueta honesta sem arte de outro.
 * A criação biológica NÃO é antecipada aqui: continua no
 * nível 30 até Humberto decidir; o capítulo entrega receita
 * e materiais, não o sistema.
 */
export const STORY_CHAPTER4: StoryStageDef[] = [
  {
    id: "cap4-fase1", chapter: 4, number: 16, title: "Sombra paga",
    humanName: "O Renegado", nexianName: "Varkoth",
    opponentLevel: 14, opponentStage: 1, endKind: "win",
    synergyCap: null, playerCardTypes: null, enemyHasCards: true,
    coins: 2000, xp: 1100,
    materials: { "corrupted-fragment": 3, "relic-fragment": 2 },
    starObjectives: ["Vencer Varkoth", "Vencer com Ignis acima de metade do HP", "Usar uma reação"],
    unlockLabel: null, background: "/assets/historia/esconderijo-fugitivo.webp",
    summaryBefore: "Varkoth voltou ao esconderijo, mas agora um humano materializa cards para ele. Não há sinergia ali; há contrato, preço e um informante testando Aren.",
    summaryAfter: "O homem se apresenta como o informante procurado. Não foge: sorri, como quem já vendeu a próxima informação antes de entregá-la.",
    dialogueBefore: [
      { speaker: "Ignis", text: "O Varkoth voltou — e agora tem um humano materializando cards para ele." },
      { speaker: "O Renegado", text: "Não é parceiro, garoto. É contrato. Mostre se vale o preço." },
      { speaker: "Aren Voss", text: "Você usa nexian como ferramenta e ainda quer cobrar?" },
      { speaker: "O Renegado", text: "Ferramenta não escolhe. Eu escolhi sair da Academia; ele escolheu o pagamento." },
    ],
    dialogueAfter: [
      { speaker: "O Renegado", text: "Interessante. O informante que vocês procuram... sou eu." },
      { speaker: "Aren Voss", text: "Então para de fugir e fala quem mandou os nexians." },
      { speaker: "Ignis", text: "Ele não vai falar de graça, Aren. Dá para sentir o preço no ar." },
      { speaker: "O Renegado", text: "Seu parceiro entende de mercado melhor que você, garoto." },
    ],
  },
  {
    id: "cap4-fase2", chapter: 4, number: 17, title: "Ferrão contratado",
    humanName: "O Renegado", nexianName: "Mentis",
    opponentLevel: 15, opponentStage: 1, endKind: "win",
    synergyCap: null, playerCardTypes: null, enemyHasCards: true,
    coins: 2200, xp: 1200,
    materials: { "elemental-core": 3, "fiber-rare": 2 },
    starObjectives: ["Vencer Mentis", "Evoluir temporariamente", "Vencer com Ignis acima de metade do HP"],
    unlockLabel: null, background: "/assets/historia/campo-missao.webp",
    summaryBefore: "O renegado chama Mentis como quem chama um funcionário atrasado. Cada teste aumenta o preço da informação e a raiva de Aren.",
    summaryAfter: "Ele admite que deixou a receita biológica cair no esconderijo. Não foi descuido; foi isca para ver quem a Academia mandaria.",
    dialogueBefore: [
      { speaker: "O Renegado", text: "Um teste só não paga informação. Mentis, ferrão nele." },
      { speaker: "Aren Voss", text: "Você fala de nexian como se fosse peça de tabuleiro." },
      { speaker: "Ignis", text: "Ele está medindo a gente, Aren. Não entra no jogo dele." },
      { speaker: "O Renegado", text: "Todo mundo está num jogo, Ignis. Alguns só não sabem o preço." },
    ],
    dialogueAfter: [
      { speaker: "O Renegado", text: "A receita biológica que caiu no esconderijo? Fui eu que deixei cair." },
      { speaker: "Edran Veyl", text: "Arma biológica não é brinquedo, renegado. Você sabe o risco." },
      { speaker: "Aren Voss", text: "Você plantou aquilo para nos atrair?" },
      { speaker: "O Renegado", text: "Plantei para ver se a Academia mandava alguém que presta. Mandou você." },
    ],
  },
  {
    id: "cap4-fase3", chapter: 4, number: 18, title: "Ilusão comprada",
    humanName: "O Renegado", nexianName: "Sylphira",
    opponentLevel: 16, opponentStage: 1, endKind: "win",
    synergyCap: null, playerCardTypes: null, enemyHasCards: true,
    coins: 2400, xp: 1300,
    materials: { "elemental-essence": 3, "relic-fragment": 2 },
    starObjectives: ["Vencer Sylphira", "Usar uma reação", "Evoluir temporariamente"],
    unlockLabel: null, background: "/assets/historia/arena-academia.webp",
    summaryBefore: "Sylphira reaparece dentro da arena, mas agora com cards materializados pelo renegado. A ilusão ganhou equipamento e intenção.",
    summaryAfter: "Amber desconfia do acordo antes de Aren. O renegado vende para os dois lados, mas pela primeira vez parece escolher um.",
    dialogueBefore: [
      { speaker: "Mira Sonem", text: "Ele trouxe a Sylphira para dentro da arena de novo, Aren." },
      { speaker: "O Renegado", text: "Ilusão separa quem enxerga de quem só bate forte." },
      { speaker: "Aren Voss", text: "Amber, marca o vulto verdadeiro. Ignis, espera meu sinal." },
      { speaker: "Amber", text: "Espero. Mas não confia nele ainda, Aren." },
    ],
    dialogueAfter: [
      { speaker: "Amber", text: "Ele vende para os dois lados. Não confia nele ainda." },
      { speaker: "O Renegado", text: "Confiança é cara. Informação, nem tanto." },
      { speaker: "Mira Sonem", text: "Então entrega uma informação de verdade, sem teste." },
      { speaker: "Aren Voss", text: "Amanhã. No esconderijo. Sem mercenário entre a gente." },
    ],
  },
  {
    id: "cap4-fase4", chapter: 4, number: 19, title: "Muralha alugada",
    humanName: "O Renegado", nexianName: "Jeneryn",
    opponentLevel: 17, opponentStage: 1, endKind: "win",
    synergyCap: null, playerCardTypes: null, enemyHasCards: true,
    coins: 2600, xp: 1400,
    materials: { "metal-rare": 2, "vigor-crystal": 1, "corrupted-fragment": 2 },
    starObjectives: ["Vencer Jeneryn", "Vencer com Ignis acima de metade do HP", "Evoluir temporariamente"],
    unlockLabel: null, background: "/assets/historia/campo-missao.webp",
    summaryBefore: "Jeneryn volta com cards e a estrada vira muralha outra vez. O renegado chama de último teste; Edran chama de armadilha com hora marcada.",
    summaryAfter: "A muralha quebra. O renegado marca o encontro no esconderijo e desaparece antes que Edran decida prendê-lo.",
    dialogueBefore: [
      { speaker: "Ignis", text: "Jeneryn de novo, agora com cards. A muralha ficou pior." },
      { speaker: "O Renegado", text: "Último teste, garoto. Quebra a muralha e a gente conversa." },
      { speaker: "Aren Voss", text: "Você sempre conversa depois de mandar alguém lutar por você." },
      { speaker: "Edran Veyl", text: "E sempre some antes de responder. Desta vez, não." },
    ],
    dialogueAfter: [
      { speaker: "O Renegado", text: "Você passou. Amanhã, no esconderijo, eu apareço de verdade." },
      { speaker: "Edran Veyl", text: "Vamos juntos, Aren. Renegado encurralado morde." },
      { speaker: "Aren Voss", text: "Se ele quisesse morder, já tinha mordido." },
      { speaker: "O Renegado", text: "Escuta o garoto, professor. Ele está aprendendo." },
    ],
  },
  {
    id: "cap4-fase5", chapter: 4, number: 20, title: "O acordo do renegado",
    humanName: "O Renegado", nexianName: "Varkoth",
    opponentLevel: 17, opponentStage: 2, endKind: "flee",
    synergyCap: null, playerCardTypes: null, enemyHasCards: true,
    coins: 3200, xp: 1600,
    materials: { "scroll-biological-armor-people": 1, "corrupted-fragment": 3, "elemental-core": 3 },
    starObjectives: ["Fazer o renegado recuar", "Vencer com Ignis acima de metade do HP", "Evoluir temporariamente"],
    unlockLabel: "Receita biológica de armadura",
    background: "/assets/historia/esconderijo-fugitivo.webp",
    summaryBefore: "No esconderijo, o renegado espera sem esconder o rosto. Varkoth já está em estágio II, e a receita biológica de armadura pesa entre os dois lados.",
    summaryAfter: "Ele recua e deixa a receita, mas não o nome que Aren procura. O rastro continua aberto — e agora aponta para dentro da Academia.",
    dialogueBefore: [
      { speaker: "O Renegado", text: "Eu larguei a Academia, Aren. Mas não larguei o que aprendi nela." },
      { speaker: "Aren Voss", text: "Então prova: quem está montando as armas biológicas?" },
      { speaker: "Ignis", text: "Cuidado. O Varkoth dele já está em estágio II." },
      { speaker: "O Renegado", text: "Nome tem preço maior que receita, garoto. Primeiro mostra que aguenta o peso." },
      { speaker: "Aren Voss", text: "Aguento. E depois você fala." },
    ],
    dialogueAfter: [
      { speaker: "O Renegado", text: "Acordo: eu sumo, vocês ficam com a receita. O nome vem depois." },
      { speaker: "Ignis", text: "Ele fugiu de novo... mas deixou o rastro aberto." },
      { speaker: "Aren Voss", text: "Rastro para onde, Ignis?" },
      { speaker: "Edran Veyl", text: "Para dentro da Academia. E isso muda tudo." },
    ],
  },
];

/** Todos os nós do mapa inicial, capítulos 1 a 4. */
export const STORY_STAGES: StoryStageDef[] = [
  ...STORY_CHAPTER1,
  ...STORY_CHAPTER2,
  ...STORY_CHAPTER3,
  ...STORY_CHAPTER4,
];

export function storyStageById(id: StoryStageId): StoryStageDef {
  return STORY_STAGES.find((stage) => stage.id === id) ?? STORY_STAGES[0];
}

/** Fase liberada: a primeira sempre; as outras, com a anterior feita. */
export function storyStageUnlocked(
  state: StoryState,
  stage: StoryStageDef
): boolean {
  if (stage.number === 1) return true;
  const previous = STORY_STAGES[stage.number - 2];
  return state.completed.includes(previous.id);
}

export function storyEnergyCost(
  state: StoryState,
  stage: StoryStageDef
): number {
  return state.completed.includes(stage.id) ? STORY_REPEAT_ENERGY : 0;
}

// ── Elenco da história (sem arte ainda: placeholder honesto) ──

function stats(
  hp: number,
  physicalAtk: number,
  elementalAtk: number,
  def: number,
  vel: number,
  critical: number,
  resistance: number,
  accuracy = 100
): Stats {
  return {
    hp,
    hpMax: hp,
    physicalAtk,
    elementalAtk,
    def,
    vel,
    critical,
    resistance,
    accuracy,
  };
}

const physical = (name: string): Skill => ({
  id: "physical",
  name,
  animation: "physical",
  damage: 14,
  element: "physical",
  grade: 0,
  category: "physical",
  turnCooldown: 0,
  effect: {
    name,
    chance: 0,
    statsChanges: [],
    duration: 0,
    target: "self",
    description: "Golpe físico do corpo, sem elemento.",
  },
});

type SlotSpec = [
  element: NexianElement,
  category: EquippedSkill["category"],
  stat?: EquippedSkill["stat"],
];

/**
 * Kit da história: elemento principal nos dois primeiros slots;
 * o secundário só nos slots tardios, que liberam com o estágio
 * (igual ao Ignis — Humberto, 29/12).
 */
function storyKit(
  slots: [SlotSpec, SlotSpec, SlotSpec, SlotSpec]
): SkillKitState {
  const rarity = ["common", "common", "rare", "legendary"] as const;
  return {
    slots: slots.map(([element, category, stat], i) => ({
      element,
      category,
      stat,
      rarity: rarity[i],
      grade: (i + 1) as EquippedSkill["grade"],
    })),
  };
}

function storyNexian(
  name: string,
  people: People,
  element: NexianElement,
  secondaryElement: NexianElement | undefined,
  base: Stats,
  stage: number,
  slots: [SlotSpec, SlotSpec, SlotSpec, SlotSpec]
): NexianProps {
  const skillKit = storyKit(slots);
  return {
    name,
    people,
    element,
    secondaryElement,
    stats: base,
    skills: [
      physical("Ataque de garras"),
      ...skillKit.slots.map((slot, i) => resolveEquippedSkill(people, slot, i)),
    ],
    skillKit,
    // Evolução temporária genérica (sinergia 100), mesma curva
    // dos nexians sem linha de estágios própria ainda.
    evolutionRequirements: [2, 3, 4].map((nextStage) => ({
      stage: nextStage,
      level: nextStage === 2 ? 20 : nextStage === 3 ? 50 : 80,
      synergy: 100,
      drop: "Escama de Drakony",
      newStats: {
        ...base,
        hp: base.hpMax + (nextStage - 1) * 35,
        hpMax: base.hpMax + (nextStage - 1) * 35,
        physicalAtk: base.physicalAtk + (nextStage - 1) * 5,
        elementalAtk: base.elementalAtk + (nextStage - 1) * 5,
        def: base.def + (nextStage - 1) * 3,
        vel: base.vel + (nextStage - 1),
      },
    })),
    activeEffects: [],
    stage,
    level: 0,
    synergy: 0,
    exp: 0,
  };
}

/** Amber Vanrar — Luz + Gelo (manuscrito: escamas cristalinas). */
export function amberTemplate(): NexianProps {
  return storyNexian(
    "Amber",
    "drakony",
    "light",
    "ice",
    // Mira é mais forte que Kael: Amber acima do Storm da casa.
    stats(150, 18, 20, 18, 25, 10, 8),
    1,
    [
      ["light", "projection"],
      ["light", "coating"],
      ["ice", "field"],
      ["light", "projection"],
    ]
  );
}

/** Tharok — Terra + Floresta, estágio III (Edran Veyl). */
export function tharokTemplate(): NexianProps {
  return storyNexian(
    "Tharok",
    "drakony",
    "earth",
    "forest",
    // Estágio III de verdade nos stats, mas o professor segura
    // a mão no treino: ataque contido para a lição ser
    // sobrevivível por 3 rounds.
    stats(205, 20, 19, 25, 23, 8, 8),
    3,
    [
      ["earth", "construction"],
      ["earth", "coating"],
      ["forest", "field"],
      ["earth", "projection"],
    ]
  );
}

/** O mesmo drakony fugitivo das fases 3 e 5, estágio II. */
export function fugitiveTemplate(): NexianProps {
  return storyNexian(
    "Drakony Fugitivo",
    "drakony",
    "earth",
    "darkness",
    stats(146, 22, 20, 15, 24, 10, 5),
    2,
    [
      ["earth", "propulsion"],
      ["earth", "coating"],
      ["darkness", "projection"],
      ["earth", "field"],
    ]
  );
}

function opponentTemplate(stage: StoryStageDef): NexianProps {
  switch (stage.nexianName) {
    case "Amber":
      return amberTemplate();
    case "Tharok":
      return tharokTemplate();
    case "Drakony Fugitivo":
      return fugitiveTemplate();
    default: {
      const found = Nexians.find((n) => n.name === stage.nexianName);
      if (!found) throw new Error(`Nexian da história não existe: ${stage.nexianName}`);
      return found;
    }
  }
}

/**
 * Oponente da fase como PlayerProps de batalha. Sem parceiro
 * humano: sem cards, sem pontos de humano, sem suporte — só o
 * nexian. Com parceiro: deck da faixa de nível (fase 1 filtrado
 * para arma + escudo, igual ao jogador).
 */
export function storyOpponent(stage: StoryStageDef): PlayerProps {
  const scaled = scaleNexianToLevel(
    opponentTemplate(stage),
    stage.opponentLevel
  );
  const nexian: NexianProps = {
    ...scaled,
    stage: stage.opponentStage,
    // O estágio da história manda nos stats base do template;
    // a escala de nível já entrou por cima.
    stats: { ...scaled.stats, hp: scaled.stats.hpMax },
  };
  let deck: NexianCard[] = [];
  if (stage.enemyHasCards) {
    deck = opponentDeckForLevel(stage.opponentLevel);
    if (stage.playerCardTypes)
      deck = deck.filter((card) =>
        stage.playerCardTypes!.includes(card.cardType)
      );
  }
  return {
    id: `story-${stage.id}`,
    name: stage.humanName ?? stage.nexianName,
    nexianSquad: [new Nexian(nexian)],
    nexiansAcquired: [nexian],
    cardsAcquired: deck,
    deckBattle: deck,
    bag: [],
    mana: 1,
    battleWins: 0,
    humanStats: stage.humanName
      ? balancedHumanStatPoints(stage.opponentLevel)
      : undefined,
    supportSquad: [null, null],
  };
}

/** Deck do jogador na fase (fase 1: só arma + escudo). */
export function storyPlayerDeck(
  stage: StoryStageDef,
  deck: NexianCard[]
): NexianCard[] {
  if (!stage.playerCardTypes) return deck;
  const filtered = deck.filter((card) =>
    stage.playerCardTypes!.includes(card.cardType)
  );
  // Deck sem arma/escudo não pode travar o tutorial: completa
  // com o básico do catálogo.
  if (!filtered.some((c) => c.cardType === "shield"))
    filtered.push(cardByName("Escudo de Ferro")!);
  if (!filtered.some((c) => c.cardType === "weapon"))
    filtered.push(cardByName("Espada Curta")!);
  return filtered.filter(Boolean);
}

// ── Fim roteirizado e estrelas ────────────────────────────────

export interface StoryBattleSnapshot {
  round: number;
  playerHpPercent: number;
  enemyHpPercent: number;
  playerDown: boolean;
  enemyDown: boolean;
}

export type StoryOutcome =
  | "completed"
  | "defeat"
  | null;

/**
 * Quando a fase termina pelo roteiro (null = continua).
 * Fase 1 interrompe antes de alguém cair; fase 2 empata;
 * fase 3 o fugitivo foge aos 35% ou após 4 rounds; fase 4 o
 * professor para aos 3 rounds (ou antes de Ignis cair);
 * fase 5 é vitória/derrota de verdade.
 */
export function storyOutcome(
  stage: StoryStageDef,
  snap: StoryBattleSnapshot
): StoryOutcome {
  // Nas fases roteirizadas o professor para antes da queda
  // virar derrota; só fuga (3) e chefe (5) derrubam de verdade.
  if (snap.playerDown)
    return stage.endKind === "flee" || stage.endKind === "win"
      ? "defeat"
      : "completed";
  switch (stage.endKind) {
    case "interrupt":
      return snap.playerHpPercent <= 35 || snap.enemyHpPercent <= 35
        ? "completed"
        : null;
    case "draw":
      return snap.playerHpPercent <= 30 ||
        snap.enemyHpPercent <= 30 ||
        snap.round >= 6
        ? "completed"
        : null;
    case "flee":
      return snap.enemyDown ||
        snap.enemyHpPercent <= 35 ||
        snap.round > 4
        ? "completed"
        : null;
    case "survive":
      return snap.round > (stage.surviveRounds ?? 3) ||
        snap.playerHpPercent <= 20
        ? "completed"
        : null;
    case "win":
      return snap.enemyDown ? "completed" : null;
  }
}

export interface StoryFlags {
  shieldMaterialized: boolean;
  shieldReaction: boolean;
  armorMaterialized: boolean;
  anyReaction: boolean;
  anyCardMaterialized: boolean;
  evolved: boolean;
}

export const emptyStoryFlags = (): StoryFlags => ({
  shieldMaterialized: false,
  shieldReaction: false,
  armorMaterialized: false,
  anyReaction: false,
  anyCardMaterialized: false,
  evolved: false,
});

/** Estrelas ao vivo (e finais): objetivos de aprendizado até a 4. */
export function storyStars(
  stage: StoryStageDef,
  snap: StoryBattleSnapshot,
  flags: StoryFlags,
  completed: boolean
): [boolean, boolean, boolean] {
  switch (stage.number) {
    case 1:
      return [completed, flags.shieldMaterialized, flags.shieldReaction];
    case 2:
      return [completed, flags.armorMaterialized, flags.anyReaction];
    case 3:
      return [
        completed,
        flags.anyCardMaterialized,
        completed && snap.playerHpPercent > 50,
      ];
    case 4:
      return [completed, snap.round >= 2, snap.round > 3 || (completed && snap.round >= 3)];
    case 6:
      return [
        completed,
        completed && snap.playerHpPercent > 50,
        flags.anyReaction,
      ];
    case 7:
      return [completed, flags.anyReaction, flags.evolved];
    case 11:
      return [
        completed,
        completed && snap.playerHpPercent > 50,
        flags.anyReaction,
      ];
    case 13:
      return [completed, flags.anyReaction, flags.evolved];
    case 12:
      return [completed, flags.evolved, completed && snap.playerHpPercent > 50];
    case 9:
      return [
        completed,
        snap.round >= 3,
        snap.round > 4 || (completed && snap.round >= 4),
      ];
    default:
      return [
        completed,
        completed && snap.playerHpPercent > 50,
        flags.evolved,
      ];
  }
}

export interface StoryReward {
  coins: number;
  xp: number;
  materials: Record<string, number>;
  /** Estrelas novas nesta conclusão (bônus já incluso nas moedas). */
  newStars: number;
  firstCompletion: boolean;
}

/**
 * Recompensa da conclusão: primeira vez cheia; repetir paga
 * metade das moedas e 1 material, sem XP; estrela nova paga
 * +50 uma vez, mesmo repetindo.
 */
export function storyReward(
  stage: StoryStageDef,
  previousStars: number,
  earnedStars: number,
  firstCompletion: boolean
): StoryReward {
  const newStars = Math.max(0, earnedStars - previousStars);
  const materials: Record<string, number> = {};
  for (const [id, quantity] of Object.entries(stage.materials)) {
    materials[id] = firstCompletion ? quantity : Math.min(1, quantity);
  }
  return {
    coins:
      (firstCompletion ? stage.coins : Math.floor(stage.coins / 2)) +
      newStars * STORY_STAR_BONUS_COINS,
    xp: firstCompletion ? stage.xp : 0,
    materials,
    newStars,
    firstCompletion,
  };
}

/**
 * Prólogo (Fase 11, Humberto 29/12): 5 telas puláveis --
 * Ronan salva Aren, o ritual falha, o treino, a missão e
 * Aren e Ignis se escolhem. Condensa os capítulos 1-5.
 */
export interface PrologueScreen {
  title: string;
  /** Narração curta da cena. */
  text: string;
  background: string;
  /** Quem está em tela na cena (com nome). */
  characters: string[];
  /** Falas da cena — quem fala aparece em destaque. */
  dialogue: StoryDialogueLine[];
  /** Ápice do prólogo: Ignis surge descendo para a cena. */
  ignisArrival?: boolean;
}

/**
 * Prólogo cânone (Humberto 30/12): Ronan salva Aren num
 * canteiro de obras com alquimia e Aren vira discípulo dele;
 * os dois treinam para a sinergia com um Drakony, Ronan não
 * é escolhido no ritual, entra para o exército humano e
 * treina Aren quando dá; Aren chega à idade do ritual, é
 * abençoado com a sinergia e Ignis o escolhe; dentro da
 * Academia, o professor Edran e Tharok recebem os dois.
 */
export const STORY_PROLOGUE: PrologueScreen[] = [
  {
    title: "O canteiro de obras",
    text: "Ronan tinha quinze anos e treinava alquimia todos os dias. Quando a estrutura do canteiro cedeu, ele não esperou ajuda: deformou vigas, criou escoras e se jogou sobre Aren, um garoto de catorze anos preso entre as ferragens. A plataforma caiu. Os dois sobreviveram.",
    background: "/assets/historia/canteiro-obras.webp",
    characters: ["Ronan Vale", "Aren Voss"],
    dialogue: [
      { speaker: "Aren Voss", text: "Você... me salvou? Podia ter morrido." },
      { speaker: "Ronan Vale", text: "Mas não morri. Consegue mexer a perna, Aren?" },
      { speaker: "Aren Voss", text: "Você sustentou a plataforma inteira com alquimia. Quero aprender a fazer isso." },
      { speaker: "Ronan Vale", text: "Então vai precisar treinar bastante. Eu treino todo dia e ainda improvisei." },
      { speaker: "Aren Voss", text: "Então me ensina. Não vou ficar parado enquanto outros precisam de ajuda." },
    ],
  },
  {
    title: "Herdeiro de um sonho",
    text: "Aren virou discípulo de Ronan. No caminho para o ritual da sinergia, Ronan carregava mais que a manopla construída pelas próprias mãos: carregava o fracasso do pai, que também tentara ser escolhido e voltara sem parceiro.",
    background: "/assets/historia/mapa-academia.webp",
    characters: ["Ronan Vale", "Aren Voss"],
    dialogue: [
      { speaker: "Aren Voss", text: "Está nervoso, mestre?" },
      { speaker: "Ronan Vale", text: "Já falei mil vezes para não me chamar assim." },
      { speaker: "Aren Voss", text: "Certo, mestre. Hoje você entra para a Academia." },
      { speaker: "Ronan Vale", text: "Meu pai veio aqui aos dezesseis e não conseguiu. Disse que sinergia era privilégio dos grandes clãs." },
      { speaker: "Aren Voss", text: "E você treinou demais para acreditar nisso agora." },
    ],
  },
  {
    title: "A pedra em silêncio",
    text: "Ronan tocou a Pedra da Sinergia diante de milhares de pessoas. Nenhum Drakony desceu. A pedra nem sequer respondeu, e o sonho de entrar para a Academia das Escamas Eternas pareceu acabar ali.",
    background: "/assets/historia/arena-academia.webp",
    characters: ["Ronan Vale", "Aren Voss"],
    dialogue: [
      { speaker: "Aren Voss", text: "Eu sinto muito, Ronan." },
      { speaker: "Ronan Vale", text: "Pelo quê? Você não fez nada. A pedra nem respondeu." },
      { speaker: "Aren Voss", text: "Eu vi você no canteiro. Não precisei de manopla para saber que você era um herói." },
      { speaker: "Ronan Vale", text: "Isso não muda o que aconteceu hoje, Aren." },
      { speaker: "Aren Voss", text: "Não muda. Mas eu ainda quero que você me ensine até chegar a minha vez." },
    ],
  },
  {
    title: "Caminhos sem sinergia",
    text: "Sem parceiro, Ronan procurou outro caminho: pesquisa, formação militar e o exército humano. Nas folgas, voltava para treinar Aren. Cada retorno era mais curto; cada promessa, mais pesada.",
    background: "/assets/historia/campo-missao.webp",
    characters: ["Ronan Vale", "Aren Voss"],
    dialogue: [
      { speaker: "Aren Voss", text: "Você vai voltar para o meu ritual, não vai?" },
      { speaker: "Ronan Vale", text: "Quando der, treino você. E no seu dia, estarei lá." },
      { speaker: "Aren Voss", text: "Promete? Sem missão, sem atraso, sem desculpa." },
      { speaker: "Ronan Vale", text: "Prometo. Agora levanta essa guarda, Voss. Drakony nenhum escolhe preguiçoso." },
      { speaker: "Aren Voss", text: "Então treina comigo até eu merecer ser escolhido." },
    ],
  },
  {
    title: "Ignis escolhe",
    text: "Aos dezesseis anos, Aren ajoelhou diante da Pedra da Sinergia lembrando de Ronan: das correções, das críticas e da promessa. A pedra tremeu. Rachaduras de magma riscaram a rocha, o calor tomou o anfiteatro e um rugido atravessou o céu.",
    background: "/assets/historia/arena-academia.webp",
    characters: ["Aren Voss", "Ignis"],
    ignisArrival: true,
    dialogue: [
      { speaker: "Ignis", text: "Você encara o fogo sem recuar. Mas entende o preço que ele cobra?" },
      { speaker: "Aren Voss", text: "Não sei se entendo. Só sei que não quero ficar parado enquanto outros precisam de ajuda." },
      { speaker: "Ignis", text: "Sou Ignis. E eu escolho você, Aren Voss." },
      { speaker: "Aren Voss", text: "Então lutamos juntos. Como parceiros." },
      { speaker: "Ignis", text: "Não confunda parceria com obediência, humano. Não tolerarei fraqueza diante do perigo." },
    ],
  },
  {
    title: "Dentro da Academia",
    text: "Aren entrou para a Academia das Escamas Eternas com Ignis ao lado, mas Ronan não estava nas arquibancadas. A manopla rubra ainda queimava no braço quando Edran e Tharok receberam os dois.",
    background: "/assets/historia/arena-academia.webp",
    characters: ["Edran Veyl", "Tharok", "Aren Voss", "Ignis"],
    dialogue: [
      { speaker: "Edran Veyl", text: "Aren, Ignis: aqui dentro, sinergia sem treino não vale nada." },
      { speaker: "Aren Voss", text: "Ronan devia estar aqui. Ele prometeu assistir ao ritual." },
      { speaker: "Tharok", text: "Então treine como quem quer dar a ele uma boa notícia." },
      { speaker: "Ignis", text: "Ele vai ouvir falar de nós. Nem que seja pelo rugido." },
      { speaker: "Aren Voss", text: "Então começamos agora. Por ele também." },
    ],
  },
];
