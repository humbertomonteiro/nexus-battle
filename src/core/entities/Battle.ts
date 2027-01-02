import {
  BattleActor,
  CRITICAL_DAMAGE_MULTIPLIER,
} from "../services/BattleActor";
import { HUMAN_STAT_POINT_VALUES } from "./Human";
import { EffectManager } from "../services/EffectManager";
import {
  BIOLOGICAL_GUARDS,
  PassiveManager,
  type NaturalDodge,
} from "../services/PassiveManager";
import {
  biologicalMatchExtraPercent,
  biologicalSkillFor,
  biologicalSkillName,
} from "../services/CardCreation";
import {
  ELECTROCUTED_CHANCE,
  ELEMENTAL_EFFECT_CHANCE,
  applyElementalEffect,
} from "../services/ElementalEffects";
import {
  supportBattleDescription,
  supportBattlePower,
  supportCooldownRounds,
  supportLevel,
  supportName,
  supportRelatedCategories,
  supportTypeFor,
} from "../services/SupportSquad";
import { SKILL_STAT_LABELS } from "../services/Skills";
import type {
  SkillCategory,
  SupportSlotState,
} from "../types/NexianTypes";
import {
  CardManager,
  cardSynergyGain,
  isShieldEffect,
} from "../services/CardManager";
import { NEX_OVERLOAD } from "../services/NexianEvolution";
import { extraActionSpeed, formatStatValue } from "../services/SoftCaps";
import {
  armorReactionForEffect,
  type ArmorReaction,
} from "../services/ArmorReaction";
import type { Skill } from "../types/NexianTypes";
import type {
  BiologicalKind,
  EquipmentSlot,
  NexianCard,
} from "../types/CardsTypes";
import type { NexianElement, People } from "../types/Types";
import type {
  ActiveEffect,
  EffectAnimationEvent,
} from "../types/EffectTypes";
import {
  activeBuild,
  type BuildGrade,
  type BuildPiece,
  type BuildProgress,
} from "../services/AlchemistBuilds";
import { isWeaponEffect } from "../services/CardManager";

/**
 * Evolution (design v3, section 6; Humberto, 23/12): the moment
 * synergy reaches 100 the nexian evolves AUTOMATICALLY — no prompt,
 * no mana cost — once per battle, for 2 rounds, then overload.
 */
export const EVOLUTION_SYNERGY = 100;
export const EVOLUTION_DURATION_ROUNDS = 2;

/**
 * Reaction window has NO timer (Humberto, 25/12): with armor
 * reactions it is a strategic decision, one per turn per pair.
 * 0 = wait for the defender's choice.
 */
export const REACTION_WINDOW_MS = 0;

/**
 * Synergy glow tiers on the character (Humberto, 23/12):
 * 0 = up to 30, 1 = light glow above 30, 2 = strong aura/particles
 * above 60 (100 evolves on the spot).
 */
export type SynergyGlowTier = 0 | 1 | 2;
export function synergyGlowTier(synergy: number): SynergyGlowTier {
  if (synergy > 60) return 2;
  if (synergy > 30) return 1;
  return 0;
}

export type BattleSide = "player1" | "player2";

export interface TurnQueueEntry {
  side: BattleSide;
  /** Second-pass action from doubled speed (design v3, section 4). */
  extra: boolean;
  acted: boolean;
  current: boolean;
}

export type EnemyIntent = "nexian" | "heal";

export type ReactionStage = "defense" | "annulDodge";

/**
 * Own battle skill of an equipped biological piece (Humberto,
 * 26/12): equipping opens a NEW skill beyond the stats -- people
 * (people's effect, no element), element (element's effect) or
 * hybrid (one skill, both effects). Using it pays a smaller HP
 * parcel, never synergy; same people/element as the partner
 * pays extra, both together more. One per turn per pair,
 * cooldown per piece, does not consume the nexian's attack.
 */
export interface BiologicalSkillOption {
  cardName: string;
  kind: BiologicalKind;
  people?: People;
  element?: NexianElement;
  /** Ímpeto / Fogo / Instinto de Trevas. */
  skillName: string;
  damage: number;
  cooldownRounds: number;
  /** Rounds until ready again (0 = ready). */
  cooldownLeft: number;
  /** Chance % of the people/element effect proccing. */
  effectChance: number;
  /** HP % paid per use, same-people/element extra included. */
  hpCostPercent: number;
  /** HP paid per use at the partner's current max HP. */
  hpCost: number;
  samePeople: boolean;
  sameElement: boolean;
  affordable: boolean;
}

/** One configured support in battle (Fase 10). */
export interface SupportOption {
  slot: number;
  support: SupportSlotState | null;
  name: string;
  typeId: string;
  level: number;
  cooldownRounds: number;
  cooldownLeft: number;
  ready: boolean;
  usedThisTurn: boolean;
  /** Ajuste: related main skills cooling down, for plaque choice. */
  relatedSkillIds: string[];
  muralhaShield: number;
}

export interface SupportActionResult {
  messages: string[];
  success: boolean;
  target: BattleSide;
  needsChoice?: boolean;
  relatedSkillIds?: string[];
  support?: SupportSlotState;
  supportName?: string;
  supportLevel?: number;
  typeId?: string;
  damage?: number;
  heal?: number;
  shield?: number;
  missed?: boolean;
  defenseAbsorbed?: number;
  defenseWear?: number;
  effectAnimations?: EffectAnimationEvent[];
}

export interface PendingReaction {
  /** Unique per declared hit: the UI timer keys on it, never leaks. */
  id: number;
  /** How long the defender has to decide before the hit lands. */
  windowMs: number;
  attacker: BattleSide;
  defender: BattleSide;
  /** Who must decide now (defender, or attacker annulling a dodge). */
  decisionSide: BattleSide;
  stage: ReactionStage;
  /** A critical is coming: chestplate may break to avoid it. */
  criticalIncoming: boolean;
  skill: Skill;
  /** Normal-hit estimate, before the critical multiplier. */
  estimatedDamage: number;
  /** Same estimate with the fixed critical multiplier applied. */
  criticalEstimatedDamage: number;
  /** Affordable reactive shields in the defender's hand. */
  reactiveCards: NexianCard[];
  /** Equipped armor pieces that can react (duration + synergy). */
  armorReactions: ArmorReaction[];
}

/** Rising mana (design v3, section 5): round cap = round number, max 10. */
export function manaCapForRound(round: number): number {
  return Math.max(1, Math.min(10, round));
}
import { Player, type PlayerProps } from "./Player";
import type { RelicBonuses } from "../services/Relics";
import { Human, type Amplification } from "./Human";
import { Nexian } from "./Nexian";

export interface BattleState {
  player1: Player;
  player2: Player;
  currentTurn: "player1" | "player2";
  round: number;
  messages: string[];
  availableSkills: {
    player1: Skill[];
    player2: Skill[];
  };
  availableCards: {
    player1: NexianCard[];
    player2: NexianCard[];
  };
  battleSynergy: {
    player1: number;
    player2: number;
  };
  /** Mana cap of the current round (rising curve, max 10). */
  manaCap: number;
  /** Per-side mana cap (Manopla relic accelerates the curve). */
  manaCaps: { player1: number; player2: number };
  /** Equipped relic bonuses per side (Fase 5.6). */
  relicBonuses: { player1: RelicBonuses; player2: RelicBonuses };
  /** Active equipment per side, for the Yu-Gi-Oh field. */
  equipment: {
    player1: ActiveEffect[];
    player2: ActiveEffect[];
  };
  /** Temporary evolution already used this battle (max one per nexian). */
  evolvedThisBattle: {
    player1: boolean;
    player2: boolean;
  };
  evolutionActive: {
    player1: boolean;
    player2: boolean;
  };
  /** Sobrecarga Nex (Ignis stage 4 at synergy 100) in force. */
  overloadActive: {
    player1: boolean;
    player2: boolean;
  };
  /** Human alchemists: amplifiers, never targets (Fase 3). */
  humans: { player1: Human; player2: Human };
  /** Current human amplification per side (mana tier + equipment). */
  amplification: { player1: Amplification; player2: Amplification };
  /** Declared attack awaiting the defender's reaction decision. */
  pendingReaction: PendingReaction | null;
  /** Why the battle ended (a nexian fell), if it did. */
  endReason: string | null;
  /** Round queue by effective speed, extra actions in second pass. */
  turnQueue: TurnQueueEntry[];
  /** Who earned an extra action this round (vel >= 2x slowest foe). */
  extraAction: { player1: boolean; player2: boolean };
  /** Current turn is the extra (second-pass) action. */
  isExtraActionTurn: boolean;
  /** Synergy power bonus: +1% atk/def per 10 synergy (max +10%). */
  synergyPower: { player1: number; player2: number };
  /** Character glow tier from synergy: >30 light, >60 strong aura. */
  synergyGlow: { player1: SynergyGlowTier; player2: SynergyGlowTier };
  /** Probable enemy target this round (never exact: Instinto is a reflex now). */
  enemyIntent: EnemyIntent;
  enemyIntentExact: boolean;
  /** Biological piece skills equipped per side (26/12). */
  biologicalSkills: {
    player1: BiologicalSkillOption[];
    player2: BiologicalSkillOption[];
  };
  /** Support squad in battle, both sides (Fase 10). */
  supports: {
    player1: SupportOption[];
    player2: SupportOption[];
  };
  supportUsedThisTurn: { player1: boolean; player2: boolean };
  /** Build ativa de cada lado, pela alcunha do deck em batalha. */
  builds: { player1: BuildProgress | null; player2: BuildProgress | null };
  buildActions: { player1: BuildActionOption[]; player2: BuildActionOption[] };
}

export interface BuildActionOption {
  id: string;
  label: string;
  ready: boolean;
}

/** Opções de batalha da história (Fase 11). */
export interface BattleOptions {
  /** Teto de sinergia por lado (fases 1-3: 30, sem evolução). */
  synergyCap?: { player1: number; player2: number };
  /**
   * Tutorial da fase 1 (Humberto, 31/12): roteiro garantido —
   * jogador abre os rounds 1 e 2 (a Amber é mais rápida e
   * roubaria a primeira lição) e o primeiro golpe dela acerta
   * sem crítico, para a janela de reação do escudo sempre abrir
   * com a mana que sobrou. Fora do tutorial, nada muda.
   */
  tutorialPhase1?: boolean;
  /**
   * Tutorial da missão 2 (Humberto, 31/12): aula de reações —
   * jogador abre os rounds 1-2, o golpe do Storm no round 1 é
   * crítico garantido (peitoral quebra), o desvio das
   * perneiras dele no round 2 sempre funciona (elmo anula) e
   * o golpe seguinte acerta sem crítico (manopla contra-ataca).
   */
  tutorialPhase2?: boolean;
  /** Sinergia inicial por lado (fase 4: apresenta a evolução). */
  initialSynergy?: { player1: number; player2: number };
}

export class Battle {
  private player1: Player;
  private player2: Player;
  private currentTurn: "player1" | "player2";
  private starterSet: boolean = false;
  private round: number = 0;
  private hasUsedSkillOrPassed: { player1: boolean; player2: boolean } = {
    player1: false,
    player2: false,
  };
  private messages: string[] = [];
  /** Turn-start effect procs (Cura, DoT ticks) waiting for the arena. */
  private effectAnimationQueue: EffectAnimationEvent[] = [];

  /** Effect animations queued since the last drain (25/12). */
  drainEffectAnimations(): EffectAnimationEvent[] {
    const queued = this.effectAnimationQueue;
    this.effectAnimationQueue = [];
    return queued;
  }

  private effectManager: EffectManager;
  private passiveManager: PassiveManager;
  private battleActor: BattleActor;
  private cardManagerP1: CardManager;
  private cardManagerP2: CardManager;
  /** Equipped relic bonuses per side (Fase 5.6). */
  private relicBonuses: { player1: RelicBonuses; player2: RelicBonuses };

  p1Cooldowns: Map<string, number> = new Map();
  p2Cooldowns: Map<string, number> = new Map();

  private battleSynergy: { player1: number; player2: number } = {
    player1: 0,
    player2: 0,
  };
  /** Turn key of each side's last reaction (one per turn, 25/12). */
  private reactionUsedTurn: { player1: string | null; player2: string | null } = {
    player1: null,
    player2: null,
  };
  /** Biological skill cooldown: side -> card name -> ready round. */
  private biologicalReadyRound: {
    player1: Map<string, number>;
    player2: Map<string, number>;
  } = { player1: new Map(), player2: new Map() };
  /** One biological skill per turn per pair (26/12). */
  private biologicalUsedTurn: { player1: string | null; player2: string | null } = {
    player1: null,
    player2: null,
  };
  /** Support cooldown ready round per slot (Fase 10). */
  private supportReadyRound: {
    player1: number[];
    player2: number[];
  } = { player1: [0, 0], player2: [0, 0] };
  /** One support per turn per pair (Fase 10). */
  private supportUsedTurn: { player1: string | null; player2: string | null } = {
    player1: null,
    player2: null,
  };
  private evolvedThisBattle = { player1: false, player2: false };
  private humans: { player1: Human; player2: Human };
  private pending: {
    id: number;
    attacker: BattleSide;
    skill: Skill;
    stage: ReactionStage;
    /** Critical pre-rolled at declaration so the chestplate warning
     *  is honest: the player decides knowing a critical is coming. */
    critical: boolean;
    /**
     * Natural dodge pre-rolled at declaration (Humberto, 30/12),
     * BEFORE any reaction is requested: only useful reactions are
     * solicited, so a hit that would already miss by Instinto,
     * Ilusão or speed/precision opens no defense window at all.
     * Kept on the pending hit so resolution uses the same roll;
     * the refund below stays as a safety net.
     */
    naturalDodge: NaturalDodge | null;
  } | null = null;
  private pendingSeq = 0;
  private endReason: string | null = null;
  /** Fim roteirizado da história (interromper/empatar/fugir). */
  private forcedEnd: {
    winner: "player1" | "player2" | null;
    reason: string;
  } | null = null;
  private synergyCap: { player1: number; player2: number };
  private tutorialPhase1: boolean;
  private tutorialPhase2: boolean;
  private turnQueue: { side: BattleSide; extra: boolean }[] = [];
  private queueIndex = 0;
  private extraAction = { player1: false, player2: false };
  private evolutionActivatedRound: {
    player1: number | null;
    player2: number | null;
  } = { player1: null, player2: null };
  /** Sobrecarga Nex sides: the effect ticks out at the same turn
   *  start that expires it, so expiry reads this record. */
  private nexOverloadActive = { player1: false, player2: false };
  /** Builds do alquimista (01/01): uma por lado, pelo deck. */
  private builds: { player1: BuildProgress | null; player2: BuildProgress | null } = {
    player1: null,
    player2: null,
  };
  private buildUsed = {
    player1: new Set<string>(),
    player2: new Set<string>(),
  };
  private chestCritAvoided = new Map<ActiveEffect, number>();
  private armedBuild: {
    player1: { crit?: boolean; bonusDamage?: number; double?: boolean } | null;
    player2: { crit?: boolean; bonusDamage?: number; double?: boolean } | null;
  } = { player1: null, player2: null };

