import {
  isCorruptedCard,
  type CardRarity,
  type NexianCard,
} from "../types/CardsTypes";
import { cardByName } from "../../data/NexianCards";
import {
  dismantleFamily,
  forgeMaterialId,
  materialById,
  type EconomyState,
  type MaterialRarity,
} from "./Economy";

/**
 * Forge I (Fase 5, Humberto's decisions 25/12): the alchemist
 * improves a card the player already owns, in the alchemist screen.
 *
 * - Steps by rarity: common 5, rare 7, legendary/corrupted 10.
 *   Common is cheap and simple; rare costs more; legendary and
 *   corrupted also spend jewels, only on the last steps.
 * - INTEGER gains per step on the main effect, never percentage
 *   scaling: an integer helps a weak character early and naturally
 *   loses weight later (his observation, 25/12).
 * - Capacity gate: the alchemist reaches 30% of a card's capacity
 *   up to level 10, 70% up to level 30, the maximum after that.
 *   It is a ceiling, not a closed door: forging starts at level 1.
 * - Affix choice at the middle step and at the cap (Duradouro /
 *   Leve / Sinérgico), recorded on the card, no reroll.
 * - Corrupted forges with corrupted fragments instead of family
 *   material, and every positive effect improves, not only the main.
 * - No failure chance: cost and result show before confirming.
 *
 * Every number lives in FORGE below so he can adjust in one place.
 */

export type ForgeAffix = "durable" | "light" | "synergic";

export const FORGE_AFFIX_LABELS: Record<ForgeAffix, string> = {
  durable: "Duradouro",
  light: "Leve",
  synergic: "Sinérgico",
};

export const FORGE_AFFIX_DESCRIPTIONS: Record<ForgeAffix, string> = {
  durable: "+1 rodada de duração",
  light: "−1 de mana (mínimo 1); corrompida paga −5% de HP",
  synergic: "+5 de sinergia ao materializar",
};

export interface CardForgeState {
  level: number;
  affixes: ForgeAffix[];
}

/** Card name -> forge state. Absent means forge 0 (old saves). */
export type CardForgeRecord = Record<string, CardForgeState>;

export const FORGE = {
  steps: { common: 5, rare: 7, legendary: 10, corrupted: 10 } as Record<
    CardRarity,
    number
  >,
  /** Integer points added to the main effect per step. */
  mainEffectPoints: { common: 1, rare: 2, legendary: 3, corrupted: 3 } as Record<
    CardRarity,
    number
  >,
  /** Integer resistance-pool points per step for shields. */
  poolPoints: { common: 2, rare: 4, legendary: 6, corrupted: 6 } as Record<
    CardRarity,
    number
  >,
  /** Capacity fraction the alchemist reaches by his level. */
  capacity: [
    { upToLevel: 10, fraction: 0.3 },
    { upToLevel: 30, fraction: 0.7 },
    { upToLevel: Number.POSITIVE_INFINITY, fraction: 1 },
  ],
  /** Cost per step (1-based index into each rarity ladder). */
  costs: {
    common: [
      { materialRarity: "common", material: 2, coins: 20, jewels: 0 },
      { materialRarity: "common", material: 3, coins: 35, jewels: 0 },
      { materialRarity: "rare", material: 2, coins: 60, jewels: 0 },
      { materialRarity: "rare", material: 3, coins: 90, jewels: 0 },
      { materialRarity: "legendary", material: 2, coins: 140, jewels: 0 },
    ],
    rare: [
      { materialRarity: "rare", material: 2, coins: 40, jewels: 0 },
      { materialRarity: "rare", material: 3, coins: 60, jewels: 0 },
      { materialRarity: "rare", material: 3, coins: 90, jewels: 0 },
      { materialRarity: "legendary", material: 2, coins: 130, jewels: 0 },
      { materialRarity: "legendary", material: 2, coins: 180, jewels: 0 },
      { materialRarity: "legendary", material: 3, coins: 240, jewels: 0 },
      { materialRarity: "legendary", material: 4, coins: 320, jewels: 0 },
    ],
    legendary: [
      { materialRarity: "legendary", material: 2, coins: 80, jewels: 0 },
      { materialRarity: "legendary", material: 2, coins: 120, jewels: 0 },
      { materialRarity: "legendary", material: 3, coins: 170, jewels: 0 },
      { materialRarity: "legendary", material: 3, coins: 230, jewels: 0 },
      { materialRarity: "legendary", material: 4, coins: 300, jewels: 0 },
      { materialRarity: "legendary", material: 4, coins: 380, jewels: 0 },
      { materialRarity: "legendary", material: 5, coins: 470, jewels: 0 },
      { materialRarity: "legendary", material: 5, coins: 570, jewels: 1 },
      { materialRarity: "legendary", material: 6, coins: 680, jewels: 2 },
      { materialRarity: "legendary", material: 6, coins: 800, jewels: 3 },
    ],
    // Corrupted: material column counts corrupted fragments.
    corrupted: [
      { materialRarity: "legendary", material: 1, coins: 80, jewels: 0 },
      { materialRarity: "legendary", material: 1, coins: 120, jewels: 0 },
      { materialRarity: "legendary", material: 2, coins: 170, jewels: 0 },
      { materialRarity: "legendary", material: 2, coins: 230, jewels: 0 },
      { materialRarity: "legendary", material: 3, coins: 300, jewels: 0 },
      { materialRarity: "legendary", material: 3, coins: 380, jewels: 0 },
      { materialRarity: "legendary", material: 4, coins: 470, jewels: 0 },
      { materialRarity: "legendary", material: 4, coins: 570, jewels: 1 },
      { materialRarity: "legendary", material: 5, coins: 680, jewels: 2 },
      { materialRarity: "legendary", material: 6, coins: 800, jewels: 3 },
    ],
  } as Record<
    CardRarity,
    { materialRarity: MaterialRarity; material: number; coins: number; jewels: number }[]
  >,
} as const;

