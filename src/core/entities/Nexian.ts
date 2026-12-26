import type { ActiveEffect } from "../types/EffectTypes";
import type {
  NexianProps,
  Skill,
  SkillKitState,
} from "../types/NexianTypes";
import {
  cloneSkillKit,
  normalizeSkillKit,
  resolveEquippedSkill,
  skillStatBonuses,
  unlockedSkillSlots,
} from "../services/Skills";
import type { Element, ItemBag, People, StatType } from "../types/Types";
import {
  normalizeAttributeTraining,
  type AttributeTrainingState,
  type TrainableStat,
} from "../services/AttributeTraining";

export class Nexian {
  /**
   * Synergy power (design v3, section 6; Etapa 2.4): +1% atk físico/elemental/def per
   * 10 battle synergy, set by Battle whenever synergy changes.
   */
  private synergyPowerPercent = 0;
  /**
   * Human stat bonus (Fase 3): accuracy/resistance/critical points
   * that belong to the HUMAN and are granted to this partner in
   * battle. Set by Battle; never stored as nexian attributes.
   */
  private humanStatBonus = { accuracy: 0, resistance: 0, critical: 0 };
  /**
   * Relic bonuses (Fase 5.6): the human's Orbe raises speed % and
   * skill power %. Set by Battle from the equipped relics; never
   * stored as nexian attributes.
   */
  /**
   * DEV kit overlay (25/12): with the DEV key on, skill edits land
   * on devSkillKit and battle reads it; the real kit is untouched.
   * Set by Player; never stored as a nexian attribute.
   */
  private devSkillsEnabled = false;
  private relicSpeedPercent = 0;
  private relicSkillPercent = 0;
  private relicAffinityPercent = 0;

  setRelicBonuses(bonuses: {
    speedPercent: number;
    skillPercent: number;
    affinityPercent: number;
  }): void {
    this.relicSpeedPercent = Math.max(0, Math.min(15, bonuses.speedPercent));
    this.relicSkillPercent = Math.max(0, Math.min(25, bonuses.skillPercent));
    this.relicAffinityPercent = Math.max(
      0,
      Math.min(25, bonuses.affinityPercent)
    );
  }

  get relicSpeed(): number {
    return this.relicSpeedPercent;
  }

  /** Orbe skill buff % for a technique element (affinity = primary). */
  relicSkillPercentFor(element: Element): number {
    const affinity =
      element === this.props.element ? this.relicAffinityPercent : 0;
    return Math.min(25, this.relicSkillPercent + affinity);
  }

  setHumanStatBonus(bonus: {
    accuracy: number;
    resistance: number;
    critical: number;
  }): void {
    this.humanStatBonus = { ...bonus };
  }

  get humanBonus() {
    return { ...this.humanStatBonus };
  }

  constructor(private props: NexianProps) {
    this.props = {
      ...props,
      level: this.props.level || 0,
      exp: this.props.exp || 0,
      stage: this.props.stage || 1,
      synergy: this.props.synergy || 0,
      activeEffects: this.props.activeEffects || [],
      stats: {
        ...this.props.stats,
        hpMax: this.props.stats.hpMax || this.props.stats.hp,
        // Pre-split saves carried a single atk: it becomes both.
        physicalAtk:
          this.props.stats.physicalAtk ??
          (this.props.stats as { atk?: number }).atk ??
          0,
        elementalAtk:
          this.props.stats.elementalAtk ??
          (this.props.stats as { atk?: number }).atk ??
          this.props.stats.physicalAtk ??
          0,
        accuracy: this.props.stats.accuracy ?? 100,
      },
      temporaryStage: this.props.temporaryStage,
      temporaryStats: this.props.temporaryStats,
      training: this.props.training
        ? normalizeAttributeTraining(this.props.training)
        : undefined,
      skillKit: this.props.skillKit
        ? normalizeSkillKit(
            this.props.skillKit,
            [this.props.element, this.props.secondaryElement].filter(
              (e): e is NonNullable<typeof e> => Boolean(e)
            ),
            this.props.skillKit
          )
        : undefined,
      devSkillKit: this.props.devSkillKit
        ? normalizeSkillKit(
            this.props.devSkillKit,
            [this.props.element, this.props.secondaryElement].filter(
              (e): e is NonNullable<typeof e> => Boolean(e)
            ),
            this.props.skillKit ?? this.props.devSkillKit
          )
        : undefined,
    };

    this.validation();
  }

