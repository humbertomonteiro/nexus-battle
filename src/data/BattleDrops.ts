import type { RaceName } from "../core/types/NexianTypes";

export const BATTLE_DROPS: Record<RaceName, string[]> = {
  dragon:    ["Draconic Scale", "Draconic Essence"],
  beast:     ["Wild Root", "Sylvan Essence"],
  fairy:     ["Fairy Dust", "Luminous Orb"],
  meca:      ["Steel Cog", "Alloy Core"],
  elemental: ["Coral Shard", "Pearl Essence"],
  demon:     ["Shadow Shard", "Void Essence"],
  insectoid: ["Chitin Shard", "Venom Gland"],
  mythical:  ["Mystic Rune", "Ancient Essence"],
};

export function rollBattleDrop(race: RaceName): string | null {
  if (Math.random() > 0.65) return null;
  const pool = BATTLE_DROPS[race] ?? [];
  return pool[Math.floor(Math.random() * pool.length)] ?? null;
}

export function calcBattleXP(rounds: number): number {
  return 50 + rounds * 5;
}
