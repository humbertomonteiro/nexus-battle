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
    dialogueBefore: [
      { speaker: "Edran Veyl", text: "Primeiro treino: só arma e escudo. Quero ver defesa, não força." },
      { speaker: "Mira Sonem", text: "Não vou pegar leve, Aren. Amber também não." },
      { speaker: "Amber", text: "Mostre que consegue proteger o Ignis." },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Chega. Vocês dois já mostraram o que eu precisava ver." },
      { speaker: "Mira Sonem", text: "Nada mal para o primeiro dia." },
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
    dialogueBefore: [
      { speaker: "Kael Adller", text: "Prestem atenção. Storm e eu vamos dominar os céus." },
      { speaker: "Storm", text: "Lute ao meu lado, humano — e tente acompanhar.", mentions: ["Kael Adller"] },
      { speaker: "Edran Veyl", text: "Agora vale o deck inteiro: armadura e reação também." },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Empate. Dois rivais do mesmo tamanho — isso é raro." },
      { speaker: "Kael Adller", text: "Da próxima vez eu ganho, Aren." },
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
    dialogueBefore: [
      { speaker: "Edran Veyl", text: "Um drakony sem parceiro rondando a Academia. Afastem ele.", mentions: ["Drakony Fugitivo", "Aren Voss", "Ignis"] },
      { speaker: "Ignis", text: "Sem humano, sem cards. Só o corpo dele contra nós dois.", mentions: ["Drakony Fugitivo", "Aren Voss"] },
    ],
    dialogueAfter: [
      { speaker: "Ignis", text: "Ele fugiu... mas olhou para trás. Vai voltar.", mentions: ["Drakony Fugitivo"] },
      { speaker: "Edran Veyl", text: "Bom trabalho. Pegue esse metal e aprenda a aprimorar na forja." },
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
    dialogueBefore: [
      { speaker: "Tharok", text: "Estágio III, garoto. Não confunda desenvolvimento com invencibilidade.", mentions: ["Aren Voss"] },
      { speaker: "Edran Veyl", text: "Sobreviva três rounds. Quero ver como você luta sem saída.", mentions: ["Aren Voss", "Ignis", "Tharok"] },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Contra um estágio maior, a saída é a evolução temporária: sinergia cheia." },
      { speaker: "Tharok", text: "Agora a sinergia de vocês está destravada. Use com cabeça.", mentions: ["Aren Voss", "Ignis"] },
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
    dialogueBefore: [
      { speaker: "Ignis", text: "Ele voltou. Mais forte — e sem medo dessa vez.", mentions: ["Drakony Fugitivo"] },
      { speaker: "Aren Voss", text: "Então é agora: sinergia cheia e evolução temporária." },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Vocês venceram um estágio II sozinhos. A Academia viu isso.", mentions: ["Aren Voss", "Ignis", "Drakony Fugitivo"] },
      { speaker: "Ignis", text: "Que venha o próximo capítulo." },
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
    dialogueBefore: [
      { speaker: "Kael Adller", text: "Empate não me serve, Aren. Hoje um dos dois cai." },
      { speaker: "Storm", text: "Sem professor para interromper desta vez.", mentions: ["Edran Veyl"] },
    ],
    dialogueAfter: [
      { speaker: "Kael Adller", text: "Você ganhou... A forja da Academia é sua também, então." },
      { speaker: "Ignis", text: "Construir o próprio equipamento. Era o que faltava." },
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
    dialogueBefore: [
      { speaker: "Mira Sonem", text: "No primeiro treino o professor parou. Hoje, não." },
      { speaker: "Amber", text: "Luz e gelo, Aren. Mostre que aprendeu." },
    ],
    dialogueAfter: [
      { speaker: "Mira Sonem", text: "Você venceu de verdade. Fundir relíquias é o próximo passo." },
      { speaker: "Amber", text: "Guarde esses fragmentos. Vai precisar deles." },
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
    dialogueBefore: [
      { speaker: "Edran Veyl", text: "Uma Lykara sem parceiro atacando a trilha. Sem cards do lado dela." },
      { speaker: "Ignis", text: "Rápida e brava. Não deixa ela ditar o ritmo.", mentions: ["Lykara"] },
    ],
    dialogueAfter: [
      { speaker: "Ignis", text: "Ela recuou para a mata. A trilha está livre.", mentions: ["Lykara"] },
      { speaker: "Edran Veyl", text: "Bom. Amanhã é a minha prova — descanse." },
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
    dialogueBefore: [
      { speaker: "Tharok", text: "Quatro rounds contra um estágio III. Sem fugir." },
      { speaker: "Edran Veyl", text: "Se passar, o exame final é contra a Mira." },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Passou. Amanhã, Mira e Amber sem segurar a mão." },
      { speaker: "Tharok", text: "E se vencer... a Amber luta ao seu lado como suporte.", mentions: ["Aren Voss"] },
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
    dialogueBefore: [
      { speaker: "Mira Sonem", text: "Exame final, Aren. Amber já está no estágio II." },
      { speaker: "Amber", text: "Vença, e eu luto ao lado do Ignis como suporte.", mentions: ["Aren Voss"] },
      { speaker: "Ignis", text: "Então não vou decepcionar." },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Aprovado. A esquadra de suporte está aberta para você." },
      { speaker: "Amber", text: "Conte comigo, Aren. E com o Ignis." },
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
    dialogueBefore: [
      { speaker: "Ignis", text: "Trevas e fogo... alguém mandou esse Varkoth vigiar a Academia." },
      { speaker: "Aren Voss", text: "Então ele vai nos dizer quem. Depois da luta.", mentions: ["Varkoth", "Ignis"] },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Fragmento biológico no rastro dele. Isso é arma de gente grande.", mentions: ["Varkoth"] },
      { speaker: "Ignis", text: "E ele não estava sozinho. Tem mais cheiro na mata.", mentions: ["Varkoth"] },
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
    dialogueBefore: [
      { speaker: "Edran Veyl", text: "Kheprid na trilha: veneno e vento. Não deixe o ferrão encostar.", mentions: ["Mentis", "Aren Voss", "Ignis"] },
      { speaker: "Ignis", text: "Rápido ele é. Mas eu também sou.", mentions: ["Mentis"] },
    ],
    dialogueAfter: [
      { speaker: "Ignis", text: "Núcleo elemental... estão montando armas biológicas." },
      { speaker: "Edran Veyl", text: "E usando nexians sem parceiro como mensageiros." },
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
    dialogueBefore: [
      { speaker: "Mira Sonem", text: "Uma Etheren dentro da arena, Aren. Ilusão é o truque dela.", mentions: ["Sylphira"] },
      { speaker: "Amber", text: "Eu seguro um lado. Você precisa de outro suporte.", mentions: ["Aren Voss", "Ignis", "Sylphira"] },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Você lutou com a Amber ao lado e venceu. Segundo slot liberado.", mentions: ["Aren Voss"] },
      { speaker: "Mira Sonem", text: "Agora sua esquadra é de verdade." },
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
    dialogueBefore: [
      { speaker: "Ignis", text: "Terra pura, defesa de muralha. Isso vai demorar.", mentions: ["Jeneryn"] },
      { speaker: "Aren Voss", text: "Então a gente quebra a muralha com calma.", mentions: ["Jeneryn", "Ignis"] },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "O rastro esfriou. Quem manda neles sabe se esconder." },
      { speaker: "Ignis", text: "Mas eu sinto... estou perto de mudar de verdade." },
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
    dialogueBefore: [
      { speaker: "Tharok", text: "Sem sobreviver desta vez, garoto. Vença um estágio III.", mentions: ["Aren Voss", "Ignis"] },
      { speaker: "Edran Veyl", text: "Se vencer, o Ignis está pronto para evoluir de verdade.", mentions: ["Aren Voss"] },
    ],
    dialogueAfter: [
      { speaker: "Tharok", text: "Você venceu. O estágio II espera o Ignis na tela de evolução." },
      { speaker: "Ignis", text: "Aren... eu sinto o corpo pedindo a mudança." },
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
    dialogueBefore: [
      { speaker: "Ignis", text: "O Varkoth voltou — e agora tem um humano materializando cards para ele." },
      { speaker: "O Renegado", text: "Não é parceiro, garoto. É contrato. Mostre se vale o preço.", mentions: ["Aren Voss", "Varkoth"] },
    ],
    dialogueAfter: [
      { speaker: "O Renegado", text: "Interessante. O informante que vocês procuram... sou eu.", mentions: ["Aren Voss", "Ignis"] },
      { speaker: "Aren Voss", text: "Então para de fugir e fala quem mandou os nexians.", mentions: ["O Renegado"] },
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
    dialogueBefore: [
      { speaker: "O Renegado", text: "Um teste só não paga informação. Mentis, ferrão nele.", mentions: ["Aren Voss", "Ignis"] },
      { speaker: "Ignis", text: "Ele está medindo a gente, Aren. Não entra no jogo dele.", mentions: ["O Renegado", "Aren Voss"] },
    ],
    dialogueAfter: [
      { speaker: "O Renegado", text: "A receita biológica que caiu no esconderijo? Fui eu que deixei cair.", mentions: ["Aren Voss"] },
      { speaker: "Edran Veyl", text: "Arma biológica não é brinquedo, renegado. Você sabe o risco.", mentions: ["O Renegado"] },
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
    dialogueBefore: [
      { speaker: "Mira Sonem", text: "Ele trouxe a Sylphira para dentro da arena de novo, Aren.", mentions: ["O Renegado", "Aren Voss"] },
      { speaker: "O Renegado", text: "Ilusão separa quem enxerga de quem só bate forte.", mentions: ["Sylphira", "Aren Voss", "Ignis"] },
    ],
    dialogueAfter: [
      { speaker: "Amber", text: "Ele vende para os dois lados, Aren. Não confia nele ainda.", mentions: ["O Renegado", "Aren Voss"] },
      { speaker: "O Renegado", text: "Confiança é cara. Informação, nem tanto.", mentions: ["Aren Voss"] },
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
    dialogueBefore: [
      { speaker: "Ignis", text: "Jeneryn de novo, agora com cards. A muralha ficou pior.", mentions: ["O Renegado"] },
      { speaker: "O Renegado", text: "Último teste, garoto. Quebra a muralha e a gente conversa.", mentions: ["Aren Voss", "Jeneryn"] },
    ],
    dialogueAfter: [
      { speaker: "O Renegado", text: "Você passou. Amanhã, no esconderijo, eu apareço de verdade.", mentions: ["Aren Voss", "Ignis"] },
      { speaker: "Edran Veyl", text: "Vamos juntos, Aren. Renegado encurralado morde.", mentions: ["Aren Voss", "O Renegado"] },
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
    dialogueBefore: [
      { speaker: "O Renegado", text: "Eu larguei a Academia, Aren. Mas não larguei o que aprendi nela.", mentions: ["Aren Voss"] },
      { speaker: "Aren Voss", text: "Então prova: quem está montando as armas biológicas?", mentions: ["O Renegado"] },
      { speaker: "Ignis", text: "Cuidado. O Varkoth dele já está em estágio II.", mentions: ["O Renegado", "Aren Voss"] },
    ],
    dialogueAfter: [
      { speaker: "O Renegado", text: "Acordo: eu sumo, vocês ficam com a receita. O nome que procuram vem depois.", mentions: ["Aren Voss", "Ignis"] },
      { speaker: "Ignis", text: "Ele fugiu de novo... mas deixou o rastro aberto.", mentions: ["O Renegado"] },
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
    text: "Uma viga desabou no canteiro. Ronan segurou o peso com alquimia e tirou Aren debaixo dos escombros. Depois daquele dia, Aren virou discípulo dele.",
    background: "/assets/historia/canteiro-obras.webp",
    characters: ["Ronan Vale", "Aren Voss"],
    dialogue: [
      { speaker: "Ronan Vale", text: "Segura firme, Aren. A alquimia aguenta — você só precisa sair daí.", mentions: ["Aren Voss"] },
      { speaker: "Aren Voss", text: "Você... segurou a viga inteira sozinho?", mentions: ["Ronan Vale"] },
    ],
  },
  {
    title: "Treino para a sinergia",
    text: "Na Academia das Escamas Eternas, os dois treinaram para alcançar a sinergia com um Drakony.",
    background: "/assets/historia/mapa-academia.webp",
    characters: ["Ronan Vale", "Aren Voss"],
    dialogue: [
      { speaker: "Ronan Vale", text: "De novo, Aren. Sinergia não se pede — se constrói, todo dia.", mentions: ["Aren Voss"] },
    ],
  },
  {
    title: "O ritual de Ronan",
    text: "No ritual, Ronan não foi escolhido. Ele entrou para o exército humano e, quando dava, voltava para continuar treinando Aren.",
    background: "/assets/historia/arena-academia.webp",
    characters: ["Ronan Vale", "Aren Voss"],
    dialogue: [
      { speaker: "Ronan Vale", text: "Nenhum Drakony me escolheu, Aren. Mas eu ainda posso te preparar para o seu dia.", mentions: ["Aren Voss"] },
    ],
  },
  {
    title: "Ignis escolhe",
    text: "Aren chegou à idade do ritual e foi abençoado com a sinergia: Ignis o escolheu.",
    background: "/assets/historia/arena-academia.webp",
    characters: ["Aren Voss", "Ignis"],
    dialogue: [
      { speaker: "Aren Voss", text: "Ignis... você me escolheu de verdade?", mentions: ["Ignis"] },
    ],
  },
  {
    title: "Dentro da Academia",
    text: "Com a sinergia nascida, Aren e Ignis entraram para a Academia das Escamas Eternas.",
    background: "/assets/historia/arena-academia.webp",
    characters: ["Edran Veyl", "Tharok", "Aren Voss", "Ignis"],
    dialogue: [
      { speaker: "Edran Veyl", text: "Aren, Ignis: aqui dentro, sinergia sem treino não vale nada.", mentions: ["Aren Voss", "Ignis"] },
      { speaker: "Tharok", text: "Mostrem do que são capazes, os dois.", mentions: ["Aren Voss", "Ignis"] },
    ],
  },
];
