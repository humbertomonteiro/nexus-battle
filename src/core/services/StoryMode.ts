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
   * Pulou o tutorial na criação (31/12): missões sem
   * explicação, batalhas sem interrupção e sistemas abertos
   * desde o início, como quem já sabe jogar.
   */
  tutorialSkipped: boolean;
  /** Explicação dos pontos já vista na primeira ida ao início. */
  homePointsGuideSeen: boolean;
  /** Capítulos cujo baú especial de 3 estrelas já foi ganho. */
  starChestsClaimed: number[];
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
    tutorialSkipped: false,
    homePointsGuideSeen: false,
    starChestsClaimed: [],
    legacy: false,
  };
}

/**
 * Pulou o tutorial na criação (31/12): sistemas abertos e
 * deck de iniciante liberado desde o início; as missões seguem
 * na ordem, mas sem explicação e sem interrupção.
 */
export function skippedTutorialStoryState(): StoryState {
  return {
    ...newStoryState(),
    unlocks: { ...OPEN },
    prologueSeen: true,
    tutorialSkipped: true,
    homePointsGuideSeen: true,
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
    tutorialSkipped: false,
    homePointsGuideSeen: true,
    starChestsClaimed: [],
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
  if (completed.includes("cap1-fase1")) unlocks.deck = true;
  if (completed.includes("cap1-fase2")) {
    unlocks.forgeImprove = true;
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
    tutorialSkipped: Boolean(data.tutorialSkipped),
    homePointsGuideSeen: Boolean(data.homePointsGuideSeen),
    starChestsClaimed: Array.isArray(data.starChestsClaimed)
      ? data.starChestsClaimed.filter(
          (chapter): chapter is number =>
            typeof chapter === "number" && chapter >= 1 && chapter <= 4
        )
      : [],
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
  "Drakony Desconhecido",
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
    // Um Drakony só (Humberto, 31/12): Fugitivo e Desconhecido
    // são o mesmo indivíduo — nunca os dois em cena. Menção
    // genérica a "Drakony" não cria personagem (a Amber também
    // é uma Drakony); ele entra falando ou pelo nome inteiro.
    if (name.startsWith("Drakony ") && !line.text.includes(name)) continue;
    // "O Renegado": o primeiro token é o artigo "O" — casa pelo
    // nome de verdade, senão todo "O objetivo..." põe ele em cena.
    const parts = name.split(" ");
    const token = parts[0].length <= 2 ? parts[parts.length - 1] : parts[0];
    if (new RegExp(`\\b${token}\\b`).test(line.text)) push(name);
  }
  for (const [alias, name] of Object.entries(STORY_ALIASES)) {
    if (name === "Drakony Fugitivo" && found.includes("Drakony Desconhecido")) continue;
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
  return cast.slice(0, 6);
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
  /** Cards entregues na primeira conclusão (deck completo cap.1). */
  rewardCards?: string[];
  /** Tutorial pós-recompensa: usar o que ganhou, guiado. */
  tutorialAfter?: {
    kind: "deck" | "forge-improve" | "forge-create" | "relic" | "skills";
    speaker: string;
    text: string;
    button: string;
    /** Falas em cena na tela de fase completa (missão 1, 31/12). */
    lines?: string[];
    /** Card da recompensa aparece em cena na última fala. */
    showRewardCard?: boolean;
    /** Card que o tutorial manda pôr no deck antes de salvar. */
    rewardCard?: string;
    /** Depois de salvar o deck: Edran entrega o manual (missão 1). */
    manualAfterDeck?: boolean;
    /** Fim de missão só com o botão do tutorial (missões 1-2). */
    onlyTutorial?: boolean;
    /** Depois de aprimorar: Edran guia sinergia e relíquias (missão 2). */
    relicChain?: boolean;
  };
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
    id: "cap1-fase1", chapter: 1, number: 1, title: "Primeiro treino",
    humanName: "Mira Sonem", nexianName: "Amber",
    opponentLevel: 1, opponentStage: 1, endKind: "interrupt",
    synergyCap: STORY_SYNERGY_CAP, playerCardTypes: ["weapon", "shield"],
    enemyHasCards: true, coins: 100, xp: 60,
    materials: { "metal-common": 3 },
    rewardCards: ["Escudo de Basalto"],
    tutorialAfter: {
      kind: "deck", speaker: "Edran Veyl",
      text: "Abra seu deck e adicione o escudo que acabou de receber.",
      button: "EDITAR ARSENAL",
      lines: [
        "Muito bem, Aren. Agora vamos preparar seu arsenal. Um bom guerreiro precisa saber escolher seus equipamentos.",
        "Abra seu deck e adicione o escudo que acabou de receber.",
      ],
      showRewardCard: true,
      rewardCard: "Escudo de Basalto",
      manualAfterDeck: true,
      onlyTutorial: true,
    },
    starObjectives: ["Completar o treino", "Materializar um escudo", "Materializar uma arma"],
    unlockLabel: "Decks abertos",
    background: "/assets/historia/arena-academia.webp",
    summaryBefore: "Na manhã seguinte, os jovens que conseguiram estabelecer sinergia se reuniram na Academia das Escamas Eternas. O treinamento havia começado.",
    // Encerramento exato do Humberto (31/12): só diálogo, sem resumo.
    summaryAfter: "",
    dialogueBefore: [
      { speaker: "Edran Veyl", text: "Bem-vindos à Academia das Escamas Eternas. Aqui descobriremos quem tem o potencial necessário para integrar o esquadrão de elite do exército." },
      { speaker: "Edran Veyl", text: "Para começar, vamos aprender a utilizar os equipamentos que a sinergia nos permite evocar através de nossos parceiros." },
      { speaker: "Edran Veyl", text: "Hoje começaremos pelo básico: armas e escudos. Antes de aprender a atacar, vocês precisam aprender a se defender." },
      { speaker: "Tharok", text: "Para a primeira demonstração, teremos Ignis contra Amber!" },
      { speaker: "Mira Sonem", text: "Olha só, Aren! Parece que teremos a honra de começar juntos. Hahaha!" },
      { speaker: "Aren Voss", text: "Uma Drakony de luz… Não é todo dia que se vê uma sinergia dessas. Vamos ver do que vocês são capazes." },
      { speaker: "Mira Sonem", text: "Não se distraia admirando minha parceira. Não vou pegar leve com você!" },
      { speaker: "Aren Voss", text: "Nem esperava que pegasse." },
      { speaker: "Ignis", text: "Chega de conversa. Quero ver se esse humano sabe usar o poder que recebeu." },
      { speaker: "Edran Veyl", text: "Muito bem! Lembrem-se: o equipamento evocado faz parte da sinergia entre vocês e seus parceiros. Usem-no com inteligência." },
      { speaker: "Edran Veyl", text: "Preparem-se!" },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Chega! O objetivo era treinar, não destruir a arena!" },
      { speaker: "Mira Sonem", text: "Nada mal, Aren. Parece que teremos bons confrontos pela frente." },
      { speaker: "Aren Voss", text: "Da próxima vez, não vou facilitar para você." },
      { speaker: "Kael Adller", text: "Cuidado com tanta confiança, Voss. Vencer um treino não faz de você um guerreiro." },
      { speaker: "Aren Voss", text: "E você é quem?" },
      { speaker: "Kael Adller", text: "Kael. E não pretendo ficar atrás de ninguém nesta academia." },
      { speaker: "Storm", text: "Espero que seu humano saiba acompanhar, Ignis." },
      { speaker: "Ignis", text: "Preocupe-se em acompanhar sua própria evolução, Storm." },
      { speaker: "Kael Adller", text: "Nos vemos na próxima, Voss." },
      { speaker: "Aren Voss", text: "Estarei esperando." },
    ],
  },
  {
    id: "cap1-fase2", chapter: 1, number: 2, title: "Duelo com Kael",
    humanName: "Kael Adller", nexianName: "Storm",
    opponentLevel: 1, opponentStage: 1, endKind: "interrupt",
    synergyCap: STORY_SYNERGY_CAP, playerCardTypes: null,
    enemyHasCards: true, coins: 900, xp: 70,
    // Material/moeda para aprimorar um card do deck até 30% e
    // subir uma relíquia comum ao grau III (3 fragmentos +
    // 300 moedas), sem travar por escolha do jogador.
    materials: {
      "metal-common": 12, "fiber-common": 12, "leather-common": 12,
      "metal-rare": 12, "fiber-rare": 12, "leather-rare": 12,
      "metal-legendary": 12, "fiber-legendary": 12, "leather-legendary": 12,
      "relic-fragment": 3,
    },
    rewardCards: ["Peitoral de Raízes", "Manoplas Ígneas", "Botas de Impulso"],
    tutorialAfter: {
      kind: "forge-improve", speaker: "Edran Veyl",
      text: "Agora, vamos aprimorar seu equipamento!",
      button: "IR PARA O APRIMORAR",
      lines: [
        "Aqui estão alguns equipamentos para completar seu arsenal.",
        "Agora, vamos aprimorar seu equipamento!",
      ],
      showRewardCard: true,
      onlyTutorial: true,
      relicChain: true,
    },
    starObjectives: ["Completar o duelo", "Reagir com o peitoral", "Contra-atacar com as manoplas"],
    unlockLabel: "Forja: Aprimorar · Relíquias abertas",
    background: "/assets/historia/arena-academia.webp",
    summaryBefore: "",
    summaryAfter: "",
    dialogueBefore: [
      { speaker: "Edran Veyl", text: "Muito bem! Vamos colocar esse conhecimento em prática. Aren, desta vez você enfrentará Kael." },
      { speaker: "Kael Adller", text: "Finalmente! Estava esperando por isso." },
      { speaker: "Storm", text: "Vamos mostrar a eles como uma verdadeira sinergia funciona!" },
      { speaker: "Ignis", text: "Não se deixe levar pela confiança, Storm." },
      { speaker: "Aren Voss", text: "Vamos mostrar do que somos capazes, Ignis!" },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Já chega! Hahaha! Vocês dois são bastante competitivos." },
      { speaker: "Kael Adller", text: "Professor, ainda nem terminamos!" },
      { speaker: "Tharok", text: "Isso está mais para uma disputa de egos do que para uma batalha!" },
      { speaker: "Edran Veyl", text: "Hahaha! Guardem essa energia para os próximos treinamentos." },
      { speaker: "Aren Voss", text: "Esses equipamentos são realmente poderosos!" },
      { speaker: "Edran Veyl", text: "E esse é justamente o objetivo desta aula. Aprender a combinar seus equipamentos e explorar as diferentes reações da sinergia pode mudar completamente uma batalha." },
    ],
  },
  {
    id: "cap1-fase3", chapter: 1, number: 3, title: "O Drakony desconhecido",
    humanName: null, nexianName: "Drakony Fugitivo",
    // Nível 1: ele foge, nunca derrota o jogador (31/12).
    opponentLevel: 1, opponentStage: 1, endKind: "flee",
    synergyCap: STORY_SYNERGY_CAP, playerCardTypes: null,
    enemyHasCards: false, coins: 200, xp: 80,
    // Materiais da aula do Tharok: treinar uma habilidade até o
    // grau II (1 essência) e trocar uma habilidade (1 cristal).
    materials: { "elemental-essence": 2, "crystal-fire": 1 },
    tutorialAfter: {
      kind: "skills", speaker: "Tharok",
      text: "Também não precisa ficar preso às mesmas habilidades. Você pode trocar sua configuração sempre que quiser.",
      button: "TREINAR",
      onlyTutorial: true,
    },
    starObjectives: ["Fazer o desconhecido fugir", "Usar uma habilidade", "Terminar de pé"],
    unlockLabel: "Habilidades: treinar e trocar",
    background: "/assets/historia/campo-missao.webp",
    summaryBefore: "Alguns dias após os primeiros treinamentos, algo estranho começou a rondar os arredores da academia. Um Drakony desconhecido foi avistado próximo às instalações.",
    summaryAfter: "",
    dialogueBefore: [
      { speaker: "Ignis", text: "Tem alguém por aqui. Não é um dos nossos." },
      { speaker: "Aren Voss", text: "Um Drakony? O que ele está fazendo tão perto da academia?" },
      { speaker: "Ignis", text: "Vou descobrir." },
      { speaker: "Drakony Desconhecido", text: "Então fui descoberto…" },
      { speaker: "Ignis", text: "Identifique-se! O que está fazendo aqui?" },
      { speaker: "Drakony Desconhecido", text: "Não temos motivos para lutar." },
      { speaker: "Ignis", text: "Então não deveria ter fugido." },
    ],
    dialogueAfter: [
      { speaker: "Mira Sonem", text: "Aren! Encontrei algo aqui." },
      { speaker: "Aren Voss", text: "Isso é um card de equipamento?" },
      { speaker: "Mira Sonem", text: "Sim… Mas tem algo estranho. É um card fabricado pela própria academia." },
      { speaker: "Aren Voss", text: "Como aquele Drakony conseguiu um desses?" },
      { speaker: "Mira Sonem", text: "Não sei. Mas alguém pode estar fornecendo equipamentos para ele." },
      { speaker: "Ignis", text: "Deixei aquele covarde fugir. Preciso ficar mais forte." },
      { speaker: "Tharok", text: "Então vamos resolver isso. Posso ajudá-lo a aprimorar suas habilidades." },
      { speaker: "Tharok", text: "Equipamentos não são tudo, Ignis. Suas habilidades também precisam evoluir." },
      { speaker: "Tharok", text: "Com treinamento e materiais adequados, você pode aumentar o grau de suas habilidades." },
    ],
  },
  {
    id: "cap1-fase4", chapter: 1, number: 4, title: "Rivalidade sem limites",
    humanName: "Kael Adller", nexianName: "Storm",
    opponentLevel: 2, opponentStage: 1, endKind: "win",
    // Sinergia destravada: a luta apresenta o ganho de sinergia
    // e a evolução temporária (começa em 70, ver BattleArena).
    synergyCap: null, playerCardTypes: null,
    enemyHasCards: true, coins: 250, xp: 90,
    materials: { "elemental-essence": 1, "relic-fragment": 1 },
    starObjectives: ["Vencer Kael", "Evoluir temporariamente", "Terminar de pé"],
    unlockLabel: "Sinergia e evolução temporária",
    background: "/assets/historia/arena-academia.webp",
    summaryBefore: "",
    summaryAfter: "",
    dialogueBefore: [
      { speaker: "Kael Adller", text: "Olha só quem apareceu. Já está mais confiante, Voss?" },
      { speaker: "Aren Voss", text: "O suficiente para aceitar um desafio." },
      { speaker: "Kael Adller", text: "Ótimo. Dessa vez, ninguém vai interromper nossa luta." },
      { speaker: "Storm", text: "Espero que tenham treinado bastante. Não teremos piedade." },
      { speaker: "Ignis", text: "Fale menos, Storm. Vamos resolver isso na batalha." },
    ],
    dialogueAfter: [
      { speaker: "Storm", text: "Tch… Ainda não acabou, Ignis. Vou treinar até conseguir derrotá-lo!" },
      { speaker: "Ignis", text: "Estarei esperando." },
      { speaker: "Kael Adller", text: "Não se acostume com essa vitória, Voss." },
      { speaker: "Aren Voss", text: "Então não demore para pedir a revanche." },
    ],
  },
  {
    id: "cap1-fase5", chapter: 1, number: 5, title: "O esconderijo",
    humanName: null, nexianName: "Drakony Fugitivo",
    opponentLevel: 3, opponentStage: 1, endKind: "win",
    synergyCap: null, playerCardTypes: null,
    enemyHasCards: false, coins: 400, xp: 120,
    materials: { "scroll-weapon-common": 1, "metal-common": 4, "relic-fragment": 2 },
    rewardCards: ["Lâmina Afiada"],
    starObjectives: ["Vencer o Drakony", "Materializar um card", "Terminar de pé"],
    unlockLabel: "Receita de arma comum",
    background: "/assets/historia/esconderijo-fugitivo.webp",
    summaryBefore: "Após investigar a origem do card encontrado na academia, Aren e Mira descobrem uma pista que aponta para uma caverna afastada.",
    summaryAfter: "",
    dialogueBefore: [
      { speaker: "Mira Sonem", text: "Acho que encontrei algo. Há relatos de movimentação estranha perto de uma caverna." },
      { speaker: "Aren Voss", text: "Acha que é o mesmo Drakony?" },
      { speaker: "Mira Sonem", text: "Não podemos ter certeza. Mas é nossa melhor pista." },
      { speaker: "Ignis", text: "Se estiver lá, dessa vez não vai escapar." },
      { speaker: "Drakony Desconhecido", text: "Vocês de novo?!" },
      { speaker: "Aren Voss", text: "Chega de fugir. Queremos saber quem está fornecendo aqueles cards." },
      { speaker: "Drakony Desconhecido", text: "Não sei do que está falando!" },
      { speaker: "Ignis", text: "Então teremos tempo para conversar depois que eu derrotá-lo." },
    ],
    dialogueAfter: [
      { speaker: "Drakony Desconhecido", text: "Esperem! Eu só transporto a carga! Não sei quem está por trás disso!" },
      { speaker: "Aren Voss", text: "Que carga? Para quem você trabalha?" },
      { speaker: "Drakony Desconhecido", text: "Eu já disse! Só faço as entregas! Não sei de mais nada!" },
      { speaker: "Mira Sonem", text: "Então alguém dentro da academia está fornecendo esses cards…" },
      { speaker: "Ignis", text: "Parece que nossa investigação está apenas começando." },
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
    unlockLabel: null,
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
    opponentLevel: 4,
    opponentStage: 1,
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
    summaryBefore: "Exame final. Mira e Amber ainda em estágio I, como Ignis, e a recompensa não é só aprovação: é Amber lutando ao lado de Ignis como suporte.",
    summaryAfter: "A arena aplaude de pé. Amber atravessa o campo e para ao lado de Ignis: a esquadra de Aren finalmente começa.",
    dialogueBefore: [
      { speaker: "Mira Sonem", text: "Exame final, Aren. Amber ainda é estágio I, igual ao Ignis, e eu não vou facilitar." },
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

/**
 * Fases jogáveis por enquanto (31/12, Humberto): capítulo 1
 * inteiro (1-5). Da fase 6 em diante é "Em breve" — bloqueada
 * no mapa, na URL direta e no botão de próxima fase, mesmo com
 * a anterior concluída, save antigo ou tutorial pulado.
 */
export const STORY_PLAYABLE_THROUGH = 5;

export function storyStageComingSoon(stage: StoryStageDef): boolean {
  return stage.number > STORY_PLAYABLE_THROUGH;
}

/** Fase liberada: a primeira sempre; as outras, com a anterior feita. */
export function storyStageUnlocked(
  state: StoryState,
  stage: StoryStageDef
): boolean {
  if (storyStageComingSoon(stage)) return false;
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

/**
 * Identidade do jogador na história (31/12): o roteiro chama o
 * protagonista de Aren Voss, mas em tela vale o nome escolhido
 * na criação — fala, menção e placa. A arte segue o sexo
 * escolhido (masculino = Aren, feminina = alquimista dela).
 */
export function personalizeStoryText(
  text: string,
  playerName: string | null | undefined
): string {
  const name = playerName?.trim();
  if (!name || name === "Aren Voss") return text;
  return text
    .replace(/\bAren Voss\b/g, name)
    .replace(/\bAren\b/g, name)
    .replace(/\bVoss\b/g, name);
}

export function personalizeStoryLine(
  line: StoryDialogueLine,
  playerName: string | null | undefined
): StoryDialogueLine {
  const name = playerName?.trim();
  if (!name || name === "Aren Voss") return line;
  return {
    ...line,
    speaker: line.speaker === "Aren Voss" ? name : line.speaker,
    text: personalizeStoryText(line.text, name),
    mentions: line.mentions?.map((mention) =>
      mention === "Aren Voss" ? name : mention
    ),
  };
}

/** Nome em cena do protagonista: o escolhido, nunca o roteiro. */
export function storyPlayerName(
  name: string,
  playerName: string | null | undefined
): string {
  const chosen = playerName?.trim();
  return name === "Aren Voss" && chosen ? chosen : name;
}

/**
 * Batalha de treinamento (31/12): o botão não existe no
 * início — libera ao concluir o segundo nó (quem pulou o
 * tutorial ou veio de save antigo já tem). Oponentes só os
 * nexians já apresentados na história até aqui, sem spoiler
 * de personagem que ainda não entrou.
 */
export function trainingUnlocked(state: StoryState): boolean {
  return (
    state.legacy ||
    state.tutorialSkipped ||
    state.completed.includes("cap1-fase2")
  );
}

export function storyTrainingNexianNames(state: StoryState): string[] {
  const names: string[] = [];
  for (const stage of STORY_STAGES) {
    if (!state.completed.includes(stage.id)) continue;
    if (!names.includes(stage.nexianName)) names.push(stage.nexianName);
  }
  if (names.length === 0 && (state.legacy || state.tutorialSkipped)) {
    for (const stage of STORY_CHAPTER1)
      if (!names.includes(stage.nexianName)) names.push(stage.nexianName);
  }
  return names;
}

/**
 * Baú especial do capítulo (31/12): 3 estrelas em todas as
 * fases do capítulo pagam uma vez — moedas, fragmentos de
 * relíquia e material raro, escalando com o capítulo. É o
 * prêmio de dominar o nó inteiro, não de repetir fase.
 */
export interface ChapterStarChest {
  chapter: number;
  coins: number;
  materials: Record<string, number>;
}

export function chapterStarChest(chapter: number): ChapterStarChest {
  return {
    chapter,
    coins: 500 * chapter,
    materials: {
      "relic-fragment": 2 + chapter,
      "elemental-essence": 2 * chapter,
      "metal-rare": chapter,
    },
  };
}

/** Capítulo fechado com 3 estrelas em tudo e baú ainda não ganho. */
export function chapterStarChestDue(
  state: StoryState,
  chapter: number
): ChapterStarChest | null {
  if (state.starChestsClaimed.includes(chapter)) return null;
  const stages = STORY_STAGES.filter((stage) => stage.chapter === chapter);
  if (stages.length === 0) return null;
  return stages.every((stage) => (state.stars[stage.id] ?? 0) >= 3)
    ? chapterStarChest(chapter)
    : null;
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
    stats(128, 14, 15, 13, 24, 6, 5),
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
    stats(128, 18, 16, 13, 23, 8, 4),
    1,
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
    case "Storm":
      return storyNexian("Storm", "drakony", "lightning", "wind",
        stats(140, 18, 19, 16, 24, 8, 4), 1,
        [["lightning", "projection"], ["lightning", "coating"], ["wind", "field"], ["lightning", "projection"]]);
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
    // Tutorial missão 2: Storm precisa de perneiras pagáveis no
    // round 1 (desvio roteirizado) e um card qualquer no round 2.
    if (stage.number === 2) {
      if (!deck.some((c) => c.armorSubclass === "greaves" && c.manaCost <= 1))
        deck.push(cardByName("Passos Sincronizados")!);
      if (!deck.some((c) => c.cardType === "weapon" && c.manaCost <= 2))
        deck.push(cardByName("Espada Curta")!);
      deck = deck.filter(Boolean);
    }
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
  // Tutorial missão 2: peitoral no round 1 (1 de mana) e elmo +
  // manoplas no round 2 (2 de mana) — deck editado sem peça
  // pagável ganha a básica junto, sem tirar nada do jogador.
  if (stage.number === 2) {
    const out = [...deck];
    const basics: [string, string][] = [
      ["chestplate", "Peitoral Leve"],
      ["helmet", "Elmo de Ferro"],
      ["gauntlets", "Manoplas de Ferro"],
    ];
    for (const [subclass, name] of basics)
      if (!out.some((c) => c.armorSubclass === subclass && c.manaCost <= 1))
        out.push(cardByName(name)!);
    return out.filter(Boolean);
  }
  if (!stage.playerCardTypes) return deck;
  const filtered = deck.filter((card) =>
    stage.playerCardTypes!.includes(card.cardType)
  );
  // Deck sem arma/escudo não pode travar o tutorial: completa
  // com o básico do catálogo. E o roteiro da fase 1 precisa de
  // escudo pagável com a mana que sobra no round 1 (1) e arma
  // pagável no round 2 (até 2) — deck só com peça cara ganha o
  // básico junto, sem tirar nada do jogador.
  if (!filtered.some((c) => c.cardType === "shield" && c.manaCost <= 1))
    filtered.push(cardByName("Escudo de Ferro")!);
  if (!filtered.some((c) => c.cardType === "weapon" && c.manaCost <= 2))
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
  snap: StoryBattleSnapshot,
  flags?: StoryFlags,
  options?: { noTutorial?: boolean }
): StoryOutcome {
  // Sem tutorial (31/12): batalha normal até alguém cair —
  // ninguém interrompe, foge ou para a lição no meio.
  if (options?.noTutorial) {
    if (snap.enemyDown) return "completed";
    if (snap.playerDown) return "defeat";
    return null;
  }
  // Tutorial fase 1 (31/12): a missão encerra quando o roteiro
  // completa — habilidade, reação de escudo, arma e o ataque
  // final — sem esperar alguém cair a 35% de HP.
  if (
    stage.number === 1 &&
    flags &&
    flags.shieldReaction &&
    flags.weaponMaterialized &&
    flags.skillsUsed >= 2
  )
    return "completed";
  // Tutorial missão 2: Edran interrompe depois do contra-ataque
  // das manoplas — a última reação da aula.
  if (stage.number === 2 && flags?.counterReaction) return "completed";
  // Nas fases roteirizadas ninguém cai de verdade: na fuga
  // (fase 3) o desconhecido foge antes de derrotar o jogador
  // (Humberto, 31/12); só luta "win" derruba de verdade.
  if (snap.playerDown)
    return stage.endKind === "win" ? "defeat" : "completed";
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
      // Foge em desvantagem, no fim do round 4 ou antes de
      // derrubar o jogador — derrota aqui não existe.
      return snap.enemyDown ||
        snap.enemyHpPercent <= 35 ||
        snap.playerHpPercent <= 35 ||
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
  weaponMaterialized: boolean;
  /** Missão 2: peças e reações da aula de armadura. */
  chestMaterialized: boolean;
  helmetMaterialized: boolean;
  gauntletsMaterialized: boolean;
  chestReaction: boolean;
  helmetReaction: boolean;
  counterReaction: boolean;
  skillUsed: boolean;
  /** Quantas habilidades o jogador já usou (tutorial fase 1). */
  skillsUsed: number;
  evolved: boolean;
}

export const emptyStoryFlags = (): StoryFlags => ({
  shieldMaterialized: false,
  shieldReaction: false,
  armorMaterialized: false,
  anyReaction: false,
  anyCardMaterialized: false,
  weaponMaterialized: false,
  chestMaterialized: false,
  helmetMaterialized: false,
  gauntletsMaterialized: false,
  chestReaction: false,
  helmetReaction: false,
  counterReaction: false,
  skillUsed: false,
  skillsUsed: 0,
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
    // Capítulo 1: 3 estrelas simples jogando normal (Humberto
    // 30/12) — nada de perder estrela no primeiro golpe.
    case 1:
      return [completed, flags.shieldMaterialized, flags.weaponMaterialized];
    case 2:
      return [completed, flags.chestReaction, flags.counterReaction];
    case 3:
      return [completed, flags.skillUsed, completed && snap.playerHpPercent > 35];
    case 4:
      return [completed, flags.evolved, completed && snap.playerHpPercent > 35];
    case 5:
      return [completed, flags.anyCardMaterialized, completed && snap.playerHpPercent > 35];
    case 6:
      return [completed, completed && snap.playerHpPercent > 50, flags.anyReaction];
    case 7:
      return [completed, flags.anyReaction, flags.evolved];
    case 11:
      return [completed, completed && snap.playerHpPercent > 50, flags.anyReaction];
    case 13:
      return [completed, flags.anyReaction, flags.evolved];
    case 12:
      return [completed, flags.evolved, completed && snap.playerHpPercent > 50];
    case 9:
      return [completed, snap.round >= 3, snap.round > 4 || (completed && snap.round >= 4)];
    default:
      return [completed, completed && snap.playerHpPercent > 50, flags.evolved];
  }
}

/** Passo do tutorial em batalha: quem fala, o que fazer e onde. */
export interface StoryCoachLine {
  speaker: "Edran Veyl" | "Tharok";
  text: string;
  /** "Passo 1 de 6" — um passo por vez, nunca dois pedidos. */
  step: string;
  /** Onde o jogador age agora (recorte do véu na fase 1). */
  target: "deck" | "skill" | "reaction" | "slots" | "plate" | "detail" | "wait";
  /**
   * Fase 1 (31/12): id do passo do roteiro com véu escuro
   * recortando só a área ativa; quem ensina fica grande no
   * lado oposto ao recorte. Sem id = coach antigo (fases 2-5).
   */
  id?:
    | "skill"
    | "opponent"
    | "reaction"
    | "statsBefore"
    | "weapon"
    | "statsAfter"
    | "attack"
    | "chest"
    | "chestReaction"
    | "helmetGauntlets"
    | "helmetReaction"
    | "counterReaction";
  /** Missão 2: só estas peças materializam neste passo. */
  allowedArmorSubclasses?: string[];
  /** Missão 2: só esta peça reage neste passo. */
  reactionSubclass?: string;
  side?: "left" | "right";
  /** Botão de confirmação no balão (passos de olhar stats). */
  confirmLabel?: string;
}

export interface StoryCoachContext {
  round: number;
  mana: number;
  manaCap: number;
  isPlayerTurn: boolean;
  pendingReaction: boolean;
  /** Estágio da janela de reação (defense/annulDodge). */
  pendingStage?: string;
  /** Fase 1: já olhou os stats antes/depois da arma. */
  statsBeforeSeen?: boolean;
  statsAfterSeen?: boolean;
  /** Detalhe do nexian do jogador aberto agora. */
  detailOpen?: boolean;
  /** Seletor de cards aberto (passo da arma). */
  drawerOpen?: boolean;
}

/**
 * Edran/Tharok explicando dentro da batalha (cap.1, revisão
 * 30/12): personagem grande falando, UM passo por vez e a
 * sequência respeita a mana — round 1 tem 1 de mana, então
 * escudo OU arma; a outra peça só no round 2, com 2 de mana.
 * Nunca pede card sem mana: sem mana, o passo é a habilidade
 * (que passa o turno e enche a mana do próximo round).
 */
export function storyCoach(
  stage: StoryStageDef,
  flags: StoryFlags,
  ctx: StoryCoachContext
): StoryCoachLine | null {
  if (stage.chapter !== 1) return null;
  // Fase 1 (Humberto, 31/12): roteiro com véu recortando só a
  // área ativa — habilidade passa o turno, oponente age, reação
  // de escudo com a mana que sobrou, stats antes/depois da arma
  // e o ataque final encerra a missão. Um passo por vez.
  if (stage.number === 1) {
    if (ctx.pendingReaction)
      return {
        id: "reaction",
        speaker: "Tharok",
        side: "right",
        step: "Passo 2 de 6",
        target: "slots",
        text: `A mana sobe de 1 em 1 a cada round — e a que sobra é sua defesa: você guardou ${ctx.mana} de mana, então reaja com o ESCUDO no slot que brilha. Se as duas mãos tivessem armas, o escudo entraria por cima, descartando uma. Escudo na hora certa salva o parceiro.`,
      };
    if (!flags.skillUsed) {
      if (!ctx.isPlayerTurn)
        return {
          id: "opponent",
          speaker: "Tharok",
          side: "left",
          step: "Turno do oponente",
          target: "wait",
          text: "Observe o movimento dela.",
        };
      return {
        id: "skill",
        speaker: "Tharok",
        side: "left",
        step: "Passo 1 de 6",
        target: "skill",
        text: "Aqui são as habilidades do seu nexian — conforme o estágio, ele ganha mais. É a habilidade que passa o turno: escolha uma e ataque a Amber. E guarde a mana: ela vai fazer falta já já.",
      };
    }
    if (!flags.shieldReaction)
      return {
        id: "opponent",
        speaker: "Tharok",
        side: "right",
        step: "Turno do oponente",
        target: "wait",
        text: "Agora ela se move. Prepare o escudo.",
      };
    if (!ctx.isPlayerTurn)
      return {
        id: "opponent",
        speaker: "Edran Veyl",
        side: "right",
        step: "Turno do oponente",
        target: "wait",
        text: "Observe. Quando o turno voltar, sua mana enche de novo.",
      };
    if (!ctx.statsBeforeSeen)
      return {
        id: "statsBefore",
        speaker: "Edran Veyl",
        side: "right",
        step: "Passo 3 de 6",
        target: ctx.detailOpen ? "detail" : "plate",
        confirmLabel: ctx.detailOpen ? "Entendi" : undefined,
        text: ctx.detailOpen
          ? "Guarde esses números: ATK F e ATK E são o ataque do Ignis sem arma nenhuma. Dica: quem conhece os próprios stats sabe a hora de aumentar o ataque — e a de se defender."
          : "Antes da arma, conheça seu parceiro: toque na placa do Ignis, no canto superior esquerdo, e olhe os stats dele.",
      };
    if (!flags.weaponMaterialized)
      return {
        id: "weapon",
        speaker: "Edran Veyl",
        side: "right",
        step: "Passo 4 de 6",
        target: "deck",
        text: ctx.drawerOpen
          ? "Escolha uma ARMA e materialize. Repare no ATK dela: é isso que vai somar no Ignis. Gastar bem a mana é metade da luta — a outra metade é saber quando guardar."
          : `Round ${ctx.round}: sua mana encheu para ${ctx.manaCap}. Abra o Deck e materialize uma ARMA — arma aumenta os stats ofensivos do parceiro.`,
      };
    if (!ctx.statsAfterSeen)
      return {
        id: "statsAfter",
        speaker: "Edran Veyl",
        side: "right",
        step: "Passo 5 de 6",
        target: ctx.detailOpen ? "detail" : "plate",
        confirmLabel: ctx.detailOpen ? "Entendi" : undefined,
        text: ctx.detailOpen
          ? "Viu? O ATK subiu com a arma equipada — o número depois da seta é o Ignis armado. Equipamento certo, na hora certa, muda a luta."
          : "Arma na mão. Toque de novo na placa do Ignis e compare os stats com os de antes.",
      };
    if (flags.skillsUsed < 2)
      return {
        id: "attack",
        speaker: "Tharok",
        side: "left",
        step: "Passo 6 de 6",
        target: "skill",
        text: "Agora ataque de novo, com a arma equipada — e sinta a diferença. Depois disso, o treino acaba.",
      };
    return null;
  }
  // Missão 2 (Humberto, 31/12): aula de reações de armadura
  // com o mesmo véu da fase 1 — peitoral quebra no crítico,
  // perneiras do Storm desviam, elmo anula o desvio e as
  // manoplas contra-atacam. Edran interrompe no fim.
  if (stage.number === 2) {
    if (ctx.pendingReaction && !flags.chestReaction)
      return {
        id: "chestReaction",
        speaker: "Edran Veyl",
        side: "right",
        step: "Passo 3 de 7",
        target: "slots",
        reactionSubclass: "chestplate",
        text: "Aqui você vai receber um golpe crítico. Para evitar, use a reação do PEITORAL: ele quebra para evitar o crítico. Toque no peitoral que brilha.",
      };
    if (ctx.pendingReaction && ctx.pendingStage === "annulDodge")
      return {
        id: "helmetReaction",
        speaker: "Edran Veyl",
        side: "right",
        step: "Passo 6 de 7",
        target: "slots",
        reactionSubclass: "helmet",
        text: "Storm quer desviar usando a reação das perneiras — ela dá chance de desviar de um ataque inteiro. Use sua reação do ELMO: ele evita o desvio das perneiras.",
      };
    if (ctx.pendingReaction && flags.helmetReaction && !flags.counterReaction)
      return {
        id: "counterReaction",
        speaker: "Edran Veyl",
        side: "right",
        step: "Passo 7 de 7",
        target: "slots",
        reactionSubclass: "gauntlets",
        text: "As manoplas vão te permitir dar um contra-ataque. Use e veja seu poder: toque nas manoplas que brilham.",
      };
    if (!flags.chestMaterialized) {
      if (!ctx.isPlayerTurn)
        return { id: "opponent", speaker: "Edran Veyl", side: "right", step: "Turno do oponente", target: "wait", text: "Observe o Storm." };
      return {
        id: "chest",
        speaker: "Edran Veyl",
        side: "right",
        step: "Passo 1 de 7",
        target: "deck",
        allowedArmorSubclasses: ["chestplate"],
        text: ctx.drawerOpen
          ? "Escolha um PEITORAL e materialize no Ignis."
          : "Abra o Deck e ponha um PEITORAL no Ignis. Armadura não é só defesa: cada peça reage de um jeito.",
      };
    }
    if (flags.skillsUsed < 1) {
      if (!ctx.isPlayerTurn)
        return { id: "opponent", speaker: "Edran Veyl", side: "right", step: "Turno do oponente", target: "wait", text: "Observe o Storm." };
      return {
        id: "skill",
        speaker: "Tharok",
        side: "left",
        step: "Passo 2 de 7",
        target: "skill",
        text: "Peitoral vestido. Agora ataque o Storm com uma habilidade.",
      };
    }
    if (!flags.chestReaction)
      return { id: "opponent", speaker: "Edran Veyl", side: "right", step: "Turno do oponente", target: "wait", text: "Storm se prepara. Fique de olho no peitoral." };
    if (!flags.helmetMaterialized || !flags.gauntletsMaterialized) {
      if (!ctx.isPlayerTurn)
        return { id: "opponent", speaker: "Edran Veyl", side: "right", step: "Turno do oponente", target: "wait", text: "Observe. Quando o turno voltar, sua mana enche de novo." };
      const missing = [
        ...(!flags.helmetMaterialized ? ["helmet"] : []),
        ...(!flags.gauntletsMaterialized ? ["gauntlets"] : []),
      ];
      return {
        id: "helmetGauntlets",
        speaker: "Edran Veyl",
        side: "right",
        step: "Passo 4 de 7",
        target: "deck",
        allowedArmorSubclasses: missing,
        text: ctx.drawerOpen
          ? "Materialize o ELMO e as MANOPLAS — um de cada vez, a mana do round paga os dois."
          : `Round ${ctx.round}: mana cheia de novo. Abra o Deck e coloque ELMO e MANOPLAS no Ignis.`,
      };
    }
    if (flags.skillsUsed < 2) {
      if (!ctx.isPlayerTurn)
        return { id: "opponent", speaker: "Edran Veyl", side: "right", step: "Turno do oponente", target: "wait", text: "Observe o Storm." };
      return {
        id: "skill",
        speaker: "Tharok",
        side: "left",
        step: "Passo 5 de 7",
        target: "skill",
        text: "Elmo e manoplas no corpo. Ataque o Storm de novo — e veja o que ele faz.",
      };
    }
    if (!flags.counterReaction)
      return { id: "opponent", speaker: "Edran Veyl", side: "right", step: "Turno do oponente", target: "wait", text: "Storm vai responder. Prepare as manoplas." };
    return null;
  }
  if (ctx.pendingReaction)
    return {
      speaker: "Tharok",
      step: "Reação",
      target: "reaction",
      text: "O golpe vem aí. Clique na peça que brilha para reagir — ou em Não reagir e guarde a peça.",
    };
  if (!ctx.isPlayerTurn)
    return {
      speaker: "Edran Veyl",
      step: "Turno do oponente",
      target: "wait",
      text: "Observe. Quando o turno voltar, sua mana enche de novo.",
    };
  const semMana = (peca: string): StoryCoachLine => ({
    speaker: "Edran Veyl",
    step: "Sem mana",
    target: "skill",
    text: `Sua mana acabou (${ctx.mana}/${ctx.manaCap}). Use uma habilidade do Ignis para passar o turno — ${peca} fica para o próximo round, com mais mana.`,
  });
  switch (stage.number) {
    case 3:
      return {
        speaker: "Tharok",
        step: "O desconhecido",
        target: "skill",
        text: "Aperta com habilidade e equipamento. Ele está em desvantagem — não deixe ele escapar sem deixar rastro.",
      };
    case 4:
      if (!flags.evolved)
        return {
          speaker: "Edran Veyl",
          step: "Sinergia",
          target: "skill",
          text: "Repare na SINERGIA da placa: materializar equipamento e acertar habilidade enchem a barra. Em 100, o Ignis evolui temporariamente.",
        };
      return null;
    case 5:
      if (!flags.anyCardMaterialized) {
        if (ctx.mana < 1) return semMana("o equipamento");
        return {
          speaker: "Tharok",
          step: "Passo 1 de 2",
          target: "deck",
          text: "Desta vez ele não escapa: abra o Deck e materialize seu equipamento.",
        };
      }
      return {
        speaker: "Edran Veyl",
        step: "Passo 2 de 2",
        target: "skill",
        text: "Desta vez, derrube ele. Depois ele conversa — e conta quem fornece os cards.",
      };
    default:
      return null;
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
 * Introdução em 4 partes (roteiro novo do Humberto, 30/12):
 * o dia do ritual, o chamado, o vínculo e a transição para a
 * Academia. Substitui a introdução anterior (manopla, ritual
 * anual e dia seguinte saíram). Caixa de resumo só onde ele
 * indicou; o resto é diálogo.
 */
export interface PrologueScreen {
  title: string;
  /** Caixa de resumo — só nos quadros que o Humberto pediu. */
  text?: string;
  /**
   * Caixa separada da descida (suspense 30/12): depois do
   * resumo, Ignis desce pegando fogo e só então fala.
   */
  arrivalText?: string;
  /**
   * Caixa do brilho do vínculo: depois da fala de Aren, a
   * energia envolve o braço e ele brilha sem recuar.
   */
  glowText?: string;
  /** Resumo de fechamento, depois do brilho/diálogo da cena. */
  closingText?: string;
  background: string;
  /** Quem está em tela na cena (com nome). */
  characters: string[];
  /** Falas da cena — quem fala aparece em destaque. */
  dialogue: StoryDialogueLine[];
  /** Ápice do prólogo: Ignis surge descendo para a cena. */
  ignisArrival?: boolean;
  /** Quem brilha no vínculo (Aren, com a sinergia nascendo). */
  glowName?: string;
}

export const STORY_PROLOGUE: PrologueScreen[] = [
  {
    title: "O dia do ritual",
    text: "Hoje é o grande dia. Aren vai descobrir se vai ou não entrar para a Academia e realizar seu sonho.",
    background: "/assets/historia/arena-academia.webp",
    characters: ["Aren Voss", "Mira Sonem"],
    dialogue: [
      { speaker: "Aren Voss", text: "Treinei muito para isso. Vou conseguir." },
      {
        speaker: "Mira Sonem",
        text: "Sinergia não se exige, nem é conquistada pela força. Ela existe quando duas almas encontram uma compatibilidade verdadeira.",
      },
      {
        speaker: "Aren Voss",
        text: "Eu sei. É só confiança, hahaha.",
      },
      {
        speaker: "Mira Sonem",
        text: "Desculpa chegar assim. Sou Mira, Mira Sonem. É um prazer.",
      },
      {
        speaker: "Aren Voss",
        text: "Sonem... Você é da realeza. Também vai participar do ritual, né? Boa sorte para você.",
      },
      { speaker: "Mira Sonem", text: "Boa sorte para nós dois." },
    ],
  },
  {
    title: "O chamado",
    // Suspense (Humberto 30/12): o resumo termina na onda de
    // energia — cena escurece, só a Pedra brilha, Ignis ainda
    // não está em tela. A descida tem caixa separada.
    text: "O ritual já havia começado. Um após outro, os participantes deixavam a arena. Alguns sorrindo, outros com lágrimas nos olhos. Até que chegou a vez de Aren. Seu nome ecoou pela arena. Ele respirou fundo e subiu os degraus. Parou diante da Pedra da Sinergia e pousou a mão sobre sua superfície. Liberou sua mana. Quase imediatamente, um brilho surgiu. Veios avermelhados se acenderam pela pedra, e uma onda de energia percorreu toda a plataforma.",
    arrivalText:
      "Então, uma figura surgiu sobre uma formação rochosa próxima à arena. Suas escamas tinham intensos tons avermelhados, e o calor parecia acompanhar cada movimento de seu corpo.",
    background: "/assets/historia/arena-academia.webp",
    characters: ["Aren Voss", "Ignis"],
    ignisArrival: true,
    dialogue: [
      {
        speaker: "Ignis",
        text: "Você encara o fogo sem recuar... Mas me diga, humano: compreende o preço que ele cobra?",
      },
    ],
  },
  {
    title: "O vínculo",
    text: "Aren ergueu o rosto. Por um instante, não soube o que responder.",
    glowText:
      "A energia começou a envolver seu braço. O calor aumentou, mas Aren não recuou. A sinergia havia sido estabelecida.",
    closingText:
      "Aren havia conseguido. Seu sonho acabara de se tornar realidade. Mas aquele era apenas o primeiro passo de uma jornada muito maior.",
    background: "/assets/historia/arena-academia.webp",
    characters: ["Aren Voss", "Ignis"],
    glowName: "Aren Voss",
    dialogue: [
      {
        speaker: "Aren Voss",
        text: "Não sei se compreendo... Mas sei que não quero ficar parado enquanto outros precisam de ajuda.",
      },
    ],
  },
  {
    title: "A Academia",
    text: "Na Academia das Escamas Eternas, o destino de Aren começava a se desenhar: um caminho de desafios, alianças e perigos, onde ele descobriria o verdadeiro significado da sinergia. A jornada estava apenas começando.",
    background: "/assets/historia/mapa-academia.webp",
    characters: ["Aren Voss", "Ignis"],
    dialogue: [],
  },
];
