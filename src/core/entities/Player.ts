import type { NexianCard } from "../types/CardsTypes";
import type {
  EquippedSkill,
  NexianProps,
  SkillCategory,
  SkillGrade,
  SkillRarity,
  SkillStat,
  SupportSlotState,
} from "../types/NexianTypes";
import {
  cloneSkillKit,
  MANIPULATION_STATS,
  GRADE_LABELS,
  RARITY_LABELS,
  rollSwapRarity,
  SKILL_CATEGORIES,
  SKILLS,
  skillUpgradeCost,
} from "../services/Skills";
import type { ItemBag } from "../types/Types";
import { Nexian } from "./Nexian";
import {
  EMPTY_HUMAN_STAT_POINTS,
  HUMAN_STAT_POINT_CAPS,
  HUMAN_STAT_POINTS_PER_LEVEL,
  type HumanGender,
  type HumanStatKey,
  type HumanStatPoints,
} from "./Human";
import {
  applyEconomyReward,
  devEconomyOverlay,
  dismantleYield,
  emptyEconomy,
  normalizeEconomy,
  regenEnergy,
  type EconomyReward,
  type EconomyState,
} from "../services/Economy";
import {
  FORGE,
  canAffordForge,
  forgeCapacityPercent,
  forgeAffixOptions,
  forgeCost,
  forgedCard,
  normalizeCardForge,
  payForgeCost,
  rollForgeGain,
  type CardForgeRecord,
  type ForgeAffix,
  type ForgeQuality,
} from "../services/Forge";
import { ALL_CARDS, cardByName } from "../../data/NexianCards";
import {
  CREATION,
  biologicalKindOf,
  creationCost,
  creationPieceType,
  forgeCreatedCard,
  parseScrollId,
  scrollMaterialId,
  type CreationRequest,
} from "../services/CardCreation";
import { materialById } from "../services/Economy";
import {
  activeBuild,
  displayNameWithNickname,
  evaluateBuilds,
  type BuildPiece,
  type BuildProgress,
} from "../services/AlchemistBuilds";
import {
  makeDevBuildTestDeck,
  type DevBuildGrade,
  type DevBuildTest,
} from "../services/DevBuildTest";
import {
  permanentEvolutionCost,
  type PermanentEvolutionCost,
} from "../services/NexianEvolution";
import {
  effectiveRelics,
  emptyRelicState,
  equippedRelicBonuses,
  normalizeRelics,
  raisedRelicGrade,
  relicAnnexSlots,
  relicDefById,
  relicGradeCost,
  rollRelic,
  sacrificeTerms,
  RELICS,
  type OwnedRelic,
  type RelicBonuses,
  type RelicState,
  type RelicType,
} from "../services/Relics";
import {
  normalizeSupportSquad,
  supportSlotBlockReason,
} from "../services/SupportSquad";
import {
  amberTemplate,
  chapterStarChestDue,
  normalizeStoryState,
  storyReward,
  supportUnlockReady,
  type ChapterStarChest,
  type StoryStageDef,
  type StoryState,
} from "../services/StoryMode";
import { createOwnedRelic } from "../services/Relics";
import {
  rollAttributeTraining,
  toggleTrainingLock,
  trainingCost,
  TRAINING,
  type AttributeTrainingState,
  type TrainableStat,
} from "../services/AttributeTraining";

/** Deck limit (Humberto, 22/12): collection can grow, deck cannot. */
export const MAX_DECK_CARDS = 14;

/**
 * Three decks (Humberto, 25/12): the starter deck plus two of
 * the player's own, built in the alchemist screen and switched
 * on the player page. Stored as card names; deckBattle stays
 * the active deck resolved to cards for battle.
 */
export interface DeckSlot {
  id: string;
  name: string;
  cards: string[];
  /** Especialização escolhida neste deck (02/01), quando há
   *  mais de uma conquistada; ausente = maior grau. */
  buildPiece?: BuildPiece;
}

const BUILD_PIECES: BuildPiece[] = [
  "shield",
  "chest",
  "helmet",
  "greaves",
  "gauntlets",
  "weapon",
];

export const DECK_SLOT_DEFS = [
  { id: "starter", name: "Deck Iniciante" },
  { id: "deck-2", name: "Deck 2" },
  { id: "deck-3", name: "Deck 3" },
] as const;

/** Sanitizes saved decks; legacy saves get their deck as starter. */
export function normalizeDecks(
  raw: unknown,
  legacyDeckNames: string[]
): DeckSlot[] {
  const saved = Array.isArray(raw) ? raw : [];
  return DECK_SLOT_DEFS.map((def, index) => {
    const entry = saved.find(
      (d) => d && typeof d === "object" && (d as DeckSlot).id === def.id
    ) as DeckSlot | undefined;
    const names =
      entry && Array.isArray(entry.cards)
        ? entry.cards
        : index === 0
          ? legacyDeckNames
          : [];
    return {
      id: def.id,
      name:
        entry && typeof entry.name === "string" && entry.name.trim()
          ? entry.name
          : def.name,
      cards: names.filter(
        (name): name is string => typeof name === "string" && name.length > 0
      ),
      buildPiece: BUILD_PIECES.includes(entry?.buildPiece as BuildPiece)
        ? entry?.buildPiece
        : undefined,
    };
  });
}

export interface PlayerProps {
  id: string;
  name: string;
  nexianSquad: Nexian[];
  deckBattle: NexianCard[];
  mana: number;
  bag: ItemBag[];
  nexiansAcquired: NexianProps[];
  cardsAcquired: NexianCard[];
  /** Vitórias acumuladas (progresso p/ escalar o oponente). Opcional p/ saves antigos. */
  battleWins?: number;
  /** Legacy human training level (pre-Fase 3 saves); human level now
   *  follows the partner nexian's level. Kept for save compatibility. */
  humanLevel?: number;
  /** The human's stat points (accuracy/resistance/critical bonus
   *  granted to the partner; Fase 3). Optional for old saves. */
  humanStats?: HumanStatPoints;
  /** Alchemist appearance chosen at creation; absent in old saves
   *  until the player chooses once on the dashboard. */
  humanGender?: HumanGender;
  /** Base economy (Fase 4): coins/jewels/energy/named materials. */
  economy?: EconomyState;
  /** Forge I (Fase 5): card name -> capacity %/affixes. */
  cardForge?: CardForgeRecord;
  /** Three decks (starter + two); absent in old saves. */
  decks?: DeckSlot[];
  activeDeckId?: string;
  /** Development key: every card unlocked for testing. */
  devAllCards?: boolean;
  /** Human relics (Fase 5.6): Manopla/Martelo/Orbe build. */
  relics?: RelicState;
  /** Player chose "não avisar de novo" when swapping a rare+ skill. */
  skillSwapWarningDisabled?: boolean;
  /** Player chose "não mostrar novamente" on the risky fuse popup. */
  fuseWarningDisabled?: boolean;
  /** Esquadra de suportes (Fase 9): 2 slots, configuração apenas. */
  supportSquad?: (SupportSlotState | null)[];
  /** Modo História (Fase 11): progresso, estrelas e desbloqueios. */
  story?: StoryState;
}

export interface PlayerDTO {
  id: string;
  name: string;
  nexianSquad: NexianProps[]; // DTO usa NexianProps
  deckBattle: NexianCard[];
  mana: number;
  bag: ItemBag[];
  nexiansAcquired: NexianProps[];
  cardsAcquired: NexianCard[];
  battleWins?: number;
  humanLevel?: number;
  humanStats?: HumanStatPoints;
  humanGender?: HumanGender;
  economy?: EconomyState;
  cardForge?: CardForgeRecord;
  decks?: DeckSlot[];
  activeDeckId?: string;
  devAllCards?: boolean;
  relics?: RelicState;
  skillSwapWarningDisabled?: boolean;
  fuseWarningDisabled?: boolean;
  supportSquad?: (SupportSlotState | null)[];
  story?: StoryState;
}

export class Player {
  private nexians: Nexian[];
  private activeNexianIndex: number = 0;
  /** Overlay em memória do painel DEV de builds; nunca entra
   *  em props/DTO/save. */
  private devBuildTestState: DevBuildTest | null = null;