  buildGrade(side: BattleSide, piece: BuildPiece): BuildGrade {
    const build = this.builds[side];
    return build && build.definition.piece === piece ? build.grade : 0;
  }

  private preparePlayerForBattle(props: PlayerProps): PlayerProps {
    const devBuildTest =
      props instanceof Player ? props.devBuildTest : null;
    return {
      id: props.id,
      name: props.name,
      mana: 0,
      bag: props.bag,
      cardsAcquired: devBuildTest
        ? [
            ...props.cardsAcquired.filter(
              (card) =>
                !devBuildTest.cards.some((test) => test.name === card.name)
            ),
            ...devBuildTest.cards,
          ]
        : props.cardsAcquired,
      nexiansAcquired: props.nexiansAcquired,
      deckBattle: [...props.deckBattle],
      battleWins: props.battleWins ?? 0,
      humanLevel: props.humanLevel ?? 0,
      humanStats: props.humanStats ? { ...props.humanStats } : undefined,
      relics: props.relics,
      supportSquad: (props.supportSquad ?? [null, null]).map((support) =>
        support
          ? { ...support, skill: { ...support.skill } }
          : null
      ),
      devAllCards: props.devAllCards,
      economy: props.economy,
      story: props.story,
      nexianSquad: props.nexianSquad.map((n) => {
        const dto = n instanceof Nexian ? n.toDTO() : n;
        return new Nexian({
          ...dto,
          stats: {
            ...dto.stats,
            // Training + human-point HP are recorded build:
            // battle starts full on them (28/12).
            hpMax:
              dto.stats.hpMax +
              (dto.training?.bonus.hpMax ?? 0) +
              (props.humanStats?.hpMax ?? 0) * HUMAN_STAT_POINT_VALUES.hpMax,
            hp:
              dto.stats.hpMax +
              (dto.training?.bonus.hpMax ?? 0) +
              (props.humanStats?.hpMax ?? 0) * HUMAN_STAT_POINT_VALUES.hpMax,
          },
          // DEV-evolved stage enters with the same build HP the
          // real stats received; the overlay itself stays saved.
          devStats: dto.devStats
            ? {
                ...dto.devStats,
                hpMax:
                  dto.devStats.hpMax +
                  (dto.training?.bonus.hpMax ?? 0) +
                  (props.humanStats?.hpMax ?? 0) *
                    HUMAN_STAT_POINT_VALUES.hpMax,
                hp:
                  dto.devStats.hpMax +
                  (dto.training?.bonus.hpMax ?? 0) +
                  (props.humanStats?.hpMax ?? 0) *
                    HUMAN_STAT_POINT_VALUES.hpMax,
              }
            : undefined,
          activeEffects: [],
          temporaryStage: undefined,
          temporaryStats: undefined,
        });
      }),
    };
  }

  constructor(
    p1Props: PlayerProps,
    p2Props: PlayerProps,
    options: BattleOptions = {}
  ) {
    this.synergyCap = options.synergyCap ?? { player1: 100, player2: 100 };
    this.tutorialPhase1 = options.tutorialPhase1 ?? false;
    this.tutorialPhase2 = options.tutorialPhase2 ?? false;
    if (options.initialSynergy) {
      this.battleSynergy = {
        player1: Math.min(options.initialSynergy.player1, this.synergyCap.player1),
        player2: Math.min(options.initialSynergy.player2, this.synergyCap.player2),
      };
    }
    this.player1 = new Player(this.preparePlayerForBattle(p1Props));
    this.player2 = new Player(this.preparePlayerForBattle(p2Props));
    // A escolha de especialização salva no deck de batalha
    // vale na luta (02/01); preparePlayerForBattle não carrega
    // os decks, então a peça escolhida lê das props originais.
    const chosenPiece = (props: PlayerProps) =>
      (props instanceof Player ? props.devBuildTest?.piece : undefined) ??
      props.decks?.find(
        (deck) => deck.id === (props.activeDeckId ?? "starter")
      )?.buildPiece;
    this.builds = {
      player1: activeBuild(this.player1.deckBattle, chosenPiece(p1Props)),
      player2: activeBuild(this.player2.deckBattle, chosenPiece(p2Props)),
    };
    for (const side of ["player1", "player2"] as BattleSide[]) {
      if (this.buildGrade(side, "chest") >= 1) {
        const nexian = this.sidePlayer(side).activeNexian;
        const bonus = Math.round(nexian.stats.hpMax * 0.1);
        nexian.stats.hpMax += bonus;
        nexian.stats.hp += bonus;
      }
    }
    // Suporte travado na história (Fase 11): não entra em
    // batalha nenhuma, nem espelhado no inimigo de treino.
    if (!this.player1.storyUnlocked("support")) {
      this.player1.clearSupportSquad();
      this.player2.clearSupportSquad();
    }
    // Human level follows the partner nexian's level (Fase 3), and
    // the human's stat points apply as a bonus on the partner.
    this.humans = {
      player1: new Human(
        this.player1.name,
        this.player1.activeNexian.level,
        this.player1.humanStats
      ),
      player2: new Human(
        this.player2.name,
        this.player2.activeNexian.level,
        this.player2.humanStats
      ),
    };
    this.player1.activeNexian.setHumanStatBonus(this.humans.player1.statPoints);
    this.player2.activeNexian.setHumanStatBonus(this.humans.player2.statPoints);
    // Relics (Fase 5.6): equipped Manopla/Martelo/Orbe bonuses.
    this.relicBonuses = {
      player1: this.player1.relicBonuses(),
      player2: this.player2.relicBonuses(),
    };
    this.player1.activeNexian.setRelicBonuses(this.relicBonuses.player1);
    this.player2.activeNexian.setRelicBonuses(this.relicBonuses.player2);
    this.currentTurn = "player1";

    this.effectManager = new EffectManager();
    this.passiveManager = new PassiveManager();
    this.battleActor = new BattleActor(this.effectManager, this.passiveManager);

    this.cardManagerP1 = new CardManager(
      this.player1,
      this.player1.activeNexian,
      this.effectManager,
      this.relicBonuses.player1,
      this.buildGrade("player1", "shield") >= 1 ? 20 : 0
    );
    this.cardManagerP2 = new CardManager(
      this.player2,
      this.player2.activeNexian,
      this.effectManager,
      this.relicBonuses.player2,
      this.buildGrade("player2", "shield") >= 1 ? 20 : 0
    );

    this.syncSynergyPower();

    this.initializeCooldowns(this.player1.activeNexian, this.p1Cooldowns);
    this.initializeCooldowns(this.player2.activeNexian, this.p2Cooldowns);

    this.setStarter();
  }

  get player1Battle() {
    return this.player1;
  }
  get player2Battle() {
    return this.player2;
  }

  private getCardManager(player: "player1" | "player2"): CardManager {
    return player === "player1" ? this.cardManagerP1 : this.cardManagerP2;
  }

  private sidePlayer(side: BattleSide): Player {
    return side === "player1" ? this.player1 : this.player2;
  }

  private otherSide(side: BattleSide): BattleSide {
    return side === "player1" ? "player2" : "player1";
  }

  /** Synergy power: +1% atk/def per 10 synergy, cap +10% (section 6). */
  synergyPowerPercent(side: BattleSide): number {
    return Math.floor(this.battleSynergy[side] / 10);
  }

  private syncSynergyPower(): void {
    this.player1.activeNexian.setSynergyPowerPercent(
      this.synergyPowerPercent("player1")
    );
    this.player2.activeNexian.setSynergyPowerPercent(
      this.synergyPowerPercent("player2")
    );
  }

  /**
   * Round order (design v3, section 4): effective speed desc; ties by
   * pair synergy, then a draw recorded in the feed. (Fase 5.5:
   * agility merged into speed, so speed alone decides order.)
   * Extra action when effective speed >= 2x the slowest opposing
   * nexian still standing — cap 1 per round, second pass after
   * everyone acted once. Recomputed every round.
   */
  private computeRoundQueue(messages: string[]): void {
    const sides: BattleSide[] = ["player1", "player2"];
    const vel = (side: BattleSide) =>
      this.sidePlayer(side).activeNexian.getEffectiveStat("vel");
    const order = [...sides].sort((a, b) => {
      if (vel(b) !== vel(a)) return vel(b) - vel(a);
      if (this.battleSynergy[b] !== this.battleSynergy[a])
        return this.battleSynergy[b] - this.battleSynergy[a];
      const draw = Math.random() > 0.5 ? -1 : 1;
      messages.push(
        `🎲 Empate de velocidade: sorteio coloca ${
          this.sidePlayer(draw < 0 ? a : b).activeNexian.name
        } na frente.`
      );
      return draw;
    });
    // Tutorial fase 1: o jogador abre os dois primeiros rounds
    // para a lição seguir a ordem habilidade -> reação -> arma,
    // mesmo a Amber sendo mais rápida que o Ignis estágio I.
    if ((this.tutorialPhase1 || this.tutorialPhase2) && this.round <= 2) {
      order.sort((a, b) => (a === "player1" ? -1 : b === "player1" ? 1 : 0));
    }
    // Teto suave (28/12): ordem usa velocidade cheia; a ação
    // extra amolece o bônus acima de +30% da base (metade) e
    // continua exigindo o dobro efetivo, 1 por round.
    const extraVel = (side: BattleSide) => {
      const nexian = this.sidePlayer(side).activeNexian;
      return extraActionSpeed(vel(side), nexian.stats.vel);
    };
    this.extraAction = { player1: false, player2: false };
    for (const side of sides) {
      const foe = this.sidePlayer(this.otherSide(side)).activeNexian;
      const own = this.sidePlayer(side).activeNexian;
      if (
        own.stats.hp > 0 &&
        foe.stats.hp > 0 &&
        extraVel(side) >= 2 * extraVel(this.otherSide(side))
      ) {
        this.extraAction[side] = true;
      }
    }
    this.turnQueue = [
      ...order.map((side) => ({ side, extra: false })),
      ...order
        .filter((side) => this.extraAction[side])
        .map((side) => ({ side, extra: true })),
    ];
    this.queueIndex = 0;
    this.currentTurn = this.turnQueue[0].side;
    const queueLabel = this.turnQueue
      .map(
        (entry) =>
          `${this.sidePlayer(entry.side).activeNexian.name}${
            entry.extra ? " ×2" : ""
          }`
      )
      .join(" → ");
    messages.push(`🏁 Round ${this.round} — ordem: ${queueLabel}`);
    for (const side of sides) {
      if (this.extraAction[side]) {
        messages.push(
          `⚡ ${this.sidePlayer(side).activeNexian.name} tem o dobro da velocidade efetiva (vel ${formatStatValue(extraVel(side))} ≥ 2×${formatStatValue(extraVel(this.otherSide(side)))}): ação extra no fim do round!`
        );
      }
    }
  }

  private get isExtraActionTurn(): boolean {
    return this.turnQueue[this.queueIndex]?.extra ?? false;
  }

  /**
   * Probable enemy intent for the round (design v3, section 7):
   * partial information only — revealing intent was discarded in
   * the Instinto redesign (25/12), it changed no decision.
   */
  private enemyIntent(): EnemyIntent {
    const enemy = this.player2.activeNexian;
    const healSkill = this.getAvailableSkills("player2").find(
      (skill) => skill.healPercent
    );
    if (healSkill && enemy.stats.hp / enemy.stats.hpMax < 0.4 && enemy.stats.hp > 0)
      return "heal";
    return "nexian";
  }

  /**
   * Mana cap for a side: round curve, plus the Manopla bonus as
   * starting reserve in round 1 only (simulation: a permanent
   * +1 made evolution near-guaranteed for both sides).
   */
  manaCapFor(side: BattleSide): number {
    return Math.min(
      10,
      manaCapForRound(this.round) +
        (this.round <= 1 ? this.relicBonuses[side].manaBonus : 0)
    );
  }

  /**
   * Human amplification for a side right now (Fase 3): mana-cap tier
   * plus equipment bonus. Spending mana on cards does not lower it.
   */
  amplificationFor(side: BattleSide): Amplification {
    const nexian = this.sidePlayer(side).activeNexian;
    return this.humans[side].amplification(
      this.manaCapFor(side),
      nexian.amplificationBonusPercent()
    );
  }

  /** Amplification % that applies to a technique of this side. */
  amplificationPercentFor(side: BattleSide, skill: Skill): number {
    const amp = this.amplificationFor(side);
    return BattleActor.attackTypeFor(skill) === "elementalAtk"
      ? amp.elementalPercent
      : amp.physicalPercent;
  }

  private turnKey(): string {
    return `${this.round}:${this.queueIndex}`;
  }

  private reactionAvailable(side: BattleSide): boolean {
    return this.reactionUsedTurn[side] !== this.turnKey();
  }

  /**
   * Equipped armor that can react now (26/12): defender greaves
   * (dodge chance), gauntlets (counter) and -- only when a critical
   * is actually coming -- chestplate (breaks to avoid it). Helmet
   * reacts for the attacker, annulling a dodge, in its own stage.
   */
  armorReactionOptions(
    side: BattleSide,
    critical = this.pending?.critical ?? false,
    stage: ReactionStage = this.pending?.stage ?? "defense"
  ): ArmorReaction[] {
    if (!this.reactionAvailable(side)) return [];
    const nexian = this.sidePlayer(side).activeNexian;
    return nexian.activeEffects
      .filter(
        (e) =>
          e.armorSubclass &&
          e.remainingTurns !== "all" &&
          e.remainingTurns >= 1
      )
      .map((e) => armorReactionForEffect(e))
      .filter((r): r is ArmorReaction => Boolean(r))
      .filter((r) =>
        stage === "annulDodge"
          ? r.kind === "annulDodge"
          : r.kind === "dodge" ||
            r.kind === "counter" ||
            (r.kind === "breakCritical" && critical)
      )
      .filter((r) => this.battleSynergy[side] >= r.synergyCost)
      .map((r) => {
        if (r.kind === "dodge" && this.buildGrade(side, "greaves") >= 1) {
          const guaranteed =
            this.buildGrade(side, "greaves") >= 2 &&
            !this.buildUsed[side].has("greaves-guaranteed");
          return {
            ...r,
            dodgeChance: guaranteed
              ? 100
              : Math.min(100, (r.dodgeChance ?? 0) + 10),
            label: guaranteed
              ? "Reação: desvia com certeza e as perneiras quebram (Sombra Errante)"
              : r.label,
          };
        }
        if (r.kind === "counter" && this.buildGrade(side, "gauntlets") >= 1) {
          return { ...r, counterPercent: r.counterPercent + 15 };
        }
        return r;
      });
  }