  get name() {
    return this.props.name;
  }
  get people() {
    return this.props.people;
  }
  get secondaryElement() {
    return this.props.secondaryElement;
  }
  get element() {
    return this.props.element;
  }
  get level() {
    return this.props.level;
  }
  get exp() {
    return this.props.exp;
  }
  get stage() {
    return this.props.temporaryStage || this.props.stage;
  }
  get stats() {
    return this.props.temporaryStats || this.props.stats;
  }
  get skills(): Skill[] {
    // Physical strike + mounted slots unlocked by stage
    // (stage I: 2 slots, II: 3, III+: all 4).
    const unlocked = 1 + unlockedSkillSlots(this.stage);
    const kit = this.effectiveSkillKit;
    if (!kit) return this.props.skills.slice(0, unlocked);
    const physical = this.props.skills[0];
    return [
      physical,
      ...kit.slots.map((slot, i) =>
        resolveEquippedSkill(this.props.people, slot, i)
      ),
    ].slice(0, unlocked);
  }

  /** Real mounted kit, exactly as saved (undefined: legacy props). */
  get skillKit(): SkillKitState | undefined {
    return this.props.skillKit ? cloneSkillKit(this.props.skillKit) : undefined;
  }

  /** DEV kit overlay, exactly as saved. */
  get devSkillKit(): SkillKitState | undefined {
    return this.props.devSkillKit
      ? cloneSkillKit(this.props.devSkillKit)
      : undefined;
  }

  /** Kit battle/UI read now: DEV overlay when the key is on. */
  get effectiveSkillKit(): SkillKitState | undefined {
    const kit =
      this.devSkillsEnabled && this.props.devSkillKit
        ? this.props.devSkillKit
        : this.props.skillKit;
    return kit ? cloneSkillKit(kit) : undefined;
  }

  get devSkills(): boolean {
    return this.devSkillsEnabled;
  }

  setDevSkillsEnabled(enabled: boolean): void {
    this.devSkillsEnabled = enabled;
  }

  /**
   * Writes a kit where the current mode belongs: DEV edits go to
   * the overlay (copy-on-write from the real kit), real edits to
   * the real kit. The other one is never touched.
   */
  setSkillKit(kit: SkillKitState): void {
    if (this.devSkillsEnabled) this.props.devSkillKit = cloneSkillKit(kit);
    else this.props.skillKit = cloneSkillKit(kit);
  }

  /** Category bonuses of the unlocked slots, summed per stat. */
  skillBonus(stat: StatType): { fixed: number; percent: number } {
    const kit = this.effectiveSkillKit;
    if (!kit) return { fixed: 0, percent: 0 };
    let fixedTotal = 0;
    let percentTotal = 0;
    kit.slots.slice(0, unlockedSkillSlots(this.stage)).forEach((slot) => {
      for (const bonus of skillStatBonuses(slot)) {
        if (bonus.stat !== stat) continue;
        fixedTotal += bonus.fixed;
        percentTotal += bonus.percent ?? 0;
      }
    });
    return { fixed: fixedTotal, percent: percentTotal };
  }
  get synergy() {
    return this.props.synergy;
  }
  get evolutionRequirements() {
    return this.props.evolutionRequirements;
  }
  get activeEffects() {
    return this.props.activeEffects;
  }

  /** Attribute training build recorded on this nexian (25/12). */
  get training(): AttributeTrainingState {
    return normalizeAttributeTraining(this.props.training);
  }

  setTraining(state: AttributeTrainingState): void {
    this.props.training = normalizeAttributeTraining(state);
  }

  /** Recorded training bonus for one attribute (hpMax included). */
  trainingBonus(stat: TrainableStat): number {
    return this.training.bonus[stat] ?? 0;
  }

  setSynergyPowerPercent(percent: number): void {
    this.synergyPowerPercent = Math.max(0, Math.min(10, percent));
  }

  get synergyPower(): number {
    return this.synergyPowerPercent;
  }