export const forgeSteps = (card: NexianCard): number => FORGE.steps[card.rarity];

/** Steps where the player chooses an affix: middle and cap. */
export function affixSteps(card: NexianCard): number[] {
  const steps = forgeSteps(card);
  return [Math.ceil(steps / 2), steps];
}

export const isAffixStep = (card: NexianCard, step: number): boolean =>
  affixSteps(card).includes(step);

/** Highest forge step the alchemist reaches at his level (≥1). */
export function forgeCapacity(card: NexianCard, humanLevel: number): number {
  const tier =
    FORGE.capacity.find((c) => humanLevel <= c.upToLevel) ??
    FORGE.capacity[FORGE.capacity.length - 1];
  return Math.max(1, Math.floor(forgeSteps(card) * tier.fraction));
}

/** Human level where the capacity next grows, for the honest gate. */
export function nextCapacityLevel(humanLevel: number): number | null {
  if (humanLevel <= 10) return 11;
  if (humanLevel <= 30) return 31;
  return null;
}

export interface ForgeCost {
  materialId: string;
  materialName: string;
  material: number;
  coins: number;
  jewels: number;
}

/** Cost of forging from `level` to `level + 1`; null at the cap. */
export function forgeCost(card: NexianCard, level: number): ForgeCost | null {
  const entry = FORGE.costs[card.rarity][level];
  if (!entry) return null;
  const family = dismantleFamily(card);
  const materialId =
    family === "corrupted"
      ? "corrupted-fragment"
      : forgeMaterialId(family, entry.materialRarity);
  return {
    materialId,
    materialName: materialById(materialId)?.name ?? materialId,
    material: entry.material,
    coins: entry.coins,
    jewels: entry.jewels,
  };
}

export function canAffordForge(economy: EconomyState, cost: ForgeCost): boolean {
  return (
    economy.coins >= cost.coins &&
    economy.jewels >= cost.jewels &&
    (economy.materials[cost.materialId] ?? 0) >= cost.material
  );
}

export function payForgeCost(economy: EconomyState, cost: ForgeCost): EconomyState {
  const materials = { ...economy.materials };
  materials[cost.materialId] = (materials[cost.materialId] ?? 0) - cost.material;
  if (materials[cost.materialId] <= 0) delete materials[cost.materialId];
  return {
    ...economy,
    coins: economy.coins - cost.coins,
    jewels: economy.jewels - cost.jewels,
    materials,
  };
}

/**
 * Applies a forge state to the BASE card, returning the forged
 * card: integer points on the main effect (every positive effect
 * for corrupted), pool points for shields, affixes on duration /
 * cost / synergy. The description gains an honest forge line; the
 * frame badge shows +N everywhere the card appears.
 */
