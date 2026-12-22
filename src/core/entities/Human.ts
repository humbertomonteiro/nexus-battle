import type { ActiveEffect } from "../types/EffectTypes";
import type { StatType } from "../types/Types";

/**
 * The human alchemist in field (design v3, sections 2-3; Etapa 2.3).
 * Stationary, no weapon, no speed: outside the turn queue. The support
 * phase happens right before the partner's action; the differential is
 * the rising mana (owned by Player/Battle). HP 60, trainable outside
 * battle (+5 per training level, cap 100) — never near a nexian.
 * Equipment can be materialized on the human, but it is an imminent-
 * death use: flat small defense on a 60 HP body, while the same mana
 * on the partner scales with the nexian body.
 */
export const HUMAN_BASE_HP = 60;
export const HUMAN_HP_PER_TRAINING_LEVEL = 5;
export const HUMAN_MAX_HP = 100;
/** Low flat defense; percentage equipment scales from this small base. */
export const HUMAN_BASE_DEF = 10;

export function humanHpMaxForLevel(trainingLevel: number): number {
  return Math.min(
    HUMAN_MAX_HP,
    HUMAN_BASE_HP + HUMAN_HP_PER_TRAINING_LEVEL * Math.max(0, trainingLevel)
  );
}

export class Human {
  readonly name: string;
  readonly trainingLevel: number;
  stats: { hp: number; hpMax: number; def: number };
  private effects: ActiveEffect[] = [];

  constructor(name: string, trainingLevel = 0) {
    this.name = name;
    this.trainingLevel = Math.max(0, Math.floor(trainingLevel));
    const hpMax = humanHpMaxForLevel(this.trainingLevel);
    this.stats = { hp: hpMax, hpMax, def: HUMAN_BASE_DEF };
  }

  get activeEffects(): ActiveEffect[] {
    return this.effects;
  }

  setEffects(effects: ActiveEffect[]): void {
    this.effects = effects;
  }

  hasEffect(name: string): boolean {
    return this.effects.some((effect) => effect.name === name);
  }

  get alive(): boolean {
    return this.stats.hp > 0;
  }

  /** Only defense is meaningful for the human (no atk/vel/agility). */
  getEffectiveStat(stat: StatType): number {
    const base = stat === "def" ? this.stats.def : 0;
    let percentageTotal = 0;
    let fixedTotal = 0;
    for (const effect of this.effects) {
      for (const change of effect.statsChanges) {
        if (change.stat !== stat) continue;
        if (change.type === "percentage") percentageTotal += change.value;
        else fixedTotal += change.value;
      }
    }
    const multiplier = Math.min(3, Math.max(0.25, 1 + percentageTotal / 100));
    return Math.max(0, Math.round(base * multiplier + fixedTotal));
  }
}
