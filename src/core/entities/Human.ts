/**
 * The human alchemist (Fase 3, Humberto 24/12): no longer a target.
 * The human amplifies the partner nexian as the mana reserve grows —
 * condensed mana feeds the partner's techniques, elemental ones a little most (25/20 caps, Humberto 28/12).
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
  elementalPerCrystal: 2.5,
  elementalCap: 25,
  /** +% physical technique damage per mana crystal. */
  physicalPerCrystal: 2,
  physicalCap: 20,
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
 * Human stat points (Humberto, 24/12; all stats 28/12): on level
 * up the HUMAN gains points to distribute in every nexian stat.
 * The data belongs to the human -- it is the human who raises the
 * partner's stats -- and applies in battle as a bonus on top of
 * the nexian's own attributes, never as direct nexian attributes.
 * Each stat has a point cap so the build cannot pour everything
 * into speed/critical; HP pays 2 per point, the rest 1.
 */
/** The alchemist's appearance, chosen once at creation (24/12). */
export type HumanGender = "male" | "female";

export function normalizeHumanGender(raw: unknown): HumanGender | undefined {
  return raw === "male" || raw === "female" ? raw : undefined;
}

export const HUMAN_STAT_POINTS_PER_LEVEL = 2;

export type HumanStatKey =
  | "hpMax"
  | "physicalAtk"
  | "elementalAtk"
  | "def"
  | "vel"
  | "resistance"
  | "critical"
  | "accuracy";

export const HUMAN_STAT_KEYS: HumanStatKey[] = [
  "hpMax",
  "physicalAtk",
  "elementalAtk",
  "def",
  "vel",
  "resistance",
  "critical",
  "accuracy",
];

/** Most points that may sit in one stat (28/12). */
export const HUMAN_STAT_POINT_CAPS: Record<HumanStatKey, number> = {
  hpMax: 15,
  physicalAtk: 8,
  elementalAtk: 8,
  def: 6,
  vel: 6,
  resistance: 6,
  critical: 6,
  accuracy: 12,
};

/** Stat value each distributed point grants. */
export const HUMAN_STAT_POINT_VALUES: Record<HumanStatKey, number> = {
  hpMax: 2,
  physicalAtk: 1,
  elementalAtk: 1,
  def: 1,
  vel: 1,
  resistance: 1,
  critical: 1,
  accuracy: 1,
};

export type HumanStatPoints = Record<HumanStatKey, number> & {
  unspent: number;
};

export const EMPTY_HUMAN_STAT_POINTS: HumanStatPoints = {
  hpMax: 0,
  physicalAtk: 0,
  elementalAtk: 0,
  def: 0,
  vel: 0,
  resistance: 0,
  critical: 0,
  accuracy: 0,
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
  const spent = { ...EMPTY_HUMAN_STAT_POINTS };
  let refunded = 0;
  for (const key of HUMAN_STAT_KEYS) {
    const value = clean(data[key]);
    spent[key] = Math.min(value, HUMAN_STAT_POINT_CAPS[key]);
    // Points above the new cap come back as unspent, never vanish.
    refunded += value - spent[key];
  }
  const spentTotal = HUMAN_STAT_KEYS.reduce((sum, key) => sum + spent[key], 0);
  // Old saves have no humanStats: every earned point is unspent.
  // Existing saves keep their unspent, never above what was earned.
  const earned = humanStatPointsEarned(level);
  const unspent =
    raw && typeof data.unspent === "number"
      ? Math.min(clean(data.unspent) + refunded, Math.max(0, earned - spentTotal))
      : Math.max(0, earned - spentTotal);
  return { ...spent, unspent };
}

/** Balanced equivalent distribution for the training opponent's human. */
export function balancedHumanStatPoints(level: number): HumanStatPoints {
  const total = humanStatPointsEarned(level);
  const points: HumanStatPoints = { ...EMPTY_HUMAN_STAT_POINTS };
  let placed = 0;
  while (placed < total) {
    let progressed = false;
    for (const key of HUMAN_STAT_KEYS) {
      if (placed >= total) break;
      if (points[key] >= HUMAN_STAT_POINT_CAPS[key]) continue;
      points[key] += 1;
      placed += 1;
      progressed = true;
    }
    if (!progressed) break;
  }
  points.unspent = total - placed;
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
