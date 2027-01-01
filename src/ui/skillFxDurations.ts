import type { SkillRarity } from "../core/types/NexianTypes";

/** Duração do efeito de troca por raridade (31/12): maior
 * raridade, efeito mais longo. Treino tem duração própria. */
export const SWAP_FX_DURATION: Record<SkillRarity, number> = {
  common: 900,
  rare: 1150,
  legendary: 1400,
  elite: 1650,
};

export const TRAIN_FX_DURATION = 1300;
