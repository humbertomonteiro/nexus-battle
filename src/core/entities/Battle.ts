import { BattleActor } from "../services/BattleActor";
import { EffectManager } from "../services/EffectManager";
import { PassiveManager } from "../services/PassiveManager";
import { CardManager, cardSynergyGain } from "../services/CardManager";
import type { Skill } from "../types/NexianTypes";
import type { NexianCard } from "../types/CardsTypes";
import type { ActiveEffect } from "../types/EffectTypes";

/**
 * Evolution (design v3, section 6; Humberto, 23/12): the moment
 * synergy reaches 100 the nexian evolves AUTOMATICALLY — no prompt,
 * no mana cost — once per battle, for 2 rounds, then overload.
 */
export const EVOLUTION_SYNERGY = 100;
export const EVOLUTION_DURATION_ROUNDS = 2;

/** Reaction window length: ~5s to decide, then the hit lands. */
export const REACTION_WINDOW_MS = 5000;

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

/**
 * Human-target opportunity (design v3, section 3): simple speed
 * account, no percentage test. The button exists only when the
 * attacker's effective speed beats the guard partner's by this much.
 * Single adjustable constant.
 */
export const HUMAN_ATTACK_SPEED_THRESHOLD = 6;

export type BattleSide = "player1" | "player2";
export type TargetKind = "nexian" | "human";

export interface HumanTargetOpportunity {
  /** Button visible only while the battle is running and the account is open. */
  available: boolean;
  /**
   * Partner down. In the current one-duo battle this ends the match
   * immediately, so it never makes the human a follow-up target.
   */
  exposed: boolean;
  attackerVel: number;
  defenderVel: number;
  difference: number;
  threshold: number;
}

export interface TurnQueueEntry {
  side: BattleSide;
  /** Second-pass action from doubled speed (design v3, section 4). */
  extra: boolean;
  acted: boolean;
  current: boolean;
}

export type EnemyIntent = "nexian" | "human" | "heal";

export interface PendingReaction {
  /** Unique per declared hit: the UI timer keys on it, never leaks. */
  id: number;
  /** How long the defender has to decide before the hit lands. */
  windowMs: number;
  attacker: BattleSide;
  defender: BattleSide;
  skill: Skill;
  targetKind: TargetKind;
  estimatedDamage: number;
  /** Bond partner can throw its body in front (human target only). */
  canDefend: boolean;
  /** Estimated HP the partner would take defending (x1.5). */
  defendDamageEstimate: number;
  /** Affordable reactive shields in the defender's hand. */
  reactiveCards: NexianCard[];
}