  constructor(private props: PlayerProps) {
    // Validações iniciais
    if (!props.name) throw new Error("Nome do jogador é obrigatório");
    if (
      !props.nexianSquad ||
      props.nexianSquad.length === 0 ||
      props.nexianSquad.length > 3
    ) {
      throw new Error("O esquadrão deve ter entre 1 e 3 Nexians");
    }
    if (props.mana < 0) throw new Error("Mana não pode ser negativa");
    if (props.mana > 10) throw new Error("Mana não pode ser maior que 10.");

    // Inicializa nexians a partir de nexianSquad
    this.nexians = props.nexianSquad.map((nexian) => {
      if (nexian instanceof Nexian) {
        return nexian;
      }
      return new Nexian(nexian);
    });

    // DEV kit overlay follows the DEV key (25/12).
    for (const nexian of this.nexians)
      nexian.setDevSkillsEnabled(props.devAllCards === true);

    // Inicializa nexiansAcquired com os Nexians do esquadrão, se não estiverem presentes
    const nexianSquadProps = this.nexians.map((nexian) => nexian.toDTO());
    const uniqueNexiansAcquired = [
      ...new Map(
        [...(props.nexiansAcquired ?? []), ...nexianSquadProps].map((item) => [
          item.name,
          item,
        ])
      ).values(),
    ];

    // Inicializa props com valores padrão
    this.props = {
      ...props,
      bag: props.bag ?? [],
      cardsAcquired: props.cardsAcquired ?? [],
      deckBattle: props.deckBattle ?? [],
      nexiansAcquired: uniqueNexiansAcquired,
      mana: props.mana ?? 0,
      battleWins: props.battleWins ?? 0,
      humanLevel: props.humanLevel ?? 0,
      humanStats: props.humanStats
        ? { ...props.humanStats }
        : { ...EMPTY_HUMAN_STAT_POINTS },
      economy: props.economy
        ? normalizeEconomy(props.economy, undefined, props.battleWins ?? 0)
        : emptyEconomy(),
      cardForge: normalizeCardForge(props.cardForge),
      decks: normalizeDecks(
        props.decks,
        (props.deckBattle ?? []).map((card) => card.name)
      ),
      activeDeckId: DECK_SLOT_DEFS.some((d) => d.id === props.activeDeckId)
        ? props.activeDeckId
        : DECK_SLOT_DEFS[0].id,
      devAllCards: props.devAllCards === true,
      skillSwapWarningDisabled: props.skillSwapWarningDisabled === true,
      fuseWarningDisabled: props.fuseWarningDisabled === true,
      supportSquad: normalizeSupportSquad(
        props.supportSquad,
        this.nexians[0].name
      ),
      // Sem história no save = save antigo: tudo aberto.
      story: normalizeStoryState(props.story),
      relics: normalizeRelics(
        props.relics,
        (props.economy ? normalizeEconomy(props.economy, undefined, props.battleWins ?? 0) : emptyEconomy()).artifacts
      ),
      name: props.name,
    };
    // Forge state applies over the base cards everywhere (Fase 5):
    // collection and the active deck carry the forged result.
    this.props.cardsAcquired = this.props.cardsAcquired.map((card) =>
      forgedCard(card, this.props.cardForge ?? {})
    );
    this.syncActiveDeck();

    this.validateDeck();
  }

  // Getters
  get id() {
    return this.props.id;
  }

  get name() {
    return this.props.name;
  }

  /** Build ativa do deck de batalha, com a escolha salva nele. */
  get activeBuild(): BuildProgress | null {
    if (this.devBuildTestState) {
      return activeBuild(
        this.devBuildTestState.cards,
        this.devBuildTestState.piece
      );
    }
    return activeBuild(this.props.deckBattle, this.activeDeck.buildPiece);
  }

  get devBuildTest(): DevBuildTest | null {
    return this.devBuildTestState
      ? {
          ...this.devBuildTestState,
          cards: [...this.devBuildTestState.cards],
        }
      : null;
  }

  /** DEV only: monta deck temporário da build/grau escolhidos. */
  setDevBuildTest(piece: BuildPiece, grade: DevBuildGrade): boolean {
    if (!this.devAllCards) return false;
    this.devBuildTestState = {
      piece,
      grade,
      cards: makeDevBuildTestDeck(piece, grade, MAX_DECK_CARDS),
    };
    return true;
  }

  clearDevBuildTest(): void {
    this.devBuildTestState = null;
  }

  /**
   * Nome como rótulo (02/01): primeiro nome + alcunha ativa
   * do deck de batalha; sem alcunha, o nome salvo inteiro.
   */
  get displayName(): string {
    return displayNameWithNickname(
      this.props.name,
      this.activeBuild?.nickname
    );
  }

  get nexianSquad() {
    return [...this.nexians];
  }

  get activeNexian() {
    return this.nexians[this.activeNexianIndex];
  }

  get mainNexian() {
    return this.nexians[0];
  }

  get allNexians() {
    return [...this.nexians];
  }

  get currentActiveNexianIndex() {
    return this.activeNexianIndex;
  }

  get deckBattle() {
    return this.devBuildTestState
      ? [...this.devBuildTestState.cards]
      : [...this.props.deckBattle];
  }

  get cardsAcquired() {
    return [...this.props.cardsAcquired];
  }

  /** The three decks, resolved to forged cards. */
  get decks(): (DeckSlot & { resolved: NexianCard[] })[] {
    return (this.props.decks ?? []).map((deck) => ({
      ...deck,
      cards: [...deck.cards],
      resolved:
        this.devBuildTestState && deck.id === this.activeDeckId
          ? [...this.devBuildTestState.cards]
          : this.resolveDeck(deck.cards),
    }));
  }

  get activeDeckId(): string {
    return this.props.activeDeckId ?? DECK_SLOT_DEFS[0].id;
  }

  get activeDeck(): DeckSlot {
    const deck =
      this.props.decks?.find((d) => d.id === this.activeDeckId) ??
      this.props.decks?.[0];
    return deck
      ? { ...deck, cards: [...deck.cards] }
      : { id: DECK_SLOT_DEFS[0].id, name: DECK_SLOT_DEFS[0].name, cards: [] };
  }

  /** Development key: every card unlocked for testing. */
  get devAllCards(): boolean {
    return this.props.devAllCards === true;
  }

  setDevAllCards(enabled: boolean): void {
    if (!enabled) this.clearDevBuildTest();
    this.props.devAllCards = enabled;
    for (const nexian of this.nexians) nexian.setDevSkillsEnabled(enabled);
    this.syncActiveDeck();
  }

  /**
   * DEV only: test level preset (1/15/35/60/80) on the partner
   * overlay. Evolution gates, opponent scaling and EXP display
   * read it; the real level/EXP/stats stay untouched and
   * turning the key off returns to them.
   */
  setDevLevel(level: number): boolean {
    if (!this.devAllCards) return false;
    return this.activeNexian.setDevLevel(level);
  }

  get skillSwapWarningDisabled(): boolean {
    return this.props.skillSwapWarningDisabled === true;
  }

  setSkillSwapWarningDisabled(disabled: boolean): void {
    this.props.skillSwapWarningDisabled = disabled;
  }

  get fuseWarningDisabled(): boolean {
    return this.props.fuseWarningDisabled === true;
  }

  setFuseWarningDisabled(disabled: boolean): void {
    this.props.fuseWarningDisabled = disabled;
  }

  /** Esquadra de suportes (Fase 9): sempre 2 slots. */
  get supportSquad(): (SupportSlotState | null)[] {
    return (this.props.supportSquad ?? [null, null]).map((support) =>
      support ? { ...support, skill: { ...support.skill } } : null
    );
  }

  /**
   * Configura (ou limpa, com null) um slot de suporte. Principal,
   * nexian repetido e ação repetida na mesma categoria recusam
   * com o motivo, sem tocar no slot.
   */
  setSupport(
    slotIndex: number,
    support: SupportSlotState | null
  ): { ok: true } | { ok: false; reason: string } {
    if (slotIndex < 0 || slotIndex > 1)
      return { ok: false, reason: "Slot de suporte inválido." };
    if (slotIndex === 1 && support && !this.storyUnlocked("supportSecond"))
      return {
        ok: false,
        reason: "Segundo slot abre na fase 13 da história.",
      };
    const squad = this.supportSquad;
    if (support) {
      const reason = supportSlotBlockReason(
        squad,
        slotIndex,
        support,
        this.mainNexian.name
      );
      if (reason) return { ok: false, reason };
    }
    squad[slotIndex] = support
      ? { ...support, skill: { ...support.skill } }
      : null;
    this.props.supportSquad = squad;
    return { ok: true };
  }

