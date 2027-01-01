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
import type { Element, ItemBag, StatType } from "../types/Types";
import {
  EMPTY_HUMAN_STAT_POINTS,
  HUMAN_STAT_POINT_VALUES,
  type HumanStatKey,
  type HumanStatPoints,
} from "./Human";
import { applyIgnisStageDelta } from "../services/NexianEvolution";
import {
  normalizeAttributeTraining,
  type AttributeTrainingState,
  type TrainableStat,
} from "../services/AttributeTraining";
import {
  softAccuracy,
  softAtkPercent,
  softCritical,
  softDefense,
  softResistance,
} from "../services/SoftCaps";

export class Nexian {
  /**
   * Synergy power (design v3, section 6; Etapa 2.4): +1% atk físico/elemental/def per
   * 10 battle synergy, set by Battle whenever synergy changes.
   */
  private synergyPowerPercent = 0;
  /**
   * Human stat bonus (Fase 3; every stat 28/12): points that
   * belong to the HUMAN and are granted to this partner in
   * battle. Set by Battle; never stored as nexian attributes.
   */
  private humanStatBonus: HumanStatPoints = { ...EMPTY_HUMAN_STAT_POINTS };
  /**
   * DEV kit overlay (25/12): with the DEV key on, skill edits land
   * on devSkillKit and battle reads it; the real kit is untouched.
   * Set by Player; never stored as a nexian attribute.
   */
  private devSkillsEnabled = false;
  /**
   * Relic bonuses (Fase 5.6; orbs 27/12): the human's Orbe
   * raises elemental or physical attack, flat plus %. Set by
   * Battle from the equipped relics; never stored as nexian
   * attributes.
   */
  private relicAtk = {
    elementalAtk: 0,
    elementalAtkPercent: 0,
    physicalAtk: 0,
    physicalAtkPercent: 0,
  };

  setRelicBonuses(bonuses: {
    elementalAtk: number;
    elementalAtkPercent: number;
    physicalAtk: number;
    physicalAtkPercent: number;
  }): void {
    this.relicAtk = {
      elementalAtk: Math.max(0, Math.min(16, bonuses.elementalAtk)),
      elementalAtkPercent: Math.max(
        0,
        Math.min(12, bonuses.elementalAtkPercent)
      ),
      physicalAtk: Math.max(0, Math.min(16, bonuses.physicalAtk)),
      physicalAtkPercent: Math.max(
        0,
        Math.min(12, bonuses.physicalAtkPercent)
      ),
    };
  }

  setHumanStatBonus(bonus: Partial<HumanStatPoints>): void {
    this.humanStatBonus = { ...EMPTY_HUMAN_STAT_POINTS, ...bonus };
  }

