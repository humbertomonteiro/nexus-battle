import type {
  ArmorSubclass,
  CardRarity,
  NexianCard,
} from "../types/CardsTypes";
import type { ActiveEffect, StatsChanges } from "../types/EffectTypes";
import { cardSynergyGain } from "./CardManager";

/**
 * Armor reactions (Humberto, 25/12): the shield keeps its own
 * mana reaction that absorbs the hit; armor reacts another way —
 * the human forces the piece beyond normal, spending 1 duration
 * and synergy (the alchemist's help). The reaction is the same
 * effect the card already grants, +30%, written on the card:
 * greaves speed, gauntlets counterattack, chestplate defense,
 * helmet accuracy. One reaction per turn per pair, no timer —
 * it is a strategic decision, not a reflex test.
 *
 * Synergy cost is a slice of what the card itself generated:
 * synergy gained / duration, rounded up (gains 10 over 4 rounds
 * -> each reaction spends 3). Reacting never costs more synergy
 * than the piece gave.
 */

export const ARMOR_REACTION_BOOST = 1.3;

const SLOT_STAT: Record<ArmorSubclass, StatsChanges["stat"]> = {
  helmet: "accuracy",
  chestplate: "def",
  gauntlets: "physicalAtk",
  greaves: "vel",
};

const STAT_LABEL: Record<string, string> = {
  accuracy: "precisão",
  def: "def",
  vel: "velocidade",
  physicalAtk: "atk físico",
  elementalAtk: "atk elemental",
};

/** Ruler main-effect value by rarity/mana (cards balance, 25/12). */
export function rulerValue(
  rarity: CardRarity,
  manaCost: number,
  hpCostPercent?: number
): number {
  if (rarity === "corrupted") {
    const hp = hpCostPercent ?? 25;
    return hp >= 35 ? 14 : hp >= 30 ? 12 : 10;
  }
  if (rarity === "legendary") return manaCost >= 6 ? 12 : manaCost >= 4 ? 10 : 8;
  if (rarity === "rare") return manaCost >= 4 ? 11 : manaCost >= 3 ? 9 : 7;
  return manaCost >= 3 ? 7 : manaCost >= 2 ? 5 : 3;
}

export interface ArmorReaction {
  cardName: string;
  armorSubclass: ArmorSubclass;
  /** Stat buff applied for the round (empty for counterattack). */
  statsChanges: StatsChanges[];
  /** Gauntlets: flat counterattack damage (plus % of atk). */
  counterDamage: number;
  counterPercent: number;
  synergyCost: number;
  durationCost: 1;
  /** Player-facing line, as written on the card. */
  label: string;
}

interface ReactionSource {
  name: string;
  armorSubclass?: ArmorSubclass;
  rarity: CardRarity;
  manaCost: number;
  hpCostPercent?: number;
  durationTurns: number;
  statsChanges: StatsChanges[];
  synergyGain: number;
}

function buildReaction(source: ReactionSource): ArmorReaction | null {
  const subclass = source.armorSubclass;
  if (!subclass) return null;
  const stat = SLOT_STAT[subclass];
  const matching = source.statsChanges.filter(
    (c) =>
      c.value > 0 &&
      (subclass === "gauntlets"
        ? c.stat === "physicalAtk" || c.stat === "elementalAtk"
        : c.stat === stat)
  );
  const scaled: StatsChanges[] = matching.map((c) => ({
    stat: c.stat,
    type: c.type,
    value: Math.max(1, Math.round(c.value * ARMOR_REACTION_BOOST)),
  }));
  if (scaled.length === 0) {
    const base = rulerValue(source.rarity, source.manaCost, source.hpCostPercent);
    scaled.push({
      stat,
      type: "fixed",
      value: Math.round((subclass === "helmet" ? base * 2 : base) * ARMOR_REACTION_BOOST),
    });
  }
  const synergyCost = Math.max(
    1,
    Math.ceil(source.synergyGain / Math.max(1, source.durationTurns))
  );
  const isCounter = subclass === "gauntlets";
  const counterDamage = isCounter
    ? scaled.filter((c) => c.type === "fixed").reduce((s, c) => s + c.value, 0)
    : 0;
  const counterPercent = isCounter
    ? scaled.filter((c) => c.type === "percentage").reduce((s, c) => s + c.value, 0)
    : 0;
  const effectText = isCounter
    ? `contra-ataque de ${counterDamage}${counterPercent ? ` +${counterPercent}% do atk` : ""} de dano`
    : scaled
        .map(
          (c) =>
            `+${c.value}${c.type === "percentage" ? "%" : ""} de ${STAT_LABEL[c.stat] ?? c.stat}`
        )
        .join(" e ") + " neste round";
  return {
    cardName: source.name,
    armorSubclass: subclass,
    statsChanges: isCounter ? [] : scaled,
    counterDamage,
    counterPercent,
    synergyCost,
    durationCost: 1,
    label: `Reação: ${effectText} (gasta 1 de duração e ${synergyCost} de sinergia)`,
  };
}

/** Reaction line/value of a card (armor only; null otherwise). */
export function armorReactionForCard(card: NexianCard): ArmorReaction | null {
  if (card.cardType !== "armor") return null;
  return buildReaction({
    name: card.name,
    armorSubclass: card.armorSubclass,
    rarity: card.rarity,
    manaCost: card.manaCost,
    hpCostPercent: card.hpCostPercent,
    durationTurns: card.durationTurns,
    statsChanges: card.statsChanges,
    synergyGain: cardSynergyGain(card),
  });
}

/** Reaction of an equipped armor piece in battle. */
export function armorReactionForEffect(
  effect: ActiveEffect
): ArmorReaction | null {
  if (!effect.armorSubclass || !effect.cardName) return null;
  return buildReaction({
    name: effect.cardName,
    armorSubclass: effect.armorSubclass,
    rarity: effect.cardRarity ?? "common",
    manaCost: effect.cardManaCost ?? 1,
    hpCostPercent: effect.cardHpCostPercent,
    durationTurns:
      typeof effect.duration === "number" ? effect.duration : 4,
    statsChanges: effect.statsChanges,
    synergyGain: effect.synergyGain ?? 10,
  });
}