  buildActionOptions(side: BattleSide): BuildActionOption[] {
    const build = this.builds[side];
    if (!build) return [];
    const nexian = this.sidePlayer(side).activeNexian;
    const myTurn =
      this.currentTurn === side && !this.pending && !this.isBattleOver();
    const options: BuildActionOption[] = [];
    if (build.definition.piece === "weapon") {
      const weapon = nexian.activeEffects.find((e) => isWeaponEffect(e));
      if (build.grade >= 1)
        options.push({ id: "weapon-1", label: "Arma +25% (1 duração)", ready: myTurn && !!weapon && !this.armedBuild[side] });
      if (build.grade >= 2)
        options.push({ id: "weapon-2", label: "Crítico garantido (10% HP)", ready: myTurn && !!weapon && !this.armedBuild[side] });
      if (build.grade >= 3)
        options.push({ id: "weapon-3", label: "Arremessar arma", ready: myTurn && !!weapon && !this.armedBuild[side] });
    }
    if (build.definition.piece === "greaves" && build.grade >= 3) {
      const sacrifice = nexian.activeEffects.find(
        (e) => e.slot && e.armorSubclass && e.armorSubclass !== "greaves"
      );
      options.push({
        id: "greaves-3",
        label: "Ataque duplo (destrói peça)",
        ready: myTurn && !!sacrifice && !this.armedBuild[side],
      });
    }
    return options;
  }

  /** Ação ativa da build (arma/perneiras grau III): arma o próximo ataque. */
  executeBuildAction(side: BattleSide, actionId: string): { messages: string[]; success: boolean } {
    const option = this.buildActionOptions(side).find((o) => o.id === actionId);
    if (!option?.ready) {
      const messages = ["Ação de build indisponível agora."];
      this.messages = messages;
      return { messages, success: false };
    }
    const nexian = this.sidePlayer(side).activeNexian;
    const messages: string[] = [];
    const weapon = nexian.activeEffects.find((e) => isWeaponEffect(e));
    const weaponBuff = weapon
      ? weapon.statsChanges
          .filter((c) => c.value > 0 && (c.stat === "physicalAtk" || c.stat === "elementalAtk"))
          .reduce((sum, c) => sum + c.value, 0)
      : 0;
    if (actionId === "weapon-1" && weapon) {
      if (weapon.remainingTurns !== "all") {
        weapon.remainingTurns -= 1;
        if (weapon.remainingTurns <= 0)
          nexian.setEffects(nexian.activeEffects.filter((e) => e !== weapon));
      }
      this.armedBuild[side] = { bonusDamage: Math.max(1, Math.round(weaponBuff * 0.25)) };
      messages.push(`⚔️ ${this.builds[side]?.nickname}: ${weapon.cardName ?? weapon.name} gasta 1 de duração e o próximo ataque ganha +25% do buff da arma!`);
    } else if (actionId === "weapon-2") {
      const cost = Math.max(1, Math.round(nexian.stats.hpMax * 0.1));
      nexian.stats.hp = Math.max(1, nexian.stats.hp - cost);
      this.armedBuild[side] = { crit: true };
      messages.push(`⚔️ ${this.builds[side]?.nickname}: ${nexian.name} paga ${cost} de HP e o próximo ataque é crítico garantido!`);
    } else if (actionId === "weapon-3" && weapon) {
      nexian.setEffects(nexian.activeEffects.filter((e) => e !== weapon));
      this.armedBuild[side] = {
        crit: true,
        bonusDamage: Math.max(1, Math.round(weaponBuff * 1.5)),
      };
      messages.push(`⚔️ ${this.builds[side]?.nickname}: ${weapon.cardName ?? weapon.name} é arremessada no inimigo — crítico garantido!`);
    } else if (actionId === "greaves-3") {
      const sacrifice = nexian.activeEffects.find(
        (e) => e.slot && e.armorSubclass && e.armorSubclass !== "greaves"
      );
      if (!sacrifice) return { messages: ["Sem peça para destruir."], success: false };
      nexian.setEffects(nexian.activeEffects.filter((e) => e !== sacrifice));
      this.armedBuild[side] = { double: true };
      messages.push(`👻 ${this.builds[side]?.nickname}: ${sacrifice.cardName ?? sacrifice.name} é destruída para o ataque duplo!`);
    }
    this.messages = messages;
    return { messages, success: true };
  }

  /**
   * Shield reaction gate (Humberto, 30/12): the equipped shield
   * already uses its pool, so reaction is only for an unequipped
   * shield paid with leftover mana. It stays active with a free
   * hand or a weapon to discard (even two weapons / two-handed),
   * and goes inactive only when both hands already hold shields.
   */
  shieldReactionActive(side: BattleSide): boolean {
    const nexian = this.sidePlayer(side).activeNexian;
    const handOccupant = (slot: EquipmentSlot) =>
      nexian.activeEffects.find(
        (e) =>
          e.slot === slot ||
          (e.twoHanded && (slot === "rightHand" || slot === "leftHand"))
      );
    const left = handOccupant("leftHand");
    const right = handOccupant("rightHand");
    return !(left && right && isShieldEffect(left) && isShieldEffect(right));
  }

  private reactiveOptions(side: BattleSide): NexianCard[] {
    if (!this.reactionAvailable(side)) return [];
    if (!this.shieldReactionActive(side)) return [];
    const owner = this.sidePlayer(side);
    // Only unequipped shields react (available = not yet used),
    // always on the partner nexian, paid with leftover mana.
    return this.getAvailableCards(side).filter(
      (card) =>
        card.reactive &&
        card.cardType === "shield" &&
        card.manaCost <= owner.mana
    );
  }

  private estimateFor(attackerSide: BattleSide, skill: Skill): number {
    const attacker = this.sidePlayer(attackerSide).activeNexian;
    const defender = this.sidePlayer(this.otherSide(attackerSide)).activeNexian;
    return this.battleActor.estimateDamage(
      attacker,
      skill,
      defender.getEffectiveStat("def"),
      this.amplificationPercentFor(attackerSide, skill)
    );
  }

  getPendingReaction(): PendingReaction | null {
    if (!this.pending) return null;
    const estimatedDamage = this.estimateFor(
      this.pending.attacker,
      this.pending.skill
    );
    const defender = this.otherSide(this.pending.attacker);
    const decisionSide =
      this.pending.stage === "annulDodge" ? this.pending.attacker : defender;
    return {
      id: this.pending.id,
      windowMs: REACTION_WINDOW_MS,
      attacker: this.pending.attacker,
      defender,
      decisionSide,
      stage: this.pending.stage,
      criticalIncoming: this.pending.critical,
      skill: this.pending.skill,
      estimatedDamage,
      criticalEstimatedDamage: Math.round(
        estimatedDamage * CRITICAL_DAMAGE_MULTIPLIER
      ),
      reactiveCards:
        this.pending.stage === "defense" ? this.reactiveOptions(defender) : [],
      armorReactions: this.armorReactionOptions(
        decisionSide,
        this.pending.critical,
        this.pending.stage
      ),
    };
  }

  private setStarter() {
    if (this.starterSet) {
      return;
    }
    this.messages = [];
    this.starterSet = true;
    this.round = 1;
    this.hasUsedSkillOrPassed = { player1: false, player2: false };
    this.computeRoundQueue(this.messages);
    this.messages.push(...this.beginTurn(this.currentTurn));
  }

  /**
   * Start of a player's turn: effects/passives tick, mana refills to the
   * round cap and an expired evolution reverts
   * into overload. Evolution is automatic at synergy 100, both sides.
   */
  private beginTurn(player: "player1" | "player2"): string[] {
    if (this.isExtraActionTurn) {
      // Second pass: no support phase, no mana refill, no effect tick
      // again — just the extra technique, synergy generated halved.
      return [
        `⚡ Ação extra de ${this.sidePlayer(player).activeNexian.name} (velocidade dobrada; sinergia gerada pela metade)!`,
      ];
    }
    const messages = this.processTurnStart(player).filter(
      (message) => !message.includes(`O efeito ${NEX_OVERLOAD.name} em`)
    );
    this.refillMana(player);
    messages.push(...this.expireEvolutionIfDue(player));
    return messages;
  }

  private expireEvolutionIfDue(player: "player1" | "player2"): string[] {
    const activated = this.evolutionActivatedRound[player];
    if (activated === null) return [];
    if (this.round < activated + EVOLUTION_DURATION_ROUNDS) return [];
    const owner = player === "player1" ? this.player1 : this.player2;
    const nexian = owner.activeNexian;
    const hpRatio = nexian.stats.hp / nexian.stats.hpMax;
    const wasOverload = this.nexOverloadActive[player];
    this.nexOverloadActive[player] = false;
    if (wasOverload) {
      nexian.setEffects(
        nexian.activeEffects.filter((e) => e.name !== NEX_OVERLOAD.name)
      );
    } else {
      nexian.revertNexEvolution();
      nexian.stats.hp = Math.max(1, Math.round(nexian.stats.hpMax * hpRatio));
    }
    this.evolutionActivatedRound[player] = null;
    this.battleSynergy[player] = 30;
    this.syncSynergyPower();
    this.effectManager.applyEffect(
      {
        name: "Sobrecarga",
        target: "self",
        duration: 1,
        statsChanges: [
          { stat: "physicalAtk", value: -20, type: "percentage" },
          { stat: "elementalAtk", value: -20, type: "percentage" },
          { stat: "def", value: -20, type: "percentage" },
        ],
        description: "Sobrecarga pós-evolução: -20% de atk físico/elemental e def por 1 round.",
        chance: 100,
      },
      nexian
    );
    return [
      wasOverload
        ? `⏳ A ${NEX_OVERLOAD.name} de ${nexian.name} acabou: sobrecarga (-20% atk físico/elemental/def por 1 round), sinergia cai para 30.`
        : `⏳ A evolução de ${nexian.name} acabou: sobrecarga (-20% atk físico/elemental/def por 1 round), sinergia cai para 30.`,
    ];
  }

  /**
   * Support phase refill: reserve fills to the round cap. A shield
   * reaction pays only the leftover mana it used (Humberto,
   * 30/12) -- it never eats next turn's mana. Unspent mana never
   * stacks above the cap; a drain bonus above it is kept.
   */
  private refillMana(player: "player1" | "player2"): void {
    const target = player === "player1" ? this.player1 : this.player2;
    const cap = this.manaCapFor(player);
    target.setMana(Math.max(target.mana, cap));
  }

  private switchTurn(): string[] {
    const turnMessages: string[] = [];
    this.queueIndex++;
    // Skip an extra action whose nexian fell before the second pass.
    while (
      this.queueIndex < this.turnQueue.length &&
      this.turnQueue[this.queueIndex].extra &&
      this.sidePlayer(this.turnQueue[this.queueIndex].side).activeNexian
        .stats.hp <= 0
    ) {
      turnMessages.push(
        `💨 ${
          this.sidePlayer(this.turnQueue[this.queueIndex].side).activeNexian
            .name
        } caiu antes da ação extra.`
      );
      this.queueIndex++;
    }
    if (this.queueIndex >= this.turnQueue.length) {
      this.endRound(turnMessages);
      return turnMessages;
    }
    this.currentTurn = this.turnQueue[this.queueIndex].side;
    const newPlayer = this.sidePlayer(this.currentTurn);
    turnMessages.push(...this.beginTurn(this.currentTurn));
    if (!this.isExtraActionTurn) {
      turnMessages.push(`Turno alternado para ${newPlayer.name} 🔄`);
    }
    return turnMessages;
  }

  /**
   * Eletrocutado (Raio, 25/12): the bearer cannot attack this turn
   * but may still materialize cards (and use a heal technique).
   * The old blind/freeze/paralyze statuses are gone — Luz speeds
   * its bearer up instead of blinding.
   */
  private canAttack(
    attacker: Nexian,
    skill: Skill
  ): { message: string; success: boolean } {
    if (
      skill.damage > 0 &&
      attacker.activeEffects.find((e) => e.blocksAttack)
    ) {
      return {
        message: `⚡ ${attacker.name} está eletrocutado e não consegue atacar neste turno (cards ainda pode materializar)!`,
        success: false,
      };
    }
    return { message: "", success: true };
  }

  private endRound(messages: string[]): void {
    this.round++;
    this.hasUsedSkillOrPassed = { player1: false, player2: false };
    this.updateCooldowns("player1");
    this.updateCooldowns("player2");
    // Order is recomputed every round from effective speed (buffs and
    // debuffs from last round move this round's queue, not the past).
    this.computeRoundQueue(messages);
    messages.push(...this.beginTurn(this.currentTurn));
  }

  getBattleState(): BattleState {
    return {
      player1: this.player1,
      player2: this.player2,
      currentTurn: this.currentTurn,
      round: this.round,
      messages: [...this.messages],
      availableSkills: {
        player1: this.player1.activeNexian.skills,
        player2: this.player2.activeNexian.skills,
      },
      availableCards: {
        player1: this.getAvailableCards("player1"),
        player2: this.getAvailableCards("player2"),
      },
      battleSynergy: { ...this.battleSynergy },
      manaCap: this.manaCapFor("player1"),
      manaCaps: {
        player1: this.manaCapFor("player1"),
        player2: this.manaCapFor("player2"),
      },
      relicBonuses: this.relicBonuses,
      equipment: {
        player1: this.cardManagerP1.getEquipped(),
        player2: this.cardManagerP2.getEquipped(),
      },
      evolvedThisBattle: { ...this.evolvedThisBattle },
      evolutionActive: {
        player1: this.evolutionActivatedRound.player1 !== null,
        player2: this.evolutionActivatedRound.player2 !== null,
      },
      overloadActive: { ...this.nexOverloadActive },
      humans: this.humans,
      amplification: {
        player1: this.amplificationFor("player1"),
        player2: this.amplificationFor("player2"),
      },
      pendingReaction: this.getPendingReaction(),
      endReason: this.endReason ?? this.derivedEndReason(),
      turnQueue: this.turnQueue.map((entry, index) => ({
        side: entry.side,
        extra: entry.extra,
        acted: index < this.queueIndex,
        current: index === this.queueIndex,
      })),
      extraAction: { ...this.extraAction },
      isExtraActionTurn: this.isExtraActionTurn,
      synergyPower: {
        player1: this.synergyPowerPercent("player1"),
        player2: this.synergyPowerPercent("player2"),
      },
      synergyGlow: {
        player1: synergyGlowTier(this.battleSynergy.player1),
        player2: synergyGlowTier(this.battleSynergy.player2),
      },
      enemyIntent: this.enemyIntent(),
      enemyIntentExact: false,
      biologicalSkills: {
        player1: this.biologicalSkillOptions("player1"),
        player2: this.biologicalSkillOptions("player2"),
      },
      supports: {
        player1: this.supportOptions("player1"),
        player2: this.supportOptions("player2"),
      },
      supportUsedThisTurn: {
        player1: this.supportUsedTurn.player1 === this.turnKey(),
        player2: this.supportUsedTurn.player2 === this.turnKey(),
      },
      builds: this.builds,
      buildActions: {
        player1: this.buildActionOptions("player1"),
        player2: this.buildActionOptions("player2"),
      },
    };
  }

  getCurrentTurnPlayer(): "player1" | "player2" {
    return this.currentTurn;
  }

