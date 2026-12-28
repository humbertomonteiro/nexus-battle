import {
  isCorruptedCard,
  type CardRarity,
  type NexianCard,
} from "../types/CardsTypes";
import { cardByName } from "../../data/NexianCards";
import { armorReactionForCard } from "./ArmorReaction";
import { biologicalSkillName } from "./CardCreation";
import {
  dismantleFamily,
  forgeMaterialId,
  materialById,
  type EconomyState,
  type MaterialRarity,
} from "./Economy";

/**
 * Forge I refined (Fase 5, Humberto's decisions 25/12):
 *
 * - Improvement is a PERCENTAGE of the card's capacity, starting
 *   at 0%. Each forge click rolls inside a guaranteed band by
 *   rarity -- luck decides a good or great forge, never a lost
 *   one. The alchemist gate caps the percentage: 30% up to his
 *   level 10, 70% up to 30, 100% after that. Forging starts at
 *   level 1; the gate is a ceiling, not a closed door.
 * - INTEGER points on the effect, reviewed card by card from
 *   rarity + cost (forgeProfile): an integer helps a weak
 *   character early and naturally loses weight later. Only
 *   legendary/corrupted -- the expensive cards -- also get a
 *   small percentage push on top.
 * - Affix choice when crossing 50% and 100% (Duradouro / Leve /
 *   Sinérgico), chosen right after the roll that crossed. Leve
 *   is never offered when it would do nothing: a card already
 *   at 1 mana (Humberto, 26/12) -- corrupted keeps it, since
 *   there Leve lowers the HP price instead.
 * - Legendary/biological spend jewels only near the top;
 *   biological improvement follows its category material:
 *   people fragment, element elemental core, hybrid both.
 * - No failure: the band, the cost and the effect range show
 *   before confirming.
 *
 * Every number lives in FORGE / forgeProfile so he can adjust
 * in one place. Base battle balance is untouched.
 */

export type ForgeAffix = "durable" | "light" | "synergic";

export const FORGE_AFFIX_LABELS: Record<ForgeAffix, string> = {
  durable: "Duradouro",
  light: "Leve",
  synergic: "Sinérgico",
};

export const FORGE_AFFIX_DESCRIPTIONS: Record<ForgeAffix, string> = {
  durable: "+1 rodada de duração",
  light: "−1 de mana (mínimo 1); biológica paga −5% de HP",
  synergic: "+5 de sinergia ao materializar",
};

/**
 * Affixes that actually do something on this card, given the
 * ones already chosen. Leve drops out once the mana cost is
 * already 1 (base cost 1, or a previous Leve brought it there):
 * offering it would burn the earned choice on nothing.
 */
export function forgeAffixOptions(
  card: NexianCard,
  chosen: ForgeAffix[] = []
): ForgeAffix[] {
  const all: ForgeAffix[] = ["durable", "light", "synergic"];
  if (isCorruptedCard(card)) return all;
  const effectiveMana =
    card.manaCost - chosen.filter((a) => a === "light").length;
  return effectiveMana <= 1 ? all.filter((a) => a !== "light") : all;
}

/** Keeps only affixes that do something, in order (old saves). */
function validAffixes(card: NexianCard, affixes: ForgeAffix[]): ForgeAffix[] {
  const kept: ForgeAffix[] = [];
  for (const affix of affixes.slice(0, 2)) {
    if (forgeAffixOptions(card, kept).includes(affix)) kept.push(affix);
  }
  return kept;
}

export interface CardForgeState {
  /** Capacity percentage reached, 0-100. */
  percent: number;
  affixes: ForgeAffix[];
  /** Affix choices earned (crossed 50/100%) but not yet picked. */
  pendingAffixes: number;
}

/** Card name -> forge state. Absent means 0% (old saves). */
export type CardForgeRecord = Record<string, CardForgeState>;

