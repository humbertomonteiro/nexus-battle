import type { NexianElement } from "../types/Types";
import type { HumanArtifact } from "./Economy";

/**
 * Human relics (Fase 5.6, Humberto 25/12): the alchemist's build.
 * Three slots, one of each type -- Manopla (synergy + mana),
 * Martelo (forge / card effects) and Orbe (speed % + skill buff).
 * Each type has three variations so the same slot supports
 * different builds. Rarities: common -> rare -> legendary ->
 * Legado, percentages starting minimal and growing; speed is the
 * hardest to build, so its numbers are the smallest.
 *
 * Relics drop ONLY in the story, in specific phases of each area
 * (his decision) -- nothing in training drops them. Until the
 * story exists, the DEV key unlocks copies for testing without
 * contaminating the real collection.
 *
 * Synergy numbers were cut after simulation: mana bonus outside
 * the mana variation made evolution near-guaranteed both sides,
 * so only the mana variation carries mana.
 *
 * Improvement is sacrifice: 3 relics of the same type and rarity
 * are sacrificed to raise the main one step. Chances (Humberto,
 * 27/12 night): common -> rare 85%, rare -> legendary 50%,
 * legendary -> Legado 30% -- or guaranteed spending jewels.
 * On failure the main is kept and the sacrifices are lost.
 * Every number lives in RELICS / the catalog below.
 */

export type RelicType = "gauntlet" | "hammer" | "orb";
export type RelicRarity = "common" | "rare" | "legendary" | "legacy";

export const RELIC_TYPES: RelicType[] = ["gauntlet", "hammer", "orb"];
export const RELIC_RARITIES: RelicRarity[] = [
  "common",
  "rare",
  "legendary",
  "legacy",
];

export const RELIC_TYPE_LABELS: Record<RelicType, string> = {
  gauntlet: "Manopla",
  hammer: "Martelo",
  orb: "Orbe",
};

export const RELIC_RARITY_LABELS: Record<RelicRarity, string> = {
  common: "COMUM",
  rare: "RARA",
  legendary: "LENDÁRIA",
  legacy: "LEGADO",
};

export interface RelicBonus {
  /** +% synergy gained in battle (gauntlet). */
  synergyGainPercent: number;
  /** Extra starting mana in round 1 (gauntlet). */
  manaBonus: number;
  /** +% effect of materialized weapon cards (hammer). */
  weaponCardPercent: number;
  /** +% effect of materialized armor/shield cards (hammer). */
  armorCardPercent: number;
  /** +% effect of every materialized card (hammer, duration variant). */
  allCardPercent: number;
  /** Extra duration rounds on materialized cards (hammer). */
  cardDurationBonus: number;
  /** +% speed (orb) -- hardest stat, smallest numbers. */
  speedPercent: number;
  /** +% nexian skill damage/healing (orb). */
  skillPercent: number;
  /** +% skill damage/healing of the partner's primary element (orb). */
  affinityPercent: number;
}

export const EMPTY_RELIC_BONUS: RelicBonus = {
  synergyGainPercent: 0,
  manaBonus: 0,
  weaponCardPercent: 0,
  armorCardPercent: 0,
  allCardPercent: 0,
  cardDurationBonus: 0,
  speedPercent: 0,
  skillPercent: 0,
  affinityPercent: 0,
};

/** Caps so relic stacking never breaks the ceilings already set. */
export const RELICS = {
  synergyGainCap: 30,
  manaBonusCap: 1,
  cardEffectCap: 30,
  speedCap: 15,
  skillCap: 25,
  /** Sacrifices needed to raise the main relic one step. */
  sacrificeCount: 3,
  /** Success chance % per step (from rarity). */
  sacrificeChance: { common: 85, rare: 50, legendary: 30 } as Record<
    Exclude<RelicRarity, "legacy">,
    number
  >,
  /** Jewels spent to guarantee the legendary -> Legado step. */
  legacyJewelCost: 3,
  /** Legendary -> Legado without jewels: the risky try (27/12). */
  legacyChanceWithoutJewels: 30,
} as const;

export interface RelicDef {
  id: string;
  type: RelicType;
  /** Front name (pt-BR). */
  name: string;
  /** Variation label (pt-BR), the build choice inside the slot. */
  variant: string;
  bonuses: Record<RelicRarity, Partial<RelicBonus>>;
}

