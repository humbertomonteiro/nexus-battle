import type { CardRarity, NexianCard } from "../types/CardsTypes";
import { ALL_CARDS } from "../../data/NexianCards";

/**
 * Victory reward (Humberto, 22/12): no card choice every win. The
 * simple reward is XP + material drop (BattleDrops); a card only
 * drops occasionally, with the chance set by rarity — common drops
 * most, legendary/corrupted are rare events.
 */

export { ALL_CARDS };

export function isCorruptedCard(card: NexianCard): boolean {
  return card.family === "corrupted";
}

/** Chance (%) that a victory drops a card of each rarity. Total 26%. */
export const CARD_DROP_CHANCES: Record<CardRarity, number> = {
  common: 18,
  rare: 6,
  legendary: 1.5,
  corrupted: 0.5,
};

export const CARD_DROP_TOTAL_CHANCE = Object.values(CARD_DROP_CHANCES).reduce(
  (sum, chance) => sum + chance,
  0
);

/**
 * Rolls the occasional card drop for a victory. Returns null on most
 * wins (simple reward only). Prefers a card the player does not own
 * yet when one exists in the rolled rarity. `rng` is injectable.
 */
export function rollVictoryCardDrop(
  ownedNames: string[] = [],
  rng: () => number = Math.random
): NexianCard | null {
  const roll = rng() * 100;
  let acc = 0;
  let rarity: CardRarity | null = null;
  for (const key of Object.keys(CARD_DROP_CHANCES) as CardRarity[]) {
    acc += CARD_DROP_CHANCES[key];
    if (roll < acc) {
      rarity = key;
      break;
    }
  }
  if (!rarity) return null;
  const pool = ALL_CARDS.filter((card) => card.rarity === rarity);
  if (pool.length === 0) return null;
  const fresh = pool.filter((card) => !ownedNames.includes(card.name));
  const choices = fresh.length > 0 ? fresh : pool;
  return choices[Math.floor(rng() * choices.length)];
}