  /** Remaining cooldown per skill id (27/12: the plaque sphere
   *  shows the real remaining rounds, not just the total). */
  getSkillCooldowns(player: "player1" | "player2"): Record<string, number> {
    const cooldowns = player === "player1" ? this.p1Cooldowns : this.p2Cooldowns;
    return Object.fromEntries(cooldowns);
  }

  getAvailableSkills(player: "player1" | "player2"): Skill[] {
    const currentPlayer = player === "player1" ? this.player1 : this.player2;
    if (currentPlayer.activeNexian.stats.hp <= 0) return [];
    const cooldowns = player === "player1" ? this.p1Cooldowns : this.p2Cooldowns;
    return currentPlayer.activeNexian.skills.filter(
      (skill) => (cooldowns.get(skill.id ?? skill.name) ?? 0) <= 0
    );
  }

  getAvailableCards(player: "player1" | "player2"): NexianCard[] {
    const cardManager = this.getCardManager(player);
    return cardManager.getAvailableCards();
    // .filter((card) => card.manaCost <= currentPlayer.mana);
  }

  /**
   * Declare a technique against the opposing nexian (the human is
   * never a target, Fase 3). A damaging hit opens the defender's
   * reaction window first when they hold an affordable reactive
   * shield; resolution happens in resolveReaction.
   */
  executeSkillAction(
    player: "player1" | "player2",
    skill: Skill
  ): {
    messages: string[];
    success: boolean;
    target: "player1" | "player2";
    pendingReaction?: boolean;
    missed?: boolean;
    criticalMultiplier?: number;
    defenseAbsorbed?: number;
    defenseWear?: number;
    effectAnimations?: EffectAnimationEvent[];
  } {
    const messages: string[] = [];
    const targetPlayer = this.otherSide(player);
    if (this.pending) {
      messages.push("Aguardando a decisão de reação do defensor.");
      this.messages = messages;
      return { messages, success: false, target: targetPlayer, pendingReaction: true };
    }
    if (this.currentTurn !== player) {
      messages.push(`Não é a vez do ${player}`);
      this.messages = messages;
      return { messages, success: false, target: player };
    }
    if (this.isBattleOver()) {
      messages.push("A batalha já acabou.");
      this.messages = messages;
      return { messages, success: false, target: targetPlayer };
    }

    const attacker = this.sidePlayer(player).activeNexian;
    const defender = this.sidePlayer(targetPlayer).activeNexian;

    if (attacker.stats.hp <= 0) {
      messages.push(`${attacker.name} caiu: a batalha já acabou.`);
      this.messages = messages;
      return { messages, success: false, target: targetPlayer };
    }
    if (defender.stats.hp <= 0 && !skill.healPercent) {
      messages.push(`${defender.name} caiu: a batalha já acabou.`);
      this.messages = messages;
      return { messages, success: false, target: targetPlayer };
    }

    const resultCanAttack = this.canAttack(attacker, skill);
    if (!resultCanAttack.success) {
      this.hasUsedSkillOrPassed[player] = true;
      messages.push(resultCanAttack.message);
      if (!this.isBattleOver()) messages.push(...this.switchTurn());
      this.messages = messages;
      return {
        messages,
        success: false,
        target: targetPlayer,
        // The blocked attack itself is the eletrocutado moment.
        effectAnimations: [
          { kind: "eletrocutado" as const, side: player },
          ...this.drainEffectAnimations(),
        ],
      };
    }

    // Useful solicitations only (Humberto, 30/12): critical and
    // natural dodge are verified BEFORE asking for any reaction.
    // Instinto/Ilusão first, then speed/precision evasion -- same
    // order the hit resolves in, stats as declared. If the hit
    // would already miss, no defense reaction is requested at all;
    // chestplate is only asked on a critical that would land, and
    // greaves/gauntlets/shield only on a hit that would land.
    if (!skill.healPercent && skill.damage > 0) {
      const estimated = this.estimateFor(player, skill);
      let critical =
        Math.random() * 100 < attacker.getEffectiveStat("critical");
      if (this.armedBuild[player]?.crit) critical = true;
      let naturalDodge =
        this.passiveManager.rollNaturalDodge(defender) ??
        (Math.random() * 100 <
        this.battleActor.missChance(attacker, defender, skill)
          ? {
              kind: "evasion" as const,
              message: `💨 ${defender.name} desviou do ataque ${skill.name}!`,
            }
          : null);
      // Olho de Predador (elmo II): 30% de evitar qualquer
      // esquiva, pagando 8 de sinergia e 2 de resistência.
      if (
        naturalDodge &&
        this.buildGrade(player, "helmet") >= 2 &&
        this.battleSynergy[player] >= 8 &&
        !this.tutorialPhase1 &&
        !this.tutorialPhase2
      ) {
        this.battleSynergy[player] -= 8;
        this.syncSynergyPower();
        this.applySupportStatus(
          attacker,
          "Olho de Predador",
          "Build do elmo: -2 de resistência",
          [{ stat: "resistance", value: -2, type: "fixed" }],
          true
        );
        if (Math.random() * 100 < 30) {
          naturalDodge = null;
          messages.push(
            `👁️ ${this.builds[player]?.nickname} leu a esquiva: o golpe acerta!`
          );
        }
      }
      // Tutorial fase 1: o primeiro golpe da Amber é de treino —
      // acerta, sem crítico, para a reação de escudo sempre ser
      // solicitada (golpe que desviasse não pediria nada).
      if (
        this.tutorialPhase1 &&
        player === "player2" &&
        this.round === 1
      ) {
        critical = false;
        naturalDodge = null;
      }
      // Tutorial missão 2: roteiro das reações garantido.
      if (this.tutorialPhase2 && this.round <= 2) {
        naturalDodge = null;
        critical = player === "player2" && this.round === 1;
      }
      if (
        !naturalDodge &&
        (this.reactiveOptions(targetPlayer).length > 0 ||
          this.armorReactionOptions(targetPlayer, critical, "defense")
            .length > 0)
      ) {
        this.pending = {
          id: ++this.pendingSeq,
          attacker: player,
          skill,
          stage: "defense",
          critical,
          naturalDodge,
        };
        messages.push(
          `⚠️ ${attacker.name} declarou ${skill.name} contra ${defender.name} (dano estimado ~${estimated}). Janela de reação!`
        );
        if (critical)
          messages.push(
            `⚡ Crítico vindo! ${defender.name} pode quebrar o peitoral para evitar.`
          );
        this.messages = messages;
        return { messages, success: false, target: targetPlayer, pendingReaction: true };
      }
      // No useful reaction to ask: resolve with the same rolls,
      // never re-rolling critical/Instinto/Ilusão/evasion.
      return this.resolveSkill(player, skill, critical, naturalDodge);
    }

    return this.resolveSkill(player, skill);
  }

  /**
   * Defender's decision in the reaction window: play a reactive
   * shield (using it closes the window and the hit lands against
   * it) or let it land — also what the 5s timer expiring does.
   */
  resolveReaction(
    decider: BattleSide,
    choice:
      | { type: "reactive"; card: NexianCard; slot?: EquipmentSlot }
      | { type: "armor"; cardName: string }
      | { type: "pass" }
  ): {
    messages: string[];
    success: boolean;
    target: "player1" | "player2";
    pendingReaction?: boolean;
    missed?: boolean;
    criticalMultiplier?: number;
    defenseAbsorbed?: number;
    defenseWear?: number;
    effectAnimations?: EffectAnimationEvent[];
  } {
    const messages: string[] = [];
    const pendingInfo = this.getPendingReaction();
    if (!this.pending || !pendingInfo || pendingInfo.decisionSide !== decider) {
      messages.push("Não há ataque aguardando reação.");
      this.messages = messages;
      return { messages, success: false, target: decider };
    }
    const { attacker, skill } = this.pending;
    const defender = this.otherSide(attacker);
    let critical = this.pending.critical;
    const naturalDodge = this.pending.naturalDodge;

    // Stage 2 (26/12 order): greaves dodged; the attacker's helmet
    // may annul the dodge paying duration + synergy.
    if (this.pending.stage === "annulDodge") {
      if (choice.type === "armor") {
        const result = this.executeArmorReaction(attacker, choice.cardName);
        messages.push(...result.messages);
        if (!result.success) {
          this.messages = messages;
          return { messages, success: false, target: defender, pendingReaction: true };
        }
        this.pending = null;
        const resolved = this.resolveSkill(attacker, skill, critical, naturalDodge);
        return {
          messages: [...messages, ...resolved.messages],
          success: resolved.success,
          target: resolved.target,
          missed: resolved.missed,
          criticalMultiplier: resolved.criticalMultiplier,
          defenseAbsorbed: resolved.defenseAbsorbed,
          defenseWear: resolved.defenseWear,
          effectAnimations: resolved.effectAnimations,
        };
      }
      // Let the dodge stand: the attack misses entirely.
      this.pending = null;
      return this.finishDodgedAttack(attacker, skill, messages);
    }

    let counter: { damage: number; percent: number; cardName: string } | null =
      null;
    let damageScale = 1;
    let reflectAll = false;
    if (choice.type === "reactive") {
      const result = this.executeReactiveCardAction(
        defender,
        choice.card,
        choice.slot
      );
      messages.push(...result.messages);
      if (!result.success) {
        this.messages = messages;
        return { messages, success: false, target: defender, pendingReaction: true };
      }
    } else if (choice.type === "armor") {
      const result = this.executeArmorReaction(defender, choice.cardName);
      messages.push(...result.messages);
      if (!result.success) {
        this.messages = messages;
        return { messages, success: false, target: defender, pendingReaction: true };
      }
      counter = result.counter;
      damageScale = result.damageScale ?? 1;
      reflectAll = result.reflectAll ?? false;
      if (reflectAll) damageScale = 0;
      if (naturalDodge && result.spent) {
        // 30/12: já desviaria sozinho -- reação não gasta nada,
        // nem contra-ataque, nem peitoral quebrado, nem o slot.
        this.refundArmorReaction(defender, choice.cardName, result.spent, messages);
        counter = null;
      } else if (result.kind === "breakCritical" && damageScale === 1)
        critical = false;
      if (!naturalDodge && result.kind === "dodge" && result.dodged) {
        // Dodge succeeded: attacker's helmet may annul it.
        if (this.armorReactionOptions(attacker, critical, "annulDodge").length > 0) {
          this.pending = { ...this.pending, stage: "annulDodge", critical };
          messages.push(
            `🪖 ${this.sidePlayer(attacker).activeNexian.name} pode anular o desvio das perneiras com o elmo!`
          );
          this.messages = messages;
          return {
            messages,
            success: false,
            target: defender,
            pendingReaction: true,
            missed: true,
          };
        }
        this.pending = null;
        return this.finishDodgedAttack(attacker, skill, messages);
      }
    }

    this.pending = null;
    const hpBefore = this.sidePlayer(defender).activeNexian.stats.hp;
    const resolved = this.resolveSkill(
      attacker,
      skill,
      critical,
      naturalDodge,
      damageScale
    );
    const received = Math.max(
      0,
      hpBefore - this.sidePlayer(defender).activeNexian.stats.hp
    );
    if (counter && !this.isBattleOver()) {
      const defenderNexian = this.sidePlayer(defender).activeNexian;
      const attackerNexian = this.sidePlayer(attacker).activeNexian;
      if (defenderNexian.stats.hp > 0 && attackerNexian.stats.hp > 0) {
        const atk = Math.max(
          defenderNexian.getEffectiveStat("physicalAtk"),
          defenderNexian.getEffectiveStat("elementalAtk")
        );
        let damage = Math.max(
          1,
          Math.round(counter.damage + (atk * counter.percent) / 100)
        );
        const gauntletGrade = this.buildGrade(defender, "gauntlets");
        if (reflectAll) {
          damage = Math.max(
            1,
            Math.round(
              pendingInfo.estimatedDamage *
                (critical ? CRITICAL_DAMAGE_MULTIPLIER : 1)
            )
          );
          resolved.messages.push(
            `🧤 ${this.builds[defender]?.nickname} refletiu o ataque inteiro!`
          );
        } else if (gauntletGrade >= 3 && received > 0) {
          damage = received;
        } else if (gauntletGrade >= 2 && Math.random() * 100 < 25) {
          damage = Math.round(damage * CRITICAL_DAMAGE_MULTIPLIER);
          resolved.messages.push(`🧤 Contra-ataque crítico!`);
        }
        attackerNexian.stats.hp = Math.max(0, attackerNexian.stats.hp - damage);
        resolved.messages.push(
          `🧤 Contra-ataque de ${counter.cardName}: ${attackerNexian.name} sofreu ${damage} de dano!`
        );
        if (this.isBattleOver()) {
          this.endReason = this.derivedEndReason();
          if (this.endReason) resolved.messages.push(`☠️ ${this.endReason}`);
        }
      }
    }
    return {
      messages: [...messages, ...resolved.messages],
      success: resolved.success,
      target: resolved.target,
      missed: resolved.missed,
      criticalMultiplier: resolved.criticalMultiplier,
      defenseAbsorbed: resolved.defenseAbsorbed,
      defenseWear: resolved.defenseWear,
      effectAnimations: resolved.effectAnimations,
    };
  }

  /**
   * Refund an armor reaction whole (Humberto, 30/12): the hit
   * would already miss naturally, so duration, synergy, the
   * broken chestplate and the reaction slot all come back.
   */
  private refundArmorReaction(
    side: BattleSide,
    cardName: string,
    spent: { effect: ActiveEffect; synergyCost: number; durationCost: 0 | 1 },
    messages: string[]
  ): void {
    const nexian = this.sidePlayer(side).activeNexian;
    if (!nexian.activeEffects.includes(spent.effect)) {
      // Chestplate broke / last duration fell: the piece returns.
      if (spent.durationCost === 1 && spent.effect.remainingTurns !== "all")
        spent.effect.remainingTurns += 1;
      nexian.setEffects([...nexian.activeEffects, spent.effect]);
    } else if (
      spent.durationCost === 1 &&
      spent.effect.remainingTurns !== "all"
    ) {
      spent.effect.remainingTurns += 1;
    }
    if (spent.synergyCost > 0) {
      this.battleSynergy[side] = Math.min(
        EVOLUTION_SYNERGY,
        this.battleSynergy[side] + spent.synergyCost
      );
      this.syncSynergyPower();
    }
    this.reactionUsedTurn[side] = null;
    messages.push(
      `↩️ O golpe já desviaria sozinho: a reação de ${cardName} não gastou nada.`
    );
  }