  /** Esvazia a esquadra (suporte ainda travado na história). */
  clearSupportSquad(): void {
    this.props.supportSquad = [null, null];
  }

  /** Modo História (Fase 11): progresso sempre normalizado. */
  get story(): StoryState {
    const state = normalizeStoryState(this.props.story);
    return {
      ...state,
      stars: { ...state.stars },
      completed: [...state.completed],
      unlocks: { ...state.unlocks },
    };
  }

  /** Desbloqueio da história; a chave DEV abre tudo p/ testar. */
  storyUnlocked(
    key:
      | "deck"
      | "forgeImprove"
      | "forgeCreate"
      | "forgeFuse"
      | "relics"
      | "synergy"
      | "support"
      | "supportSecond"
  ): boolean {
    if (this.devAllCards) return true;
    if (key === "support")
      return supportUnlockReady(this.story, this.mainNexian.level);
    return this.story.unlocks[key];
  }

  /** Marca o prólogo como visto (pulável, revê pelo mapa). */
  markPrologueSeen(): void {
    this.props.story = { ...this.story, prologueSeen: true };
  }

  /** Explicação dos pontos vista na primeira ida ao início. */
  markHomePointsGuideSeen(): void {
    this.props.story = { ...this.story, homePointsGuideSeen: true };
  }

  /** Gasta energia do save real (DEV não paga); false se faltar. */
  spendEnergy(amount: number): boolean {
    if (amount <= 0 || this.devAllCards) return true;
    const economy = this.realEconomy;
    if (economy.energy < amount) return false;
    this.props.economy = { ...economy, energy: economy.energy - amount };
    return true;
  }

  /**
   * Conclui uma fase da história: recompensa (estrela nova paga
   * uma vez), XP, desbloqueio da fase e a relíquia básica que o
   * professor entrega na fase 4. Idempotente por conclusão —
   * repetir paga a recompensa de repetição, nunca a cheia.
   */
  completeStoryStage(
    stage: StoryStageDef,
    earnedStars: number
  ): {
    reward: ReturnType<typeof storyReward>;
    stars: number;
    levelsGained: number;
    relicGranted: boolean;
    amberGranted: boolean;
    cardsGranted: string[];
    /** Baú especial de 3 estrelas no capítulo inteiro, se fechou agora. */
    starChest: ChapterStarChest | null;
  } {
    const state = this.story;
    const previousStars = state.stars[stage.id] ?? 0;
    const stars = Math.max(previousStars, Math.min(3, earnedStars));
    const firstCompletion = !state.completed.includes(stage.id);
    const reward = storyReward(stage, previousStars, stars, firstCompletion);

    state.stars[stage.id] = stars;
    if (firstCompletion) state.completed.push(stage.id);
    if (stage.number >= 1) state.unlocks.deck = true;
    // Missão 2 (31/12): forja de aprimorar e relíquias abrem
    // na aula do Edran, com material para usar na hora.
    if (stage.number >= 2) {
      state.unlocks.forgeImprove = true;
      state.unlocks.relics = true;
      state.unlocks.synergy = true;
    }
    if (stage.number >= 6) state.unlocks.forgeCreate = true;
    if (stage.number >= 7) state.unlocks.forgeFuse = true;
    if (stage.number >= 13) state.unlocks.supportSecond = true;
    if (stage.id === "cap2-fase5") state.secondMapCompleted = true;
    this.props.story = state;

    this.applyEconomyReward({
      coins: reward.coins,
      materials: reward.materials,
    });
    // Baú especial (31/12): 3 estrelas em todas as fases do
    // capítulo pagam uma vez, na conclusão que fecha o capítulo.
    const starChest = chapterStarChestDue(state, stage.chapter);
    if (starChest) {
      state.starChestsClaimed = [...state.starChestsClaimed, stage.chapter];
      this.props.story = state;
      this.applyEconomyReward({
        coins: starChest.coins,
        materials: starChest.materials,
      });
    }
    const { levelsGained } =
      reward.xp > 0
        ? this.mainNexian.gainExp(reward.xp)
        : { levelsGained: 0 };

    // Missão 2: uma relíquia comum grau I de cada categoria no
    // inventário, nada equipado — quem equipa é o jogador, no
    // guia do Edran.
    let relicGranted = false;
    if (firstCompletion && stage.number === 2) {
      const relics = this.relics;
      const grants: [string, string][] = [
        ["story-relic-gauntlet", "gauntlet-synergy"],
        ["story-relic-hammer", "hammer-weapon"],
        ["story-relic-orb", "orb-element"],
      ];
      for (const [uid, defId] of grants) {
        const type = relicDefById(defId)?.type;
        if (
          !relics.owned.some((r) => r.uid === uid) &&
          !relics.owned.some((r) => relicDefById(r.defId)?.type === type)
        ) {
          relics.owned.push(createOwnedRelic(uid, defId, "common", () => 0));
          relicGranted = true;
        }
      }
      if (relicGranted) this.props.relics = relics;
    }
    // Cards da fase (cap.1 completa o deck), uma vez só.
    const cardsGranted: string[] = [];
    if (firstCompletion && stage.rewardCards?.length) {
      const owned = [...this.props.cardsAcquired];
      for (const name of stage.rewardCards) {
        if (!owned.some((c) => c.name === name)) {
          const card = cardByName(name);
          if (card) { owned.push({ ...card }); cardsGranted.push(name); }
        }
      }
      this.props.cardsAcquired = owned;
    }
    // Exame final: Amber entra na esquadra como suporte e a
    // trava abre (nível 10 pelo XP do capítulo 2). Uma vez só.
    let amberGranted = false;
    if (stage.id === "cap2-fase5" && firstCompletion) {
      const after = this.story;
      after.amberGranted = true;
      after.secondMapCompleted = true;
      if (this.mainNexian.level >= 10) after.unlocks.support = true;
      this.props.story = after;
      if (!this.props.nexiansAcquired.some((n) => n.name === "Amber")) {
        this.props.nexiansAcquired = [
          ...this.props.nexiansAcquired,
          amberTemplate(),
        ];
      }
      amberGranted = true;
    }
    return { reward, stars, levelsGained, relicGranted, amberGranted, cardsGranted, starChest };
  }

  /** Spends materials from the real save, unless DEV overlay pays. */
  private payMaterials(costs: Record<string, number>): boolean {
    for (const [id, qty] of Object.entries(costs))
      if ((this.economy.materials[id] ?? 0) < qty) return false;
    if (!this.devAllCards) {
      const economy = this.realEconomy;
      const materials = { ...economy.materials };
      for (const [id, qty] of Object.entries(costs)) {
        materials[id] = (materials[id] ?? 0) - qty;
        if (materials[id] <= 0) delete materials[id];
      }
      this.props.economy = { ...economy, materials };
    }
    return true;
  }

  /**
   * Fase 8 permanent evolution (Ignis only): guaranteed, manual
   * and irreversible. Coins/materials are checked against the
   * economy in force and paid from the real save only when the
   * DEV key is off; with DEV on, cost and stage both land on the
   * overlays and the real save is untouched.
   */
  evolveActiveNexian():
    | { ok: true; stage: number; cost: PermanentEvolutionCost }
    | { ok: false; reason: string } {
    const nexian = this.activeNexian;
    const cost = permanentEvolutionCost(nexian.name, nexian.permanentStage);
    if (!cost)
      return {
        ok: false,
        reason:
          nexian.name === "Ignis"
            ? "Ignis já está no estágio máximo."
            : "Evolução permanente ainda só existe para o Ignis.",
      };
    if (nexian.level < cost.level)
      return {
        ok: false,
        reason: `Evoluir para o estágio ${cost.stage} pede nível ${cost.level} (atual: ${nexian.level}).`,
      };
    if (this.economy.coins < cost.coins)
      return {
        ok: false,
        reason: `Moedas insuficientes: evoluir custa ${cost.coins}.`,
      };
    for (const material of cost.materials) {
      if ((this.economy.materials[material.materialId] ?? 0) < material.quantity)
        return {
          ok: false,
          reason: `${materialById(material.materialId)?.name ?? material.materialId} insuficiente: evoluir pede ${material.quantity}.`,
        };
    }
    if (!this.devAllCards) {
      const economy = this.realEconomy;
      const materials = { ...economy.materials };
      const seen = new Set(economy.seenMaterialIds);
      for (const material of cost.materials) {
        materials[material.materialId] =
          (materials[material.materialId] ?? 0) - material.quantity;
        if (materials[material.materialId] <= 0)
          delete materials[material.materialId];
        seen.add(material.materialId);
      }
      this.props.economy = {
        ...economy,
        coins: economy.coins - cost.coins,
        materials,
        seenMaterialIds: [...seen],
      };
    }
    if (!nexian.evolvePermanent())
      return { ok: false, reason: "Não foi possível evoluir agora." };
    return { ok: true, stage: nexian.permanentStage, cost };
  }