/** Rising mana (design v3, section 5): round cap = round number, max 10. */
export function manaCapForRound(round: number): number {
  return Math.max(1, Math.min(10, round));
}
import { Player, type PlayerProps } from "./Player";
import { Human } from "./Human";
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
  /** Human alchemists in field (HP 60 trainable, no weapon/speed). */
  humans: { player1: Human; player2: Human };
  /** Active equipment on each human, for the field. */
  humanEquipment: { player1: ActiveEffect[]; player2: ActiveEffect[] };
  /** Opportunity for each side to strike the opposing human. */
  humanTargetOpportunity: {
    player1: HumanTargetOpportunity;
    player2: HumanTargetOpportunity;
  };
  /** Declared attack awaiting the defender's reaction decision. */
  pendingReaction: PendingReaction | null;
  /** How many times each partner already defended its human. */
  humanDefenses: { player1: number; player2: number };
  /** Why the battle ended (human or nexian fell), if it did. */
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
  /** Probable enemy target this round (exact with Ferani Instinto). */
  enemyIntent: EnemyIntent;
  enemyIntentExact: boolean;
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

  private effectManager: EffectManager;
  private passiveManager: PassiveManager;
  private battleActor: BattleActor;
  private cardManagerP1: CardManager;
  private cardManagerP2: CardManager;

  p1Cooldowns: Map<string, number> = new Map();
  p2Cooldowns: Map<string, number> = new Map();

  private battleSynergy: { player1: number; player2: number } = {
    player1: 0,
    player2: 0,
  };
  private reactiveUsedThisRound = { player1: false, player2: false };
  /** Mana spent on reactive cards since that player's last turn. */
  private reactiveSpent = { player1: 0, player2: 0 };
  private evolvedThisBattle = { player1: false, player2: false };
  private humans: { player1: Human; player2: Human };
  private defendedThisRound = { player1: false, player2: false };
  private humanDefenses = { player1: 0, player2: 0 };
  private pending: {
    id: number;
    attacker: BattleSide;
    skill: Skill;
    targetKind: TargetKind;
  } | null = null;
  private pendingSeq = 0;
  private endReason: string | null = null;
  private turnQueue: { side: BattleSide; extra: boolean }[] = [];
  private queueIndex = 0;
  private extraAction = { player1: false, player2: false };
  private evolutionActivatedRound: {
    player1: number | null;
    player2: number | null;
  } = { player1: null, player2: null };

  private preparePlayerForBattle(props: PlayerProps): PlayerProps {
    return {
      id: props.id,
      name: props.name,
      mana: 0,
      bag: props.bag,
      cardsAcquired: props.cardsAcquired,
      nexiansAcquired: props.nexiansAcquired,
      deckBattle: [...props.deckBattle],
      battleWins: props.battleWins ?? 0,
      humanLevel: props.humanLevel ?? 0,
      nexianSquad: props.nexianSquad.map((n) => {
        const dto = n instanceof Nexian ? n.toDTO() : n;
        return new Nexian({
          ...dto,
          stats: { ...dto.stats, hp: dto.stats.hpMax },
          activeEffects: [],
          temporaryStage: undefined,
          temporaryStats: undefined,
        });
      }),
    };
  }

  constructor(p1Props: PlayerProps, p2Props: PlayerProps) {
    this.player1 = new Player(this.preparePlayerForBattle(p1Props));
    this.player2 = new Player(this.preparePlayerForBattle(p2Props));
    this.humans = {
      player1: new Human(this.player1.name, this.player1.humanLevel),
      player2: new Human(this.player2.name, this.player2.humanLevel),
    };
    this.currentTurn = "player1";

    this.effectManager = new EffectManager();
    this.passiveManager = new PassiveManager();
    this.battleActor = new BattleActor(this.effectManager, this.passiveManager);

    this.cardManagerP1 = new CardManager(
      this.player1,
      this.player1.activeNexian,
      this.effectManager
    );
    this.cardManagerP2 = new CardManager(
      this.player2,
      this.player2.activeNexian,
      this.effectManager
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
   * agility, then pair synergy, then a draw recorded in the feed.
   * Extra action when effective speed >= 2x the slowest opposing
   * nexian still standing — cap 1 per round, second pass after
   * everyone acted once. Recomputed every round.
   */
  private computeRoundQueue(messages: string[]): void {
    const sides: BattleSide[] = ["player1", "player2"];
    const vel = (side: BattleSide) =>
      this.sidePlayer(side).activeNexian.getEffectiveStat("vel");
    const agility = (side: BattleSide) =>
      this.sidePlayer(side).activeNexian.getEffectiveStat("agility");
    const order = [...sides].sort((a, b) => {
      if (vel(b) !== vel(a)) return vel(b) - vel(a);
      if (agility(b) !== agility(a)) return agility(b) - agility(a);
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
    this.extraAction = { player1: false, player2: false };
    for (const side of sides) {
      const foe = this.sidePlayer(this.otherSide(side)).activeNexian;
      const own = this.sidePlayer(side).activeNexian;
      if (
        own.stats.hp > 0 &&
        foe.stats.hp > 0 &&
        vel(side) >= 2 * vel(this.otherSide(side))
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
          `⚡ ${this.sidePlayer(side).activeNexian.name} tem o dobro da velocidade (vel ${vel(side)} ≥ 2×${vel(this.otherSide(side))}): ação extra no fim do round!`
        );
      }
    }
  }

  private get isExtraActionTurn(): boolean {
    return this.turnQueue[this.queueIndex]?.extra ?? false;
  }

  /**
   * Probable enemy intent for the round (design v3, section 7):
   * partial information, exact when the player's nexian is Ferani
   * (Instinto reveals the target).
   */
  private enemyIntent(): EnemyIntent {
    const enemy = this.player2.activeNexian;
    const healSkill = this.getAvailableSkills("player2").find(
      (skill) => skill.healPercent
    );
    const pairHurt =
      enemy.stats.hp / enemy.stats.hpMax < 0.4 ||
      this.humans.player2.stats.hp / this.humans.player2.stats.hpMax < 0.4;
    if (healSkill && pairHurt && enemy.stats.hp > 0) return "heal";
    const opportunity = this.humanTargetOpportunity("player2");
    if (
      opportunity.available &&
      this.round >= 2 &&
      (this.humans.player1.stats.hp <= 40 ||
        this.battleSynergy.player1 >= 70)
    ) {
      return "human";
    }
    return "nexian";
  }

  /**
   * Guard speed in the human-target account: effective speed with all
   * buffs/debuffs (gear, heavy armor, venom, Propulsão...), plus the
   * Ferani Instinto reflex (+2, only in this account).
   */
  guardSpeed(nexian: Nexian): number {
    const instinto =
      nexian.people === "ferani"
        ? 2 + Math.floor(nexian.passiveBoostPercent() / 25)
        : 0;
    return nexian.getEffectiveStat("vel") + instinto + nexian.guardSpeedBonus();
  }

  /**
   * The simple account, recomputed every turn: attacker effective
   * speed minus guard partner speed >= threshold opens the button.
   * If the guard partner is down, the one-duo battle is already over:
   * there is no follow-up prompt to attack the human.
   */
  humanTargetOpportunity(side: BattleSide): HumanTargetOpportunity {
    const attacker = this.sidePlayer(side).activeNexian;
    const defender = this.sidePlayer(this.otherSide(side)).activeNexian;
    const attackerVel = attacker.getEffectiveStat("vel");
    const defenderVel = this.guardSpeed(defender);
    const difference = attackerVel - defenderVel;
    const exposed = defender.stats.hp <= 0;
    return {
      available:
        !this.isBattleOver() &&
        attacker.stats.hp > 0 &&
        !exposed &&
        difference >= HUMAN_ATTACK_SPEED_THRESHOLD,
      exposed,
      attackerVel,
      defenderVel,
      difference,
      threshold: HUMAN_ATTACK_SPEED_THRESHOLD,
    };
  }

  /** Only the bond partner defends its human, 1x per round. */
  canDefendHuman(side: BattleSide): boolean {
    const partner = this.sidePlayer(side).activeNexian;
    return (
      partner.stats.hp > 0 &&
      this.humans[side].alive &&
      !this.defendedThisRound[side] &&
      !partner.activeEffects.some(
        (e) => e.name === "freeze" || e.name === "paralyze"
      )
    );
  }

  private reactiveOptions(side: BattleSide, targetKind: TargetKind): NexianCard[] {
    if (this.reactiveUsedThisRound[side]) return [];
    const owner = this.sidePlayer(side);
    void targetKind;
    // Only shields react, always on the partner nexian (no human
    // cards). When the human is targeted, a shield on the partner
    // only pays off if the partner defends with its body.
    return this.getAvailableCards(side).filter(
      (card) =>
        card.reactive &&
        card.cardType === "shield" &&
        card.manaCost <= owner.mana
    );
  }

  private estimateFor(
    attackerSide: BattleSide,
    skill: Skill,
    targetKind: TargetKind
  ): number {
    const attacker = this.sidePlayer(attackerSide).activeNexian;
    const defenderSide = this.otherSide(attackerSide);
    const def =
      targetKind === "human"
        ? this.humans[defenderSide].getEffectiveStat("def")
        : this.sidePlayer(defenderSide).activeNexian.getEffectiveStat("def");
    return this.battleActor.estimateDamage(attacker, skill, def);
  }

  getPendingReaction(): PendingReaction | null {
    if (!this.pending) return null;
    const defender = this.otherSide(this.pending.attacker);
    return {
      id: this.pending.id,
      windowMs: REACTION_WINDOW_MS,
      attacker: this.pending.attacker,
      defender,
      skill: this.pending.skill,
      targetKind: this.pending.targetKind,
      estimatedDamage: this.estimateFor(
        this.pending.attacker,
        this.pending.skill,
        this.pending.targetKind
      ),
      canDefend:
        this.pending.targetKind === "human" && this.canDefendHuman(defender),
      defendDamageEstimate: Math.round(
        this.estimateFor(this.pending.attacker, this.pending.skill, "nexian") *
          1.5
      ),
      reactiveCards: this.reactiveOptions(defender, this.pending.targetKind),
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
   * round cap (minus reactive spend) and an expired evolution reverts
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
    const messages = this.processTurnStart(player);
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
    nexian.revertNexEvolution();
    nexian.stats.hp = Math.max(1, Math.round(nexian.stats.hpMax * hpRatio));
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
      `⏳ A evolução de ${nexian.name} acabou: sobrecarga (-20% atk físico/elemental/def por 1 round), sinergia cai para 30.`,
    ];
  }

  /**
   * Support phase refill: reserve fills to the round cap minus what was
   * spent on reactive cards since this player's last turn (whoever
   * reacted does not start with full mana). Unspent mana never stacks
   * above the cap; a drain bonus above it is kept.
   */
  private refillMana(player: "player1" | "player2"): void {
    const target = player === "player1" ? this.player1 : this.player2;
    const cap = manaCapForRound(this.round);
    const refillTo = Math.max(0, cap - this.reactiveSpent[player]);
    target.setMana(Math.max(target.mana, refillTo));
    this.reactiveSpent[player] = 0;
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

  private canAttack(attacker: Nexian): { message: string; success: boolean } {
    if (attacker.activeEffects.find((e) => e.name === "blind")) {
      return {
        message: `😵 ${attacker.name} errou o ataque porque está cego!`,
        success: false,
      };
    }
    if (attacker.activeEffects.find((e) => e.name === "freeze")) {
      return {
        message: `❄️ ${attacker.name} não pode atacar pois está congelado!`,
        success: false,
      };
    }
    if (attacker.activeEffects.find((e) => e.name === "paralyze")) {
      return {
        message: `⚡ ${attacker.name} não pode atacar pois está paralizado!`,

        success: false,
      };
    }

    return {
      message: "",
      success: true,
    };
  }

  private endRound(messages: string[]): void {
    this.round++;
    this.hasUsedSkillOrPassed = { player1: false, player2: false };
    this.reactiveUsedThisRound = { player1: false, player2: false };
    this.defendedThisRound = { player1: false, player2: false };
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
      manaCap: manaCapForRound(this.round),
      equipment: {
        player1: this.cardManagerP1.getEquipped(),
        player2: this.cardManagerP2.getEquipped(),
      },
      evolvedThisBattle: { ...this.evolvedThisBattle },
      evolutionActive: {
        player1: this.evolutionActivatedRound.player1 !== null,
        player2: this.evolutionActivatedRound.player2 !== null,
      },
      humans: this.humans,
      // No human cards anymore; kept empty for state compatibility.
      humanEquipment: { player1: [], player2: [] },
      humanTargetOpportunity: {
        player1: this.humanTargetOpportunity("player1"),
        player2: this.humanTargetOpportunity("player2"),
      },
      pendingReaction: this.getPendingReaction(),
      humanDefenses: { ...this.humanDefenses },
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
      enemyIntentExact: this.player1.activeNexian.people === "ferani",
    };
  }

  getCurrentTurnPlayer(): "player1" | "player2" {
    return this.currentTurn;
  }

  getAvailableSkills(player: "player1" | "player2"): Skill[] {
    const currentPlayer = player === "player1" ? this.player1 : this.player2;
    if (currentPlayer.activeNexian.stats.hp <= 0) return [];
    const cooldowns = player === "player1" ? this.p1Cooldowns : this.p2Cooldowns;
    return currentPlayer.activeNexian.skills.filter(
      (skill) => (cooldowns.get(skill.name) ?? 0) <= 0
    );
  }

  getAvailableCards(player: "player1" | "player2"): NexianCard[] {
    const cardManager = this.getCardManager(player);
    return cardManager.getAvailableCards();
    // .filter((card) => card.manaCost <= currentPlayer.mana);
  }

  /**
   * Declare a technique. Aiming at the human needs the speed account
   * open while its partner is still standing. A strong declared hit — or any hit on
   * the human — opens the defender's reaction window first when the
   * defender has a real choice (partner defense and/or a reactive
   * shield); resolution happens in resolveReaction.
   */
  executeSkillAction(
    player: "player1" | "player2",
    skill: Skill,
    targetKind: TargetKind = "nexian"
  ): {
    messages: string[];
    success: boolean;
    target: "player1" | "player2";
    pendingReaction?: boolean;
    missed?: boolean;
    criticalMultiplier?: number;
    defenseAbsorbed?: number;
    defenseWear?: number;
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
    if (targetKind === "nexian" && defender.stats.hp <= 0 && !skill.healPercent) {
      messages.push(`${defender.name} caiu: a batalha já acabou.`);
      this.messages = messages;
      return { messages, success: false, target: targetPlayer };
    }
    if (targetKind === "human") {
      const opportunity = this.humanTargetOpportunity(player);
      if (!opportunity.available) {
        messages.push(
          `Sem oportunidade de atacar o humano: vel ${opportunity.attackerVel} − ${opportunity.defenderVel} = ${opportunity.difference >= 0 ? "+" : ""}${opportunity.difference} (precisa ≥ +${opportunity.threshold}).`
        );
        this.messages = messages;
        return { messages, success: false, target: targetPlayer };
      }
    }

    const resultCanAttack = this.canAttack(attacker);
    if (!resultCanAttack.success) {
      this.hasUsedSkillOrPassed[player] = true;
      messages.push(resultCanAttack.message);
      if (!this.isBattleOver()) messages.push(...this.switchTurn());
      this.messages = messages;
      return { messages, success: false, target: targetPlayer };
    }

    // Reaction window (Humberto, 23/12): whenever the defender holds
    // a reactive card their mana can pay for, they are asked — on any
    // damaging hit, not only strong ones. Human target also opens it
    // for the bond-partner defense choice.
    if (!skill.healPercent && skill.damage > 0) {
      const estimated = this.estimateFor(player, skill, targetKind);
      const hasChoice =
        (targetKind === "human" && this.canDefendHuman(targetPlayer)) ||
        this.reactiveOptions(targetPlayer, targetKind).length > 0;
      if (hasChoice) {
        this.pending = { id: ++this.pendingSeq, attacker: player, skill, targetKind };
        const opportunity = this.humanTargetOpportunity(player);
        if (targetKind === "human") {
          messages.push(
            `🎯 Oportunidade de atacar o humano: vel ${opportunity.attackerVel} − ${opportunity.defenderVel} = +${opportunity.difference} ≥ +${opportunity.threshold}!`
          );
        }
        messages.push(
          `⚠️ ${attacker.name} declarou ${skill.name} contra ${
            targetKind === "human"
              ? `o humano ${this.humans[targetPlayer].name}`
              : defender.name
          } (dano estimado ~${estimated}). Janela de reação!`
        );
        this.messages = messages;
        return { messages, success: false, target: targetPlayer, pendingReaction: true };
      }
    }

    return this.resolveSkill(player, skill, targetKind, false);
  }

  /**
   * Defender's decision in the reaction window: play a reactive
   * shield (using it closes the window and the hit lands against
   * it), defend the human with the bond partner (x1.5, +15
   * synergy), or let it land — also what the 5s timer expiring does.
   */
  resolveReaction(
    defender: BattleSide,
    choice:
      | { type: "reactive"; card: NexianCard; wearer?: TargetKind }
      | { type: "defend" }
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
  } {
    const messages: string[] = [];
    if (!this.pending || this.otherSide(this.pending.attacker) !== defender) {
      messages.push("Não há ataque aguardando reação.");
      this.messages = messages;
      return { messages, success: false, target: defender };
    }
    const { attacker, skill, targetKind } = this.pending;

    if (choice.type === "reactive") {
      const result = this.executeReactiveCardAction(
        defender,
        choice.card,
        choice.wearer ?? targetKind
      );
      messages.push(...result.messages);
      if (!result.success) {
        this.messages = messages;
        return {
          messages,
          success: false,
          target: defender,
          pendingReaction: true,
        };
      }
      // Using the card closes the window and the declared hit lands
      // against the raised defense (Humberto, 23/12). Against the
      // human, raising the shield means the partner interposes.
      const defended =
        targetKind === "human" && this.canDefendHuman(defender);
      if (defended) {
        this.defendedThisRound[defender] = true;
        this.humanDefenses[defender] += 1;
      }
      this.pending = null;
      const resolved = this.resolveSkill(attacker, skill, targetKind, defended);
      return {
        messages: [...messages, ...resolved.messages],
        success: resolved.success,
        target: resolved.target,
        missed: resolved.missed,
        criticalMultiplier: resolved.criticalMultiplier,
        defenseAbsorbed: resolved.defenseAbsorbed,
        defenseWear: resolved.defenseWear,
      };
    }

    let defended = false;
    if (choice.type === "defend") {
      if (targetKind !== "human" || !this.canDefendHuman(defender)) {
        messages.push("O parceiro não pode defender o humano agora.");
        this.messages = messages;
        return { messages, success: false, target: defender, pendingReaction: true };
      }
      defended = true;
      this.defendedThisRound[defender] = true;
      this.humanDefenses[defender] += 1;
    }

    this.pending = null;
    const resolved = this.resolveSkill(attacker, skill, targetKind, defended);
    return {
      messages: [...messages, ...resolved.messages],
      success: resolved.success,
      target: resolved.target,
      missed: resolved.missed,
      criticalMultiplier: resolved.criticalMultiplier,
      defenseAbsorbed: resolved.defenseAbsorbed,
      defenseWear: resolved.defenseWear,
    };
  }

  private resolveSkill(
    player: BattleSide,
    skill: Skill,
    targetKind: TargetKind,
    defendedByPartner: boolean
  ): {
    messages: string[];
    success: boolean;
    target: "player1" | "player2";
    missed?: boolean;
    criticalMultiplier?: number;
    defenseAbsorbed?: number;
    defenseWear?: number;
  } {
    const messages: string[] = [];
    const targetPlayer = this.otherSide(player);
    const attacker = this.sidePlayer(player).activeNexian;
    const defender = this.sidePlayer(targetPlayer).activeNexian;

    const cooldowns = player === "player1" ? this.p1Cooldowns : this.p2Cooldowns;
    cooldowns.set(skill.name, skill.turnCooldown);

    const battleResult =
      targetKind === "human"
        ? this.battleActor.attackHuman(
            attacker,
            skill,
            this.humans[targetPlayer],
            defender,
            defendedByPartner
          )
        : this.battleActor.attack(
            attacker,
            defender,
            skill,
            this.humans[player]
          );
    messages.push(...battleResult.messages);

    if (battleResult.drainMana) {
      const opponentPlayer = this.sidePlayer(targetPlayer);
      const ownPlayer = this.sidePlayer(player);
      if (opponentPlayer.mana > 0) {
        opponentPlayer.consumeMana(1);
      } else {
        this.battleSynergy[targetPlayer] = Math.max(
          0,
          this.battleSynergy[targetPlayer] - 5
        );
        this.syncSynergyPower();
      }
      ownPlayer.addMana(1);
      if (battleResult.drainSynergy) {
        this.battleSynergy[targetPlayer] = Math.max(
          0,
          this.battleSynergy[targetPlayer] - battleResult.drainSynergy
        );
        this.syncSynergyPower();
        messages.push(
          `🌑 Dreno amplificado roubou ${battleResult.drainSynergy} de sinergia da dupla oponente.`
        );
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
    if (defendedByPartner) {
      // Defending the bond human: +15 synergy, cost is the x1.5 damage.
      this.addBattleSynergy(targetPlayer, 15, messages);
      messages.push(
        `💜 Defender o humano rendeu +15 de sinergia para a dupla de ${this.humans[targetPlayer].name}!`
      );
    }
    if ((battleResult.humanDamage ?? 0) > 0) {
      this.battleSynergy[targetPlayer] = Math.max(
        0,
        this.battleSynergy[targetPlayer] - 10
      );
      this.syncSynergyPower();
      messages.push(
        `💔 Humano atingido: a dupla de ${this.humans[targetPlayer].name} perdeu 10 de sinergia.`
      );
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
    };
  }

  executeCardAction(
    player: "player1" | "player2",
    card: NexianCard,
    wearerKind: TargetKind = "nexian"
  ): { messages: string[]; success: boolean; target: "player1" | "player2" } {
    const messages: string[] = [];
    if (wearerKind === "human") {
      messages.push("Não há cartas para o humano: equipamento vai no parceiro.");
      this.messages = messages;
      return { messages, success: false, target: player };
    }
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

    void wearerKind;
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
   * Reactive shield on the opponent's turn (design v3, section 5):
   * pays mana from the reserve now; that mana is deducted from the
   * refill at this player's next support phase. One per round,
   * shields only, always on the partner nexian.
   */
  executeReactiveCardAction(
    player: "player1" | "player2",
    card: NexianCard,
    wearerKind: TargetKind = "nexian"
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
    if (this.reactiveUsedThisRound[player]) {
      messages.push("Já houve uma reação neste round.");
      this.messages = messages;
      return { messages, success: false, target: player };
    }
    const cardManager = this.getCardManager(player);
    const validation = cardManager.canUseCard(card);
    if (!validation.canUse) {
      messages.push(validation.reason!);
      this.messages = messages;
      return { messages, success: false, target: player };
    }
    void wearerKind;
    const wearer = this.sidePlayer(player).activeNexian;
    const cardResult = cardManager.useCard(card, wearer);
    messages.push(cardResult.message);
    if (cardResult.success) {
      this.reactiveUsedThisRound[player] = true;
      this.reactiveSpent[player] += card.manaCost;
      const gain = cardSynergyGain(card);
      this.addBattleSynergy(player, gain, messages);
      messages.push(`💜 +${gain} de sinergia da dupla.`);
    }
    return { messages, success: cardResult.success, target: player };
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
    nexian.skills.forEach((skill) => cooldowns.set(skill.name, 0));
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

    this.battleSynergy[player] = Math.min(
      100,
      this.battleSynergy[player] + gain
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
      nexian.stage < 4 &&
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
        "turnStart", nexian, undefined, undefined, messages, this.humans[side]
      );
      if (passive.effectApplied) messages.push(passive.message);
      messages.push(...this.effectManager.processActiveEffects(nexian));
    }
    // Human equipment counters tick too (the human has no turn of its
    // own; the support phase rides on the partner's turn).
    messages.push(
      ...this.effectManager.processActiveEffects(this.humans[side])
    );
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
   * One-duo ending rule (Humberto's playtest correction): a duo that
   * can no longer fight loses immediately. That means the human fell
   * (bond broken) OR the fielded nexian fell. The surviving human is
   * not left as a follow-up target, so defeating the nexian declares
   * the winner and opens rewards right away. The human-target speed
   * account still applies while the guard partner is standing.
   */
  private sideDefeated(side: BattleSide): boolean {
    return (
      !this.humans[side].alive ||
      this.sidePlayer(side).activeNexian.stats.hp <= 0
    );
  }

  private derivedEndReason(): string | null {
    const defeated = (["player1", "player2"] as const).filter((side) =>
      this.sideDefeated(side)
    );
    if (defeated.length === 0) return null;
    if (defeated.length === 2) {
      return "As duas duplas caíram: empate.";
    }
    const side = defeated[0];
    const human = this.humans[side];
    const nexian = this.sidePlayer(side).activeNexian;
    if (!human.alive && nexian.stats.hp <= 0) {
      return `${nexian.name} e o humano ${human.name} caíram: a dupla não tem mais como lutar.`;
    }
    if (!human.alive) {
      return `O humano ${human.name} caiu: vínculo rompido, a dupla sai da batalha.`;
    }
    return `${nexian.name} caiu: a dupla de ${human.name} não tem mais como lutar.`;
  }

  isBattleOver(): boolean {
    return this.sideDefeated("player1") || this.sideDefeated("player2");
  }

  getWinner(): "player1" | "player2" | null {
    const player1Defeated = this.sideDefeated("player1");
    const player2Defeated = this.sideDefeated("player2");
    if (player1Defeated && player2Defeated) return null;
    if (player1Defeated) return "player2";
    if (player2Defeated) return "player1";
    return null;
  }
}