const byRarity = (
  common: Partial<RelicBonus>,
  rare: Partial<RelicBonus>,
  legendary: Partial<RelicBonus>,
  legacy: Partial<RelicBonus>
): Record<RelicRarity, Partial<RelicBonus>> => ({
  common,
  rare,
  legendary,
  legacy,
});

export const RELIC_CATALOG: RelicDef[] = [
  // --- Manopla: synergy in battle + mana -------------------------
  {
    id: "gauntlet-synergy",
    type: "gauntlet",
    name: "Manopla da Sinergia",
    variant: "Sinergia",
    bonuses: byRarity(
      { synergyGainPercent: 4 },
      { synergyGainPercent: 8 },
      { synergyGainPercent: 12 },
      { synergyGainPercent: 18 }
    ),
  },
  {
    id: "gauntlet-mana",
    type: "gauntlet",
    name: "Manopla do Fluxo",
    variant: "Mana",
    bonuses: byRarity(
      { synergyGainPercent: 2, manaBonus: 1 },
      { synergyGainPercent: 5, manaBonus: 1 },
      { synergyGainPercent: 8, manaBonus: 1 },
      { synergyGainPercent: 11, manaBonus: 1 }
    ),
  },
  {
    id: "gauntlet-bond",
    type: "gauntlet",
    name: "Manopla do Vínculo",
    variant: "Equilibrada",
    bonuses: byRarity(
      { synergyGainPercent: 3 },
      { synergyGainPercent: 6 },
      { synergyGainPercent: 9 },
      { synergyGainPercent: 14 }
    ),
  },
  // --- Martelo: forge / card effects -----------------------------
  {
    id: "hammer-weapon",
    type: "hammer",
    name: "Martelo de Guerra",
    variant: "Armas",
    bonuses: byRarity(
      { weaponCardPercent: 5 },
      { weaponCardPercent: 10 },
      { weaponCardPercent: 16 },
      { weaponCardPercent: 24 }
    ),
  },
  {
    id: "hammer-armor",
    type: "hammer",
    name: "Martelo da Muralha",
    variant: "Armaduras",
    bonuses: byRarity(
      { armorCardPercent: 5 },
      { armorCardPercent: 10 },
      { armorCardPercent: 16 },
      { armorCardPercent: 24 }
    ),
  },
  {
    id: "hammer-duration",
    type: "hammer",
    name: "Martelo Duradouro",
    variant: "Duração",
    bonuses: byRarity(
      { allCardPercent: 2 },
      { allCardPercent: 4, cardDurationBonus: 1 },
      { allCardPercent: 6, cardDurationBonus: 1 },
      { allCardPercent: 8, cardDurationBonus: 2 }
    ),
  },
  // --- Orbe: speed % + skill buff --------------------------------
  {
    id: "orb-speed",
    type: "orb",
    name: "Orbe Veloz",
    variant: "Velocidade",
    bonuses: byRarity(
      { speedPercent: 3, skillPercent: 2 },
      { speedPercent: 6, skillPercent: 4 },
      { speedPercent: 9, skillPercent: 6 },
      { speedPercent: 13, skillPercent: 9 }
    ),
  },
  {
    id: "orb-skill",
    type: "orb",
    name: "Orbe de Técnica",
    variant: "Habilidades",
    bonuses: byRarity(
      { speedPercent: 1, skillPercent: 5 },
      { speedPercent: 2, skillPercent: 9 },
      { speedPercent: 3, skillPercent: 14 },
      { speedPercent: 5, skillPercent: 20 }
    ),
  },
  {
    id: "orb-affinity",
    type: "orb",
    name: "Orbe de Afinidade",
    variant: "Afinidade elemental",
    bonuses: byRarity(
      { speedPercent: 2, affinityPercent: 6 },
      { speedPercent: 4, affinityPercent: 11 },
      { speedPercent: 6, affinityPercent: 17 },
      { speedPercent: 8, affinityPercent: 24 }
    ),
  },
];

export const relicDefById = (id: string): RelicDef | undefined =>
  RELIC_CATALOG.find((def) => def.id === id);

export interface OwnedRelic {
  uid: string;
  defId: string;
  rarity: RelicRarity;
  /** DEV-key copy: never part of the real collection. */
  devOnly?: boolean;
}

export interface RelicState {
  /** Real collection (story drops, later). */
  owned: OwnedRelic[];
  /** Equipped uid per type (one of each); may point at a DEV copy. */
  equipped: Record<RelicType, string | null>;
  /** Results of sacrifices made among DEV copies (test only). */
  devOwned: OwnedRelic[];
  /** Generated DEV copies already consumed by a DEV sacrifice. */
  consumedDevUids: string[];
}

