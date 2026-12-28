import {
  isCorruptedCard,
  type CardRarity,
  type NexianCard,
} from "../types/CardsTypes";
import type { NexianElement } from "../types/Types";
import {
  trainingDifficultyById,
  type TrainingDifficultyId,
} from "./TrainingDifficulty";

/**
 * Base economy (Fase 4, Humberto's decisions 24/12): every resource
 * already has a named source and a named sink before it exists.
 *
 * - Forge materials: ores/metals for weapon+shield, fiber/leather
 *   for armor, named world tiers, rarity common/rare/legendary.
 * - Biological materials (26/12 night): Fragmento Biológico for
 *   people-category pieces, Núcleo Elementar for element-category
 *   pieces, both for hybrid -- always beside the normal forge
 *   material, never on ordinary creation. Scarce, mostly Elite.
 * - Coins: general spending across the game. Jewels: only things
 *   that give a lot of power, scarce by design (no training drop).
 * - Energy: playing/farming (raid, Fase 12); regenerates over time,
 *   never blocks training/story today.
 * - Human artifacts build the human (Fase 6.5): type prepared here,
 *   nothing drops or equips yet.
 * - Vigor crystal: attribute training fuel (Humberto, 25/12) --
 *   spent a lot per training session, so it drops often and in
 *   quantity, beside the essence in the nexian inventory.
 * - Fragmento de Relíquia improves a relic grade in the
 *   relic tab, beside coins (Humberto, 28/12); it comes with
 *   the relics themselves, in the story phases.
 * - Drakony evolution items (Fase 8, 28/12): Escama, Essência
 *   and Coração de Drakony pay Ignis's permanent evolution with
 *   coins and elemental essence/crystals. Their real source is
 *   the story/raid Drakony areas; until then only DEV supplies
 *   them, so no provisional training farm is invented.
 * - Elemental essence is GENERIC (raises a skill's grade);
 *   elemental crystals are SPECIFIC per element (swap a skill for
 *   another of that crystal's element — complicates the build).
 *
 * Every chance/number lives in ECONOMY below so he can approve or
 * adjust in one place.
 */

export type MaterialFamily = "metal" | "fiber" | "leather";
export type MaterialRarity = "common" | "rare" | "legendary";

export interface MaterialDef {
  id: string;
  /** Front name (pt-BR), named world tier. */
  name: string;
  family:
    | MaterialFamily
    | "corrupted"
    | "elementalCore"
    | "essence"
    | "crystal"
    | "vigor"
    | "scroll"
    | "relic"
    | "evolution";
  people?: import("../types/Types").People;
  rarity: MaterialRarity | "corrupted";
  /** What it is for, shown in the inventory. */
  purpose: string;
  element?: NexianElement;
}

const FORGE_PURPOSE = {
  metal: "Forja: melhorar e criar armas e escudos",
  fiber: "Forja: melhorar e criar armaduras",
  leather: "Forja: melhorar e criar armaduras",
} as const;