  /** Greaves dodge stood: skill is spent, no damage, turn passes. */
  private finishDodgedAttack(
    attacker: BattleSide,
    skill: Skill,
    messages: string[]
  ): {
    messages: string[];
    success: boolean;
    target: "player1" | "player2";
    missed?: boolean;
    criticalMultiplier?: number;
    defenseAbsorbed?: number;
    defenseWear?: number;
    effectAnimations?: EffectAnimationEvent[];
  } {
    const defender = this.otherSide(attacker);
    const cooldowns = attacker === "player1" ? this.p1Cooldowns : this.p2Cooldowns;
    cooldowns.set(skill.id ?? skill.name, skill.turnCooldown);
    messages.push(
      `💨 ${this.sidePlayer(defender).activeNexian.name} desviou do ataque ${skill.name}!`
    );
    this.hasUsedSkillOrPassed[attacker] = true;
    this.messages = messages;
    if (!this.isBattleOver()) messages.push(...this.switchTurn());
    return {
      messages,
      success: false,
      target: defender,
      missed: true,
      criticalMultiplier: 1,
      defenseAbsorbed: 0,
      defenseWear: 0,
      effectAnimations: this.drainEffectAnimations(),
    };
  }

  private resolveSkill(
    player: BattleSide,
    skill: Skill,
    forcedCritical?: boolean,
    forcedDodge?: NaturalDodge | null,
    damageScale = 1
  ): {
    messages: string[];
    success: boolean;
    target: "player1" | "player2";
    missed?: boolean;
    criticalMultiplier?: number;
    defenseAbsorbed?: number;
    defenseWear?: number;
    effectAnimations?: EffectAnimationEvent[];
  } {
    const messages: string[] = [];
    const targetPlayer = this.otherSide(player);
    const attacker = this.sidePlayer(player).activeNexian;
    const defender = this.sidePlayer(targetPlayer).activeNexian;

    const cooldowns = player === "player1" ? this.p1Cooldowns : this.p2Cooldowns;
    cooldowns.set(skill.id ?? skill.name, skill.turnCooldown);
    const shieldsBefore = defender.activeEffects
      .filter((e) => isShieldEffect(e))
      .map((e) => ({ effect: e, max: e.resistanceMax ?? e.resistance ?? 0, pool: e.resistance ?? 0 }));
    const armed = this.armedBuild[player];
    this.armedBuild[player] = null;

    const battleResult = this.battleActor.attack(
      attacker,
      defender,
      skill,
      this.amplificationPercentFor(player, skill),
      { forcedCritical, forcedDodge }
    );
    messages.push(...battleResult.messages);

    // Escala da build (peitoral II / reflexão das manoplas III):
    // devolve ao defensor a parte do dano que a build evitou.
    if (damageScale < 1 && battleResult.finalDamage > 0) {
      const refund = Math.round(battleResult.finalDamage * (1 - damageScale));
      defender.stats.hp = Math.min(
        defender.stats.hpMax,
        defender.stats.hp + refund
      );
      battleResult.finalDamage -= refund;
    }
    // Bônus armado da arma (grau I/III) e ataque duplo do
    // Fantasma (perneiras III, segundo ataque a 60%).
    if (!battleResult.missed && defender.stats.hp > 0) {
      const extra =
        (armed?.bonusDamage ?? 0) +
        (armed?.double ? Math.round(battleResult.finalDamage * 0.6) : 0);
      if (extra > 0) {
        defender.stats.hp = Math.max(0, defender.stats.hp - extra);
        battleResult.finalDamage += extra;
        messages.push(
          armed?.double
            ? `👻 Ataque duplo do ${this.builds[player]?.nickname}: +${extra} de dano!`
            : `⚔️ Build da arma: +${extra} de dano!`
        );
      }
    }
    // Escudo II/III: devolve parte do absorvido; onda ao quebrar.
    if (battleResult.defenseAbsorbed > 0 && attacker.stats.hp > 0) {
      const shieldGrade = this.buildGrade(targetPlayer, "shield");
      if (shieldGrade >= 2) {
        const reflected = Math.max(
          1,
          Math.round(battleResult.defenseAbsorbed * 0.25)
        );
        attacker.stats.hp = Math.max(0, attacker.stats.hp - reflected);
        messages.push(
          `🛡️ ${this.builds[targetPlayer]?.nickname} devolveu ${reflected} do dano absorvido pelo pool!`
        );
      }
      if (shieldGrade >= 3) {
        for (const shield of shieldsBefore) {
          const destroyed =
            shield.pool > 0 &&
            (!defender.activeEffects.includes(shield.effect) ||
              (shield.effect.resistance ?? 0) <= 0);
          if (destroyed) {
            const wave = Math.max(1, Math.round(shield.max * 0.5));
            attacker.stats.hp = Math.max(0, attacker.stats.hp - wave);
            messages.push(
              `🛡️ Onda de choque do ${this.builds[targetPlayer]?.nickname}: escudo destruído causa ${wave} de dano!`
            );
          }
        }
      }
    }
    // Oráculo de Guerra (elmo III): ataque que mataria quebra
    // uma peça de armadura e o nexian fica com 1 de HP.
    if (
      defender.stats.hp <= 0 &&
      !battleResult.missed &&
      this.buildGrade(targetPlayer, "helmet") >= 3 &&
      !this.buildUsed[targetPlayer].has("helmet-lethal")
    ) {
      const piece = defender.activeEffects.find((e) => e.armorSubclass);
      if (piece) {
        this.buildUsed[targetPlayer].add("helmet-lethal");
        defender.setEffects(
          defender.activeEffects.filter((e) => e !== piece)
        );
        defender.stats.hp = 1;
        messages.push(
          `👁️ ${this.builds[targetPlayer]?.nickname} viu o ataque final: ${piece.cardName ?? piece.name} quebra e ${defender.name} fica com 1 de HP!`
        );
      }
    }

    // Critical hit knocks 1 extra duration off the defender's
    // armor pieces (Humberto, 25/12 — only critical, no hidden
    // pressure wear).
    if (
      battleResult.criticalMultiplier > 1 &&
      !battleResult.missed &&
      (battleResult.finalDamage > 0 || battleResult.defenseAbsorbed > 0)
    ) {
      const worn: string[] = [];
      for (const effect of [...defender.activeEffects]) {
        if (!effect.armorSubclass || effect.remainingTurns === "all") continue;
        effect.defenseWear = (effect.defenseWear ?? 0) + 1;
        effect.remainingTurns -= 1;
        worn.push(effect.cardName ?? effect.name);
        if (effect.remainingTurns <= 0) {
          defender.setEffects(
            defender.activeEffects.filter((e) => e !== effect)
          );
          messages.push(
            `💥 O crítico derrubou a última duração de ${effect.cardName ?? effect.name}!`
          );
        }
      }
      if (worn.length > 0) {
        battleResult.defenseWear += worn.length;
        messages.push(
          `💥 Crítico! A armadura de ${defender.name} perdeu 1 de duração (${worn.join(", ")}).`
        );
      }
    }

    // Effect procs for the field (25/12), mapped to sides. A drain
    // that finds no mana / no synergy shows nothing — it did not land.
    let effectAnimations: EffectAnimationEvent[] =
      battleResult.effectAnimations.map((e) => ({
        kind: e.kind,
        side: e.bearer === "attacker" ? player : targetPlayer,
      }));

    if (battleResult.drainMana) {
      // Dreno (25/12): steals 1 mana only if the opponent has it —
      // never synergy, never creates mana from nothing.
      const opponentPlayer = this.sidePlayer(targetPlayer);
      const ownPlayer = this.sidePlayer(player);
      if (opponentPlayer.mana > 0) {
        opponentPlayer.consumeMana(1);
        ownPlayer.addMana(1);
      } else {
        effectAnimations = effectAnimations.filter((e) => e.kind !== "dreno");
        messages.push(
          `🌑 Dreno sem efeito: a dupla oponente não tinha mana para roubar.`
        );
      }
    }

    if (battleResult.synergySteal > 0) {
      // Trevas inherent effect: synergy moves between the pairs,
      // only what the defender pair actually has.
      const stolen = Math.min(
        battleResult.synergySteal,
        this.battleSynergy[targetPlayer]
      );
      if (stolen <= 0)
        effectAnimations = effectAnimations.filter(
          (e) => e.kind !== "drenoSinergia"
        );
      if (stolen > 0) {
        this.battleSynergy[targetPlayer] -= stolen;
        this.syncSynergyPower();
        this.addBattleSynergy(player, stolen, messages);
      }
    }

    if (
      battleResult.finalDamage > 0 ||
      battleResult.effectApplied ||
      battleResult.defenseAbsorbed > 0
    ) {
      // Speed is not cooperation: extra action generates half synergy.
      const gain = this.isExtraActionTurn
        ? Math.floor(battleResult.synergyGain / 2)
        : battleResult.synergyGain;
      this.addBattleSynergy(player, gain, messages);
    }
    if (battleResult.defenseBlockedAll) {
      // A shield absorbing a whole hit feeds the defender's synergy (+4).
      this.addBattleSynergy(targetPlayer, 4, messages);
    }

    if (this.isBattleOver()) {
      this.endReason = this.derivedEndReason();
      if (this.endReason) messages.push(`☠️ ${this.endReason}`);
    }

    this.hasUsedSkillOrPassed[player] = true;
    this.messages = messages;
    if (!this.isBattleOver()) {
      messages.push(...this.switchTurn());
    }

    return {
      messages,
      success: battleResult.finalDamage > 0 || battleResult.defenseAbsorbed > 0,
      target: targetPlayer,
      missed: battleResult.missed,
      criticalMultiplier: battleResult.criticalMultiplier,
      defenseAbsorbed: battleResult.defenseAbsorbed,
      defenseWear: battleResult.defenseWear,
      effectAnimations: [...effectAnimations, ...this.drainEffectAnimations()],
    };
  }


  /** Configured supports with live cooldown/choice state (Fase 10). */
  supportOptions(side: BattleSide): SupportOption[] {
    const main = this.sidePlayer(side).activeNexian;
    const cooldowns = side === "player1" ? this.p1Cooldowns : this.p2Cooldowns;
    return this.sidePlayer(side).supportSquad.map((support, slot) => {
      if (!support) {
        return {
          slot,
          support: null,
          name: "",
          typeId: "",
          level: 0,
          cooldownRounds: 0,
          cooldownLeft: 0,
          ready: false,
          usedThisTurn: false,
          relatedSkillIds: [],
          muralhaShield: 0,
        };
      }
      const readyRound = this.supportReadyRound[side][slot] ?? 0;
      const cooldownLeft = Math.max(0, readyRound - this.round);
      const usedThisTurn = this.supportUsedTurn[side] === this.turnKey();
      const stat = support.stat ?? support.skill.stat ?? "elementalAtk";
      const related =
        support.skill.category === "manipulation"
          ? main.skills.filter((skill) => {
              if (!skill.category || skill.category === "field") return false;
              if (
                !supportRelatedCategories(stat).includes(
                  skill.category as SkillCategory
                )
              )
                return false;
              const left = cooldowns.get(skill.id ?? skill.name) ?? 0;
              const floor = skill.rarity === "elite" ? 2 : 1;
              return left > floor;
            })
          : [];
      const muralha = main.activeEffects.find((e) => e.supportShield);
      return {
        slot,
        support,
        name: supportName(support),
        typeId: supportTypeFor(support).id,
        level: supportLevel(support.skill),
        cooldownRounds: supportCooldownRounds(support.skill.category),
        cooldownLeft,
        ready:
          cooldownLeft === 0 &&
          !usedThisTurn &&
          this.currentTurn === side &&
          !this.isExtraActionTurn &&
          !this.pending &&
          !this.isBattleOver() &&
          !this.hasUsedSkillOrPassed[side],
        usedThisTurn,
        relatedSkillIds: related.map((skill) => skill.id ?? skill.name),
        muralhaShield: Math.round(muralha?.resistance ?? 0),
      };
    });
  }

  private applySupportStatus(
    bearer: Nexian,
    name: string,
    description: string,
    statsChanges: {
      stat: "physicalAtk" | "elementalAtk" | "def" | "vel" | "critical" | "resistance" | "accuracy";
      value: number;
      type: "fixed" | "percentage";
    }[],
    negative = false
  ): void {
    this.effectManager.applyEffect(
      {
        name,
        target: negative ? "enemy" : "self",
        duration: 2,
        chance: 100,
        kind: "status",
        refreshable: true,
        negative,
        description,
        statsChanges,
      },
      bearer
    );
  }