  getEffectiveStat(stat: StatType): number {
    // Obtém o valor base do stat (respeita temporaryStats da Nex Evolution)
    const base = this.stats[stat] || 0;

    // Calcula o total de modificadores percentuais e fixos.
    // Sinergia da dupla vira poder: +1% atk físico/elemental/def a cada 10 (teto +10%).
    // Category bonuses of the mounted kit (build layer, 25/12):
    // fixed points plus the contained percent of grades III-IV.
    const skillBonus = this.skillBonus(stat);
    let percentageTotal =
      (stat === "physicalAtk" || stat === "elementalAtk" || stat === "def"
        ? this.synergyPowerPercent
        : stat === "vel"
          ? this.relicSpeedPercent
          : 0) + skillBonus.percent;
    let fixedTotal =
      skillBonus.fixed +
      this.trainingBonus(stat as TrainableStat) +
      (stat === "accuracy"
        ? this.humanStatBonus.accuracy
        : stat === "resistance"
          ? this.humanStatBonus.resistance
          : stat === "critical"
            ? this.humanStatBonus.critical
            : 0);

    // Itera sobre os efeitos ativos
    for (const effect of this.props.activeEffects) {
      {
        for (const change of effect.statsChanges) {
          if (change.stat === stat) {
            if (change.type === "percentage") {
              percentageTotal += change.value;
            } else if (change.type === "fixed") {
              fixedTotal += change.value;
            }
          }
        }
      }
    }

    // Total reduction cap (Humberto, 25/12): debuffs stacked in
    // battle never push a stat below half its build value — speed
    // included, so veneno + lentidão + cards cannot freeze a nexian
    // out of the round order. Build value = base plus positive fixed
    // bonuses (equipment); the human bonus counts for point stats.
    const humanBonus =
      stat === "accuracy"
        ? this.humanStatBonus.accuracy
        : stat === "resistance"
          ? this.humanStatBonus.resistance
          : stat === "critical"
            ? this.humanStatBonus.critical
            : 0;
    const reductionFloor = Math.ceil(
      0.5 * (base + Math.max(0, fixedTotal - humanBonus) + humanBonus)
    );

    // Critical chance and elemental resistance are already
    // percentage-point stats (base 3-16, read as "% chance" / "%
    // softened"): a card's "+20% de crítico" means +20 points.
    // Multiplying the tiny base made most of those cards do almost
    // nothing (+15% resistance on base 3 rounded back to 3) — audit
    // finding, Fase 1.2. Percentage changes add as points here.
    if (stat === "critical" || stat === "resistance") {
      const points = Math.max(
        reductionFloor,
        Math.round(base + percentageTotal + fixedTotal)
      );
      // Critical cap 50 (25/12): corrupted cards alone add +20/+30
      // points (+48 forged), so stacking them with legendary cards,
      // human points and skill buffs passed 100% — guaranteed crit
      // on every attack. Same ceiling as defense (Fase 5.5).
      return stat === "critical" ? Math.min(50, points) : points;
    }

    // Percent multiplier capped at 3x up and 0.5x down (reduction cap).
    // Percentage applies over the CURRENT battle stat — base plus
    // fixed equipment/build bonuses — not the bare base (Humberto,
    // 25/12, same rule as biological/elemental effects). The caps
    // (defense 50, critical 50%, reduction floor) keep stacking sane.
    const multiplier = Math.min(3, Math.max(0.5, 1 + percentageTotal / 100));
    const battleStat = base + fixedTotal;

    // Defense cap (Fase 5.5): direct percent reduction tops at 50,
    // so cards + level cannot flatten every hit.
    if (stat === "def") {
      return Math.min(
        50,
        Math.max(reductionFloor, Math.round(battleStat * multiplier))
      );
    }

    const effectiveValue = battleStat * multiplier;
    return Math.max(reductionFloor, Math.max(1, Math.round(effectiveValue)));
  }

  /**
   * Sum of equipped passive amplifiers for a people. Only the
   * partner's own people is amplified: a foreign people's piece
   * grants that passive at base value (26/12 balance sim --
   * amplified foreign passive stacked past hybrid).
   */
  passiveBoostPercent(people: People = this.props.people): number {
    if (people !== this.props.people) return 0;
    // Stacking cap (26/12): biological pieces amplify the passive,
    // never past +50% total however many are materialized.
    return Math.min(50, this.props.activeEffects.reduce(
      (sum, e) =>
        sum +
        (e.modifiers?.passiveBoost?.people === people
          ? e.modifiers.passiveBoost.percent
          : 0),
      0
    ));
  }