export const MATERIALS: MaterialDef[] = [
  { id: "metal-common", name: "Metal Básico", family: "metal", rarity: "common", purpose: FORGE_PURPOSE.metal },
  { id: "metal-rare", name: "Aço de Drakhar", family: "metal", rarity: "rare", purpose: FORGE_PURPOSE.metal },
  { id: "metal-legendary", name: "Metal de Escama Antiga", family: "metal", rarity: "legendary", purpose: FORGE_PURPOSE.metal },
  { id: "fiber-common", name: "Fibra Comum", family: "fiber", rarity: "common", purpose: FORGE_PURPOSE.fiber },
  { id: "fiber-rare", name: "Fibra da Árvore Antiga", family: "fiber", rarity: "rare", purpose: FORGE_PURPOSE.fiber },
  { id: "fiber-legendary", name: "Fibra de Seda de Kheprid", family: "fiber", rarity: "legendary", purpose: FORGE_PURPOSE.fiber },
  { id: "leather-common", name: "Couro Curtido", family: "leather", rarity: "common", purpose: FORGE_PURPOSE.leather },
  { id: "leather-rare", name: "Couro de Ferani", family: "leather", rarity: "rare", purpose: FORGE_PURPOSE.leather },
  { id: "leather-legendary", name: "Couro de Drakony Ancião", family: "leather", rarity: "legendary", purpose: FORGE_PURPOSE.leather },
  {
    id: "corrupted-fragment",
    name: "Fragmento Biológico",
    family: "corrupted",
    rarity: "corrupted",
    purpose: "Forja: card biológico de raça ou híbrido, junto do material normal",
  },
  {
    id: "elemental-core",
    name: "Núcleo Elementar",
    family: "elementalCore",
    rarity: "corrupted",
    purpose: "Forja: card biológico de elemento ou híbrido, junto do material normal",
  },
  {
    id: "elemental-essence",
    name: "Essência Elemental",
    family: "essence",
    rarity: "rare",
    purpose: "Sobe o grau de uma habilidade do nexian",
  },
  {
    id: "relic-fragment",
    name: "Fragmento de Relíquia",
    family: "relic",
    rarity: "rare",
    purpose: "Melhora o grau de uma relíquia, junto de moedas",
  },
  {
    id: "drakony-scale",
    name: "Escama de Drakony",
    family: "evolution",
    people: "drakony",
    rarity: "common",
    purpose: "Evolução permanente do Ignis: estágio 1 para 2",
  },
  {
    id: "drakony-essence",
    name: "Essência de Drakony",
    family: "evolution",
    people: "drakony",
    rarity: "rare",
    purpose: "Evolução permanente do Ignis: estágio 2 para 3",
  },
  {
    id: "drakony-heart",
    name: "Coração de Drakony",
    family: "evolution",
    people: "drakony",
    rarity: "legendary",
    purpose: "Evolução permanente do Ignis: estágio 3 para 4",
  },
  {
    id: "vigor-crystal",
    name: "Cristal de Vigor",
    family: "vigor",
    rarity: "common",
    purpose: "Treina os atributos do nexian",
  },
];

export const CRYSTAL_ELEMENTS: NexianElement[] = [
  "fire", "water", "earth", "wind", "ice",
  "lightning", "forest", "light", "darkness",
];

export const CRYSTAL_LABELS: Record<NexianElement, string> = {
  fire: "Fogo", water: "Água", earth: "Terra", wind: "Vento",
  ice: "Gelo", lightning: "Raio", forest: "Floresta", light: "Luz",
  darkness: "Trevas",
};

for (const element of CRYSTAL_ELEMENTS) {
  MATERIALS.push({
    id: `crystal-${element}`,
    name: `Cristal Elemental de ${CRYSTAL_LABELS[element]}`,
    family: "crystal",
    rarity: "rare",
    purpose: `Troca uma habilidade do nexian por outra de ${CRYSTAL_LABELS[element]}`,
    element,
  });
}

// Pergaminhos de Forja (Fase 6, Humberto 26/12): the scroll IS
// the recipe, set before the forge -- piece type + rarity set on
// it, never chosen below. Inside the recipe the player only
// picks what the type leaves open (weapon physical/elemental/
// hybrid, two-handed weapon the same, armor subclass, shield
// nothing). The biological scroll has no rarity and carries no
// people/element (26/12 night simplification): only piece type +
// category recipe -- fragment recipe (player chooses the
// people), core recipe (player chooses the element) or hybrid
// (both materials, chooses both, story-rare).
const SCROLL_TYPES = [
  ["weapon", "Arma", "físico, elemental ou híbrida"],
  ["two-handed-weapon", "Arma de Duas Mãos", "físico, elemental ou híbrida"],
  ["shield", "Escudo", "resistência"],
  ["armor", "Armadura", "subclasse à escolha"],
] as const;
const SCROLL_RARITY_LABEL = {
  common: ["Comum", "Comum", "Comum", "Comum"],
  rare: ["Rara", "Rara", "Raro", "Rara"],
  legendary: ["Lendária", "Lendária", "Lendário", "Lendária"],
} as const;
for (const rarity of ["common", "rare", "legendary"] as const) {
  SCROLL_TYPES.forEach(([type, label, choice], i) => {
    MATERIALS.push({
      id: `scroll-${type}-${rarity}`,
      name: `Pergaminho de ${label} ${SCROLL_RARITY_LABEL[rarity][i]}`,
      family: "scroll",
      rarity,
      purpose: `Forja: receita de ${label.toLowerCase()} ${SCROLL_RARITY_LABEL[rarity][i].toLowerCase()} — ${choice}`,
    });
  });
}
const SCROLL_BIOLOGICAL_KINDS = [
  ["people", "Raça", "escolha a raça na forja — habilidade do povo sem elemento, material normal + Fragmento Biológico"],
  ["element", "Elemento", "escolha o elemento na forja — habilidade do elemento, material normal + Núcleo Elementar"],
  ["hybrid", "Híbrida", "escolha raça e elemento na forja — uma habilidade com os dois efeitos, material normal + Fragmento Biológico + Núcleo Elementar"],
] as const;
for (const [type, label] of SCROLL_TYPES) {
  for (const [kind, kindLabel, choice] of SCROLL_BIOLOGICAL_KINDS) {
    MATERIALS.push({
      id: `scroll-biological-${type}-${kind}`,
      name: `Pergaminho Biológico de ${label} · ${kindLabel}`,
      family: "scroll",
      rarity: "corrupted",
      purpose: `Forja: cria ${label.toLowerCase()} biológica — ${choice}, paga HP ao equipar e ao usar`,
    });
  }
}

