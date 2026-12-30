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
  | "cap1-fase5";

export interface StoryUnlocks {
  deck: boolean;
  forgeImprove: boolean;
  relics: boolean;
  synergy: boolean;
  support: boolean;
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
  relics: false,
  synergy: false,
  support: false,
};

const OPEN: StoryUnlocks = {
  deck: true,
  forgeImprove: true,
  relics: true,
  synergy: true,
  support: true,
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
  return {
    stars,
    completed,
    unlocks,
    secondMapCompleted: Boolean(data.secondMapCompleted),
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
}

export type StoryEndKind =
  | "interrupt" // professor interrompe (fase 1)
  | "draw" // empate roteirizado (fase 2)
  | "flee" // inimigo foge (fase 3)
  | "survive" // sobreviva N rounds (fase 4)
  | "win"; // quem ganhar, ganhou (fase 5)

export interface StoryStageDef {
  id: StoryStageId;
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
      { speaker: "Storm", text: "Lute ao meu lado, humano — e tente acompanhar." },
      { speaker: "Edran Veyl", text: "Agora vale o deck inteiro: armadura e reação também." },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Empate. Dois rivais do mesmo tamanho — isso é raro." },
      { speaker: "Kael Adller", text: "Da próxima vez eu ganho, Aren." },
    ],
  },
  {
    id: "cap1-fase3",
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
      { speaker: "Edran Veyl", text: "Um drakony sem parceiro rondando a Academia. Afastem ele." },
      { speaker: "Ignis", text: "Sem humano, sem cards. Só o corpo dele contra nós dois." },
    ],
    dialogueAfter: [
      { speaker: "Ignis", text: "Ele fugiu... mas olhou para trás. Vai voltar." },
      { speaker: "Edran Veyl", text: "Bom trabalho. Pegue esse metal e aprenda a aprimorar na forja." },
    ],
  },
  {
    id: "cap1-fase4",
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
      { speaker: "Tharok", text: "Estágio III, garoto. Não confunda desenvolvimento com invencibilidade." },
      { speaker: "Edran Veyl", text: "Sobreviva três rounds. Quero ver como você luta sem saída." },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Contra um estágio maior, a saída é a evolução temporária: sinergia cheia." },
      { speaker: "Tharok", text: "Agora a sinergia de vocês está destravada. Use com cabeça." },
    ],
  },
  {
    id: "cap1-fase5",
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
      { speaker: "Ignis", text: "Ele voltou. Mais forte — e sem medo dessa vez." },
      { speaker: "Aren Voss", text: "Então é agora: sinergia cheia e evolução temporária." },
    ],
    dialogueAfter: [
      { speaker: "Edran Veyl", text: "Vocês venceram um estágio II sozinhos. A Academia viu isso." },
      { speaker: "Ignis", text: "Que venha o próximo capítulo." },
    ],
  },
];

export function storyStageById(id: StoryStageId): StoryStageDef {
  return STORY_CHAPTER1.find((stage) => stage.id === id) ?? STORY_CHAPTER1[0];
}

/** Fase liberada: a primeira sempre; as outras, com a anterior feita. */
export function storyStageUnlocked(
  state: StoryState,
  stage: StoryStageDef
): boolean {
  if (stage.number === 1) return true;
  const previous = STORY_CHAPTER1[stage.number - 2];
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
      return snap.round > 3 || snap.playerHpPercent <= 20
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
  text: string;
  background: string;
  figure?: { name: string; stage: number; element: NexianElement };
}

export const STORY_PROLOGUE: PrologueScreen[] = [
  {
    title: "Ronan",
    text: "Aren Voss ia morrer no campo quando Ronan o arrastou para fora do fogo. \u201cVocê ainda deve uma vida ao mundo, garoto.\u201d",
    background: "/assets/historia/campo-missao.webp",
  },
  {
    title: "O ritual falhou",
    text: "Na Academia das Escamas Eternas, o ritual de vínculo não respondeu. Nenhum nexian escolheu Aren \u2014 e todos viram.",
    background: "/assets/historia/mapa-academia.webp",
  },
  {
    title: "Treino sem vínculo",
    text: "Sem sinergia, Aren treinou como alquimista: cartas, mana e teimosia. Kael e Mira já lutavam ao lado dos seus drakonys.",
    background: "/assets/historia/arena-academia.webp",
  },
  {
    title: "A missão",
    text: "Uma missão de campo saiu do controle. Um drakony fugitivo, um informante e nenhum parceiro para chamar.",
    background: "/assets/historia/esconderijo-fugitivo.webp",
  },
  {
    title: "Ignis escolhe",
    text: "Foi Ignis quem o escolheu no meio do caos \u2014 e Aren escolheu de volta. A sinergia nasceu ali. O capítulo 1 começa agora.",
    background: "/assets/historia/arena-academia.webp",
    figure: { name: "Ignis", stage: 1, element: "fire" },
  },
];