  /** Elemental technique power % from catalysts/colete (damage + heal). */
  elementBoostPercent(element: Element): number {
    return this.props.activeEffects.reduce((sum, e) => {
      const m = e.modifiers;
      if (!m) return sum;
      let add = m.elementalPowerPercent ?? 0;
      if (element !== "physical" && m.elementBoost?.elements.includes(element)) {
        add += m.elementBoost.percent;
      }
      return sum + add;
    }, 0);
  }

  /** Campo ativo: +% damage on this nexian's elemental effects. */
  elementalEffectDamagePercent(): number {
    return this.props.activeEffects.reduce(
      (sum, e) => sum + (e.elementalEffectDamagePercent ?? 0),
      0
    );
  }

  healPowerPercent(element: Element): number {
    const extra = this.props.activeEffects.reduce(
      (sum, e) => sum + (e.modifiers?.healPowerPercent ?? 0),
      0
    );
    return this.elementBoostPercent(element) + extra;
  }

  /** On-hit riders from equipped weapons. */
  onHitRiders() {
    return this.props.activeEffects
      .map((e) => e.modifiers?.onHit)
      .filter((r): r is NonNullable<typeof r> => Boolean(r));
  }

  executeBonusPercent(targetHpPercent: number): number {
    return this.props.activeEffects.reduce((sum, e) => {
      const b = e.modifiers?.executeBonus;
      return sum + (b && targetHpPercent < b.hpThresholdPercent ? b.percent : 0);
    }, 0);
  }

  /** Extra elemental amplification % from equipped pieces (Fase 3). */
  amplificationBonusPercent(): number {
    return this.props.activeEffects.reduce(
      (sum, e) => sum + (e.modifiers?.humanAmplificationBonusPercent ?? 0),
      0
    );
  }


  setEffects(effects: ActiveEffect[]) {
    const validStatTypes: StatType[] = [
      "hp",
      "physicalAtk",
      "elementalAtk",
      "def",
      "vel",
      "critical",
      "resistance",
      "accuracy",
    ];

    effects.forEach((effect) => {
      if (
        effect.remainingTurns !== "all" &&
        effect.duration !== "all" &&
        effect.remainingTurns > effect.duration
      ) {
        throw new Error(
          `Invalid remainingTurns ${effect.remainingTurns} for effect ${effect.name}`
        );
      }
      if (effect.remainingTurns === "all" && effect.duration !== "all") {
        throw new Error(
          `Effect ${effect.name} with duration ${effect.duration} cannot have remainingTurns 'all'`
        );
      }
      effect.statsChanges.forEach((change) => {
        if (!validStatTypes.includes(change.stat)) {
          throw new Error(
            `Invalid stat ${change.stat} in effect ${effect.name}`
          );
        }
      });
    });

    this.props.activeEffects = effects;
  }

  hasEffect(name: string): boolean {
    return this.props.activeEffects.some((effect) => effect.name === name);
  }

  decrementEffects() {
    this.props.activeEffects = this.props.activeEffects.filter((effect) => {
      if (effect.remainingTurns === "all") {
        return true;
      }
      effect.remainingTurns -= 1;
      return effect.remainingTurns > 0;
    });
  }

  updateSynergy(newSynergy: number) {
    this.props.synergy += newSynergy;
  }

  tryEvolve(playerBag: ItemBag[]): boolean {
    if (!this.props.stage) throw new Error("Stage empty");
    const nextStage = this.props.stage + 1;
    const requirement = this.props.evolutionRequirements.find(
      (req) => req.stage === nextStage
    );

    if (!requirement) {
      console.log(`${this.props.name} has no further evolutions.`);
      return false;
    }

    const { level, drop } = requirement;

    if (this.props.level < level) {
      console.log(
        `${this.props.name} needs level ${level} to evolve (current: ${this.props.level}).`
      );
      return false;
    }

    if (!playerBag.some((item) => item.name === drop && item.quantity > 0)) {
      console.log(`${this.props.name} needs ${drop} to evolve.`);
      return false;
    }

    this.props.stage = nextStage;
    this.props.stats = {
      ...requirement.newStats,
      hpMax: requirement.newStats.hpMax,
    };
    console.log(`${this.props.name} evolved to stage ${nextStage}!`);
    return true;
  }