  /**
   * One support per turn, before the main skill, no cost but
   * cooldown (Fase 10, Humberto 29/12). The support nexian enters,
   * applies its action and leaves; the turn only passes on the
   * main skill. Race passive never enters; Disparo rolls the
   * element effect, Quebra wears equipment on clean contact.
   */
  executeSupportAction(
    player: BattleSide,
    slot: number,
    targetSkillId?: string
  ): SupportActionResult {
    const targetPlayer = this.otherSide(player);
    const fail = (
      message: string,
      extra: Partial<SupportActionResult> = {}
    ): SupportActionResult => {
      this.messages = [message];
      return {
        messages: [message],
        success: false,
        target: targetPlayer,
        ...extra,
      };
    };
    if (this.isBattleOver()) return fail("A batalha já acabou.");
    if (this.pending) return fail("Aguardando a decisão de reação.");
    if (this.currentTurn !== player) return fail("Não é a vez da sua dupla.");
    if (this.isExtraActionTurn)
      return fail("Ação extra é só do nexian principal: sem suporte.");
    if (this.hasUsedSkillOrPassed[player])
      return fail("Suporte é antes da habilidade principal.");
    if (this.supportUsedTurn[player] === this.turnKey())
      return fail("Já houve um suporte neste turno.");
    const option = this.supportOptions(player)[slot];
    if (!option?.support) return fail("Esse slot de suporte está vazio.");
    if (option.cooldownLeft > 0)
      return fail(
        `${option.name} em recarga por ${option.cooldownLeft} round(s).`
      );
    const support = option.support;
    const type = supportTypeFor(support);
    const power = supportBattlePower(support);
    const main = this.sidePlayer(player).activeNexian;
    const foe = this.sidePlayer(targetPlayer).activeNexian;
    const stat = support.stat ?? support.skill.stat ?? "elementalAtk";

    // Ajuste with several related skills cooling down: the player
    // chooses on the skill plaques themselves, no popup. Nothing
    // is consumed until the choice lands.
    if (
      type.id === "ajuste" &&
      option.relatedSkillIds.length > 1 &&
      !targetSkillId
    ) {
      return fail("Escolha a habilidade relacionada nas placas.", {
        needsChoice: true,
        relatedSkillIds: option.relatedSkillIds,
        support,
        supportName: option.name,
        typeId: type.id,
      });
    }

    this.supportUsedTurn[player] = this.turnKey();
    this.supportReadyRound[player][slot] =
      this.round + option.cooldownRounds;
    const messages: string[] = [
      `🤝 ${support.nexianName} entrou com ${option.name} (Nv. ${option.level})!`,
    ];
    const animations: EffectAnimationEvent[] = [];
    let damage = 0;
    let heal = 0;
    let shield = 0;
    let missed = false;
    let defenseAbsorbed = 0;
    let defenseWear = 0;

    const strike = (elemental: boolean) => {
      const baseChance =
        support.skill.element === "lightning"
          ? ELECTROCUTED_CHANCE
          : ELEMENTAL_EFFECT_CHANCE;
      const skill: Skill = {
        id: `support-${slot}-${type.id}`,
        name: option.name,
        animation: elemental ? "projectile" : "physical",
        damage: power.damage,
        element: elemental ? support.skill.element : "physical",
        grade: support.skill.grade,
        category: elemental ? "projection" : "coating",
        rarity: "common",
        elementalChanceBonus: elemental
          ? Math.max(0, power.elementalChance - baseChance)
          : 0,
        turnCooldown: option.cooldownRounds,
        effect: {
          name: option.name,
          chance: power.elementalChance,
          statsChanges: [],
          duration: 0,
          target: "enemy",
          description: supportBattleDescription(support),
        },
      };
      const result = this.battleActor.attack(
        main,
        foe,
        skill,
        this.amplificationPercentFor(player, skill),
        { fixedBaseDamage: power.damage, suppressAttackerPassive: true }
      );
      // The support struck, not the main: rewrite the actor name.
      messages.push(
        ...result.messages.map((message) =>
          message.replace(`${main.name} usou ${option.name}`, `${support.nexianName} usou ${option.name}`)
        )
      );
      animations.push(
        ...result.effectAnimations.map((e) => ({
          kind: e.kind,
          side: e.bearer === "attacker" ? player : targetPlayer,
        }))
      );
      damage = Math.round(result.finalDamage);
      missed = Boolean(result.missed);
      defenseAbsorbed = result.defenseAbsorbed;
      if (result.synergySteal > 0) {
        const stolen = Math.min(
          result.synergySteal,
          this.battleSynergy[targetPlayer]
        );
        if (stolen > 0) {
          this.battleSynergy[targetPlayer] -= stolen;
          this.syncSynergyPower();
          this.addBattleSynergy(player, stolen, messages);
        }
      }
      if (result.defenseBlockedAll)
        this.addBattleSynergy(targetPlayer, 4, messages);
      return result;
    };

    switch (type.id) {
      case "disparo-elemental":
        strike(true);
        break;
      case "quebra": {
        const result = strike(false);
        // Clean contact only: a shield absorbing everything blocks
        // the wear, same rule as physical pressure.
        if (result.finalDamage > 0 && foe.stats.hp > 0) {
          const pieces = foe.activeEffects.filter(
            (e) => e.slot && e.remainingTurns !== "all"
          );
          if (pieces.length > 0 && Math.random() * 100 < power.wearChance) {
            const piece = pieces[Math.floor(Math.random() * pieces.length)];
            const label = piece.cardName ?? piece.name;
            piece.defenseWear = (piece.defenseWear ?? 0) + 1;
            piece.remainingTurns = (piece.remainingTurns as number) - 1;
            defenseWear = 1;
            animations.push({ kind: "desgaste", side: targetPlayer });
            if (piece.remainingTurns <= 0) {
              foe.setEffects(foe.activeEffects.filter((e) => e !== piece));
              messages.push(
                `🔨 Quebra derrubou a última duração de ${label}!`
              );
            } else {
              messages.push(
                `🔨 Quebra: ${label} perdeu 1 de duração (${piece.remainingTurns} restante(s)).`
              );
            }
          }
        }
        break;
      }
      case "muralha": {
        shield = Math.max(
          1,
          Math.round((main.stats.hpMax * power.shieldPercent) / 100)
        );
        this.effectManager.applyEffect(
          {
            name: "Muralha",
            target: "self",
            duration: 2,
            chance: 100,
            kind: "status",
            refreshable: true,
            supportShield: true,
            resistance: shield,
            resistanceMax: shield,
            statsChanges: [],
            description: `Vida extra de ${support.nexianName} ao lado do HP: absorve depois do escudo de card, não acumula outra Muralha.`,
          },
          main
        );
        const active = main.activeEffects.find((e) => e.supportShield);
        shield = Math.round(active?.resistance ?? shield);
        messages.push(
          `🧱 Muralha de ${support.nexianName}: +${shield} de vida extra ao lado do HP de ${main.name} por 2 rounds!`
        );
        break;
      }
      case "restauracao": {
        const before = main.stats.hp;
        main.stats.hp = Math.min(
          main.stats.hpMax,
          main.stats.hp + (main.stats.hpMax * power.healPercent) / 100
        );
        heal = Math.round(main.stats.hp - before);
        messages.push(
          `💚 Restauração de ${support.nexianName} curou ${heal} de HP de ${main.name}!`
        );
        animations.push({ kind: "cura", side: player });
        if (
          support.skill.rarity === "legendary" ||
          support.skill.rarity === "elite"
        ) {
          messages.push(...this.effectManager.removeNegativeEffects(main, 1));
        }
        break;
      }
      case "debuff-elemental": {
        const element = support.skill.element;
        const selfElement = ["water", "light", "earth", "forest"].includes(
          element
        );
        if (!selfElement) {
          const baseChance =
            element === "lightning"
              ? ELECTROCUTED_CHANCE
              : ELEMENTAL_EFFECT_CHANCE;
          const skill: Skill = {
            id: `support-debuff-${slot}`,
            name: option.name,
            animation: "projectile",
            damage: 0,
            element,
            grade: support.skill.grade,
            category: "field",
            rarity: support.skill.rarity,
            elementalChanceBonus: Math.max(
              0,
              power.elementalChance - baseChance
            ),
            turnCooldown: option.cooldownRounds,
            effect: {
              name: option.name,
              chance: power.elementalChance,
              statsChanges: [],
              duration: 0,
              target: "enemy",
              description: supportBattleDescription(support),
            },
          };
          const result = applyElementalEffect(
            this.effectManager,
            main,
            foe,
            skill,
            0,
            { ignoreHpGate: true }
          );
          if (result.procced) {
            messages.push(...result.messages);
            if (result.animation)
              animations.push({ kind: result.animation, side: targetPlayer });
            if (result.synergySteal > 0) {
              const stolen = Math.min(
                result.synergySteal,
                this.battleSynergy[targetPlayer]
              );
              if (stolen > 0) {
                this.battleSynergy[targetPlayer] -= stolen;
                this.syncSynergyPower();
                this.addBattleSynergy(player, stolen, messages);
              }
            }
          } else {
            messages.push(
              `❌ Debuff Elemental de ${support.nexianName} não pegou em ${foe.name}.`
            );
          }
        } else if (
          support.skill.rarity === "elite" ||
          Math.random() * 100 < power.elementalChance
        ) {
          // Self elements invert on the enemy: the debuff is still
          // that element's identity, pointed the other way.
          const strong = support.skill.rarity === "elite" ? 1.5 : 1;
          const inverse: Record<
            string,
            { name: string; stat: "vel" | "def" | "accuracy"; value: number; type: "fixed" | "percentage"; kind: EffectAnimationEvent["kind"] }
          > = {
            water: {
              name: "Maré Pesada",
              stat: "accuracy",
              value: -Math.round((6 + option.level) * strong),
              type: "fixed",
              kind: "purificacao",
            },
            light: {
              name: "Clarão Cegante",
              stat: "vel",
              value: -Math.round((5 + option.level) * strong),
              type: "percentage",
              kind: "luzVeloz",
            },
            earth: {
              name: "Peso de Terra",
              stat: "def",
              value: -Math.round((6 + option.level) * strong),
              type: "percentage",
              kind: "peleTerra",
            },
            forest: {
              name: "Raízes",
              stat: "vel",
              value: -Math.round((4 + option.level) * strong),
              type: "percentage",
              kind: "seivaViva",
            },
          };
          const debuff = inverse[element];
          this.applySupportStatus(
            foe,
            debuff.name,
            `${debuff.name}: ${debuff.value}${debuff.type === "percentage" ? "%" : ""} de ${debuff.stat} por 2 rounds.`,
            [{ stat: debuff.stat, value: debuff.value, type: debuff.type }],
            true
          );
          messages.push(
            `🌿 ${debuff.name}: ${foe.name} sofreu o Debuff Elemental de ${support.nexianName}!`
          );
          animations.push({ kind: debuff.kind, side: targetPlayer });
        } else {
          messages.push(
            `❌ Debuff Elemental de ${support.nexianName} não pegou em ${foe.name}.`
          );
        }
        break;
      }
      case "ritmo":
        this.applySupportStatus(
          main,
          "Ritmo",
          `+${power.velPercent}% Velocidade, +${power.accuracyPoints} Precisão e +${power.criticalPoints} Crítico por 2 rounds. Não acumula outro Ritmo.`,
          [
            { stat: "vel", value: power.velPercent, type: "percentage" },
            { stat: "accuracy", value: power.accuracyPoints, type: "fixed" },
            { stat: "critical", value: power.criticalPoints, type: "fixed" },
          ]
        );
        messages.push(
          `🎵 Ritmo de ${support.nexianName}: ${main.name} ficou mais rápido, preciso e crítico por 2 rounds!`
        );
        animations.push({ kind: "luzVeloz", side: player });
        break;
      case "impulso":
        this.applySupportStatus(
          main,
          "Impulso",
          `+${power.velPercent}% Velocidade por 2 rounds. Não acumula outro Impulso.`,
          [{ stat: "vel", value: power.velPercent, type: "percentage" }]
        );
        messages.push(
          `💨 Impulso de ${support.nexianName}: +${power.velPercent}% de Velocidade para ${main.name} por 2 rounds!`
        );
        animations.push({ kind: "interrupcao", side: player });
        break;
      case "ajuste": {
        const label = SKILL_STAT_LABELS[stat];
        this.applySupportStatus(
          main,
          `Ajuste · ${label}`,
          `+${power.statPoints} de ${label} por 2 rounds. Não acumula outro Ajuste do mesmo atributo.`,
          [{ stat, value: power.statPoints, type: "fixed" }]
        );
        messages.push(
          `🛠️ Ajuste de ${support.nexianName}: +${power.statPoints} de ${label} para ${main.name} por 2 rounds!`
        );
        const chosenId =
          targetSkillId && option.relatedSkillIds.includes(targetSkillId)
            ? targetSkillId
            : option.relatedSkillIds[0];
        if (chosenId) {
          const cooldowns =
            player === "player1" ? this.p1Cooldowns : this.p2Cooldowns;
          const skill = main.skills.find(
            (entry) => (entry.id ?? entry.name) === chosenId
          );
          const floor = skill?.rarity === "elite" ? 2 : 1;
          const beforeCd = cooldowns.get(chosenId) ?? 0;
          const afterCd = Math.max(floor, beforeCd - 1);
          cooldowns.set(chosenId, afterCd);
          messages.push(
            `⏳ Ajuste reduziu o cooldown de ${skill?.name ?? chosenId}: ${beforeCd} → ${afterCd} round(s).`
          );
        }
        animations.push({ kind: "interrupcao", side: player });
        break;
      }
      default:
        break;
    }

    this.addBattleSynergy(player, power.synergyGain, messages);
    if (this.isBattleOver()) {
      this.endReason = this.derivedEndReason();
      if (this.endReason) messages.push(`☠️ ${this.endReason}`);
    }
    this.messages = messages;
    return {
      messages,
      success: true,
      target:
        type.id === "disparo-elemental" ||
        type.id === "quebra" ||
        type.id === "debuff-elemental"
          ? targetPlayer
          : player,
      support,
      supportName: option.name,
      supportLevel: option.level,
      typeId: type.id,
      damage,
      heal,
      shield,
      missed,
      defenseAbsorbed,
      defenseWear,
      effectAnimations: animations,
    };
  }

  /**
   * Equipped biological pieces and the new skill each opens
   * (26/12). Legacy pieces (elementalSkill only) still open
   * theirs under the new rules.
   */
  biologicalSkillOptions(side: BattleSide): BiologicalSkillOption[] {
    const nexian = this.sidePlayer(side).activeNexian;
    const partnerElements = [nexian.element, nexian.secondaryElement].filter(
      (e): e is NexianElement => Boolean(e)
    );
    return nexian.activeEffects
      .filter((e) => e.slot && (e.biological || e.modifiers?.biologicalSkill || e.modifiers?.elementalSkill))
      .map((e) => {
        const identity = e.biological ?? {
          kind: e.modifiers?.biologicalSkill?.kind ??
            (e.modifiers?.biologicalSkill?.people && e.modifiers?.biologicalSkill?.element
              ? "hybrid"
              : e.modifiers?.biologicalSkill?.people
                ? "people"
                : "element"),
          people: e.modifiers?.biologicalSkill?.people,
          element: e.modifiers?.biologicalSkill?.element ?? e.modifiers?.elementalSkill?.element,
        };
        const skill =
          e.modifiers?.biologicalSkill ??
          biologicalSkillFor(identity.kind, identity.people, identity.element);
        const ready =
          this.biologicalReadyRound[side].get(e.cardName ?? e.name) ?? 0;
        const hpCostPercent =
          skill.hpCostPercent +
          biologicalMatchExtraPercent(
            identity,
            { people: nexian.people, elements: partnerElements },
            "use"
          );
        const hpCost = Math.ceil((nexian.stats.hpMax * hpCostPercent) / 100);
        return {
          cardName: e.cardName ?? e.name,
          kind: identity.kind,
          people: identity.people,
          element: identity.element,
          skillName: biologicalSkillName(
            identity.kind,
            identity.people,
            identity.element
          ),
          damage: skill.damage,
          cooldownRounds: skill.cooldownRounds,
          cooldownLeft: Math.max(0, ready - this.round),
          effectChance: skill.effectChance,
          hpCostPercent,
          hpCost,
          samePeople: !!identity.people && identity.people === nexian.people,
          sameElement:
            !!identity.element && partnerElements.includes(identity.element),
          affordable: nexian.stats.hp > hpCost,
        };
      });
  }