  /**
   * Raises one mounted skill a grade with Essência Elemental
   * (generic). Rarity caps the grade. DEV edits land on the DEV
   * kit overlay and spend the DEV balances, never the real save.
   */
  upgradeSkill(
    slotIndex: number
  ):
    | { ok: true; skill: EquippedSkill; cost: number }
    | { ok: false; reason: string } {
    const nexian = this.activeNexian;
    const kit = nexian.effectiveSkillKit;
    const slot = kit?.slots[slotIndex];
    if (!kit || !slot) return { ok: false, reason: "Habilidade não encontrada." };
    const cost = skillUpgradeCost(slot);
    if (cost === null)
      return {
        ok: false,
        reason: `Habilidade ${RARITY_LABELS[slot.rarity]} não passa do grau ${GRADE_LABELS[SKILLS.gradeCapByRarity[slot.rarity]]}. Troque a habilidade para tentar uma raridade maior.`,
      };
    if (!this.payMaterials({ [SKILLS.essenceMaterialId]: cost }))
      return {
        ok: false,
        reason: `Essência Elemental insuficiente: subir o grau custa ${cost}.`,
      };
    const upgraded: EquippedSkill = {
      ...slot,
      grade: (slot.grade + 1) as SkillGrade,
    };
    kit.slots[slotIndex] = upgraded;
    nexian.setSkillKit(kit);
    return { ok: true, skill: upgraded, cost };
  }

  /**
   * Swaps one mounted skill for another element + category inside
   * the nexian's own elements. Costs 1 Cristal Elemental of the
   * NEW element, rolls the new rarity and restarts at grade I.
   */
  swapSkill(
    slotIndex: number,
    element: EquippedSkill["element"],
    category: SkillCategory,
    stat?: SkillStat,
    random: () => number = Math.random
  ):
    | { ok: true; skill: EquippedSkill }
    | { ok: false; reason: string } {
    const nexian = this.activeNexian;
    const kit = nexian.effectiveSkillKit;
    if (!kit?.slots[slotIndex])
      return { ok: false, reason: "Habilidade não encontrada." };
    const elements = [nexian.element, nexian.secondaryElement].filter(Boolean);
    if (!elements.includes(element))
      return {
        ok: false,
        reason: "O kit só monta dentro dos elementos do nexian.",
      };
    if (!SKILL_CATEGORIES.includes(category))
      return { ok: false, reason: "Categoria desconhecida." };
    if (
      category === "manipulation" &&
      stat !== undefined &&
      !MANIPULATION_STATS.includes(stat)
    )
      return { ok: false, reason: "Atributo desconhecido para Manipulação." };
    const crystalId = `crystal-${element}`;
    if (!this.payMaterials({ [crystalId]: SKILLS.crystalCostPerSwap }))
      return {
        ok: false,
        reason: `Falta Cristal Elemental desse elemento para trocar.`,
      };
    const skill: EquippedSkill = {
      element,
      category,
      rarity: rollSwapRarity(random),
      grade: 1,
      stat: category === "manipulation" ? stat ?? "elementalAtk" : undefined,
    };
    const next = cloneSkillKit(kit);
    next.slots[slotIndex] = skill;
    nexian.setSkillKit(next);
    return { ok: true, skill };
  }

  /**
   * DEV only: sets rarity/grade directly for testing. Writes the
   * DEV kit overlay only; the real kit and save stay untouched.
   */
  setDevSkill(
    slotIndex: number,
    patch: { rarity?: SkillRarity; grade?: SkillGrade }
  ): boolean {
    if (!this.devAllCards) return false;
    const nexian = this.activeNexian;
    const kit = nexian.effectiveSkillKit;
    const slot = kit?.slots[slotIndex];
    if (!kit || !slot) return false;
    const rarity = patch.rarity ?? slot.rarity;
    const grade = Math.min(
      patch.grade ?? slot.grade,
      SKILLS.gradeCapByRarity[rarity]
    ) as SkillGrade;
    const next = cloneSkillKit(kit);
    next.slots[slotIndex] = { ...slot, rarity, grade };
    nexian.setSkillKit(next);
    return true;
  }

  /**
   * Collection the player can actually use: real copies plus,
   * with the development key on, one dev copy of every card not
   * yet owned (marked devOnly, never dismantles).
   */
  get effectiveCards(): NexianCard[] {
    const owned = this.props.cardsAcquired;
    if (!this.devAllCards) return [...owned];
    const ownedNames = new Set(owned.map((c) => c.name));
    const devCopies = ALL_CARDS.filter((c) => !ownedNames.has(c.name)).map(
      (card) => ({
        ...forgedCard(card, this.props.cardForge ?? {}),
        devOnly: true,
      })
    );
    return [...owned, ...devCopies];
  }

  /** Copies usable in a deck (real + dev), by card name. */
  usableCopies(cardName: string): number {
    return this.effectiveCards.filter((c) => c.name === cardName).length;
  }

  private resolveDeck(names: string[]): NexianCard[] {
    const ownedNames = new Set(this.props.cardsAcquired.map((c) => c.name));
    const seen = new Set<string>();
    return names
      .map(
        (name) =>
          this.props.cardsAcquired.find((c) => c.name === name) ??
          cardByName(name)
      )
      .filter((card): card is NexianCard => !!card)
      .map((card) => {
        const forged = forgedCard(card, this.props.cardForge ?? {});
        const devOnly = this.devAllCards && !ownedNames.has(card.name);
        // First copy keeps its identity; duplicates get their own
        // object so each deck slot stays usable.
        if (!seen.has(card.name) && !devOnly && forged === card) {
          seen.add(card.name);
          return card;
        }
        seen.add(card.name);
        return { ...forged, ...(devOnly ? { devOnly: true } : {}) };
      });
  }

  private syncActiveDeck(): void {
    this.props.deckBattle = this.resolveDeck(this.activeDeck.cards);
  }

  /** Switches the active deck (player page / alchemist). */
  setActiveDeck(deckId: string): boolean {
    if (!this.props.decks?.some((d) => d.id === deckId)) return false;
    this.clearDevBuildTest();
    this.props.activeDeckId = deckId;
    this.syncActiveDeck();
    return true;
  }

  /**
   * Escolhe a especialização ativa de um deck (02/01): só
   * vale peça já conquistada naquele deck; a escolha persiste
   * no slot e a batalha lê dela. Se o deck for editado e a
   * peça deixar de estar conquistada, activeBuild cai para a
   * de maior grau.
   */
  setDeckBuild(deckId: string, piece: BuildPiece): boolean {
    this.clearDevBuildTest();
    const decks = this.props.decks ?? [];
    const index = decks.findIndex((d) => d.id === deckId);
    if (index === -1) return false;
    const conquered = evaluateBuilds(
      this.resolveDeck(decks[index].cards)
    ).some((b) => b.definition.piece === piece && b.grade > 0);
    if (!conquered) return false;
    decks[index] = { ...decks[index], buildPiece: piece };
    this.props.decks = decks;
    return true;
  }

  /** Saves one deck's cards; the active deck follows at once. */
  updateDeck(deckId: string, cards: NexianCard[]): void {
    this.clearDevBuildTest();
    if (!Array.isArray(cards)) throw new Error("O deck deve ser um array");
    if (cards.some((card) => !card?.name))
      throw new Error("Cartas inválidas no deck");
    if (cards.length > MAX_DECK_CARDS)
      throw new Error(`O deck pode ter no máximo ${MAX_DECK_CARDS} cartas`);
    if (!this.deckFitsCollection(cards)) {
      throw new Error("Algumas cartas do deck não estão em cardsAcquired");
    }
    const decks = this.props.decks ?? normalizeDecks(undefined, []);
    const index = decks.findIndex((d) => d.id === deckId);
    if (index === -1) throw new Error("Deck não encontrado");
    decks[index] = { ...decks[index], cards: cards.map((c) => c.name) };
    this.props.decks = decks;
    if (deckId === this.activeDeckId) this.syncActiveDeck();
  }