export function emptyRelicState(): RelicState {
  return {
    owned: [],
    equipped: { gauntlet: null, hammer: null, orb: null },
    devOwned: [],
    consumedDevUids: [],
  };
}

const isRelicRarity = (value: unknown): value is RelicRarity =>
  value === "common" ||
  value === "rare" ||
  value === "legendary" ||
  value === "legacy";

function normalizeOwned(raw: unknown, devOnly: boolean): OwnedRelic[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const owned: OwnedRelic[] = [];
  for (const entry of raw as Partial<OwnedRelic>[]) {
    if (!entry || typeof entry.uid !== "string" || seen.has(entry.uid)) continue;
    if (typeof entry.defId !== "string" || !relicDefById(entry.defId)) continue;
    if (!isRelicRarity(entry.rarity)) continue;
    seen.add(entry.uid);
    owned.push({
      uid: entry.uid,
      defId: entry.defId,
      rarity: entry.rarity,
      ...(devOnly || entry.devOnly ? { devOnly: true } : {}),
    });
  }
  return owned;
}

/** Old prepared artifact families -> closest living relic variation. */
const LEGACY_ARTIFACT_DEF: Record<string, string> = {
  accuracy: "orb-skill",
  critical: "orb-skill",
  resistance: "hammer-armor",
  mana: "gauntlet-mana",
  synergy: "gauntlet-synergy",
  forge: "hammer-weapon",
  elementalAffinity: "orb-affinity",
};

/**
 * Sanitizes untrusted save data. A pre-5.6 save has no relics:
 * the prepared artifacts list (nothing ever dropped, but if a
 * save somehow carries one) converts into owned relics so
 * nothing is lost. Equipped uids that no longer exist clear.
 */
export function normalizeRelics(
  raw: unknown,
  legacyArtifacts: HumanArtifact[] = []
): RelicState {
  const data = (raw ?? {}) as Partial<RelicState>;
  const hasState = raw != null && typeof raw === "object";
  let owned = normalizeOwned(data.owned, false).filter((r) => !r.devOnly);
  if (!hasState && legacyArtifacts.length > 0) {
    owned = legacyArtifacts.map((artifact, index) => ({
      uid: `legacy-${artifact.id || index}`,
      defId: LEGACY_ARTIFACT_DEF[artifact.family] ?? "gauntlet-bond",
      rarity: isRelicRarity(artifact.rarity) ? artifact.rarity : "common",
    }));
  }
  const devOwned = normalizeOwned(data.devOwned, true);
  const consumedDevUids = Array.isArray(data.consumedDevUids)
    ? data.consumedDevUids.filter(
        (uid): uid is string => typeof uid === "string"
      )
    : [];
  const known = new Set([
    ...owned.map((r) => r.uid),
    ...devOwned.map((r) => r.uid),
    ...devRelicCopies().map((r) => r.uid),
  ]);
  const equipped = emptyRelicState().equipped;
  for (const type of RELIC_TYPES) {
    const uid = data.equipped?.[type];
    equipped[type] = typeof uid === "string" && known.has(uid) ? uid : null;
  }
  return { owned, equipped, devOwned, consumedDevUids };
}

/**
 * DEV copies (testing while relics drop only in the story):
 * enough of each variation/rarity to equip and to sacrifice.
 * Generated, never saved; consumed ones stay consumed.
 */
export function devRelicCopies(): OwnedRelic[] {
  const copies: OwnedRelic[] = [];
  const perRarity: Record<RelicRarity, number> = {
    common: 4,
    rare: 4,
    legendary: 4,
    legacy: 1,
  };
  for (const def of RELIC_CATALOG) {
    for (const rarity of RELIC_RARITIES) {
      for (let i = 1; i <= perRarity[rarity]; i++) {
        copies.push({
          uid: `dev-${def.id}-${rarity}-${i}`,
          defId: def.id,
          rarity,
          devOnly: true,
        });
      }
    }
  }
  return copies;
}

/** Collection usable right now: real, plus DEV copies when the key is on. */
export function effectiveRelics(
  state: RelicState,
  devEnabled: boolean
): OwnedRelic[] {
  if (!devEnabled) return [...state.owned];
  const consumed = new Set(state.consumedDevUids);
  return [
    ...state.owned,
    ...state.devOwned,
    ...devRelicCopies().filter((copy) => !consumed.has(copy.uid)),
  ];
}

