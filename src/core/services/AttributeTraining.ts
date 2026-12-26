/**
 * Attribute training (Humberto, 25/12): the nexian's own build.
 * Each attribute sits in a pile with a "life" bar toward its
 * breaks. One training session spends Cristal de Vigor and rolls
 * luck on every UNLOCKED attribute: it can rise, stay, or fall.
 * Reaching a break lets the player close that attribute's lock;
 * nothing is gained until locked -- every unlocked attribute
 * rolls each session and can fall back, break or not. A locked
 * attribute never falls (nor rises) while locked, and only
 * closed locks make the next session cost more vigor.
 * Locks start at 1: closing one opens the next slot, and so on.
 * Only one guaranteed break exists, at 30% of the cap
 * (Humberto, 26/12, replacing the earlier 30%/60% pair): the
 * lock protects from that break on, and past it there is no
 * other guaranteed break, so pushing toward a perfect nexian
 * is at the player's own risk. Saves locked under the old 60%
 * break keep their lock and stay protected.
 *
 * The training bonus is recorded on the nexian (saved), separate
 * from the base stat and from the alchemist's points, and applies
 * in battle under the ceilings already set (defense 50, critical
 * 50%, reduction floor).
 */

export type TrainableStat =
  | "hpMax"
  | "physicalAtk"
  | "elementalAtk"
  | "def"
  | "vel"
  | "resistance"
  | "critical"
  | "accuracy";

export const TRAINABLE_STATS: TrainableStat[] = [
  "hpMax",
  "physicalAtk",
  "elementalAtk",
  "def",
  "vel",
  "resistance",
  "critical",
  "accuracy",
];

export interface AttributeTrainingState {
  /** Recorded bonus per attribute (can be slightly negative). */
  bonus: Record<TrainableStat, number>;
  /** Attributes protected by a closed lock. */
  locked: TrainableStat[];
  /** Most locks ever closed at once; capacity is peak + 1. */
  peakLocked: number;
  /** Sessions trained, for display. */
  attempts: number;
}

export const TRAINING = {
  /** Vigor crystal material id (Economy). */
  materialId: "vigor-crystal",
  /** Base vigor cost of one session. */
  baseCost: 3,
  /** Extra vigor per closed lock; the only thing that raises cost. */
  costPerLock: 3,
  /** Luck per unlocked attribute: rise / stay / fall. */
  riseChance: 50,
  stayChance: 30,
  /** Bonus ceiling per attribute (past the last break). */
  cap: {
    hpMax: 30,
    physicalAtk: 8,
    elementalAtk: 8,
    def: 6,
    vel: 6,
    resistance: 6,
    critical: 6,
    accuracy: 12,
  } as Record<TrainableStat, number>,
  /** One luck step per attribute. */
  step: {
    hpMax: 3,
    physicalAtk: 1,
    elementalAtk: 1,
    def: 1,
    vel: 1,
    resistance: 1,
    critical: 1,
    accuracy: 2,
  } as Record<TrainableStat, number>,
  /** The only guaranteed break mark on the life bar, % of cap. */
  breakPercents: [30],
  /** Pile celebration mark, % of cap: glow/pulse, no protection. */
  celebrationPercent: 80,
} as const;

const emptyBonus = (): Record<TrainableStat, number> => ({
  hpMax: 0,
  physicalAtk: 0,
  elementalAtk: 0,
  def: 0,
  vel: 0,
  resistance: 0,
  critical: 0,
  accuracy: 0,
});

export function emptyAttributeTraining(): AttributeTrainingState {
  return { bonus: emptyBonus(), locked: [], peakLocked: 0, attempts: 0 };
}

/** Lowest bonus a fall can reach: two steps below zero. */
export const trainingFloor = (stat: TrainableStat): number =>
  -2 * TRAINING.step[stat];

const clampBonus = (stat: TrainableStat, value: number): number =>
  Math.max(trainingFloor(stat), Math.min(TRAINING.cap[stat], Math.round(value)));

/** Sanitizes a saved training state; old saves start untrained. */
export function normalizeAttributeTraining(
  raw: unknown
): AttributeTrainingState {
  const state = emptyAttributeTraining();
  if (!raw || typeof raw !== "object") return state;
  const data = raw as Partial<AttributeTrainingState>;
  if (data.bonus && typeof data.bonus === "object") {
    for (const stat of TRAINABLE_STATS) {
      const value = data.bonus[stat];
      if (typeof value === "number" && Number.isFinite(value)) {
        state.bonus[stat] = clampBonus(stat, value);
      }
    }
  }
  if (Array.isArray(data.locked)) {
    state.locked = TRAINABLE_STATS.filter((stat) =>
      data.locked!.includes(stat)
    );
  }
  state.peakLocked = Math.max(
    state.locked.length,
    typeof data.peakLocked === "number" && Number.isFinite(data.peakLocked)
      ? Math.max(0, Math.min(TRAINABLE_STATS.length, Math.floor(data.peakLocked)))
      : 0
  );
  state.attempts =
    typeof data.attempts === "number" && Number.isFinite(data.attempts)
      ? Math.max(0, Math.floor(data.attempts))
      : 0;
  return state;
}