  evolutionNex(newStage: number, synergyBattle: number) {
    if (newStage !== this.stage + 1 || newStage > 4) {
      console.log(`${this.props.name} cannot evolve to stage ${newStage}.`);
      return;
    }

    const synergy = this.props.synergy + synergyBattle;
    const evolution = this.props.evolutionRequirements.find(
      (e) => e.stage === newStage
    );

    if (!evolution) {
      console.log(`No evolution requirement for stage ${newStage}.`);
      return;
    }

    if (synergy < evolution.synergy) {
      console.log(
        `${this.props.name} needs synergy ${evolution.synergy} for Nex evolution (current: ${synergy}).`
      );
      return;
    }

    const hpPercentage = this.props.stats.hp / this.props.stats.hpMax;
    const evolvedHpMax = evolution.newStats.hpMax + this.trainingBonus("hpMax");
    const newStats = {
      ...evolution.newStats,
      hpMax: evolvedHpMax,
      hp: evolvedHpMax * hpPercentage,
    };

    this.props.temporaryStage = newStage;
    this.props.temporaryStats = newStats;

    console.log(
      `++++++++++++++++++++++++\n${this.name.toUpperCase()} EVOLUÇÃO NEX!\n++++++++++++++++++++++++++`
    );
  }

  revertNexEvolution() {
    if (this.props.temporaryStage) {
      this.props.temporaryStage = undefined;
      this.props.temporaryStats = undefined;
      console.log(
        `${this.name} reverted to original stage ${this.props.stage}.`
      );
    }
  }

  private validation() {
    if (this.props.skills.length !== 5) {
      throw new Error(
        "Nexian must have a physical strike plus techniques grades I-IV"
      );
    }

    const allowedElements = new Set([
      "physical",
      this.props.element,
      this.props.secondaryElement,
    ]);
    for (const skill of this.props.skills) {
      if (!allowedElements.has(skill.element)) {
        throw new Error(
          `Skill ${skill.name} uses a third element (${skill.element})`
        );
      }
    }

    if (this.props.evolutionRequirements.length !== 3) {
      throw new Error(
        "Evolution requirements must have exactly 3 entries (stages 2, 3, 4)"
      );
    }

    const validStages = [2, 3, 4];
    const stages = this.props.evolutionRequirements.map((req) => req.stage);

    // Validação de estágios inválidos
    for (const stage of stages) {
      if (!validStages.includes(stage)) {
        throw new Error(`Invalid stage ${stage} in evolution requirements`);
      }
    }

    // Validação de estágios únicos
    if (new Set(stages).size !== 3) {
      throw new Error(
        "Evolution requirements must include unique stages 2, 3, and 4"
      );
    }

    this.props.evolutionRequirements.forEach((req) => {
      if (!Number.isInteger(req.level) || req.level <= 0) {
        throw new Error(`Invalid level ${req.level} for stage ${req.stage}`);
      }
      if (!req.drop || req.drop.trim() === "") {
        throw new Error(`Drop is required for stage ${req.stage}`);
      }
      if (typeof req.synergy !== "number" || req.synergy < 0) {
        throw new Error(
          `Invalid synergy ${req.synergy} for stage ${req.stage}`
        );
      }
      if (
        !req.newStats ||
        typeof req.newStats.hp !== "number" ||
        typeof req.newStats.hpMax !== "number" ||
        typeof req.newStats.physicalAtk !== "number" ||
        typeof req.newStats.elementalAtk !== "number" ||
        typeof req.newStats.def !== "number" ||
        typeof req.newStats.vel !== "number" ||
        typeof req.newStats.critical !== "number" ||
        typeof req.newStats.resistance !== "number" ||
        typeof (req.newStats.accuracy ?? 100) !== "number"
      ) {
        throw new Error(`Invalid stats for stage ${req.stage}`);
      }
    });
  }

  gainExp(amount: number): { leveledUp: boolean; newLevel: number; levelsGained: number } {
    if (this.props.level >= 80) return { leveledUp: false, newLevel: 80, levelsGained: 0 };
    this.props.exp += amount;
    let levelsGained = 0;
    while (this.props.level < 80) {
      const needed = this.props.level * 50 + 100;
      if (this.props.exp < needed) break;
      this.props.exp -= needed;
      this.props.level++;
      levelsGained++;
      this.props.stats.physicalAtk += 1;
      this.props.stats.elementalAtk += 1;
      this.props.stats.def += 1;
      this.props.stats.hpMax += 2;
      this.props.stats.vel += 1;
    }
    return { leveledUp: levelsGained > 0, newLevel: this.props.level, levelsGained };
  }

  toDTO() {
    return this.props;
  }
}
