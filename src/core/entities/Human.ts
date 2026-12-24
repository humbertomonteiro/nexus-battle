/**
 * The human alchemist (Fase 3, Humberto 24/12): no longer a target.
 * The human amplifies the partner nexian as the mana reserve grows —
 * condensed mana feeds the partner's techniques, elemental ones most.
 * The human's level follows the nexian's level; it is the base the
 * forge (later phases) will gate on. No HP, no defense, no weapon,
 * no speed: outside the turn queue, never attacked.
 *
 * Amplification numbers live in this single adjustable constant so
 * Humberto can approve/tune them in the PR: per mana crystal of the
 * round cap (the reserve tier, not unspent mana — spending on cards
 * must not punish the amplification), capped.
 */
export const HUMAN_AMPLIFICATION = {
  /** +% elemental technique damage/healing per mana crystal. */
  elementalPerCrystal: 3,
  elementalCap: 30,
  /** +% physical technique damage per mana crystal. */
  physicalPerCrystal: 1.5,
  physicalCap: 15,
} as const;

export interface Amplification {
  elementalPercent: number;
  physicalPercent: number;
}

/**
 * Amplification for a mana-cap tier. `bonusPercent` is the extra
 * elemental amplification from equipment (converted guard cards).
 */
export function amplificationForManaCap(
  manaCap: number,
  bonusPercent = 0
): Amplification {
  const crystals = Math.max(0, Math.min(10, manaCap));
  return {
    elementalPercent:
      Math.min(
        HUMAN_AMPLIFICATION.elementalCap,
        crystals * HUMAN_AMPLIFICATION.elementalPerCrystal
      ) + bonusPercent,
    physicalPercent: Math.min(
      HUMAN_AMPLIFICATION.physicalCap,
      crystals * HUMAN_AMPLIFICATION.physicalPerCrystal
    ),
  };
}

/**
 * Human stat points (Humberto, 24/12): on level up the HUMAN gains
 * points to distribute in accuracy / resistance / critical. The data
 * belongs to the human — it is the human who raises the partner's
 * stats — and applies in battle as a bonus on top of the nexian's
 * own attributes, never as direct nexian attributes.
 */
/** The alchemist's appearance, chosen once at creation (24/12). */
export type HumanGender = "male" | "female";

export function normalizeHumanGender(raw: unknown): HumanGender | undefined {
  return raw === "male" || raw === "female" ? raw : undefined;
}

export const HUMAN_STAT_POINTS_PER_LEVEL = 2;

export type HumanStatKey = "accuracy" | "resistance" | "critical";

export interface HumanStatPoints {
  accuracy: number;
  resistance: number;
  critical: number;
  unspent: number;
}

export const EMPTY_HUMAN_STAT_POINTS: HumanStatPoints = {
  accuracy: 0,
  resistance: 0,
  critical: 0,
  unspent: 0,
};

/** Total points earned by a level (level starts at 0; each level up grants). */
export function humanStatPointsEarned(level: number): number {
  return Math.max(0, Math.floor(level)) * HUMAN_STAT_POINTS_PER_LEVEL;
}

/** Sanitizes untrusted save data into valid human stat points. */
export function normalizeHumanStatPoints(
  raw: unknown,
  level: number
): HumanStatPoints {
  const data = (raw ?? {}) as Partial<Record<keyof HumanStatPoints, unknown>>;
  const clean = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v)
      ? Math.max(0, Math.floor(v))
      : 0;
  const spent = {
    accuracy: clean(data.accuracy),
    resistance: clean(data.resistance),
    critical: clean(data.critical),
  };
  const spentTotal = spent.accuracy + spent.resistance + spent.critical;
  // Old saves have no humanStats: every earned point is unspent.
  // Existing saves keep their unspent, never above what was earned.
  const earned = humanStatPointsEarned(level);
  const unspent =
    raw && typeof data.unspent === "number"
      ? Math.min(clean(data.unspent), Math.max(0, earned - spentTotal))
      : Math.max(0, earned - spentTotal);
  return { ...spent, unspent };
}

/** Balanced equivalent distribution for the training opponent's human. */
export function balancedHumanStatPoints(level: number): HumanStatPoints {
  const total = humanStatPointsEarned(level);
  const keys: HumanStatKey[] = ["accuracy", "resistance", "critical"];
  const points: HumanStatPoints = { ...EMPTY_HUMAN_STAT_POINTS };
  for (let i = 0; i < total; i++) points[keys[i % keys.length]] += 1;
  return points;
}

export class Human {
  readonly name: string;
  /** Follows the partner nexian's level (forge base, later phases). */
  readonly level: number;
  /** The human's own stat points: bonus granted to the partner. */
  readonly statPoints: HumanStatPoints;

  constructor(
    name: string,
    level = 1,
    statPoints: HumanStatPoints = EMPTY_HUMAN_STAT_POINTS
  ) {
    this.name = name;
    this.level = Math.max(0, Math.floor(level));
    this.statPoints = { ...statPoints };
  }

  amplification(manaCap: number, bonusPercent = 0): Amplification {
    return amplificationForManaCap(manaCap, bonusPercent);
  }
}