export const materialById = (id: string): MaterialDef | undefined =>
  MATERIALS.find((m) => m.id === id);

export const forgeMaterialId = (
  family: MaterialFamily,
  rarity: MaterialRarity
): string => `${family}-${rarity}`;

/** Human artifact (Fase 6.5): type prepared, nothing drops yet. */
export type ArtifactFamily =
  | "accuracy" | "critical" | "resistance" | "mana"
  | "synergy" | "forge" | "elementalAffinity";

export interface HumanArtifact {
  id: string;
  name: string;
  family: ArtifactFamily;
  rarity: Exclude<CardRarity, "corrupted">;
}

export interface EconomyState {
  coins: number;
  jewels: number;
  energy: number;
  /** Epoch ms of the last energy accounting (regen anchor). */
  energyUpdatedAt: number;
  /** Material id -> quantity owned. */
  materials: Record<string, number>;
  /**
   * Material ids the player has already discovered. Inventory hides
   * never-seen items from a novice; a known item at zero stays
   * visible, dimmed, as a goal (Humberto, 24/12).
   */
  seenMaterialIds: string[];
  artifacts: HumanArtifact[];
}

/** Every economy number in one place, for his approval. */
export const ECONOMY = {
  energyMax: 30,
  /** 1 energy every 10 minutes. */
  energyRegenMs: 10 * 60 * 1000,
  // Coins per victory live on each TrainingDifficulty (coins field).
  /** Forge-material drop chance % (same ladder as before Fase 4). */
  materialChance: { easy: 33, normal: 65, hard: 85, elite: 94 },
  materialQuantity: { easy: 1, normal: 1, hard: 1, elite: 2 },
  /** Rarity split % when a forge material drops. */
  materialRaritySplit: {
    easy: { common: 95, rare: 5, legendary: 0 },
    normal: { common: 75, rare: 23, legendary: 2 },
    hard: { common: 50, rare: 42, legendary: 8 },
    elite: { common: 30, rare: 50, legendary: 20 },
  } as Record<TrainingDifficultyId, Record<MaterialRarity, number>>,
  essenceChance: { easy: 10, normal: 18, hard: 28, elite: 40 },
  /** Vigor crystal: training fuel, spent a lot -- drops often. */
  vigorChance: { easy: 40, normal: 60, hard: 75, elite: 90 },
  vigorQuantity: { easy: 1, normal: 2, hard: 3, elite: 5 },
  crystalChance: { easy: 2, normal: 5, hard: 9, elite: 16 },
  /** One special biological material roll: fragment OR core. */
  biologicalMaterialChance: { easy: 0, normal: 0.5, hard: 2, elite: 6 },
  /** Pergaminho de Forja: provisional training source until the
   *  story phases define the real drops (Humberto, 26/12). */
  scrollChance: { easy: 5, normal: 8, hard: 12, elite: 18 },
  /** Dismantling a duplicate: units of its family material. */
  dismantleYield: { common: 2, rare: 2, legendary: 1, corrupted: 1 } as Record<
    CardRarity,
    number
  >,
  /** Retroactive coins for wins earned before Fase 4. */
  migrationCoinsPerWin: 10,
} as const;

/**
 * Development balances (Humberto, 25/12): generous overlay shown
 * and spent while the DEV key is on. It never writes into the
 * real save — turning the key off restores the real balances
 * exactly as they were.
 */
export const DEV_ECONOMY = {
  coins: 99999,
  jewels: 999,
  energy: ECONOMY.energyMax,
  materialQuantity: 999,
} as const;