  /** Stat value the human's points grant to one attribute. */
  humanPointValue(stat: StatType): number {
    const key = stat as HumanStatKey;
    return (this.humanStatBonus[key] ?? 0) * (HUMAN_STAT_POINT_VALUES[key] ?? 0);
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
      evolutionVersion: this.props.evolutionVersion,
      devStage:
        typeof this.props.devStage === "number"
          ? Math.max(1, Math.min(4, Math.floor(this.props.devStage)))
          : undefined,
      devStats: this.props.devStats
        ? {
            ...this.props.devStats,
            hpMax: this.props.devStats.hpMax || this.props.devStats.hp,
            accuracy: this.props.devStats.accuracy ?? 100,
          }
        : undefined,
      devLevel:
        typeof this.props.devLevel === "number"
          ? Math.max(0, Math.min(80, Math.floor(this.props.devLevel)))
          : undefined,
      devExp:
        typeof this.props.devExp === "number"
          ? Math.max(0, Math.floor(this.props.devExp))
          : undefined,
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
  /** Level in force now (DEV overlay when the key is on). */
  get level() {
    return this.devSkillsEnabled && this.props.devLevel !== undefined
      ? this.props.devLevel
      : this.props.level;
  }
  /** Real level, ignoring the DEV overlay. */
  get realLevel() {
    return this.props.level;
  }
  /** EXP in force now (DEV overlay when the key is on). */
  get exp() {
    return this.devSkillsEnabled && this.props.devExp !== undefined
      ? this.props.devExp
      : this.props.exp;
  }
  /** Real EXP, ignoring the DEV overlay. */
  get realExp() {
    return this.props.exp;
  }
  /** DEV level overlay exactly as saved. */
  get devLevel(): number | undefined {
    return this.props.devLevel;
  }
  /** DEV EXP overlay exactly as saved. */
  get devExp(): number | undefined {
    return this.props.devExp;
  }

  /**
   * DEV only: sets the test level (presets 1/15/35/60/80, cap
   * 80) on the overlay. Stats follow the same growth curve as
   * gainExp (+2 HP, +1 atk físico/elemental/def/vel per level)
   * by adjusting the DEV stats from the level in force now, so
   * evolution stage and build already in the overlay survive.
   * Real level/EXP/stats are never touched; turning the key
   * off returns to them.
   */
  setDevLevel(level: number): boolean {
    if (!this.devSkillsEnabled) return false;
    const next = Math.max(0, Math.min(80, Math.floor(level)));
    const delta = next - this.level;
    const base = this.props.devStats ?? { ...this.props.stats };
    const hpMax = Math.max(1, base.hpMax + delta * 2);
    const hpRatio = base.hpMax > 0 ? base.hp / base.hpMax : 1;
    this.props.devStats = {
      ...base,
      hp: Math.max(0, Math.round(hpMax * hpRatio)),
      hpMax,
      physicalAtk: Math.max(1, base.physicalAtk + delta),
      elementalAtk: Math.max(1, base.elementalAtk + delta),
      def: Math.max(1, base.def + delta),
      vel: Math.max(1, base.vel + delta),
    };
    this.props.devLevel = next;
    this.props.devExp = 0;
    return true;
  }
  /** Real permanent stage, ignoring DEV and battle overlays. */
  get realStage() {
    return this.props.stage;
  }
  /** Permanent stage in force now (DEV overlay when the key is on). */
  get permanentStage() {
    return this.devSkillsEnabled && this.props.devStage
      ? this.props.devStage
      : this.props.stage;
  }
  get stage() {
    return this.props.temporaryStage || this.permanentStage;
  }
  get stats() {
    return (
      this.props.temporaryStats ||
      (this.devSkillsEnabled && this.props.devStats
        ? this.props.devStats
        : this.props.stats)
    );
  }
  /** DEV evolution overlay exactly as saved. */
  get devStage(): number | undefined {
    return this.props.devStage;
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

  /**
   * Evolução temporária / Sobrecarga Nex em vigor: fura um pouco
   * o teto suave enquanto dura (2 rounds, Humberto 28/12).
   */
  get softCapPierceActive(): boolean {
    return (
      Boolean(this.props.temporaryStats) ||
      this.props.activeEffects.some((effect) => effect.name === "Sobrecarga Nex")
    );
  }

  /** Stat bruto, antes do teto suave (Progresso/detalhes). */
  getRawStat(stat: StatType): number {
    return this.computeStat(stat).raw;
  }

  getEffectiveStat(stat: StatType): number {
    return this.computeStat(stat).effective;
  }

  /**
   * Quebra do stat por fonte (Humberto 30/12): base, quem buffa
   * (habilidades, relíquias, treino, pontos do humano, sinergia
   * e cada efeito/card ativo pelo nome) e o total bruto/efetivo
   * do computeStat — a tela mostra base → buffado e, no clique,
   * a lista de quem buffa. Mesma matemática, sem chute na UI.
   */
  statBreakdown(stat: StatType | "hpMax"): {
    base: number;
    raw: number;
    effective: number;
    sources: { label: string; fixed: number; percent: number }[];
  } {
    const sources: { label: string; fixed: number; percent: number }[] = [];
    const push = (label: string, fixed: number, percent: number) => {
      if (fixed !== 0 || percent !== 0) sources.push({ label, fixed, percent });
    };
    const computeKey = (stat === "hpMax" ? "hp" : stat) as StatType;
    const skill = this.skillBonus(computeKey);
    push("Habilidades", skill.fixed, skill.percent);
    if (stat === "elementalAtk")
      push("Relíquias", this.relicAtk.elementalAtk, this.relicAtk.elementalAtkPercent);
    if (stat === "physicalAtk")
      push("Relíquias", this.relicAtk.physicalAtk, this.relicAtk.physicalAtkPercent);
    push("Treinamento", this.trainingBonus(stat as TrainableStat), 0);
    push("Pontos do alquimista", this.humanPointValue(computeKey), 0);
    if (stat === "physicalAtk" || stat === "elementalAtk" || stat === "def")
      push("Sinergia da dupla", 0, this.synergyPowerPercent);
    for (const effect of this.props.activeEffects) {
      let fixed = 0;
      let percent = 0;
      for (const change of effect.statsChanges) {
        if (change.stat !== stat) continue;
        if (change.type === "percentage") percent += change.value;
        else fixed += change.value;
      }
      push(effect.cardName ?? effect.name, fixed, percent);
    }
    const { raw, effective } = this.computeStat(computeKey);
    const base = stat === "hpMax" ? this.stats.hpMax : this.stats[stat] || 0;
    return {
      base,
      raw: stat === "hpMax" ? base + (raw - (this.stats.hp || 0)) : raw,
      effective:
        stat === "hpMax" ? base + (effective - (this.stats.hp || 0)) : effective,
      sources,
    };
  }

  private computeStat(stat: StatType): { raw: number; effective: number } {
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
        : 0) +
      (stat === "elementalAtk"
        ? this.relicAtk.elementalAtkPercent
        : stat === "physicalAtk"
          ? this.relicAtk.physicalAtkPercent
          : 0) +
      skillBonus.percent;
    let fixedTotal =
      skillBonus.fixed +
      (stat === "elementalAtk"
        ? this.relicAtk.elementalAtk
        : stat === "physicalAtk"
          ? this.relicAtk.physicalAtk
          : 0) +
      this.trainingBonus(stat as TrainableStat) +
      this.humanPointValue(stat);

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
    const humanBonus = this.humanPointValue(stat);
    const reductionFloor = Math.ceil(
      0.5 * (base + Math.max(0, fixedTotal - humanBonus) + humanBonus)
    );

    // Critical chance and elemental resistance are already
    // percentage-point stats (base 3-16, read as "% chance" / "%
    // softened"): a card's "+20% de crítico" means +20 points.
    // Multiplying the tiny base made most of those cards do almost
    // nothing (+15% resistance on base 3 rounded back to 3) — audit
    // finding, Fase 1.2. Percentage changes add as points here.
    const pierces = this.softCapPierceActive;
    if (stat === "critical" || stat === "resistance") {
      const points = Math.max(
        reductionFloor,
        Math.round(base + percentageTotal + fixedTotal)
      );
      // Teto suave (28/12): crítico bruto 50 -> 31,25 efetivo;
      // resistência amolece na redução elemental (30% -> 17,5%).
      const effective =
        stat === "critical"
          ? softCritical(points, pierces)
          : softResistance(points, pierces);
      return { raw: points, effective };
    }

    // Percent multiplier capped at 3x up and 0.5x down (reduction cap).
    // Percentage applies over the CURRENT battle stat — base plus
    // fixed equipment/build bonuses — not the bare base (Humberto,
    // 25/12, same rule as biological/elemental effects).
    const battleStat = base + fixedTotal;
    const rawMultiplier = Math.min(
      3,
      Math.max(0.5, 1 + percentageTotal / 100)
    );
    const raw = Math.max(
      reductionFloor,
      Math.max(1, Math.round(battleStat * rawMultiplier))
    );

    // ATK: fixo sem teto, bônus percentual total com teto suave
    // (+20 cheio, +20-40 metade, efetivo máximo +30).
    if (stat === "physicalAtk" || stat === "elementalAtk") {
      const softPercent = softAtkPercent(percentageTotal, pierces);
      const multiplier = Math.min(3, Math.max(0.5, 1 + softPercent / 100));
      return {
        raw,
        effective: Math.max(
          reductionFloor,
          Math.max(1, Math.round(battleStat * multiplier))
        ),
      };
    }

    // Defesa: teto suave sobre o total (bruta 50 -> 38,75).
    if (stat === "def") {
      return { raw, effective: softDefense(raw, pierces) };
    }

    // Precisão: teto efetivo 120; acima de 100 cancela vel no desvio natural.
    if (stat === "accuracy") {
      return { raw, effective: softAccuracy(raw) };
    }

    // HP e velocidade (ordem de turno) sem teto suave; a ação
    // extra amolece o bônus de velocidade no Battle.
    return { raw, effective: raw };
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

  /**
   * Fase 8 permanent evolution (Ignis only for now): applies only
   * the stage-base delta, preserving level growth recorded in the
   * stats and every build layer recorded elsewhere. With the DEV
   * key on it lands on the DEV overlay, never the real save.
   */
  evolvePermanent(): boolean {
    if (this.props.name !== "Ignis" || this.permanentStage >= 4) return false;
    const from = this.permanentStage;
    if (this.devSkillsEnabled) {
      this.props.devStats = applyIgnisStageDelta(this.stats, from, from + 1);
      this.props.devStage = from + 1;
    } else {
      this.props.stats = applyIgnisStageDelta(this.props.stats, from, from + 1);
      this.props.stage = from + 1;
    }
    return true;
  }

  tryEvolve(playerBag: ItemBag[]): boolean {
    if (!this.props.stage) throw new Error("Stage empty");
    const nextStage = this.permanentStage + 1;
    const requirement = this.props.evolutionRequirements.find(
      (req) => req.stage === nextStage
    );

    if (!requirement) {
      console.log(`${this.props.name} has no further evolutions.`);
      return false;
    }

    const { level, drop } = requirement;

    if (this.level < level) {
      console.log(
        `${this.props.name} needs level ${level} to evolve (current: ${this.level}).`
      );
      return false;
    }

    if (!playerBag.some((item) => item.name === drop && item.quantity > 0)) {
      console.log(`${this.props.name} needs ${drop} to evolve.`);
      return false;
    }

    if (this.props.name === "Ignis") return this.evolvePermanent();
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

    // Ignis (Fase 8): temporary evolution adds only the next
    // stage's base delta over the current battle stats, so level
    // growth and build HP already in hpMax are preserved once.
    // Other nexians keep the old absolute table until their
    // four-stage lines exist.
    const hpPercentage = this.stats.hp / this.stats.hpMax;
    const evolvedHpMax = evolution.newStats.hpMax + this.trainingBonus("hpMax");
    const newStats =
      this.props.name === "Ignis"
        ? applyIgnisStageDelta(this.stats, this.permanentStage, newStage)
        : {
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
      // Rewards land on the real save even with DEV on. The DEV
      // stats only follow when no DEV level preset is in force;
      // with a preset, the overlay stays at the chosen level.
      if (this.props.devStats && this.props.devLevel === undefined) {
        this.props.devStats.physicalAtk += 1;
        this.props.devStats.elementalAtk += 1;
        this.props.devStats.def += 1;
        this.props.devStats.hpMax += 2;
        this.props.devStats.vel += 1;
      }
    }
    return { leveledUp: levelsGained > 0, newLevel: this.props.level, levelsGained };
  }

  toDTO() {
    return this.props;
  }
}
