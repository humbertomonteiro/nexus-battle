import type { People } from "../core/types/Types";

export const BATTLE_DROPS: Record<People, string[]> = {
  drakony: ["Escama de Drakony", "Essência de Drakony"],
  ferani: ["Raiz Selvagem", "Essência Silvestre"],
  etheren: ["Pó de Etheren", "Orbe Luminosa"],
  thalassai: ["Fragmento de Coral", "Essência de Pérola"],
  nharuk: ["Fragmento Sombrio", "Essência do Vazio"],
  kheprid: ["Fragmento de Quitina", "Glândula de Veneno"],
};

export function rollBattleDrop(people: People): string | null {
  if (Math.random() > 0.65) return null;
  const pool = BATTLE_DROPS[people] ?? [];
  return pool[Math.floor(Math.random() * pool.length)] ?? null;
}

export function calcBattleXP(rounds: number): number {
  return 50 + rounds * 5;
}