  get battleWins() {
    return this.props.battleWins ?? 0;
  }

  get humanLevel() {
    return this.props.humanLevel ?? 0;
  }

  /** The human's stat points — the human raises the partner's stats. */
  get humanStats(): HumanStatPoints {
    // Merge over empty so old saves (only the 3 original stats)
    // read 0 in the stats added on 28/12 instead of undefined.
    return { ...EMPTY_HUMAN_STAT_POINTS, ...(this.props.humanStats ?? {}) };
  }

  get humanGender(): HumanGender | undefined {
    return this.props.humanGender;
  }

  setHumanGender(gender: HumanGender): void {
    this.props.humanGender = gender;
  }

  /** Level up grants the human stat points to distribute. */
  grantHumanStatPoints(levelsGained: number): number {
    const gained =
      Math.max(0, Math.floor(levelsGained)) * HUMAN_STAT_POINTS_PER_LEVEL;
    const stats = this.humanStats;
    stats.unspent += gained;
    this.props.humanStats = stats;
    return gained;
  }

  /** Spends one unspent point of the human into a stat. */
  distributeHumanStatPoint(key: HumanStatKey): boolean {
    const stats = this.humanStats;
    if (stats.unspent <= 0) return false;
    if (stats[key] >= HUMAN_STAT_POINT_CAPS[key]) return false;
    stats.unspent -= 1;
    stats[key] += 1;
    this.props.humanStats = stats;
    return true;
  }

  /** Attribute training state of the partner nexian (25/12). */
  get attributeTraining(): AttributeTrainingState {
    return this.activeNexian.training;
  }

  /** Vigor cost of the next training session. */
  get attributeTrainingCost(): number {
    return trainingCost(this.attributeTraining);
  }

  /**
   * One training session: spends Cristal de Vigor (DEV overlay
   * when the key is on, never the real save) and rolls luck on
   * every unlocked attribute of the partner.
   */
  trainAttributes(
    random: () => number = Math.random
  ):
    | { ok: true; cost: number; deltas: Record<TrainableStat, number> }
    | { ok: false; reason: string } {
    const cost = this.attributeTrainingCost;
    const owned = this.economy.materials[TRAINING.materialId] ?? 0;
    if (owned < cost) {
      return {
        ok: false,
        reason: `Cristal de Vigor insuficiente: o treino custa ${cost}.`,
      };
    }
    if (!this.devAllCards) {
      const economy = this.realEconomy;
      const materials = { ...economy.materials };
      materials[TRAINING.materialId] =
        (materials[TRAINING.materialId] ?? 0) - cost;
      if (materials[TRAINING.materialId] <= 0)
        delete materials[TRAINING.materialId];
      this.props.economy = { ...economy, materials };
    }
    const roll = rollAttributeTraining(this.attributeTraining, random);
    this.activeNexian.setTraining(roll.state);
    return { ok: true, cost, deltas: roll.deltas };
  }

  /** Opens/closes one attribute lock (click). */
  toggleAttributeLock(
    stat: TrainableStat
  ): { ok: true } | { ok: false; reason: string } {
    const result = toggleTrainingLock(this.attributeTraining, stat);
    if (!result.ok) return result;
    this.activeNexian.setTraining(result.state);
    return { ok: true };
  }

  registerWin(): number {
    this.props.battleWins = this.battleWins + 1;
    return this.props.battleWins;
  }

  /**
   * Real economy, exactly as saved (energy regen applied).
   * Persistence and rewards always use this — the DEV overlay
   * never contaminates the save.
   */
  get realEconomy(): EconomyState {
    const current = regenEnergy(this.props.economy ?? emptyEconomy());
    this.props.economy = current;
    return {
      ...current,
      materials: { ...current.materials },
      seenMaterialIds: [...current.seenMaterialIds],
      artifacts: current.artifacts.map((artifact) => ({ ...artifact })),
    };
  }

  /**
   * Economy for display/spending: with the DEV key on, generous
   * DEV balances overlay the real ones (Humberto, 25/12).
   */
  get economy(): EconomyState {
    const real = this.realEconomy;
    return this.devAllCards ? devEconomyOverlay(real) : real;
  }

  /** Rewards always land on the real save, DEV key or not. */
  applyEconomyReward(reward: EconomyReward): void {
    this.props.economy = applyEconomyReward(this.realEconomy, reward);
  }

  /**
   * Dismantles ONE duplicate copy into its family material. The last
   * copy never dismantles, and a copy sitting in the deck is kept:
   * only a spare beyond deck use can go.
   */
  dismantleDuplicate(
    cardName: string
  ): ReturnType<typeof dismantleYield> | null {
    const owned = this.props.cardsAcquired.filter((c) => c.name === cardName);
    // A copy used by ANY of the three decks is kept; dev copies
    // are not real and never dismantle.
    const inDeck = Math.max(
      0,
      ...(this.props.decks ?? []).map(
        (deck) => deck.cards.filter((name) => name === cardName).length
      )
    );
    if (owned.length <= Math.max(1, inDeck)) return null;
    const card = owned[owned.length - 1];
    const index = this.props.cardsAcquired.lastIndexOf(card);
    this.props.cardsAcquired = this.props.cardsAcquired.filter((_, i) => i !== index);
    const gained = dismantleYield(card);
    this.applyEconomyReward({
      coins: 0,
      materials: Object.fromEntries(
        gained.materials.map((m) => [m.materialId, m.quantity])
      ),
    });
    return gained;
  }

  /** Real relic state, exactly as saved (DEV copies never enter it). */
  get relics(): RelicState {
    const state = this.props.relics ?? emptyRelicState();
    return {
      owned: state.owned.map((r) => ({ ...r })),
      equipped: { ...state.equipped },
      annexed: {
        gauntlet: [...(state.annexed?.gauntlet ?? [null, null])],
        hammer: [...(state.annexed?.hammer ?? [null, null])],
        orb: [...(state.annexed?.orb ?? [null, null])],
      },
      devOwned: state.devOwned.map((r) => ({ ...r })),
      consumedDevUids: [...state.consumedDevUids],
    };
  }

  /** Relics usable now: real collection plus DEV copies when key on. */
  get effectiveRelics(): OwnedRelic[] {
    return effectiveRelics(this.relics, this.devAllCards);
  }

  /** Equipped relic bonuses for battle (caps applied). */
  relicBonuses(): RelicBonuses {
    return equippedRelicBonuses(this.relics, this.devAllCards);
  }

  /** Equips one relic in its type slot (null clears the slot). */
  equipRelic(type: RelicType, uid: string | null): boolean {
    const state = this.relics;
    if (uid !== null) {
      const relic = this.effectiveRelics.find((r) => r.uid === uid);
      const def = relic ? relicDefById(relic.defId) : undefined;
      if (!relic || !def || def.type !== type) return false;
      // A copy annexed anywhere cannot become a main until
      // it leaves the annex slot (28/12).
      const annexedElsewhere = (Object.keys(state.annexed) as RelicType[]).some(
        (t) => state.annexed[t].includes(uid)
      );
      if (annexedElsewhere && state.equipped[type] !== uid) return false;
    }
    if (state.equipped[type] !== uid) {
      // Annexes belong to the main that opened them.
      state.annexed[type] = [null, null];
    }
    state.equipped[type] = uid;
    this.props.relics = state;
    return true;
  }

  /**
   * Annexes a Legado to the equipped Legado main (28/12):
   * slot 0 opens at Grau II (50% effect), slot 1 at Grau III
   * (25%); only a Legado of the same category (another family
   * is fine, 28/12) annexes, never a
   * main or a copy already annexed. Null clears the slot.
   */
  annexRelic(type: RelicType, slot: number, uid: string | null): boolean {
    const state = this.relics;
    if (slot < 0 || slot > 1) return false;
    if (uid === null) {
      state.annexed[type][slot] = null;
      this.props.relics = state;
      return true;
    }
    const usable = this.effectiveRelics;
    const mainUid = state.equipped[type];
    const main = mainUid ? usable.find((r) => r.uid === mainUid) : undefined;
    const annex = usable.find((r) => r.uid === uid);
    if (!main || !annex) return false;
    if (relicAnnexSlots(main) <= slot) return false;
    if (annex.rarity !== "legacy" || relicDefById(annex.defId)?.type !== type)
      return false;
    if (Boolean(annex.devOnly) !== Boolean(main.devOnly)) return false;
    if (Object.values(state.equipped).includes(uid)) return false;
    const already = (Object.keys(state.annexed) as RelicType[]).some((t) =>
      state.annexed[t].some((u, i) => u === uid && !(t === type && i === slot))
    );
    if (already) return false;
    state.annexed[type][slot] = uid;
    this.props.relics = state;
    return true;
  }