/** Real economy with the DEV overlay on top (display/spending). */
export function devEconomyOverlay(state: EconomyState): EconomyState {
  const materials: Record<string, number> = {};
  for (const material of MATERIALS) {
    materials[material.id] = Math.max(
      state.materials[material.id] ?? 0,
      DEV_ECONOMY.materialQuantity
    );
  }
  return {
    ...state,
    coins: Math.max(state.coins, DEV_ECONOMY.coins),
    jewels: Math.max(state.jewels, DEV_ECONOMY.jewels),
    energy: DEV_ECONOMY.energy,
    materials,
    seenMaterialIds: MATERIALS.map((m) => m.id),
    artifacts: state.artifacts.map((a) => ({ ...a })),
  };
}

export function emptyEconomy(now = Date.now()): EconomyState {
  return {
    coins: 0,
    jewels: 0,
    energy: ECONOMY.energyMax,
    energyUpdatedAt: now,
    materials: {},
    seenMaterialIds: [],
    artifacts: [],
  };
}

const nonNegInt = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : 0;

/** Energy after time-based regen, capped; anchor advances by whole units. */
export function regenEnergy(state: EconomyState, now = Date.now()): EconomyState {
  if (state.energy >= ECONOMY.energyMax) {
    return { ...state, energy: ECONOMY.energyMax, energyUpdatedAt: now };
  }
  const elapsed = Math.max(0, now - state.energyUpdatedAt);
  const gained = Math.floor(elapsed / ECONOMY.energyRegenMs);
  if (gained <= 0) return state;
  const energy = Math.min(ECONOMY.energyMax, state.energy + gained);
  return {
    ...state,
    energy,
    energyUpdatedAt:
      energy >= ECONOMY.energyMax
        ? now
        : state.energyUpdatedAt + gained * ECONOMY.energyRegenMs,
  };
}

/** Legacy generic bag items -> named materials (nothing is lost). */
const LEGACY_ITEM_MAP: Record<string, string> = {
  material: "metal-common",
  "Escama de Drakony": "drakony-scale",
  "Essência de Drakony": "drakony-essence",
  "Coração de Drakony": "drakony-heart",
  "Raiz Selvagem": "fiber-common",
  "Essência Silvestre": "elemental-essence",
  "Pó de Etheren": "elemental-essence",
  "Orbe Luminosa": "crystal-light",
  "Fragmento de Coral": "leather-common",
  "Essência de Pérola": "elemental-essence",
  "Fragmento Sombrio": "crystal-darkness",
  "Essência do Vazio": "elemental-essence",
  "Fragmento de Quitina": "leather-rare",
  "Glândula de Veneno": "elemental-essence",
};

/**
 * Sanitizes untrusted save data into a valid economy. A pre-Fase-4
 * save has no economy: the old generic bag migrates into named
 * materials and past wins pay retroactive coins.
 */

/**
 * Old scroll ids convert to the current recipe item, quantity
 * preserved: generic rarity scroll -> weapon recipe; biological
 * scrolls that carried people/element -> simplified type +
 * category recipe (26/12 night).
 */
function convertScrollId(id: string): string {
  const legacyRarity = /^scroll-(common|rare|legendary)$/.exec(id);
  if (legacyRarity) return `scroll-weapon-${legacyRarity[1]}`;
  const specific =
    /^scroll-biological-(weapon|two-handed-weapon|shield|armor)-(people|element|hybrid)(?:-[a-z]+(?:-[a-z]+)?)?$/.exec(id);
  if (specific) return `scroll-biological-${specific[1]}-${specific[2]}`;
  const legacyBio = /^scroll-biological-([a-z]+)-[a-z]+$/.exec(id);
  if (legacyBio) return `scroll-biological-weapon-people`;
  return id;
}