export function applyForge(base: NexianCard, state: CardForgeState): NexianCard {
  const level = Math.max(0, Math.min(forgeSteps(base), Math.floor(state.level)));
  if (level === 0) return base;
  const points = FORGE.mainEffectPoints[base.rarity] * level;
  const corrupted = isCorruptedCard(base);

  const statsChanges = base.statsChanges.map((change) => ({ ...change }));
  const positive = statsChanges.filter((c) => c.value > 0);
  if (corrupted) {
    for (const change of positive) change.value += points;
  } else if (positive.length > 0) {
    const main = positive.reduce((a, b) => (b.value > a.value ? b : a));
    main.value += points;
  }

  const modifiers = base.modifiers
    ? JSON.parse(JSON.stringify(base.modifiers)) as NexianCard["modifiers"]
    : undefined;
  if (positive.length === 0 && modifiers) {
    // No flat stat to raise (e.g. Amuleto da Maré): the identity
    // modifier is the main effect and takes the integer points.
    if (modifiers.passiveBoost) modifiers.passiveBoost.percent += points;
    if (modifiers.healPowerPercent != null) modifiers.healPowerPercent += points;
    if (modifiers.elementalPowerPercent != null)
      modifiers.elementalPowerPercent += points;
    if (modifiers.elementBoost) modifiers.elementBoost.percent += points;
    if (modifiers.humanAmplificationBonusPercent != null)
      modifiers.humanAmplificationBonusPercent += level;
  } else if (corrupted && modifiers) {
    if (modifiers.passiveBoost) modifiers.passiveBoost.percent += points;
    if (modifiers.elementBoost) modifiers.elementBoost.percent += points;
    if (modifiers.executeBonus) modifiers.executeBonus.percent += points;
    if (modifiers.onHit) modifiers.onHit.chance = Math.min(95, modifiers.onHit.chance + points);
  }

  const affixes = state.affixes.slice(0, affixSteps(base).filter((s) => s <= level).length);
  const count = (affix: ForgeAffix) => affixes.filter((a) => a === affix).length;
  const durationTurns = base.durationTurns + count("durable");
  const manaCost = corrupted
    ? base.manaCost
    : Math.max(1, base.manaCost - count("light"));
  const hpCostPercent = corrupted
    ? Math.max(
        1,
        Math.round((base.hpCostPercent ?? 0) * Math.pow(0.95, count("light")))
      )
    : base.hpCostPercent;

  const affixText = affixes.length
    ? ` · ${affixes.map((a) => FORGE_AFFIX_LABELS[a]).join(", ")}`
    : "";
  return {
    ...base,
    statsChanges,
    modifiers,
    durationTurns,
    manaCost,
    hpCostPercent,
    resistancePool:
      base.resistancePool != null
        ? base.resistancePool + FORGE.poolPoints[base.rarity] * level
        : undefined,
    description: `${base.description} Forja ${level}/${forgeSteps(base)}: +${points} no efeito principal${affixText}.`,
    forge: { level, steps: forgeSteps(base), affixes },
  };
}

/** Forged version of a card by name + record (base when unforged). */
export function forgedCard(card: NexianCard, record: CardForgeRecord): NexianCard {
  const state = record[card.name];
  if (!state || state.level <= 0) return card;
  if (card.forge?.level === state.level) return card;
  return applyForge(cardByName(card.name) ?? card, state);
}

/** Sanitizes untrusted save data; old saves get an empty record. */
export function normalizeCardForge(raw: unknown): CardForgeRecord {
  const record: CardForgeRecord = {};
  if (!raw || typeof raw !== "object") return record;
  for (const [name, value] of Object.entries(raw as Record<string, unknown>)) {
    const base = cardByName(name);
    if (!base || !value || typeof value !== "object") continue;
    const data = value as { level?: unknown; affixes?: unknown };
    const level = Math.max(
      0,
      Math.min(
        forgeSteps(base),
        typeof data.level === "number" ? Math.floor(data.level) : 0
      )
    );
    if (level <= 0) continue;
    const allowed = affixSteps(base).filter((s) => s <= level).length;
    const affixes = Array.isArray(data.affixes)
      ? (data.affixes.filter(
          (a): a is ForgeAffix =>
            a === "durable" || a === "light" || a === "synergic"
        ) as ForgeAffix[]).slice(0, allowed)
      : [];
    record[name] = { level, affixes };
  }
  return record;
}