  /**
   * The pair uses the biological piece's own skill (26/12):
   * pays a smaller HP parcel (never synergy, never killing the
   * partner), strikes through the nexian and rolls the
   * people/element effect at the category chance. A nexian of
   * another people uses the weapon's power all the same; same
   * people/element already paid extra in the option's HP cost.
   * Caps: one per turn, cooldown per piece, guards are
   * single-use. No passive amplifier: same people/element only
   * pays extra HP (in the option cost).
   */
  executeBiologicalSkillAction(
    player: BattleSide,
    cardName: string
  ): {
    messages: string[];
    success: boolean;
    target: BattleSide;
    effectAnimations?: EffectAnimationEvent[];
  } {
    const targetPlayer = this.otherSide(player);
    const fail = (message: string) => {
      this.messages = [message];
      return { messages: [message], success: false, target: targetPlayer };
    };
    if (this.isBattleOver()) return fail("A batalha já acabou.");
    if (this.currentTurn !== player) return fail("Não é a vez da sua dupla.");
    if (this.isExtraActionTurn)
      return fail("Ação extra é só do nexian: o humano já deu suporte neste round.");
    if (this.biologicalUsedTurn[player] === this.turnKey())
      return fail("Já houve uma habilidade biológica neste turno.");
    const option = this.biologicalSkillOptions(player).find(
      (o) => o.cardName === cardName
    );
    if (!option) return fail("Essa peça biológica não está equipada.");
    if (option.cooldownLeft > 0)
      return fail(
        `${option.skillName} em recarga por ${option.cooldownLeft} round(s).`
      );
    if (!option.affordable)
      return fail(
        `HP insuficiente: ${option.skillName} pede ${option.hpCost} de HP (${option.hpCostPercent}%).`
      );

    const attacker = this.sidePlayer(player).activeNexian;
    const defender = this.sidePlayer(targetPlayer).activeNexian;
    attacker.stats.hp = Math.max(1, attacker.stats.hp - option.hpCost);
    this.biologicalUsedTurn[player] = this.turnKey();
    this.biologicalReadyRound[player].set(
      cardName,
      this.round + option.cooldownRounds
    );

    const element = option.element ?? "physical";
    const baseChance =
      element === "lightning" ? ELECTROCUTED_CHANCE : ELEMENTAL_EFFECT_CHANCE;
    const skill: Skill = {
      id: `biological-${cardName}`,
      name: `${option.skillName} (${cardName})`,
      animation: element === "physical" ? "physical" : "projectile",
      damage: option.damage,
      element,
      grade: 2,
      category: element === "physical" ? "physical" : "projection",
      rarity: "rare",
      // Category chance on the element's effect (30/40%), not
      // guaranteed: bonus over the inherent base chance.
      elementalChanceBonus: option.element
        ? Math.max(0, option.effectChance - baseChance)
        : 0,
      turnCooldown: option.cooldownRounds,
      effect: {
        name: option.skillName,
        chance: option.effectChance,
        statsChanges: [],
        duration: 0,
        target: "enemy",
        description: `Habilidade biológica de ${cardName}: dano ${option.damage}, ${option.effectChance}% de chance do efeito, usar paga ${option.hpCostPercent}% do HP.`,
      },
    };
    const result = this.battleActor.attack(
      attacker,
      defender,
      skill,
      this.amplificationPercentFor(player, skill)
    );
    const extraNote =
      option.samePeople && option.sameElement
        ? " (mesma raça e elemento: HP extra)"
        : option.samePeople
          ? " (mesma raça: HP extra)"
          : option.sameElement
            ? " (mesmo elemento: HP extra)"
            : "";
    const messages = [
      `🧬 ${attacker.name} usou ${option.skillName} de ${cardName} pagando ${option.hpCost} de HP${extraNote}!`,
      ...result.messages,
    ];
    const animations: EffectAnimationEvent[] = result.effectAnimations.map(
      (e) => ({
        kind: e.kind,
        side: e.bearer === "attacker" ? player : targetPlayer,
      })
    );
    // People's effect of the skill (people/hybrid): rolls at the
    // category chance when the strike connects.
    if (option.people && !result.missed && attacker.stats.hp > 0) {
      const peopleResult = this.applyBiologicalPeopleEffect(
        option.people,
        option.effectChance,
        attacker,
        defender,
        result.finalDamage
      );
      messages.push(...peopleResult.messages);
      if (peopleResult.animation)
        animations.push({
          kind: peopleResult.animation,
          side: peopleResult.animationBearer === "defender" ? targetPlayer : player,
        });
      if (peopleResult.drainMana) result.drainMana = true;
    }
    if (result.drainMana) {
      const opponentPlayer = this.sidePlayer(targetPlayer);
      if (opponentPlayer.mana > 0) {
        opponentPlayer.consumeMana(1);
        this.sidePlayer(player).addMana(1);
      }
    }
    if (result.synergySteal > 0) {
      const stolen = Math.min(
        result.synergySteal,
        this.battleSynergy[targetPlayer]
      );
      if (stolen > 0) {
        this.battleSynergy[targetPlayer] -= stolen;
        this.syncSynergyPower();
        this.addBattleSynergy(player, stolen, messages);
      }
    }
    if (this.isBattleOver()) {
      this.endReason = this.derivedEndReason();
      if (this.endReason) messages.push(`☠️ ${this.endReason}`);
    }
    this.messages = messages;
    return {
      messages,
      success: true,
      target: targetPlayer,
      effectAnimations: animations,
    };
  }

  /**
   * Active people's effect of the biological skill, whoever the
   * partner is: Ímpeto charges the next skill, Dreno steals
   * mana, Veneno poisons, Instinto/Ilusão raise a single-use
   * guard, Cura restores HP. Same values as the passives,
   * active strength for Cura (6%).
   */
  private applyBiologicalPeopleEffect(
    people: People,
    chance: number,
    attacker: Nexian,
    defender: Nexian,
    hpDamage: number
  ): {
    messages: string[];
    drainMana?: boolean;
    animation?: EffectAnimationEvent["kind"];
    animationBearer?: "attacker" | "defender";
  } {
    if (Math.random() * 100 >= chance) return { messages: [] };
    switch (people) {
      case "drakony": {
        if (attacker.hasEffect("Ímpeto")) return { messages: [] };
        this.effectManager.applyEffect(
          {
            name: "Ímpeto",
            duration: "all",
            chance: 100,
            target: "self",
            kind: "charge",
            nextSkillBoostPercent: 15,
            description: "Próxima habilidade +15% (dano, cura ou efeito). Um uso só.",
            statsChanges: [],
          },
          attacker
        );
        return {
          messages: [`[Ímpeto] 🔥 ${attacker.name} concentrou mana: próxima habilidade +15%!`],
          animation: "impeto",
        };
      }
      case "nharuk": {
        if (hpDamage <= 0) return { messages: [] };
        return {
          messages: [`[Dreno] 🌑 ${attacker.name} drenou a mana do alquimista oponente!`],
          drainMana: true,
          animation: "dreno",
        };
      }
      case "kheprid": {
        if (hpDamage <= 0 || defender.hasEffect("Veneno")) return { messages: [] };
        this.effectManager.applyEffect(
          {
            name: "Veneno",
            duration: 2,
            chance: 100,
            target: "enemy",
            kind: "status",
            negative: true,
            hpPerTurn: true,
            description: "-2% do HP máximo por round e -15% de velocidade, por 2 rounds.",
            statsChanges: [
              { stat: "hp", value: -2, type: "percentage" },
              { stat: "vel", value: -15, type: "percentage" },
            ],
          },
          defender
        );
        return {
          messages: [`[Veneno] 🦂 ${defender.name} foi envenenado e ficou entorpecido!`],
          animation: "veneno",
          animationBearer: "defender",
        };
      }
      case "ferani":
      case "etheren": {
        const guardName = BIOLOGICAL_GUARDS[people];
        if (attacker.hasEffect(guardName)) return { messages: [] };
        this.effectManager.applyEffect(
          {
            name: guardName,
            duration: 2,
            chance: 100,
            target: "self",
            kind: "status",
            refreshable: true,
            description:
              people === "ferani"
                ? "Desvia do próximo golpe inteiro e devolve 30% do dano. Um uso só."
                : "O próximo golpe atinge a ilusão e erra. Um uso só.",
            statsChanges: [],
          },
          attacker
        );
        return {
          messages: [
            people === "ferani"
              ? `[Instinto] 🐾 ${attacker.name} ficou em reflexo: próximo golpe será desviado!`
              : `[Ilusão] ✨ ${attacker.name} criou uma ilusão: próximo golpe vai errar!`,
          ],
          animation: people === "ferani" ? "instinto" : "ilusao",
        };
      }
      case "thalassai": {
        if (attacker.stats.hp >= attacker.stats.hpMax) return { messages: [] };
        const before = attacker.stats.hp;
        attacker.stats.hp = Math.min(
          attacker.stats.hpMax,
          attacker.stats.hp + (attacker.stats.hpMax * 6) / 100
        );
        return {
          messages: [
            `[Cura] 💧 ${attacker.name} recuperou ${Math.round(attacker.stats.hp - before)} de HP pela peça biológica.`,
          ],
          animation: "cura",
        };
      }
    }
  }

  executeCardAction(
    player: "player1" | "player2",
    card: NexianCard
  ): { messages: string[]; success: boolean; target: "player1" | "player2" } {
    const messages: string[] = [];
    if (this.isBattleOver()) {
      messages.push("A batalha já acabou.");
      this.messages = messages;
      return { messages, success: false, target: player };
    }
    if (this.currentTurn !== player) {
      messages.push(`Não é a vez do ${player}`);
      this.messages = messages;
      return { messages, success: false, target: player };
    }

    const targetPlayer = this.otherSide(player);

    if (this.isExtraActionTurn) {
      messages.push(
        "Ação extra é só do nexian: o humano já deu suporte neste round."
      );
      this.messages = messages;
      return { messages, success: false, target: player };
    }

    // No per-round materialization limit (Humberto, 23/12): the human
    // materializes whenever they want, as long as mana allows.

    const cardManager = this.getCardManager(player);
    const validation = cardManager.canUseCard(card);
    if (!validation.canUse) {
      messages.push(validation.reason!);
      this.messages = messages;
      return { messages, success: false, target: targetPlayer };
    }

    const wearer = this.sidePlayer(player).activeNexian;
    const cardResult = cardManager.useCard(card, wearer);
    messages.push(cardResult.message);
    if (cardResult.success) {
      // Materializing feeds synergy by rarity + mana spent
      // (Humberto, 23/12); cards never consume synergy.
      const gain = cardSynergyGain(card);
      this.addBattleSynergy(player, gain, messages);
      messages.push(`💜 +${gain} de sinergia da dupla.`);
    }
    return { messages, success: cardResult.success, target: player };
  }

  /**
   * Reactive shield on the opponent's turn (Humberto, 30/12): only
   * an unequipped shield, paid with leftover mana now and never
   * eating next turn's mana. Active with a free hand or a weapon
   * to discard; inactive with shields in both hands (the equipped
   * ones already use their pools). One reaction per turn.
   */
  executeReactiveCardAction(
    player: "player1" | "player2",
    card: NexianCard,
    slot?: EquipmentSlot
  ): { messages: string[]; success: boolean; target: "player1" | "player2" } {
    const messages: string[] = [];
    if (this.isBattleOver()) {
      messages.push("A batalha já acabou.");
      this.messages = messages;
      return { messages, success: false, target: player };
    }
    if (this.currentTurn === player) {
      messages.push("Card reativo só no turno do oponente.");
      this.messages = messages;
      return { messages, success: false, target: player };
    }
    if (!card.reactive || card.cardType !== "shield") {
      messages.push("Só escudo pode ser materializado em reação.");
      this.messages = messages;
      return { messages, success: false, target: player };
    }
    if (!this.reactionAvailable(player)) {
      messages.push("Já houve uma reação neste turno.");
      this.messages = messages;
      return { messages, success: false, target: player };
    }
    if (!this.shieldReactionActive(player)) {
      messages.push(
        "Dois escudos equipados: reação de escudo inativa (o pool equipado já absorve)."
      );
      this.messages = messages;
      return { messages, success: false, target: player };
    }
    const cardManager = this.getCardManager(player);
    if (slot && slot !== "rightHand" && slot !== "leftHand") {
      messages.push("Escudo reativo só entra numa mão.");
      this.messages = messages;
      return { messages, success: false, target: player };
    }
    const slotOccupant = slot
      ? cardManager.equipmentInSlot(slot)
      : undefined;
    if (slotOccupant && isShieldEffect(slotOccupant)) {
      messages.push(
        "Esse slot já tem escudo equipado: o pool dele já absorve."
      );
      this.messages = messages;
      return { messages, success: false, target: player };
    }
    const validation = cardManager.canUseCard(card);
    if (!validation.canUse) {
      messages.push(validation.reason!);
      this.messages = messages;
      return { messages, success: false, target: player };
    }
    const wearer = this.sidePlayer(player).activeNexian;
    const cardResult = cardManager.useCard(card, wearer, slot);
    messages.push(cardResult.message);
    if (cardResult.success) {
      this.reactionUsedTurn[player] = this.turnKey();
      const gain = cardSynergyGain(card);
      this.addBattleSynergy(player, gain, messages);
      messages.push(`💜 +${gain} de sinergia da dupla.`);
    }
    return { messages, success: cardResult.success, target: player };
  }