export function normalizeEconomy(
  raw: unknown,
  legacyBag: unknown,
  battleWins = 0,
  now = Date.now()
): EconomyState {
  const data = (raw ?? {}) as Record<string, unknown>;
  const hasEconomy = raw != null && typeof raw === "object";
  const materials: Record<string, number> = {};
  if (data.materials && typeof data.materials === "object") {
    for (const [id, qty] of Object.entries(
      data.materials as Record<string, unknown>
    )) {
      const quantity = nonNegInt(qty);
      if (quantity <= 0) continue;
      // Old scroll ids convert to the current recipe item;
      // quantity preserved -- nothing owned disappears.
      const converted = convertScrollId(id);
      if (materialById(converted))
        materials[converted] = (materials[converted] ?? 0) + quantity;
    }
  }
  if (!hasEconomy && Array.isArray(legacyBag)) {
    for (const item of legacyBag as { name?: unknown; quantity?: unknown }[]) {
      const quantity = nonNegInt(item?.quantity);
      if (quantity <= 0 || typeof item?.name !== "string") continue;
      const id = LEGACY_ITEM_MAP[item.name] ?? "metal-common";
      materials[id] = (materials[id] ?? 0) + quantity;
    }
  }
  const seen = new Set<string>();
  if (Array.isArray(data.seenMaterialIds)) {
    for (const id of data.seenMaterialIds) {
      if (typeof id !== "string") continue;
      const converted = convertScrollId(id);
      if (materialById(converted)) seen.add(converted);
    }
  }
  // Migration: whatever the player owns today already counts as
  // seen, including materials converted from the legacy bag.
  for (const id of Object.keys(materials)) seen.add(id);
  const seenMaterialIds = MATERIALS.filter((m) => seen.has(m.id)).map(
    (m) => m.id
  );
  const artifacts = Array.isArray(data.artifacts)
    ? (data.artifacts as HumanArtifact[]).filter(
        (a) => a && typeof a.id === "string" && typeof a.name === "string"
      )
    : [];
  return regenEnergy(
    {
      coins: hasEconomy
        ? nonNegInt(data.coins)
        : nonNegInt(battleWins) * ECONOMY.migrationCoinsPerWin,
      jewels: nonNegInt(data.jewels),
      energy: hasEconomy
        ? Math.min(ECONOMY.energyMax, nonNegInt(data.energy))
        : ECONOMY.energyMax,
      energyUpdatedAt:
        typeof data.energyUpdatedAt === "number" &&
        Number.isFinite(data.energyUpdatedAt)
          ? data.energyUpdatedAt
          : now,
      materials,
      seenMaterialIds,
      artifacts,
    },
    now
  );
}

export interface EconomyReward {
  coins: number;
  /** Material id -> quantity gained. */
  materials: Record<string, number>;
}

const rollPercent = (chance: number, rng: () => number): boolean =>
  rng() * 100 < chance;

function rollRarity(
  split: Record<MaterialRarity, number>,
  rng: () => number
): MaterialRarity {
  const roll = rng() * 100;
  if (roll < split.common) return "common";
  if (roll < split.common + split.rare) return "rare";
  return "legendary";
}

/**
 * Victory economy reward by training difficulty: coins always,
 * forge material on the approved ladder (Fácil common, Elite where
 * legendary/fragment live), essence/crystal at smaller chances.
 * Crystal element comes from the opponent's elements.
 */
export function rollVictoryEconomy(
  difficulty: TrainingDifficultyId,
  opponentElements: NexianElement[] = [],
  rng: () => number = Math.random
): EconomyReward {
  const materials: Record<string, number> = {};
  const add = (id: string, qty: number) => {
    materials[id] = (materials[id] ?? 0) + qty;
  };
  const baseCoins = trainingDifficultyById(difficulty).coins;
  const coins = Math.max(1, Math.round(baseCoins * (0.8 + rng() * 0.4)));

  if (rollPercent(ECONOMY.materialChance[difficulty], rng)) {
    const families: MaterialFamily[] = ["metal", "fiber", "leather"];
    const family = families[Math.floor(rng() * families.length)];
    const rarity = rollRarity(ECONOMY.materialRaritySplit[difficulty], rng);
    add(forgeMaterialId(family, rarity), ECONOMY.materialQuantity[difficulty]);
  }
  if (rollPercent(ECONOMY.essenceChance[difficulty], rng)) {
    add("elemental-essence", 1);
  }
  if (rollPercent(ECONOMY.vigorChance[difficulty], rng)) {
    add("vigor-crystal", ECONOMY.vigorQuantity[difficulty]);
  }
  if (rollPercent(ECONOMY.crystalChance[difficulty], rng)) {
    const pool =
      opponentElements.length > 0 ? opponentElements : CRYSTAL_ELEMENTS;
    add(`crystal-${pool[Math.floor(rng() * pool.length)]}`, 1);
  }
  if (rollPercent(ECONOMY.biologicalMaterialChance[difficulty], rng)) {
    // Fragment (people) or elemental core (element), one roll --
    // hybrid creation spends both, so both need a source.
    add(rng() < 0.5 ? "corrupted-fragment" : "elemental-core", 1);
  }
  if (rollPercent(ECONOMY.scrollChance[difficulty], rng)) {
    // The recipe is set on the scroll: piece type rolls, rarity
    // follows the difficulty ladder; biological only on Elite,
    // category recipe only -- people/element are chosen in the
    // forge (provisional source until story phases define the
    // real drops). Two-handed
    // recipes are the scarce type (120% of two weapons).
    const typeRoll = rng() * 100;
    const type =
      typeRoll < 30
        ? "weapon"
        : typeRoll < 40
          ? "two-handed-weapon"
          : typeRoll < 65
            ? "shield"
            : "armor";
    const roll = rng() * 100;
    if (difficulty === "easy") add(`scroll-${type}-common`, 1);
    else if (difficulty === "normal")
      add(`scroll-${type}-${roll < 70 ? "common" : "rare"}`, 1);
    else if (difficulty === "hard")
      add(
        `scroll-${type}-${roll < 55 ? "rare" : roll < 90 ? "common" : "legendary"}`,
        1
      );
    else if (roll < 15) {
      // Hybrid recipe is story-rare: 10% of the already rare
      // biological Elite scroll; otherwise fragment (people) or
      // core (element) recipe, identity chosen in the forge.
      if (rng() < 0.1) add(`scroll-biological-${type}-hybrid`, 1);
      else if (rng() < 0.5) add(`scroll-biological-${type}-people`, 1);
      else add(`scroll-biological-${type}-element`, 1);
    } else add(`scroll-${type}-${roll < 55 ? "rare" : "legendary"}`, 1);
  }
  return { coins, materials };
}