/** Break thresholds (bonus values) on one attribute's life bar. */
export function trainingBreaks(stat: TrainableStat): number[] {
  return TRAINING.breakPercents.map((percent) =>
    Math.ceil((TRAINING.cap[stat] * percent) / 100)
  );
}

/** Highest break already reached (0 = none yet). */
export function breaksReached(
  state: AttributeTrainingState,
  stat: TrainableStat
): number {
  return trainingBreaks(stat).filter((mark) => state.bonus[stat] >= mark)
    .length;
}

/** Next break above the current bonus, or null past the 30%
 * break (no guaranteed break beyond it: own risk). */
export function nextBreak(
  state: AttributeTrainingState,
  stat: TrainableStat
): number | null {
  return (
    trainingBreaks(stat).find((mark) => state.bonus[stat] < mark) ?? null
  );
}

/**
 * Celebration at 80% of the cap (Humberto, 26/12): the pile
 * glows and pulses, but it is celebration only -- no protection
 * comes with it; only the 30% break lock protects.
 */
export function isCelebrating(
  state: AttributeTrainingState,
  stat: TrainableStat
): boolean {
  return (
    !state.locked.includes(stat) &&
    state.bonus[stat] >= (TRAINING.cap[stat] * TRAINING.celebrationPercent) / 100
  );
}

/** Locks the player may close at once: starts 1, +1 per peak. */
export const lockCapacity = (state: AttributeTrainingState): number =>
  Math.min(TRAINABLE_STATS.length, state.peakLocked + 1);

/**
 * Vigor cost of the next session. Only closed locks raise it
 * (Humberto, 25/12): training before locking always costs the
 * base, however much bonus is already banked.
 */
export function trainingCost(state: AttributeTrainingState): number {
  return TRAINING.baseCost + TRAINING.costPerLock * state.locked.length;
}

export interface TrainingRoll {
  state: AttributeTrainingState;
  /** Bonus change per attribute this session (0 = stayed/locked). */
  deltas: Record<TrainableStat, number>;
}

/**
 * One session of luck: every unlocked attribute rolls rise / stay
 * / fall by its step, clamped to floor and cap. Locked attributes
 * never move. Pure: returns the next state.
 */
export function rollAttributeTraining(
  state: AttributeTrainingState,
  random: () => number = Math.random
): TrainingRoll {
  const next: AttributeTrainingState = {
    bonus: { ...state.bonus },
    locked: [...state.locked],
    peakLocked: state.peakLocked,
    attempts: state.attempts + 1,
  };
  const deltas = emptyBonus();
  for (const stat of TRAINABLE_STATS) {
    if (next.locked.includes(stat)) continue;
    const roll = random() * 100;
    const step = TRAINING.step[stat];
    const change =
      roll < TRAINING.riseChance
        ? step
        : roll < TRAINING.riseChance + TRAINING.stayChance
          ? 0
          : -step;
    const before = next.bonus[stat];
    next.bonus[stat] = clampBonus(stat, before + change);
    deltas[stat] = next.bonus[stat] - before;
  }
  return { state: next, deltas };
}

/**
 * Opens/closes one lock (click). Closing needs a break reached
 * and a free lock slot; opening is always allowed. Pure.
 */
export function toggleTrainingLock(
  state: AttributeTrainingState,
  stat: TrainableStat
): { ok: true; state: AttributeTrainingState } | { ok: false; reason: string } {
  if (state.locked.includes(stat)) {
    return {
      ok: true,
      state: { ...state, bonus: { ...state.bonus }, locked: state.locked.filter((s) => s !== stat) },
    };
  }
  if (breaksReached(state, stat) === 0) {
    return {
      ok: false,
      reason: "Esse atributo ainda não chegou a um break para trancar.",
    };
  }
  if (state.locked.length >= lockCapacity(state)) {
    return {
      ok: false,
      reason: "Sem cadeado livre: tranque um break para abrir o próximo.",
    };
  }
  const locked = [...state.locked, stat];
  return {
    ok: true,
    state: {
      ...state,
      bonus: { ...state.bonus },
      locked,
      peakLocked: Math.max(state.peakLocked, locked.length),
    },
  };
}
