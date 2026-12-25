/**
 * Training difficulty (Humberto, 24/12): "quero que adicione no modo
 * treino uma forma de escolher a dificuldade, quanto menor, menos
 * drop." The player picks Fácil/Normal/Difícil/Elite before the
 * fight; lower difficulty means a weaker opponent AND smaller
 * rewards, higher difficulty pays more. Every number lives in
 * TRAINING_DIFFICULTIES so he can approve/adjust in one place.
 */

export type TrainingDifficultyId = "easy" | "normal" | "hard" | "elite";

export interface TrainingDifficulty {
  id: TrainingDifficultyId;
  /** Front label (pt-BR). */
  label: string;
  /** Opponent level offset from the fair baseline level. */
  levelDelta: number;
  /** Extra stat scaling on top of the level (felt even at level 1). */
  statMultiplier: number;
  /** Victory XP multiplier. */
  xpMultiplier: number;
  /** Material drop chance multiplier (base chance in BattleDrops). */
  materialChanceMultiplier: number;
  /** Material units when the drop lands. */
  materialQuantity: number;
  /** Card drop chance multiplier (base chances in CardReward). */
  cardDropMultiplier: number;
  /** Coins every victory at this difficulty (Fase 4, ±20% roll). */
  coins: number;
}

export const TRAINING_DIFFICULTIES: TrainingDifficulty[] = [
  {
    id: "easy",
    label: "Fácil",
    levelDelta: -2,
    statMultiplier: 0.85,
    xpMultiplier: 0.5,
    materialChanceMultiplier: 0.5,
    materialQuantity: 1,
    cardDropMultiplier: 0.5,
    coins: 15,
  },
  {
    id: "normal",
    label: "Normal",
    levelDelta: 0,
    statMultiplier: 1,
    xpMultiplier: 1,
    materialChanceMultiplier: 1,
    materialQuantity: 1,
    cardDropMultiplier: 1,
    coins: 30,
  },
  {
    id: "hard",
    label: "Difícil",
    levelDelta: 2,
    statMultiplier: 1.08,
    xpMultiplier: 1.5,
    materialChanceMultiplier: 1.3,
    materialQuantity: 1,
    cardDropMultiplier: 1.5,
    coins: 50,
  },
  {
    id: "elite",
    label: "Elite",
    levelDelta: 4,
    statMultiplier: 1.15,
    xpMultiplier: 2.2,
    materialChanceMultiplier: 1.45,
    materialQuantity: 2,
    cardDropMultiplier: 2.5,
    coins: 90,
  },
];

export const TRAINING_DIFFICULTY_STORAGE_KEY = "nexus-training-difficulty";

export function trainingDifficultyById(
  id: string | null | undefined
): TrainingDifficulty {
  return (
    TRAINING_DIFFICULTIES.find((d) => d.id === id) ??
    TRAINING_DIFFICULTIES[1]
  );
}

/** Opponent level for a difficulty, never below 1. */
export function opponentLevelForDifficulty(
  baseLevel: number,
  difficulty: TrainingDifficulty
): number {
  return Math.max(1, baseLevel + difficulty.levelDelta);
}

/** Base material drop chance (%) before the difficulty multiplier. */
export const BASE_MATERIAL_DROP_CHANCE = 65;
/** Base card drop chance (%) before the difficulty multiplier. */
export const BASE_CARD_DROP_CHANCE = 26;
/** XP of a typical ~6-round win before the difficulty multiplier. */
export const TYPICAL_BATTLE_XP = 80;

export interface ExpectedReward {
  xp: number;
  /** Coins every victory (Fase 4 economy). */
  coins: number;
  materialChance: number;
  materialQuantity: number;
  cardChance: number;
}

/** What the selector shows before the fight: the expected reward. */
export function expectedReward(
  difficulty: TrainingDifficulty
): ExpectedReward {
  return {
    xp: Math.round(TYPICAL_BATTLE_XP * difficulty.xpMultiplier),
    coins: difficulty.coins,
    materialChance: Math.min(
      95,
      Math.round(BASE_MATERIAL_DROP_CHANCE * difficulty.materialChanceMultiplier)
    ),
    materialQuantity: difficulty.materialQuantity,
    cardChance: Math.min(
      90,
      Math.round(BASE_CARD_DROP_CHANCE * difficulty.cardDropMultiplier)
    ),
  };
}