export const FORGE = {
  /** Guaranteed gain band per forge click, in capacity %. */
  gainRange: {
    common: { min: 8, max: 16 },
    rare: { min: 6, max: 12 },
    legendary: { min: 5, max: 10 },
    corrupted: { min: 5, max: 10 },
  } as Record<CardRarity, { min: number; max: number }>,
  /** Capacity % the alchemist reaches by his level. */
  capacity: [
    { upToLevel: 10, percent: 30 },
    { upToLevel: 30, percent: 70 },
    { upToLevel: Number.POSITIVE_INFINITY, percent: 100 },
  ],
  /** Percentages where an affix choice is earned. */
  affixThresholds: [50, 100],
  /** Relative % push at 100% capacity, expensive cards only. */
  percentPush: { common: 0, rare: 0, legendary: 10, corrupted: 10 } as Record<
    CardRarity,
    number
  >,
  /**
   * Cost by capacity band (index = floor(percent / 10), 0..9):
   * common stays cheap, rare costs more, legendary/corrupted
   * spend jewels only in the last bands (70%+).
   */
  costs: {
    common: {
      coins: [15, 20, 25, 35, 45, 60, 75, 95, 120, 150],
      material: [2, 2, 2, 3, 3, 3, 3, 4, 4, 5],
      materialRarity: [
        "common", "common", "common", "common",
        "rare", "rare", "rare", "rare",
        "legendary", "legendary",
      ] as MaterialRarity[],
      jewels: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
    rare: {
      coins: [35, 45, 60, 80, 105, 135, 175, 225, 285, 360],
      material: [2, 2, 3, 3, 3, 4, 4, 5, 5, 6],
      materialRarity: [
        "rare", "rare", "rare", "rare", "rare",
        "legendary", "legendary", "legendary", "legendary", "legendary",
      ] as MaterialRarity[],
      jewels: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
    legendary: {
      coins: [70, 90, 120, 160, 210, 270, 350, 450, 570, 720],
      material: [2, 2, 3, 3, 4, 4, 5, 5, 6, 7],
      materialRarity: Array(10).fill("legendary") as MaterialRarity[],
      jewels: [0, 0, 0, 0, 0, 0, 0, 1, 2, 3],
    },
    // Biological: material column counts category material(s).
    corrupted: {
      coins: [70, 90, 120, 160, 210, 270, 350, 450, 570, 720],
      material: [1, 1, 2, 2, 3, 3, 4, 4, 5, 6],
      materialRarity: Array(10).fill("legendary") as MaterialRarity[],
      jewels: [0, 0, 0, 0, 0, 0, 0, 1, 2, 3],
    },
  } as Record<
    CardRarity,
    {
      coins: number[];
      material: number[];
      materialRarity: MaterialRarity[];
      jewels: number[];
    }
  >,
} as const;

export interface ForgeProfile {
  /** Integer points on the main effect at 100% capacity. */
  mainPoints: number;
  /** Integer resistance-pool points at 100% (shields). */
  poolPoints: number;
  /** Relative % push at 100% (legendary/corrupted only). */
  percentPush: number;
  gainRange: { min: number; max: number };
}

/**
 * Improvement values reviewed for every card from rarity + cost
 * (25/12): a costlier card of the same rarity improves more, and
 * only the expensive bands also scale by percentage.
 */
export function forgeProfile(card: NexianCard): ForgeProfile {
  const corrupted = isCorruptedCard(card);
  const cost = corrupted
    ? Math.ceil((card.hpCostPercent ?? 25) / 10)
    : card.manaCost;
  const mainPoints =
    card.rarity === "common"
      ? 3 + cost
      : card.rarity === "rare"
        ? 6 + cost
        : card.rarity === "legendary"
          ? 10 + cost * 2
          : 8 + Math.ceil((card.hpCostPercent ?? 25) / 5);
  const poolPoints =
    card.rarity === "common"
      ? 8 + cost * 2
      : card.rarity === "rare"
        ? 16 + cost * 3
        : 28 + cost * 4;
  return {
    mainPoints,
    poolPoints,
    percentPush: FORGE.percentPush[card.rarity],
    gainRange: FORGE.gainRange[card.rarity],
  };
}

/** Capacity % ceiling for the alchemist level (30 / 70 / 100). */
export function forgeCapacityPercent(humanLevel: number): number {
  const tier =
    FORGE.capacity.find((c) => humanLevel <= c.upToLevel) ??
    FORGE.capacity[FORGE.capacity.length - 1];
  return tier.percent;
}

/** Human level where the capacity next grows, for the honest gate. */
export function nextCapacityLevel(humanLevel: number): number | null {
  if (humanLevel <= 10) return 11;
  if (humanLevel <= 30) return 31;
  return null;
}

/**
 * Gain band of the next forge click, clamped by the gate and by
 * 100%: the minimum is guaranteed, luck lives inside the band.
 */
export function forgeGainRange(
  card: NexianCard,
  percent: number,
  humanLevel: number
): { min: number; max: number; cap: number } {
  const cap = forgeCapacityPercent(humanLevel);
  const room = Math.max(0, Math.min(cap, 100) - percent);
  const band = forgeProfile(card).gainRange;
  return {
    min: Math.min(band.min, room),
    max: Math.min(band.max, room),
    cap,
  };
}

export type ForgeQuality = 1 | 2 | 3 | 4;

export const FORGE_QUALITY_LABELS: Record<ForgeQuality, string> = {
  1: "Forja firme",
  2: "Forja boa",
  3: "Forja excelente",
  4: "Forja perfeita",
};

export interface ForgeRoll {
  gain: number;
  percentAfter: number;
  quality: ForgeQuality;
}

/** Rolls one forge click inside the guaranteed band. */
export function rollForgeGain(
  card: NexianCard,
  percent: number,
  humanLevel: number,
  random: () => number = Math.random
): ForgeRoll {
  const { min, max } = forgeGainRange(card, percent, humanLevel);
  if (max <= 0) return { gain: 0, percentAfter: percent, quality: 1 };
  const roll = Math.min(0.999999, Math.max(0, random()));
  const gain = Math.min(max, min + Math.floor(roll * (max - min + 1)));
  const span = Math.max(1, max - min);
  const quality = (
    gain - min >= span * 0.9
      ? 4
      : gain - min >= span * 0.6
        ? 3
        : gain - min >= span * 0.3
          ? 2
          : 1
  ) as ForgeQuality;
  return { gain, percentAfter: percent + gain, quality };
}

export interface ForgeCost {
  materialId: string;
  materialName: string;
  material: number;
  /** Every material spent (hybrid biological: fragment + core). */
  materials: { materialId: string; materialName: string; quantity: number }[];
  coins: number;
  jewels: number;
}

/** Cost of one forge click at the current capacity %; null at 100%. */
export function forgeCost(card: NexianCard, percent: number): ForgeCost | null {
  if (percent >= 100) return null;
  const band = Math.min(9, Math.max(0, Math.floor(percent / 10)));
  const table = FORGE.costs[card.rarity];
  const family = dismantleFamily(card);
  const quantity = table.material[band];
  const materials =
    family === "corrupted"
      ? (() => {
          const kind =
            card.biological?.kind ??
            card.modifiers?.biologicalSkill?.kind ??
            "people";
          const ids =
            kind === "hybrid"
              ? ["corrupted-fragment", "elemental-core"]
              : [
                  kind === "element"
                    ? "elemental-core"
                    : "corrupted-fragment",
                ];
          // Hybrid splits the same total between fragment and core.
          return ids.map((materialId, index) => ({
            materialId,
            materialName: materialById(materialId)?.name ?? materialId,
            quantity:
              ids.length === 1
                ? quantity
                : index === 0
                  ? Math.ceil(quantity / 2)
                  : Math.max(1, Math.floor(quantity / 2)),
          })).filter((material) => material.quantity > 0);
        })()
      : [
          {
            materialId: forgeMaterialId(family, table.materialRarity[band]),
            materialName:
              materialById(
                forgeMaterialId(family, table.materialRarity[band])
              )?.name ?? forgeMaterialId(family, table.materialRarity[band]),
            quantity,
          },
        ];
  return {
    materialId: materials[0].materialId,
    materialName: materials[0].materialName,
    material: quantity,
    materials,
    coins: table.coins[band],
    jewels: table.jewels[band],
  };
}

export function canAffordForge(economy: EconomyState, cost: ForgeCost): boolean {
  return (
    economy.coins >= cost.coins &&
    economy.jewels >= cost.jewels &&
    cost.materials.every(
      (material) =>
        (economy.materials[material.materialId] ?? 0) >= material.quantity
    )
  );
}

export function payForgeCost(economy: EconomyState, cost: ForgeCost): EconomyState {
  const materials = { ...economy.materials };
  for (const material of cost.materials) {
    materials[material.materialId] =
      (materials[material.materialId] ?? 0) - material.quantity;
    if (materials[material.materialId] <= 0)
      delete materials[material.materialId];
  }
  return {
    ...economy,
    coins: economy.coins - cost.coins,
    jewels: economy.jewels - cost.jewels,
    materials,
  };
}

/** Integer points earned at a capacity % (never 0 once forged). */
const scaled = (total: number, percent: number): number =>
  percent <= 0 ? 0 : Math.min(total, Math.ceil((total * percent) / 100));

/**
 * Applies a forge state to the BASE card: integer points scaled
 * by capacity % on the main effect (every positive effect for
 * legendary/corrupted, plus their percentage push), pool points
 * for shields, affixes on duration / cost / synergy.
 */
export function applyForge(base: NexianCard, state: CardForgeState): NexianCard {
  const percent = Math.max(0, Math.min(100, Math.round(state.percent)));
  if (percent === 0) return base;
  const profile = forgeProfile(base);
  const points = scaled(profile.mainPoints, percent);
  const secondaryPoints = scaled(Math.ceil(profile.mainPoints / 2), percent);
  const push = (baseValue: number): number =>
    Math.round((baseValue * profile.percentPush * percent) / 10000);
  const expensive = profile.percentPush > 0;

  const statsChanges = base.statsChanges.map((change) => ({ ...change }));
  const positive = statsChanges.filter((c) => c.value > 0);
  if (positive.length > 0) {
    // Main effect is the integer one (25/12 ruler: legendary/
    // corrupted carry flat + %; forge points land on the flat).
    const flatPositive = positive.filter((c) => c.type === "fixed");
    const mainStats = ["physicalAtk", "elementalAtk", "def", "vel"];
    const mainPool = flatPositive.filter((c) => mainStats.includes(c.stat));
    const main = (
      mainPool.length ? mainPool : flatPositive.length ? flatPositive : positive
    ).reduce((a, b) => (b.value > a.value ? b : a));
    for (const change of positive) {
      const isMain = change === main;
      if (!isMain && !expensive) continue;
      const baseValue = change.value;
      change.value += isMain ? points : secondaryPoints;
      if (expensive && change.type === "percentage") change.value += push(baseValue);
    }
  }

  const modifiers = base.modifiers
    ? (JSON.parse(JSON.stringify(base.modifiers)) as NexianCard["modifiers"])
    : undefined;
  if (modifiers) {
    const identityPoints = positive.length === 0 ? points : secondaryPoints;
    const raise = (value: number, pts: number): number =>
      value + pts + (expensive ? push(value) : 0);
    if (modifiers.elementBoost)
      modifiers.elementBoost.percent = raise(modifiers.elementBoost.percent, identityPoints);
    if (modifiers.healPowerPercent != null)
      modifiers.healPowerPercent = raise(modifiers.healPowerPercent, identityPoints);
    if (modifiers.elementalPowerPercent != null)
      modifiers.elementalPowerPercent = raise(
        modifiers.elementalPowerPercent,
        identityPoints
      );
    if (modifiers.executeBonus)
      modifiers.executeBonus.percent = raise(modifiers.executeBonus.percent, secondaryPoints);
    if (modifiers.humanAmplificationBonusPercent != null)
      modifiers.humanAmplificationBonusPercent += scaled(3, percent);
    if (modifiers.onHit) {
      modifiers.onHit.chance = Math.min(
        95,
        modifiers.onHit.chance + scaled(10, percent)
      );
      if (expensive) {
        for (const change of modifiers.onHit.statsChanges) {
          if (change.value < 0) change.value -= scaled(5, percent);
        }
      }
    }
  }

  const affixes = validAffixes(base, state.affixes);
  const count = (affix: ForgeAffix) => affixes.filter((a) => a === affix).length;
  const corrupted = isCorruptedCard(base);
  const durationTurns = base.durationTurns + count("durable");
  const manaCost = corrupted
    ? base.manaCost
    : Math.max(1, base.manaCost - count("light"));
  const hpCostPercent = corrupted
    ? Math.max(1, Math.round((base.hpCostPercent ?? 0) * Math.pow(0.95, count("light"))))
    : base.hpCostPercent;

  const affixText = affixes.length
    ? ` · ${affixes.map((a) => FORGE_AFFIX_LABELS[a]).join(", ")}`
    : "";
  const mainText =
    base.resistancePool != null
      ? `+${scaled(profile.poolPoints, percent)} de resistência do escudo`
      : `+${points} no efeito principal`;
  return {
    ...base,
    // A created piece must keep its base snapshot after forging:
    // save migration and the forge Base -> Agora detail read it.
    baseCard: base.baseCard ?? (base.created ? base : undefined),
    statsChanges,
    modifiers,
    durationTurns,
    manaCost,
    hpCostPercent,
    resistancePool:
      base.resistancePool != null
        ? base.resistancePool + scaled(profile.poolPoints, percent)
        : undefined,
    description: `${base.description} Forja ${percent}%: ${mainText}${affixText}.`,
    forge: { percent, affixes, pendingAffixes: state.pendingAffixes ?? 0 },
  };
}

/** Forged version of a card by name + record (base when unforged). */
export function forgedCard(card: NexianCard, record: CardForgeRecord): NexianCard {
  const state = record[card.name];
  if (!state || state.percent <= 0) return card;
  if (
    card.forge?.percent === state.percent &&
    card.forge.affixes.length === state.affixes.length
  )
    return card;
  return applyForge(card.baseCard ?? cardByName(card.name) ?? card, state);
}

const STAT_LABELS: Record<string, string> = {
  physicalAtk: "atk físico",
  elementalAtk: "atk elemental",
  def: "def",
  vel: "velocidade",
  critical: "crítico",
  accuracy: "precisão",
  resistance: "resistência",
  hp: "HP",
};

/** Readable effect lines of a (possibly forged) card, for the forge. */
export function forgeEffectLines(card: NexianCard): string[] {
  const lines: string[] = [];
  if (card.resistancePool != null)
    lines.push(`Escudo com resistência ${card.resistancePool} — absorve o dano antes do HP`);
  for (const change of card.statsChanges) {
    const sign = change.value > 0 ? "+" : "";
    const suffix = change.type === "percentage" ? "%" : "";
    lines.push(`${sign}${change.value}${suffix} de ${STAT_LABELS[change.stat] ?? change.stat}`);
  }
  const m = card.modifiers;
  if (m?.biologicalSkill || m?.elementBoost) {
    const skill = m.biologicalSkill;
    const people = skill?.people ?? card.biological?.people;
    const element = skill?.element ?? card.biological?.element ?? m.elementBoost?.elements[0];
    const elementLabel = element ? {fire:"Fogo",water:"Água",earth:"Terra",wind:"Vento",ice:"Gelo",lightning:"Raio",forest:"Floresta",light:"Luz",darkness:"Trevas",physical:"Físico"}[element] : "";
    const peopleLabel = people ? people[0].toUpperCase() + people.slice(1) : "";
    const kindLabel = skill?.kind === "hybrid" ? "híbrida" : skill?.kind === "people" ? "de raça" : "de elemento";
    const chanceText = skill
      ? skill.kind === "people"
        ? `${skill.effectChance}% de chance de ativar a passiva`
        : skill.kind === "element"
          ? `${skill.effectChance}% de chance de ativar o efeito de ${elementLabel}`
          : `${skill.effectChance}% de chance de ativar a passiva e o efeito de ${elementLabel}`
      : "";
    lines.push(
      `Biológica ${kindLabel}${peopleLabel ? ` ${peopleLabel}` : ""}${elementLabel && skill?.kind !== "people" ? ` de ${elementLabel}` : ""}: ` +
        [
          skill ? `habilidade nova em batalha: ${biologicalSkillName(skill.kind, people, element)}, ${skill.damage} de dano, cooldown ${skill.cooldownRounds}, ${chanceText}, usar paga ${skill.hpCostPercent}% do HP` : "",
          m.elementBoost ? `habilidades do elemento +${m.elementBoost.percent}%` : "",
        ].filter(Boolean).join(" · ")
    );
  }
  if (m?.healPowerPercent != null) lines.push(`Curas elementais +${m.healPowerPercent}%`);
  if (m?.elementalPowerPercent != null)
    lines.push(`Técnicas elementais +${m.elementalPowerPercent}%`);
  if (m?.executeBonus)
    lines.push(
      `+${m.executeBonus.percent}% de dano contra inimigo abaixo de ${m.executeBonus.hpThresholdPercent}% de HP`
    );
  if (m?.humanAmplificationBonusPercent != null)
    lines.push(`+${m.humanAmplificationBonusPercent}% de amplificação do humano`);
  if (m?.onHit) lines.push(`Ao acertar, ${m.onHit.chance}%: ${m.onHit.description}`);
  const reaction = armorReactionForCard(card);
  if (reaction) lines.push(reaction.label);
  if (reaction?.help) lines.push(reaction.help);
  lines.push(
    isCorruptedCard(card)
      ? `Paga ${card.hpCostPercent}% do HP do parceiro · dura ${card.durationTurns} rounds`
      : `Custa ${card.manaCost} de mana · dura ${card.durationTurns} rounds`
  );
  return lines;
}

/**
 * Sanitizes untrusted save data. The first Fase 5 shape
 * ({level, affixes} in steps) converts to capacity % so no
 * forge progress is lost; old saves get an empty record.
 */
export function normalizeCardForge(raw: unknown): CardForgeRecord {
  const record: CardForgeRecord = {};
  if (!raw || typeof raw !== "object") return record;
  const legacySteps: Record<CardRarity, number> = {
    common: 5, rare: 7, legendary: 10, corrupted: 10,
  };
  for (const [name, value] of Object.entries(raw as Record<string, unknown>)) {
    const base = cardByName(name);
    if (!value || typeof value !== "object") continue;
    // Unknown name only survives as a player-forged piece (percent
    // shape); legacy step entries for unknown cards still drop.
    if (!base && typeof (value as { percent?: unknown }).percent !== "number")
      continue;
    const data = value as {
      percent?: unknown;
      level?: unknown;
      affixes?: unknown;
      pendingAffixes?: unknown;
    };
    let percent =
      typeof data.percent === "number"
        ? Math.round(data.percent)
        : typeof data.level === "number"
          ? Math.round((data.level / legacySteps[base?.rarity ?? "common"]) * 100)
          : 0;
    percent = Math.max(0, Math.min(100, percent));
    if (percent <= 0) continue;
    const earned = FORGE.affixThresholds.filter((t) => percent >= t).length;
    const stored = Array.isArray(data.affixes)
      ? (data.affixes.filter(
          (a): a is ForgeAffix =>
            a === "durable" || a === "light" || a === "synergic"
        ) as ForgeAffix[]).slice(0, earned)
      : [];
    // A stored Leve that does nothing (card already at 1 mana)
    // is dropped and its choice returns as pending, so the
    // player picks a replacement instead of losing the affix.
    const affixes = base ? validAffixes(base, stored) : stored;
    const pendingRaw =
      typeof data.pendingAffixes === "number"
        ? Math.floor(data.pendingAffixes)
        : earned - stored.length;
    const pendingAffixes = Math.max(
      0,
      Math.min(
        earned - affixes.length,
        pendingRaw + (stored.length - affixes.length)
      )
    );
    record[name] = { percent, affixes, pendingAffixes };
  }
  return record;
}
