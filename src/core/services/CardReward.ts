import type { NexianCard } from "../types/CardsTypes";
import {
  nexianCardsCorrupted,
  nexianCardsDamage,
  nexianCardsEquipment,
  nexianCardsHeal,
} from "../../data/NexeainCards";

/**
 * Recompensa de vitória (Etapa 1): ao vencer, o jogador escolhe 1 de 3
 * cartas novas para a coleção. O sorteio é ponderado por raridade e as
 * cartas corrompidas entram como prêmio raro.
 */

export const ALL_CARDS: NexianCard[] = [
  ...nexianCardsEquipment,
  ...nexianCardsHeal,
  ...nexianCardsDamage,
  ...nexianCardsCorrupted,
];

const CORRUPTED_NAMES = new Set(nexianCardsCorrupted.map((c) => c.name));

export function isCorruptedCard(card: NexianCard): boolean {
  return CORRUPTED_NAMES.has(card.name);
}

type RewardGroup = "common" | "rare" | "legendary" | "corrupted";

/** Pesos do sorteio por grupo (somam 100). Corrompida é o prêmio raro. */
export const REWARD_GROUP_WEIGHTS: Record<RewardGroup, number> = {
  common: 55,
  rare: 30,
  legendary: 10,
  corrupted: 5,
};

function groupOf(card: NexianCard): RewardGroup {
  if (isCorruptedCard(card)) return "corrupted";
  return card.rarity;
}

function pickGroup(rng: () => number): RewardGroup {
  const roll = rng() * 100;
  let acc = 0;
  for (const group of Object.keys(REWARD_GROUP_WEIGHTS) as RewardGroup[]) {
    acc += REWARD_GROUP_WEIGHTS[group];
    if (roll < acc) return group;
  }
  return "common";
}

/**
 * Sorteia `count` cartas distintas para a escolha de recompensa.
 * Cartas já possuídas podem aparecer (cópia extra), mas as 3 opções
 * são sempre diferentes entre si. `rng` é injetável para testes.
 */
export function rollCardRewards(
  count = 3,
  rng: () => number = Math.random
): NexianCard[] {
  const chosen: NexianCard[] = [];
  const chosenNames = new Set<string>();

  let guard = 0;
  while (chosen.length < count && guard < 200) {
    guard++;
    const group = pickGroup(rng);
    const pool = ALL_CARDS.filter(
      (card) => groupOf(card) === group && !chosenNames.has(card.name)
    );
    if (pool.length === 0) continue;
    const card = pool[Math.floor(rng() * pool.length)];
    chosen.push(card);
    chosenNames.add(card.name);
  }

  // Fallback improvável: completa com qualquer carta ainda não escolhida.
  if (chosen.length < count) {
    for (const card of ALL_CARDS) {
      if (chosen.length >= count) break;
      if (!chosenNames.has(card.name)) {
        chosen.push(card);
        chosenNames.add(card.name);
      }
    }
  }

  return chosen;
}
