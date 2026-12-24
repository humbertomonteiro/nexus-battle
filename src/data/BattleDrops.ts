import type { People } from "../core/types/Types";

export const BATTLE_DROPS: Record<People, string[]> = {
  drakony: ["Escama de Drakony", "Essência de Drakony"],
  ferani: ["Raiz Selvagem", "Essência Silvestre"],
  etheren: ["Pó de Etheren", "Orbe Luminosa"],
  thalassai: ["Fragmento de Coral", "Essência de Pérola"],
  nharuk: ["Fragmento Sombrio", "Essência do Vazio"],
  kheprid: ["Fragmento de Quitina", "Glândula de Veneno"],
};

/**
 * Material drop roll. Base chance 65%; the training difficulty
 * scales it (Fácil drops less, Elite drops more — Humberto, 24/12),
 * capped at 95% so it never becomes a guarantee.
 */
export function rollBattleDrop(
  people: People,
  chanceMultiplier = 1,
  rng: () => number = Math.random
): string | null {
  const chance = Math.min(0.95, 0.65 * chanceMultiplier);
  if (rng() > chance) return null;
  const pool = BATTLE_DROPS[people] ?? [];
  return pool[Math.floor(rng() * pool.length)] ?? null;
}

export function calcBattleXP(rounds: number): number {
  return 50 + rounds * 5;
}