  /**
   * Armor reaction (Humberto, 25/12): equipped armor reacts with
   * its own effect +30%, spending 1 duration and a synergy slice
   * (synergy the card generated / its duration, rounded up).
   * Greaves speed, chestplate defense, helmet accuracy (buff for
   * the round/next attack); gauntlets counterattack after the hit.
   * One reaction per turn per pair, no timer.
   */
  executeArmorReaction(
    player: BattleSide,
    cardName: string
  ): {
    messages: string[];
    success: boolean;
    kind?: ArmorReaction["kind"];
    dodged?: boolean;
    counter: { damage: number; percent: number; cardName: string } | null;
    /** Peitoral II: fração do dano crítico que ainda entra. */
    damageScale?: number;
    /** Manoplas III: refletiu o ataque inteiro. */
    reflectAll?: boolean;
    /** What was spent, so a natural dodge can refund it whole. */
    spent?: {
      effect: ActiveEffect;
      synergyCost: number;
      durationCost: 0 | 1;
    };
  } {
    const messages: string[] = [];
    const fail = (message: string) => {
      messages.push(message);
      return { messages, success: false, counter: null };
    };
    if (this.isBattleOver()) return fail("A batalha já acabou.");
    if (!this.reactionAvailable(player))
      return fail("Já houve uma reação neste turno.");
    const nexian = this.sidePlayer(player).activeNexian;
    const effect = nexian.activeEffects.find(
      (e) => e.cardName === cardName && e.armorSubclass
    );
    if (!effect) return fail(`${cardName} não está equipado.`);
    const reaction = armorReactionForEffect(effect);
    if (!reaction) return fail(`${cardName} não tem reação de armadura.`);
    // Helmet annuls a dodge for the attacker (own turn); every
    // other armor reaction belongs to the defender.
    if (reaction.kind === "annulDodge") {
      if (this.currentTurn !== player)
        return fail("Anular desvio das perneiras é reação de quem atacou.");
    } else if (this.currentTurn === player) {
      return fail("Reação de armadura só no turno do oponente.");
    }
    if (this.battleSynergy[player] < reaction.synergyCost)
      return fail(
        `Sinergia insuficiente para a reação de ${cardName} (custa ${reaction.synergyCost}, dupla tem ${this.battleSynergy[player]}).`
      );
    this.reactionUsedTurn[player] = this.turnKey();
    if (reaction.kind === "breakCritical") {
      const chestGrade = this.buildGrade(player, "chest");
      // Inquebrável (III): uma vez, metade da sinergia e não quebra.
      if (
        chestGrade >= 3 &&
        !this.buildUsed[player].has("chest-unbreakable") &&
        this.battleSynergy[player] > 0
      ) {
        this.buildUsed[player].add("chest-unbreakable");
        const cost = Math.ceil(this.battleSynergy[player] / 2);
        this.battleSynergy[player] -= cost;
        this.syncSynergyPower();
        messages.push(
          `🏰 ${this.builds[player]?.nickname}: ${cardName} não quebra — gastou ${cost} de sinergia (metade) e evitou o crítico!`
        );
        return {
          messages,
          success: true,
          kind: reaction.kind,
          counter: null,
          spent: { effect, synergyCost: cost, durationCost: 0 },
        };
      }
      // Colosso (II): primeiro crítico evitado sem quebrar; no
      // segundo, recebe 50% do dano crítico e a peça quebra.
      if (chestGrade >= 2) {
        const avoided = this.chestCritAvoided.get(effect) ?? 0;
        if (avoided === 0) {
          this.chestCritAvoided.set(effect, 1);
          messages.push(
            `🏰 ${this.builds[player]?.nickname}: ${cardName} evitou o crítico sem quebrar (1 de 2)!`
          );
          return {
            messages,
            success: true,
            kind: reaction.kind,
            counter: null,
            spent: { effect, synergyCost: 0, durationCost: 0 },
          };
        }
        nexian.setEffects(nexian.activeEffects.filter((e) => e !== effect));
        messages.push(
          `💥 ${cardName} quebrou no segundo crítico: só 50% do dano crítico entra!`
        );
        return {
          messages,
          success: true,
          kind: reaction.kind,
          counter: null,
          damageScale: 0.5,
          spent: { effect, synergyCost: 0, durationCost: 0 },
        };
      }
      // The piece itself is the cost: it breaks, critical avoided.
      nexian.setEffects(nexian.activeEffects.filter((e) => e !== effect));
      messages.push(
        `💥 ${cardName} quebrou para evitar o crítico! O golpe vira normal.`
      );
      return {
        messages,
        success: true,
        kind: reaction.kind,
        counter: null,
        spent: { effect, synergyCost: 0, durationCost: 0 },
      };
    }
    // Standard cost: 1 duration + synergy slice.
    if (effect.remainingTurns !== "all") {
      effect.remainingTurns -= 1;
      if (effect.remainingTurns <= 0) {
        nexian.setEffects(nexian.activeEffects.filter((e) => e !== effect));
        messages.push(`⏳ ${cardName} gastou a última duração na reação e caiu!`);
      }
    }
    this.battleSynergy[player] -= reaction.synergyCost;
    this.syncSynergyPower();
    messages.push(
      `🛡️ Reação de ${cardName}: ${reaction.label.replace(/^Reação: /, "")}`
    );
    if (reaction.kind === "dodge") {
      const guaranteed =
        this.buildGrade(player, "greaves") >= 2 &&
        !this.buildUsed[player].has("greaves-guaranteed");
      const chance =
        (reaction.dodgeChance ?? 0) +
        (this.buildGrade(player, "greaves") >= 1 && !guaranteed ? 10 : 0);
      const dodged =
        guaranteed ||
        (this.tutorialPhase2 && player === "player2" && this.round === 2) ||
        Math.random() * 100 < chance;
      if (guaranteed) {
        this.buildUsed[player].add("greaves-guaranteed");
        nexian.setEffects(nexian.activeEffects.filter((e) => e !== effect));
        messages.push(
          `👻 ${this.builds[player]?.nickname}: ${cardName} evita o ataque com certeza e quebra!`
        );
      }
      messages.push(
        dodged
          ? `💨 ${nexian.name} desviou com ${cardName}!`
          : `💨 ${cardName} não conseguiu desviar.`
      );
      return {
        messages,
        success: true,
        kind: reaction.kind,
        dodged,
        counter: null,
        spent: {
          effect,
          synergyCost: reaction.synergyCost,
          durationCost: reaction.durationCost,
        },
      };
    }
    if (reaction.kind === "annulDodge") {
      messages.push(`🪖 ${cardName} anulou o desvio das perneiras: o golpe acerta!`);
      if (this.buildGrade(player, "helmet") >= 1) {
        this.addBattleSynergy(player, 6, messages);
        this.applySupportStatus(
          nexian,
          "Observador",
          "Build do elmo: +4 de precisão até o fim do round",
          [{ stat: "accuracy", value: 4, type: "fixed" }]
        );
        messages.push(
          `👁️ ${this.builds[player]?.nickname}: +6 de sinergia e +4 de precisão!`
        );
      }
      return {
        messages,
        success: true,
        kind: reaction.kind,
        counter: null,
        spent: {
          effect,
          synergyCost: reaction.synergyCost,
          durationCost: reaction.durationCost,
        },
      };
    }
    return {
      messages,
      success: true,
      kind: reaction.kind,
      spent: {
        effect,
        synergyCost: reaction.synergyCost,
        durationCost: reaction.durationCost,
      },
      reflectAll:
        this.buildGrade(player, "gauntlets") >= 3 &&
        Math.random() * 100 < 15,
      counter:
        reaction.counterDamage > 0 || reaction.counterPercent > 0
          ? {
              damage: reaction.counterDamage,
              percent:
                reaction.counterPercent +
                (this.buildGrade(player, "gauntlets") >= 1 ? 15 : 0),
              cardName,
            }
          : null,
    };
  }

  executePassAction(player: "player1" | "player2"): {
    messages: string[];
    success: boolean;
  } {
    const messages: string[] = [];
    if (this.isBattleOver()) {
      messages.push("A batalha já acabou.");
      this.messages = messages;
      return { messages, success: false };
    }
    if (this.pending) {
      messages.push("Aguardando a decisão de reação do defensor.");
      this.messages = messages;
      return { messages, success: false };
    }
    if (this.currentTurn !== player) {
      messages.push(`Não é a vez do ${player}`);
      this.messages = messages;
      return { messages, success: false };
    }

    const currentPlayer = player === "player1" ? this.player1 : this.player2;
    messages.push(`⏭️ ${currentPlayer.name} passou a vez`);

    this.hasUsedSkillOrPassed[player] = true;
    this.messages = messages;
    const turnMessages = this.switchTurn();
    messages.push(...turnMessages);

    return { messages, success: true };
  }

  changeNexian(player: "player1" | "player2", nexianSelected: Nexian) {
    const playerCurrent = player === "player1" ? this.player1 : this.player2;

    if (this.currentTurn !== player) {
      return {
        success: false,
        target: player,
        message: `Not is your turn.`,
      };
    }

    const nexian = playerCurrent.nexianSquad.filter(
      (n) => n.name === nexianSelected.name
    );

    if (nexian.length < 1) {
      return {
        success: false,
        target: player,
        message: `${nexianSelected.name} not founded in Squad`,
      };
    }

    if (nexian[0].stats.hp <= 0) {
      return {
        success: false,
        target: player,
        message: `${nexianSelected.name} is out of hp`,
      };
    }

    const nexianIndex = playerCurrent.nexianSquad.findIndex(
      (n) => n.name === nexianSelected.name
    );

    playerCurrent.setActiveNexian(nexianIndex);

    this.hasUsedSkillOrPassed[player] = true;
    this.switchTurn();

    return {
      success: true,
      message: `${playerCurrent.name} changed for ${nexianSelected.name}`,
      target: player,
    };
  }

  getSquadNexianAvailable(player: "player1" | "player2") {
    const playerCurrent = player === "player1" ? this.player1 : this.player2;

    return playerCurrent.nexianSquad.filter((n) => n.stats.hp > 0);
  }

  private updateCooldowns(player: "player1" | "player2") {
    const cooldowns =
      player === "player1" ? this.p1Cooldowns : this.p2Cooldowns;
    for (const [skillName, cooldown] of cooldowns.entries()) {
      if (cooldown > 0) {
        cooldowns.set(skillName, cooldown - 1);
      }
    }
  }

  private initializeCooldowns(nexian: Nexian, cooldowns: Map<string, number>) {
    cooldowns.clear();
    nexian.skills.forEach((skill) => cooldowns.set(skill.id ?? skill.name, 0));
  }

  private addBattleSynergy(
    player: "player1" | "player2",
    gain: number,
    messages: string[]
  ): void {
    const nexian =
      player === "player1"
        ? this.player1.activeNexian
        : this.player2.activeNexian;

    // Manopla (Fase 5.6): synergy gained in battle grows by %.
    const boosted =
      gain > 0
        ? gain * (1 + this.relicBonuses[player].synergyGainPercent / 100)
        : gain;
    this.battleSynergy[player] = Math.min(
      this.synergyCap[player],
      this.battleSynergy[player] + boosted
    );
    this.syncSynergyPower();
    void nexian;
    // Synergy 100 evolves on the spot (Humberto, 23/12): automatic,
    // no prompt and no mana gate, once per battle.
    if (this.canEvolve(player)) {
      messages.push(...this.executeEvolution(player).messages);
    }
  }

  canEvolve(player: "player1" | "player2"): boolean {
    const owner = player === "player1" ? this.player1 : this.player2;
    const nexian = owner.activeNexian;
    return (
      !this.isBattleOver() &&
      !this.evolvedThisBattle[player] &&
      this.evolutionActivatedRound[player] === null &&
      // Stage 4 Ignis has no stage 5: synergy 100 becomes
      // Sobrecarga Nex instead (Fase 8, Humberto 28/12).
      (nexian.stage < 4 || nexian.name === "Ignis") &&
      nexian.stats.hp > 0 &&
      this.battleSynergy[player] >= EVOLUTION_SYNERGY
    );
  }

  executeEvolution(player: "player1" | "player2"): { messages: string[] } {
    if (!this.canEvolve(player)) return { messages: [] };

    const owner = player === "player1" ? this.player1 : this.player2;
    const nexian = owner.activeNexian;
    const nextStage = nexian.stage + 1;
    const prevSkillCount = nexian.skills.length;

    if (nexian.name === "Ignis" && nexian.permanentStage >= 4) {
      // Sobrecarga Nex: aura + attack/defense percent and flat
      // critical/resistance for the same 2-round window. No HP,
      // speed, heal, extra turn or cooldown reset.
      const applied = this.effectManager.applyEffect(
        {
          name: NEX_OVERLOAD.name,
          target: "self",
          duration: NEX_OVERLOAD.durationRounds,
          chance: 100,
          description:
            "+15% ataque físico/elemental, +10% defesa, +5 crítico e resistência por 2 rounds.",
          statsChanges: [
            {
              stat: "physicalAtk",
              value: NEX_OVERLOAD.physicalAtkPercent,
              type: "percentage",
            },
            {
              stat: "elementalAtk",
              value: NEX_OVERLOAD.elementalAtkPercent,
              type: "percentage",
            },
            { stat: "def", value: NEX_OVERLOAD.defPercent, type: "percentage" },
            {
              stat: "critical",
              value: NEX_OVERLOAD.criticalPoints,
              type: "fixed",
            },
            {
              stat: "resistance",
              value: NEX_OVERLOAD.resistancePoints,
              type: "fixed",
            },
          ],
        },
        nexian
      );
      if (!applied.success) return { messages: applied.messages };
      this.evolvedThisBattle[player] = true;
      this.evolutionActivatedRound[player] = this.round;
      this.nexOverloadActive[player] = true;
      return {
        messages: [
          `⚡ ${NEX_OVERLOAD.name}! ${nexian.name} entrou em sobrecarga por ${EVOLUTION_DURATION_ROUNDS} rounds (+15% atk, +10% def, +5 crítico/resistência)!`,
        ],
      };
    }

    // No mana cost: reaching synergy 100 is the whole price.
    nexian.evolutionNex(nextStage, this.battleSynergy[player]);

    const messages: string[] = [];
    if (nexian.stage === nextStage) {
      this.evolvedThisBattle[player] = true;
      this.evolutionActivatedRound[player] = this.round;
      const newSkills = nexian.skills;
      const newSkillName =
        newSkills.length > prevSkillCount
          ? newSkills[newSkills.length - 1].name
          : "nova técnica";
      messages.push(
        `⚡ NEX EVOLUTION! ${nexian.name} evoluiu para o Estágio ${nextStage} por ${EVOLUTION_DURATION_ROUNDS} rounds!`
      );
      messages.push(`🌟 Nova habilidade desbloqueada: ${newSkillName}!`);
    }
    return { messages };
  }

  private processTurnStart(side: BattleSide): string[] {
    const messages: string[] = [];
    const nexian = this.sidePlayer(side).activeNexian;
    if (nexian.stats.hp > 0) {
      const passive = this.passiveManager.applyPeoplePassive(
        "turnStart", nexian
      );
      if (passive.effectApplied && passive.message) {
        messages.push(passive.message);
        if (passive.animation)
          this.effectAnimationQueue.push({ kind: passive.animation, side });
      }
      // Tick de qualquer efeito contínuo aparece no corpo a cada
      // turno (Humberto 30/12): veneno, queimadura e os demais
      // DoT/cura por turno, com o nome do efeito no evento.
      for (const effect of nexian.activeEffects) {
        if (!effect.hpPerTurn) continue;
        const kind =
          effect.name === "Queimadura"
            ? "queimadura"
            : effect.name === "Veneno"
              ? "veneno"
              : effect.name === "Seiva Viva"
                ? "seivaViva"
                : "tick";
        this.effectAnimationQueue.push({ kind, side, name: effect.name });
      }
      messages.push(...this.effectManager.processActiveEffects(nexian));
    }
    return messages;
  }

  isActiveNexianDefeated(player: "player1" | "player2") {
    const playerCurrent = player === "player1" ? this.player1 : this.player2;

    if (playerCurrent.activeNexian.stats.hp <= 0) {
      return true;
    }
    return false;
  }

  /**
   * Ending rule (Fase 3): a side loses only when its fielded nexian
   * falls. The human is an amplifier, never a target, so there is no
   * human-fall defeat anymore. Both nexians down is a draw.
   */
  private sideDefeated(side: BattleSide): boolean {
    return this.sidePlayer(side).activeNexian.stats.hp <= 0;
  }

  private derivedEndReason(): string | null {
    const defeated = (["player1", "player2"] as const).filter((side) =>
      this.sideDefeated(side)
    );
    if (defeated.length === 0) return null;
    if (defeated.length === 2) {
      return "Os dois nexians caíram: empate.";
    }
    const side = defeated[0];
    const human = this.humans[side];
    const nexian = this.sidePlayer(side).activeNexian;
    return `${nexian.name} caiu: a dupla de ${human.name} não tem mais como lutar.`;
  }

  /**
   * Fim roteirizado (Fase 11): o professor interrompe, o duelo
   * empata, o fugitivo foge, a lição acaba. Winner null = empate
   * ou conclusão sem vencedor; a arena lê o desfecho da história.
   */
  forceEnd(winner: "player1" | "player2" | null, reason: string): void {
    if (this.forcedEnd) return;
    this.forcedEnd = { winner, reason };
    this.endReason = reason;
    this.pending = null;
  }

  isBattleOver(): boolean {
    return (
      this.forcedEnd !== null ||
      this.sideDefeated("player1") ||
      this.sideDefeated("player2")
    );
  }

  getWinner(): "player1" | "player2" | null {
    if (this.forcedEnd) return this.forcedEnd.winner;
    const player1Defeated = this.sideDefeated("player1");
    const player2Defeated = this.sideDefeated("player2");
    if (player1Defeated && player2Defeated) return null;
    if (player1Defeated) return "player2";
    if (player2Defeated) return "player1";
    return null;
  }
}