  /**
   * Improves one copy's grade (28/12): Fragmento de Relíquia
   * + coins, deterministic -- values rise to the next grade
   * inside the band, never down. DEV copies improve in the
   * DEV overlay and spend DEV balances, never the real save.
   */
  improveRelicGrade(
    uid: string
  ):
    | { ok: true; relic: OwnedRelic; fragments: number; coins: number }
    | { ok: false; reason: string } {
    const relic = this.effectiveRelics.find((r) => r.uid === uid);
    if (!relic) return { ok: false, reason: "Você não tem essa relíquia." };
    const cost = relicGradeCost(relic);
    const raised = raisedRelicGrade(relic);
    if (!cost || !raised)
      return { ok: false, reason: "Essa relíquia já está no Grau III." };
    if (this.economy.coins < cost.coins)
      return {
        ok: false,
        reason: `Moedas insuficientes: melhorar custa ${cost.coins}.`,
      };
    if (
      (this.economy.materials[RELICS.gradeMaterialId] ?? 0) < cost.fragments
    )
      return {
        ok: false,
        reason: `Fragmento de Relíquia insuficiente: melhorar custa ${cost.fragments}.`,
      };
    const state = this.relics;
    let result = raised;
    if (relic.devOnly) {
      const inDevOwned = state.devOwned.some((r) => r.uid === uid);
      if (inDevOwned) {
        state.devOwned = state.devOwned.map((r) => (r.uid === uid ? raised : r));
      } else {
        // Generated DEV copy: the improved copy persists in
        // devOwned and the seeded original is consumed.
        result = { ...raised, uid: `dev-grade-${uid}-${cost.nextGrade}` };
        state.consumedDevUids.push(uid);
        state.devOwned.push(result);
        for (const type of Object.keys(state.equipped) as RelicType[]) {
          if (state.equipped[type] === uid) state.equipped[type] = result.uid;
          state.annexed[type] = state.annexed[type].map((u) =>
            u === uid ? result.uid : u
          );
        }
      }
    } else {
      state.owned = state.owned.map((r) => (r.uid === uid ? raised : r));
    }
    this.props.relics = state;
    if (!this.devAllCards) {
      const economy = this.realEconomy;
      const materials = { ...economy.materials };
      materials[RELICS.gradeMaterialId] =
        (materials[RELICS.gradeMaterialId] ?? 0) - cost.fragments;
      if (materials[RELICS.gradeMaterialId] <= 0)
        delete materials[RELICS.gradeMaterialId];
      this.props.economy = {
        ...economy,
        coins: economy.coins - cost.coins,
        materials,
      };
    }
    return { ok: true, relic: result, fragments: cost.fragments, coins: cost.coins };
  }

  /**
   * Sacrifice (Fase 5.6): ANY 3 relics of the same rarity as
   * the main one raise it one step (27/12 night -- type and
   * family no longer matter), keeping its family and
   * rerolling its attributes inside the new band. Common ->
   * rare 85%, rare -> legendary 50%, legendary -> Legado 30%
   * or guaranteed spending jewels (main kept with its rolls
   * and sacrifices lost on failure). DEV copies sacrifice among
   * themselves and never touch the real collection; with the DEV
   * key on, jewels come from the overlay, never the real save.
   */
  sacrificeRelic(
    mainUid: string,
    sacrificeUids: string[],
    random: () => number = Math.random,
    legacyWithJewels = true
  ):
    | {
        ok: true;
        success: boolean;
        chance: number;
        jewelCost: number;
        /** A relíquia criada na subida (ou a principal mantida). */
        relic: OwnedRelic;
      }
    | { ok: false; reason: string } {
    const usable = this.effectiveRelics;
    const main = usable.find((r) => r.uid === mainUid);
    if (!main) return { ok: false, reason: "Você não tem essa relíquia." };
    const mainDef = relicDefById(main.defId);
    if (!mainDef) return { ok: false, reason: "Relíquia desconhecida." };
    const terms = sacrificeTerms(main.rarity, legacyWithJewels);
    if (!terms)
      return { ok: false, reason: "Relíquia de Legado já está no topo." };
    const unique = [...new Set(sacrificeUids)];
    if (unique.length !== RELICS.sacrificeCount)
      return {
        ok: false,
        reason: `Escolha ${RELICS.sacrificeCount} relíquias para sacrificar.`,
      };
    if (unique.includes(mainUid))
      return { ok: false, reason: "A principal não pode ser sacrificada." };
    const state = this.relics;
    const equippedUids = new Set(
      Object.values(state.equipped).filter(Boolean) as string[]
    );
    const annexedUids = new Set(
      Object.values(state.annexed).flat().filter(Boolean) as string[]
    );
    const sacrifices: OwnedRelic[] = [];
    for (const uid of unique) {
      const relic = usable.find((r) => r.uid === uid);
      const def = relic ? relicDefById(relic.defId) : undefined;
      if (!relic || !def)
        return { ok: false, reason: "Você não tem uma das relíquias escolhidas." };
      if (relic.rarity !== main.rarity)
        return {
          ok: false,
          reason: "O sacrifício pede relíquias da mesma raridade da principal.",
        };
      if (Boolean(relic.devOnly) !== Boolean(main.devOnly))
        return {
          ok: false,
          reason: "Relíquias DEV só sacrificam com relíquias DEV.",
        };
      if (equippedUids.has(uid) || annexedUids.has(uid))
        return {
          ok: false,
          reason: "Relíquia equipada ou anexada não pode ser sacrificada. Tire antes.",
        };
      sacrifices.push(relic);
    }
    if (terms.jewelCost > 0 && this.economy.jewels < terms.jewelCost)
      return {
        ok: false,
        reason: `Joias insuficientes: o Legado custa ${terms.jewelCost}.`,
      };
    const success = random() * 100 < terms.chance;
    let resultRelic: OwnedRelic = main;
    // Consume the sacrifices either way (failure loses them).
    if (main.devOnly) {
      const devOwnedUids = new Set(state.devOwned.map((r) => r.uid));
      state.devOwned = state.devOwned.filter((r) => !unique.includes(r.uid));
      for (const uid of unique) {
        if (!devOwnedUids.has(uid)) state.consumedDevUids.push(uid);
      }
      if (success) {
        state.devOwned = state.devOwned.filter((r) => r.uid !== mainUid);
        if (!devOwnedUids.has(mainUid)) state.consumedDevUids.push(mainUid);
        resultRelic = {
          uid: `dev-result-${main.defId}-${terms.next}-${state.devOwned.length + state.consumedDevUids.length}`,
          defId: main.defId,
          rarity: terms.next,
          rolls: rollRelic(mainDef, terms.next, random),
          devOnly: true,
        };
        state.devOwned.push(resultRelic);
        // Keep the slot pointing at the raised relic.
        for (const type of Object.keys(state.equipped) as RelicType[]) {
          if (state.equipped[type] === mainUid)
            state.equipped[type] =
              state.devOwned[state.devOwned.length - 1].uid;
        }
      }
    } else {
      state.owned = state.owned.filter((r) => !unique.includes(r.uid));
      if (success) {
        resultRelic = {
          ...main,
          rarity: terms.next,
          rolls: rollRelic(mainDef, terms.next, random),
        };
        state.owned = state.owned.map((r) =>
          r.uid === mainUid ? resultRelic : r
        );
      }
    }
    // A raised main rerolls its grade: annex slots it no
    // longer opens close again (28/12).
    this.props.relics = normalizeRelics(state);
    if (terms.jewelCost > 0 && !this.devAllCards) {
      const economy = this.realEconomy;
      economy.jewels -= terms.jewelCost;
      this.props.economy = economy;
    }
    return {
      ok: true,
      success,
      chance: terms.chance,
      jewelCost: terms.jewelCost,
      relic: resultRelic,
    };
  }

