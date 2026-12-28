import type { Stats } from "../types/Types";

/**
 * Fase 8 (Humberto, 28/12): permanent evolution starts with Ignis
 * only -- he is the one certain to stay. Current art/stats become
 * stage 2, the old stage 2 becomes stage 3, and the approved new
 * arts close the line at stages 1 and 4. Build layers (training,
 * human points, skills, relics, cards) are added after this base
 * and never multiply by the evolution itself.
 */

export const IGNIS_EVOLUTION_VERSION = 2;

function stageStats(
  hp: number,
  physicalAtk: number,
  elementalAtk: number,
  def: number,
  vel: number,
  critical: number,
  resistance: number,
  accuracy: number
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

export const IGNIS_STAGE_STATS: Record<1 | 2 | 3 | 4, Stats> = {
  1: stageStats(130, 24, 21, 15, 23, 6, 2, 100),
  2: stageStats(155, 29, 25, 18, 25, 8, 3, 100),
  3: stageStats(185, 34, 30, 21, 27, 10, 5, 101),
  4: stageStats(225, 40, 36, 25, 29, 13, 8, 102),
};

export interface PermanentEvolutionCost {
  /** Stage reached by paying this cost. */
  stage: 2 | 3 | 4;
  level: number;
  coins: number;
  materials: { materialId: string; quantity: number }[];
}

/**
 * Guaranteed and irreversible, no jewel gate (Humberto, 28/12).
 * The Drakony items come from the story/raid areas later; until
 * then only the DEV overlay supplies them for testing.
 */
export const IGNIS_PERMANENT_EVOLUTION: PermanentEvolutionCost[] = [
  {
    stage: 2,
    level: 15,
    coins: 500,
    materials: [
      { materialId: "drakony-scale", quantity: 10 },
      { materialId: "elemental-essence", quantity: 5 },
    ],
  },
  {
    stage: 3,
    level: 35,
    coins: 1500,
    materials: [
      { materialId: "drakony-essence", quantity: 5 },
      { materialId: "elemental-essence", quantity: 10 },
      { materialId: "crystal-fire", quantity: 3 },
    ],
  },
  {
    stage: 4,
    level: 60,
    coins: 4000,
    materials: [
      { materialId: "drakony-heart", quantity: 1 },
      { materialId: "elemental-essence", quantity: 20 },
      { materialId: "crystal-fire", quantity: 5 },
    ],
  },
];

export function permanentEvolutionCost(
  name: string,
  currentStage: number
): PermanentEvolutionCost | null {
  if (name !== "Ignis" || currentStage >= 4) return null;
  return (
    IGNIS_PERMANENT_EVOLUTION.find((cost) => cost.stage === currentStage + 1) ??
    null
  );
}

export function ignisStageStats(stage: number): Stats {
  const clamped = Math.max(1, Math.min(4, Math.floor(stage) || 1)) as
    | 1
    | 2
    | 3
    | 4;
  return { ...IGNIS_STAGE_STATS[clamped] };
}

/**
 * Applies only the base delta between two Ignis stages over the
 * current stats, preserving level growth already recorded there.
 * HP keeps its proportion of the new maximum.
 */
export function applyIgnisStageDelta(
  current: Stats,
  fromStage: number,
  toStage: number
): Stats {
  const from = ignisStageStats(fromStage);
  const to = ignisStageStats(toStage);
  const hpRatio = current.hpMax > 0 ? current.hp / current.hpMax : 1;
  const hpMax = current.hpMax + (to.hpMax - from.hpMax);
  return {
    hp: Math.max(0, Math.round(hpMax * hpRatio)),
    hpMax,
    physicalAtk: current.physicalAtk + (to.physicalAtk - from.physicalAtk),
    elementalAtk: current.elementalAtk + (to.elementalAtk - from.elementalAtk),
    def: current.def + (to.def - from.def),
    vel: current.vel + (to.vel - from.vel),
    critical: current.critical + (to.critical - from.critical),
    resistance: current.resistance + (to.resistance - from.resistance),
    accuracy: current.accuracy + (to.accuracy - from.accuracy),
  };
}

/** Ignis opponent stage by level band; Elite sits one stage up. */
export function ignisOpponentStage(level: number, elite = false): number {
  const byLevel = level >= 60 ? 4 : level >= 35 ? 3 : level >= 15 ? 2 : 1;
  return Math.min(4, byLevel + (elite ? 1 : 0));
}

/**
 * Stage 4 has no stage 5: synergy 100 becomes Sobrecarga Nex for
 * 2 rounds (Humberto, 28/12) -- attack/defense percent and flat
 * critical/resistance points, no HP, speed, heal, extra turn or
 * cooldown reset.
 */
export const NEX_OVERLOAD = {
  name: "Sobrecarga Nex",
  durationRounds: 2,
  physicalAtkPercent: 15,
  elementalAtkPercent: 15,
  defPercent: 10,
  criticalPoints: 5,
  resistancePoints: 5,
} as const;