export function applyEconomyReward(
  state: EconomyState,
  reward: EconomyReward
): EconomyState {
  const materials = { ...state.materials };
  const seen = new Set(state.seenMaterialIds ?? []);
  for (const [id, qty] of Object.entries(reward.materials)) {
    materials[id] = (materials[id] ?? 0) + qty;
    // Gaining an item discovers it, even if it is spent to zero later.
    if (qty > 0 && materialById(id)) seen.add(id);
  }
  const seenMaterialIds = MATERIALS.filter((m) => seen.has(m.id)).map(
    (m) => m.id
  );
  return {
    ...state,
    coins: state.coins + reward.coins,
    materials,
    seenMaterialIds,
  };
}

/** Which forge family a card dismantles into. */
export function dismantleFamily(card: NexianCard): MaterialFamily | "corrupted" {
  if (isCorruptedCard(card)) return "corrupted";
  if (card.cardType === "weapon" || card.cardType === "shield") return "metal";
  // Armor: chestplate/greaves are leather work, helmet/gauntlets fiber.
  return card.armorSubclass === "chestplate" || card.armorSubclass === "greaves"
    ? "leather"
    : "fiber";
}

export interface DismantleYield {
  /** First material (kept for simple callers/messages). */
  materialId: string;
  quantity: number;
  /** Every material gained (hybrid yields fragment + core). */
  materials: { materialId: string; quantity: number }[];
}

/**
 * Materials a dismantled duplicate yields (family + its rarity).
 * Biological follows its category (26/12 night): people returns
 * Fragmento Biológico, element Núcleo Elementar, hybrid both.
 */
export function dismantleYield(card: NexianCard): DismantleYield {
  const family = dismantleFamily(card);
  const quantity = ECONOMY.dismantleYield[card.rarity];
  if (family === "corrupted") {
    const kind =
      card.biological?.kind ??
      card.modifiers?.biologicalSkill?.kind ??
      "people";
    const materials =
      kind === "hybrid"
        ? [
            { materialId: "corrupted-fragment", quantity },
            { materialId: "elemental-core", quantity },
          ]
        : [
            {
              materialId:
                kind === "element" ? "elemental-core" : "corrupted-fragment",
              quantity,
            },
          ];
    return { materialId: materials[0].materialId, quantity, materials };
  }
  const rarity: MaterialRarity =
    card.rarity === "legendary" ? "legendary" : card.rarity === "rare" ? "rare" : "common";
  const materialId = forgeMaterialId(family, rarity);
  return {
    materialId,
    quantity,
    materials: [{ materialId, quantity }],
  };
}

export const totalMaterials = (state: EconomyState): number =>
  Object.values(state.materials).reduce((sum, qty) => sum + qty, 0);