  /**
   * Forge II -- create card (Fase 6, 26/12): the scroll is the
   * set recipe (piece type + rarity, or type + category recipe
   * for biological, people/element chosen by the player), cost
   * in coins + normal materials (+ fragment
   * and/or elemental core for biological) + that scroll,
   * level gate on the forge ruler, luck only inside the shown
   * band. The new piece joins the collection and can be
   * improved/decked like any other. DEV spends the overlay,
   * never the real save.
   */
  createCard(
    request: CreationRequest,
    humanLevel: number,
    random: () => number = Math.random
  ):
    | { ok: true; card: NexianCard }
    | { ok: false; reason: string } {
    const gate = CREATION.levelGate[request.rarity];
    if (humanLevel < gate)
      return {
        ok: false,
        reason: `Essa raridade abre no nível ${gate} do alquimista.`,
      };
    // Biological identity is the player's choice in the forge
    // (26/12 night): fragment recipe chooses the people, core
    // recipe the element, both materials hybrid chooses both.
    const requestKind =
      request.kind ??
      (request.rarity === "corrupted"
        ? biologicalKindOf(request.people, request.element)
        : undefined);
    if (request.rarity === "corrupted") {
      const identityOk =
        (requestKind === "people" && !!request.people && !request.element) ||
        (requestKind === "element" && !!request.element && !request.people) ||
        (requestKind === "hybrid" && !!request.people && !!request.element);
      if (!identityOk)
        return {
          ok: false,
          reason:
            "Escolha a raça, o elemento ou os dois conforme a receita do pergaminho.",
        };
    }
    // The scroll is the set recipe: it must match the piece type,
    // the rarity and the biological category being forged.
    const recipe = parseScrollId(
      request.scrollId ??
        scrollMaterialId(
          creationPieceType(request.path, request.twoHanded),
          request.rarity,
          requestKind ?? "element"
        )
    );
    if (
      !recipe ||
      recipe.pieceType !==
        creationPieceType(request.path, request.twoHanded) ||
      recipe.rarity !== request.rarity ||
      (recipe.kind ?? undefined) !== requestKind
    )
      return {
        ok: false,
        reason: "Esse pergaminho não é a receita dessa peça.",
      };
    const scrollId = recipe.scrollId;
    const name = request.name.trim();
    if (!name) return { ok: false, reason: "Dê um nome para a peça." };
    if (this.props.cardsAcquired.some((c) => c.name === name) || cardByName(name))
      return { ok: false, reason: "Já existe um card com esse nome. Escolha outro." };
    const cost = creationCost(
      request.path,
      request.rarity,
      request.armorSubclass,
      scrollId,
      recipe.kind ?? "element",
      {
        twoHanded: request.twoHanded,
        gauntletAttackKind: request.gauntletAttackKind,
      }
    );
    const economy = this.economy;
    if (economy.coins < cost.coins)
      return { ok: false, reason: `Moedas insuficientes: criar custa ${cost.coins}.` };
    for (const material of cost.materials) {
      if ((economy.materials[material.materialId] ?? 0) < material.quantity)
        return {
          ok: false,
          reason: `${materialById(material.materialId)?.name ?? material.materialId} insuficiente: criar pede ${material.quantity}.`,
        };
    }
    if ((economy.materials[cost.scrollId] ?? 0) < 1)
      return {
        ok: false,
        reason: `Falta o ${materialById(cost.scrollId)?.name ?? "Pergaminho de Forja"}.`,
      };
    if (!this.devAllCards) {
      const real = this.realEconomy;
      const materials = { ...real.materials };
      for (const [id, qty] of [
        ...cost.materials.map(
          (material) => [material.materialId, material.quantity] as const
        ),
        [cost.scrollId, 1] as const,
      ]) {
        materials[id] = (materials[id] ?? 0) - qty;
        if (materials[id] <= 0) delete materials[id];
      }
      this.props.economy = { ...real, coins: real.coins - cost.coins, materials };
    }
    const card = forgeCreatedCard({ ...request, name }, random);
    this.props.cardsAcquired = [...this.props.cardsAcquired, card];
    return { ok: true, card };
  }

  get cardForge(): CardForgeRecord {
    return JSON.parse(JSON.stringify(this.props.cardForge ?? {}));
  }

  /**
   * One forge click (Fase 5 refined): rolls inside the guaranteed
   * band, clamped by the alchemist capacity gate (30/70/100%).
   * Crossing 50/100% earns an affix choice, picked right after
   * via chooseForgeAffix. Honest reason when refused.
   */
  forgeCard(
    cardName: string,
    humanLevel: number,
    random: () => number = Math.random
  ):
    | {
        ok: true;
        percent: number;
        gain: number;
        quality: ForgeQuality;
        pendingAffixes: number;
      }
    | { ok: false; reason: string } {
    const owned = this.effectiveCards.find((c) => c.name === cardName);
    if (!owned) return { ok: false, reason: "Você não tem esse card." };
    const record = this.cardForge;
    const state = record[cardName] ?? { percent: 0, affixes: [], pendingAffixes: 0 };
    if (state.percent >= 100)
      return { ok: false, reason: "Esse card já está em 100% da forja." };
    if (state.pendingAffixes > 0)
      return { ok: false, reason: "Escolha o afixo ganho antes de aprimorar de novo." };
    const cap = forgeCapacityPercent(humanLevel);
    if (state.percent >= cap)
      return {
        ok: false,
        reason: `Seu alquimista alcança ${cap}% até o nível ${humanLevel <= 10 ? 10 : 30}.`,
      };
    const cost = forgeCost(owned, state.percent);
    if (!cost) return { ok: false, reason: "Esse card já está em 100% da forja." };
    if (!canAffordForge(this.economy, cost))
      return { ok: false, reason: "Material, moeda ou joia insuficiente." };
    const roll = rollForgeGain(owned, state.percent, humanLevel, random);
    // DEV key on: forging spends the overlay, never the real save.
    if (!this.devAllCards) {
      this.props.economy = payForgeCost(this.realEconomy, cost);
    }
    const earned =
      FORGE.affixThresholds.filter((t) => roll.percentAfter >= t).length -
      state.affixes.length;
    record[cardName] = {
      percent: roll.percentAfter,
      affixes: state.affixes,
      pendingAffixes: Math.max(0, earned),
    };
    this.props.cardForge = record;
    this.refreshForgedCards(cardName);
    return {
      ok: true,
      percent: roll.percentAfter,
      gain: roll.gain,
      quality: roll.quality,
      pendingAffixes: record[cardName].pendingAffixes,
    };
  }

  /** Picks an earned affix (crossed 50% or 100%). */
  chooseForgeAffix(cardName: string, affix: ForgeAffix): boolean {
    const record = this.cardForge;
    const state = record[cardName];
    if (!state || state.pendingAffixes <= 0) return false;
    // Leve on a card already at 1 mana would burn the choice
    // on nothing (Humberto, 26/12): refuse, keep it pending.
    const base =
      cardByName(cardName) ??
      this.props.cardsAcquired.find((c) => c.name === cardName)?.baseCard ??
      this.props.cardsAcquired.find((c) => c.name === cardName);
    if (base && !forgeAffixOptions(base, state.affixes).includes(affix))
      return false;
    record[cardName] = {
      percent: state.percent,
      affixes: [...state.affixes, affix],
      pendingAffixes: state.pendingAffixes - 1,
    };
    this.props.cardForge = record;
    this.refreshForgedCards(cardName);
    return true;
  }

  private refreshForgedCards(cardName: string): void {
    const record = this.props.cardForge ?? {};
    this.props.cardsAcquired = this.props.cardsAcquired.map((card) =>
      card.name === cardName
        ? forgedCard({ ...card, forge: undefined }, record)
        : card
    );
    this.syncActiveDeck();
  }

  /** Full props for createPlayer, so no call site can drop a field. */
  toProps(): PlayerProps {
    return {
      id: this.id,
      name: this.name,
      nexianSquad: this.nexianSquad,
      deckBattle: [...this.props.deckBattle],
      mana: this.mana,
      bag: this.bag,
      nexiansAcquired: this.nexiansAcquired,
      cardsAcquired: this.cardsAcquired,
      battleWins: this.battleWins,
      humanLevel: this.humanLevel,
      humanStats: this.humanStats,
      humanGender: this.humanGender,
      economy: this.realEconomy,
      cardForge: this.cardForge,
      decks: (this.props.decks ?? []).map((d) => ({ ...d, cards: [...d.cards] })),
      activeDeckId: this.activeDeckId,
      devAllCards: this.devAllCards,
      relics: this.relics,
      skillSwapWarningDisabled: this.skillSwapWarningDisabled,
      fuseWarningDisabled: this.fuseWarningDisabled,
      supportSquad: this.supportSquad,
      story: this.story,
    };
  }