export function relicBonus(def: RelicDef, rarity: RelicRarity): RelicBonus {
  return { ...EMPTY_RELIC_BONUS, ...def.bonuses[rarity] };
}

/** Front effect text (pt-BR), brief: only what the relic does. */
export function relicEffectText(def: RelicDef, rarity: RelicRarity): string {
  const bonus = relicBonus(def, rarity);
  const parts: string[] = [];
  if (bonus.synergyGainPercent)
    parts.push(`+${bonus.synergyGainPercent}% de sinergia em batalha`);
  if (bonus.manaBonus) parts.push(`+${bonus.manaBonus} de mana inicial`);
  if (bonus.weaponCardPercent)
    parts.push(`+${bonus.weaponCardPercent}% no efeito de armas`);
  if (bonus.armorCardPercent)
    parts.push(`+${bonus.armorCardPercent}% no efeito de armaduras e escudos`);
  if (bonus.allCardPercent)
    parts.push(`+${bonus.allCardPercent}% no efeito dos cards`);
  if (bonus.cardDurationBonus)
    parts.push(
      `+${bonus.cardDurationBonus} de duração nos cards`
    );
  if (bonus.speedPercent) parts.push(`+${bonus.speedPercent}% de velocidade`);
  if (bonus.skillPercent)
    parts.push(`+${bonus.skillPercent}% nas habilidades do nexian`);
  if (bonus.affinityPercent)
    parts.push(
      `+${bonus.affinityPercent}% nas habilidades do elemento principal`
    );
  return parts.join(" · ");
}

export interface RelicBonuses extends RelicBonus {
  /** Element the affinity bonus applies to (partner's primary). */
  affinityElement?: NexianElement;
}

/** Total bonuses of the equipped relics, capped. */
export function equippedRelicBonuses(
  state: RelicState,
  devEnabled: boolean,
  partnerElement?: NexianElement
): RelicBonuses {
  const usable = new Map(
    effectiveRelics(state, devEnabled).map((relic) => [relic.uid, relic])
  );
  const total: RelicBonuses = { ...EMPTY_RELIC_BONUS, affinityElement: partnerElement };
  for (const type of RELIC_TYPES) {
    const uid = state.equipped[type];
    const relic = uid ? usable.get(uid) : undefined;
    if (!relic) continue;
    const def = relicDefById(relic.defId);
    if (!def || def.type !== type) continue;
    const bonus = relicBonus(def, relic.rarity);
    for (const key of Object.keys(EMPTY_RELIC_BONUS) as (keyof RelicBonus)[]) {
      total[key] += bonus[key];
    }
  }
  total.synergyGainPercent = Math.min(
    RELICS.synergyGainCap,
    total.synergyGainPercent
  );
  total.manaBonus = Math.min(RELICS.manaBonusCap, total.manaBonus);
  total.weaponCardPercent = Math.min(
    RELICS.cardEffectCap,
    total.weaponCardPercent
  );
  total.armorCardPercent = Math.min(
    RELICS.cardEffectCap,
    total.armorCardPercent
  );
  total.allCardPercent = Math.min(RELICS.cardEffectCap, total.allCardPercent);
  total.speedPercent = Math.min(RELICS.speedCap, total.speedPercent);
  total.skillPercent = Math.min(RELICS.skillCap, total.skillPercent);
  total.affinityPercent = Math.min(RELICS.skillCap, total.affinityPercent);
  return total;
}

export const nextRelicRarity = (
  rarity: RelicRarity
): RelicRarity | null =>
  rarity === "common"
    ? "rare"
    : rarity === "rare"
      ? "legendary"
      : rarity === "legendary"
        ? "legacy"
        : null;

/**
 * Sacrifice terms for a main relic, written before trying.
 * Legendary -> Legado is the player's choice (27/12): pay jewels
 * and guarantee, or try without jewels at the risky chance.
 */
export function sacrificeTerms(
  rarity: RelicRarity,
  legacyWithJewels = true
): {
  next: RelicRarity;
  chance: number;
  jewelCost: number;
} | null {
  const next = nextRelicRarity(rarity);
  if (!next || rarity === "legacy") return null;
  if (next === "legacy" && !legacyWithJewels)
    return { next, chance: RELICS.legacyChanceWithoutJewels, jewelCost: 0 };
  if (next === "legacy")
    return { next, chance: 100, jewelCost: RELICS.legacyJewelCost };
  return { next, chance: RELICS.sacrificeChance[rarity], jewelCost: 0 };
}