  get mana() {
    return this.props.mana;
  }

  get bag() {
    return [...this.props.bag];
  }

  get nexiansAcquired() {
    return [...this.props.nexiansAcquired];
  }

  // Métodos de Inventário
  hasItem(itemName: string): boolean {
    return this.props.bag.some((item) => item.name === itemName);
  }

  getItemQuantity(itemName: string): number {
    return this.props.bag.find((item) => item.name === itemName)?.quantity ?? 0;
  }

  addItem(itemName: string, quantity: number): void {
    if (quantity <= 0 || !Number.isInteger(quantity)) {
      throw new Error("Quantidade deve ser um inteiro positivo");
    }

    const existingItemIndex = this.props.bag.findIndex(
      (item) => item.name === itemName
    );
    let newBag: ItemBag[];
    if (existingItemIndex !== -1) {
      newBag = [...this.props.bag];
      newBag[existingItemIndex] = {
        ...newBag[existingItemIndex],
        quantity: newBag[existingItemIndex].quantity + quantity,
      };
    } else {
      newBag = [...this.props.bag, { name: itemName, quantity }];
    }
    this.props.bag = newBag;
  }

  removeItem(itemName: string, quantity: number): void {
    if (quantity <= 0 || !Number.isInteger(quantity)) {
      throw new Error("Quantidade deve ser um inteiro positivo");
    }

    const itemIndex = this.props.bag.findIndex(
      (item) => item.name === itemName
    );
    if (itemIndex === -1) {
      throw new Error(`Item ${itemName} não encontrado`);
    }

    const newBag = [...this.props.bag];
    const item = newBag[itemIndex];
    if (item.quantity < quantity) {
      throw new Error(`Quantidade insuficiente de ${itemName}`);
    }

    item.quantity -= quantity;
    if (item.quantity === 0) {
      newBag.splice(itemIndex, 1);
    }
    this.props.bag = newBag;
  }

  // Métodos de Mana
  addMana(amount: number): void {
    if (amount < 0) throw new Error("Quantidade de mana deve ser não negativa");
    if (amount + this.props.mana > 10) {
      this.props.mana = 10;
    } else {
      this.props.mana += amount;
    }
  }

  /** Sets the reserve directly (rising-mana refill), clamped to 0-10. */
  setMana(amount: number): void {
    this.props.mana = Math.max(0, Math.min(10, Math.floor(amount)));
  }

  consumeMana(amount: number): boolean {
    if (amount < 0) throw new Error("Quantidade de mana deve ser não negativa");
    if (this.props.mana >= amount) {
      this.props.mana -= amount;
      return true;
    }
    return false;
  }

  // Métodos de Cards
  addCard(newCard: NexianCard): void {
    if (!newCard || !newCard.name) throw new Error("Carta inválida");
    this.props.cardsAcquired = [...this.props.cardsAcquired, newCard];
  }

  removeCard(cardName: string): void {
    if (!cardName) throw new Error("Nome da carta inválido");
    this.props.decks = (this.props.decks ?? []).map((deck) => ({
      ...deck,
      cards: deck.cards.filter((name) => name !== cardName),
    }));
    this.props.cardsAcquired = this.props.cardsAcquired.filter(
      (c) => c.name !== cardName
    );
    this.syncActiveDeck();
  }

  /** Legacy entry: saves the active deck. */
  updateDeckBattle(newDeck: NexianCard[]): void {
    this.updateDeck(this.activeDeckId, newDeck);
  }

  // Métodos de Nexians
  addNexian(nexianProps: NexianProps): void {
    const nexian = new Nexian(nexianProps);
    const newNexiansAcquired = [
      ...new Map(
        [...this.props.nexiansAcquired, nexianProps].map((item) => [
          item.name,
          item,
        ])
      ).values(),
    ];
    this.props.nexiansAcquired = newNexiansAcquired;

    if (this.nexians.length < 3) {
      this.nexians.push(nexian);
    }
  }

  addNexianToSquad(nexianProps: NexianProps): void {
    if (this.nexians.length >= 3) {
      throw new Error("O esquadrão já possui o máximo de 3 Nexians");
    }
    const nexian = new Nexian(nexianProps);
    this.nexians.push(nexian);
    // Garante que o Nexian esteja em nexiansAcquired
    if (!this.props.nexiansAcquired.some((n) => n.name === nexianProps.name)) {
      this.props.nexiansAcquired = [...this.props.nexiansAcquired, nexianProps];
    }
  }

  removeNexianFromSquad(nexianName: string): void {
    const index = this.nexians.findIndex((n) => n.name === nexianName);
    if (index === -1) {
      throw new Error(`Nexian ${nexianName} não encontrado no esquadrão`);
    }
    if (this.nexians.length <= 1) {
      throw new Error("O esquadrão deve ter pelo menos 1 Nexian");
    }
    this.nexians.splice(index, 1);
    if (this.activeNexianIndex >= this.nexians.length) {
      this.activeNexianIndex = 0;
    }
  }

  setActiveNexian(nexianIndex: number): void {
    if (nexianIndex < 0 || nexianIndex >= this.nexians.length) {
      throw new Error("Índice de Nexian inválido");
    }
    this.activeNexianIndex = nexianIndex;
  }

  // Validação do deck
  private deckFitsCollection(deck: NexianCard[]): boolean {
    const owned = new Map<string, number>();
    for (const card of this.effectiveCards) {
      owned.set(card.name, (owned.get(card.name) ?? 0) + 1);
    }
    const used = new Map<string, number>();
    for (const card of deck) {
      const count = (used.get(card.name) ?? 0) + 1;
      if (count > (owned.get(card.name) ?? 0)) return false;
      used.set(card.name, count);
    }
    return true;
  }

  private validateDeck(): void {
    for (const deck of this.props.decks ?? []) {
      if (deck.cards.length > MAX_DECK_CARDS) {
        throw new Error(
          `O deck pode ter no máximo ${MAX_DECK_CARDS} cartas`
        );
      }
      // A name that is neither a real card nor in the collection
      // is invalid; a known card not owned yet (built with the
      // dev key) is kept, never dropped when the key turns off.
      const acquired = new Set(this.props.cardsAcquired.map((c) => c.name));
      if (
        deck.cards.some((name) => !cardByName(name) && !acquired.has(name))
      ) {
        throw new Error(
          "Algumas cartas do deckBattle não estão em cardsAcquired"
        );
      }
      const counts = new Map<string, number>();
      for (const name of deck.cards) {
        const count = (counts.get(name) ?? 0) + 1;
        counts.set(name, count);
        // One known-but-unowned copy survives the dev key
        // turning off; beyond owned copies is invalid.
        const allowance = Math.max(
          this.usableCopies(name),
          cardByName(name) ? 1 : 0
        );
        if (count > allowance) {
          throw new Error(
            "Algumas cartas do deckBattle não estão em cardsAcquired"
          );
        }
      }
    }
  }

  toDTO(): PlayerDTO {
    return {
      id: this.props.id,
      name: this.props.name,
      nexianSquad: this.nexians.map((n) => n.toDTO()),
      deckBattle: [...this.props.deckBattle],
      mana: this.props.mana,
      bag: [...this.props.bag],
      nexiansAcquired: [...this.props.nexiansAcquired],
      cardsAcquired: [...this.props.cardsAcquired],
      battleWins: this.battleWins,
      humanLevel: this.humanLevel,
      humanStats: this.humanStats,
      humanGender: this.humanGender,
      economy: this.realEconomy,
      cardForge: this.cardForge,
      decks: (this.props.decks ?? []).map((d) => ({ ...d, cards: [...d.cards] })),
      activeDeckId: this.activeDeckId,
      devAllCards: this.devAllCards,
      relics: this.relics,
      skillSwapWarningDisabled: this.skillSwapWarningDisabled,
      fuseWarningDisabled: this.fuseWarningDisabled,
      supportSquad: this.supportSquad,
      story: this.story,
    };
  }
}
