/**
 * Human relics (Fase 5.6, Humberto 25/12; random attributes
 * 27/12 night): the alchemist's build. Three slots, one of
 * each type -- Manopla, Martelo, Orbe. Families (27/12):
 * Manopla da Sinergia and Manopla do Fluxo (mana, rare and
 * up only -- +1 mana at the start is too strong; Vínculo is
 * gone), the three Martelos (weapon / armor / duration
 * cards), Orbe do Elemento (+elemental attack) and Orbe da
 * Força (+physical attack). The old speed/skill/affinity
 * orbs are gone; saves carrying them migrate to the closest
 * living family.
 *
 * Every relic rolls its own attributes (27/12): the primary
 * value is an integer inside the rarity band (low in common,
 * higher in rare); legendary adds a percentage roll and
 * Legado a higher integer plus a higher percentage. For
 * synergy/hammer the percentage is potency over the primary
 * effect; for the orbs it is % of the attack stat itself.
 * The roll's position inside the band is the grade: Grau I
 * up to 30% of the band, Grau II above 30%, Grau III above
 * 60% -- so two relics of the same family/rarity differ and
 * choosing the main one to fuse matters. Relics never drop
 * with an affix: the affix comes later, in the human's
 * relic tab (field reserved, nothing generates it yet).
 * Grade improves in the relic tab with Fragmento de
 * Relíquia + coins (28/12). An equipped Legado opens annex
 * slots by grade -- II: one annex, III: two -- and only a
 * Legado of the same category annexes (another family
 * is fine, 28/12), at 50% / 25% effect.
 *
 * Relics drop ONLY in the story, in specific phases of each
 * area (his decision) -- nothing in training drops them.
 * Until the story exists, the DEV key unlocks copies for
 * testing without contaminating the real collection; DEV
 * rolls are seeded by uid so a copy never rerolls on render.
 *
 * Fusing is sacrifice: ANY 3 relics of the same rarity as
 * the main one (27/12 -- type/family no longer matter) are
 * sacrificed to raise it one step, keeping its family and
 * rerolling its attributes inside the new band. Chances
 * (Humberto, 27/12 night): common -> rare 85%, rare ->
 * legendary 50%, legendary -> Legado 30% -- or guaranteed
 * spending jewels. On failure the main is kept (same rolls)
 * and the sacrifices are lost. Every number lives in
 * RELICS / the catalog below.
 */

export type RelicType = "gauntlet" | "hammer" | "orb";
export type RelicRarity = "common" | "rare" | "legendary" | "legacy";
export type RelicGrade = 1 | 2 | 3;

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

export const RELIC_GRADE_LABELS: Record<RelicGrade, string> = {
  1: "Grau I",
  2: "Grau II",
  3: "Grau III",
};

export interface RelicBonus {
  /** +% synergy gained in battle (gauntlet). */
  synergyGainPercent: number;
  /** Extra starting mana in round 1 (gauntlet do Fluxo). */
  manaBonus: number;
  /** +% effect of materialized weapon cards (hammer). */
  weaponCardPercent: number;
  /** +% effect of materialized armor/shield cards (hammer). */
  armorCardPercent: number;
  /** +% effect of every materialized card (hammer, duration). */
  allCardPercent: number;
  /** Extra duration rounds on materialized cards (hammer). */
  cardDurationBonus: number;
  /** Flat elemental attack (Orbe do Elemento). */
  elementalAtk: number;
  /** +% elemental attack (Orbe do Elemento, legendary+). */
  elementalAtkPercent: number;
  /** Flat physical attack (Orbe da Força). */
  physicalAtk: number;
  /** +% physical attack (Orbe da Força, legendary+). */
  physicalAtkPercent: number;
}

export const EMPTY_RELIC_BONUS: RelicBonus = {
  synergyGainPercent: 0,
  manaBonus: 0,
  weaponCardPercent: 0,
  armorCardPercent: 0,
  allCardPercent: 0,
  cardDurationBonus: 0,
  elementalAtk: 0,
  elementalAtkPercent: 0,
  physicalAtk: 0,
  physicalAtkPercent: 0,
};

/** Caps so relic stacking never breaks the ceilings already set. */
export const RELICS = {
  synergyGainCap: 30,
  manaBonusCap: 1,
  cardEffectCap: 30,
  atkFlatCap: 16,
  atkPercentCap: 12,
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
  /** Grade cuts: position inside the band (27/12). */
  gradeCuts: { grade2Above: 0.3, grade3Above: 0.6 },
  /** Item that improves a relic grade (28/12). */
  gradeMaterialId: "relic-fragment",
  /** Grade-improve cost by rarity and current grade (I, II). */
  gradeCost: {
    common: [{ fragments: 1, coins: 100 }, { fragments: 2, coins: 200 }],
    rare: [{ fragments: 2, coins: 250 }, { fragments: 4, coins: 500 }],
    legendary: [{ fragments: 3, coins: 600 }, { fragments: 6, coins: 1200 }],
    legacy: [{ fragments: 5, coins: 1500 }, { fragments: 10, coins: 3000 }],
  } as Record<RelicRarity, readonly { fragments: number; coins: number }[]>,
  /** Annex effect share by slot: first 50%, second 25% (28/12). */
  annexShares: [0.5, 0.25] as const,
} as const;

type Band = readonly [floor: number, ceiling: number];

export interface RelicDef {
  id: string;
  type: RelicType;
  /** Front name (pt-BR). */
  name: string;
  /** Family label (pt-BR), the build choice inside the slot. */
  variant: string;
  /** First rarity this family exists at (Fluxo: rare and up). */
  minRarity: RelicRarity;
  /** Primary integer attribute rolled inside the rarity band. */
  primary: keyof RelicBonus;
  bands: Partial<Record<RelicRarity, Band>>;
  /**
   * Percentage roll, legendary and Legado only. For the orbs
   * it is % of the attack stat; for synergy/hammer it is
   * potency over the primary effect (applied in relicBonusOf).
   */
  percent?: keyof RelicBonus | "powerPercent";
  percentBands?: Partial<Record<"legendary" | "legacy", Band>>;
  /** Fixed part that never rolls (mana, card duration). */
  fixed?: Partial<Record<RelicRarity, Partial<RelicBonus>>>;
}

const potency: Pick<RelicDef, "percent" | "percentBands"> = {
  percent: "powerPercent",
  percentBands: { legendary: [5, 10], legacy: [11, 18] },
};

export const RELIC_CATALOG: RelicDef[] = [
  // --- Manopla: synergy in battle + mana -------------------------
  {
    id: "gauntlet-synergy",
    type: "gauntlet",
    name: "Manopla da Sinergia",
    variant: "Sinergia",
    minRarity: "common",
    primary: "synergyGainPercent",
    bands: {
      common: [3, 6],
      rare: [7, 11],
      legendary: [12, 17],
      legacy: [18, 26],
    },
    ...potency,
  },
  {
    // Fluxo only from rare up (27/12): +1 mana in round 1 is
    // too strong on a common relic. It has the other rarities.
    id: "gauntlet-mana",
    type: "gauntlet",
    name: "Manopla do Fluxo",
    variant: "Fluxo",
    minRarity: "rare",
    primary: "synergyGainPercent",
    bands: { rare: [4, 7], legendary: [8, 12], legacy: [13, 18] },
    fixed: {
      rare: { manaBonus: 1 },
      legendary: { manaBonus: 1 },
      legacy: { manaBonus: 1 },
    },
    ...potency,
  },
  // --- Martelo: forge / card effects -----------------------------
  {
    id: "hammer-weapon",
    type: "hammer",
    name: "Martelo de Guerra",
    variant: "Armas",
    minRarity: "common",
    primary: "weaponCardPercent",
    bands: {
      common: [4, 7],
      rare: [8, 13],
      legendary: [14, 20],
      legacy: [21, 30],
    },
    ...potency,
  },
  {
    id: "hammer-armor",
    type: "hammer",
    name: "Martelo da Muralha",
    variant: "Armaduras",
    minRarity: "common",
    primary: "armorCardPercent",
    bands: {
      common: [4, 7],
      rare: [8, 13],
      legendary: [14, 20],
      legacy: [21, 30],
    },
    ...potency,
  },
  {
    id: "hammer-duration",
    type: "hammer",
    name: "Martelo Duradouro",
    variant: "Duração",
    minRarity: "common",
    primary: "allCardPercent",
    bands: {
      common: [2, 4],
      rare: [5, 7],
      legendary: [8, 11],
      legacy: [12, 16],
    },
    fixed: {
      rare: { cardDurationBonus: 1 },
      legendary: { cardDurationBonus: 1 },
      legacy: { cardDurationBonus: 2 },
    },
    ...potency,
  },
  // --- Orbe: attack of the nexian (27/12) ------------------------
  {
    id: "orb-element",
    type: "orb",
    name: "Orbe do Elemento",
    variant: "Ataque elemental",
    minRarity: "common",
    primary: "elementalAtk",
    bands: {
      common: [1, 3],
      rare: [3, 5],
      legendary: [6, 9],
      legacy: [10, 14],
    },
    percent: "elementalAtkPercent",
    percentBands: { legendary: [3, 5], legacy: [6, 10] },
  },
  {
    id: "orb-strength",
    type: "orb",
    name: "Orbe da Força",
    variant: "Ataque físico",
    minRarity: "common",
    primary: "physicalAtk",
    bands: {
      common: [1, 3],
      rare: [3, 5],
      legendary: [6, 9],
      legacy: [10, 14],
    },
    percent: "physicalAtkPercent",
    percentBands: { legendary: [3, 5], legacy: [6, 10] },
  },
];

export const relicDefById = (id: string): RelicDef | undefined =>
  RELIC_CATALOG.find((def) => def.id === id);

/** Families that died on 27/12 -> closest living family. */
const DEAD_FAMILY_DEF: Record<string, string> = {
  "gauntlet-bond": "gauntlet-synergy",
  "orb-speed": "orb-strength",
  "orb-skill": "orb-element",
  "orb-affinity": "orb-element",
};

/** Rolled attributes of one owned relic (27/12). */
export interface RelicRolls {
  /** Primary integer, inside the rarity band. */
  primary: number;
  /** Percentage roll; legendary and Legado only. */
  percent?: number;
}

export interface OwnedRelic {
  uid: string;
  defId: string;
  rarity: RelicRarity;
  /** This copy's rolled attributes; absent in pre-27/12 saves. */
  rolls?: RelicRolls;
  /**
   * Affix (27/12): never comes with the relic -- it is
   * applied later in the human's relic tab. Reserved field;
   * nothing generates it yet, normalize only preserves it.
   */
  affix?: string;
  /** DEV-key copy: never part of the real collection. */
  devOnly?: boolean;
}

export interface RelicState {
  /** Real collection (story drops, later). */
  owned: OwnedRelic[];
  /** Equipped uid per type (one of each); may point at a DEV copy. */
  equipped: Record<RelicType, string | null>;
  /**
   * Annexed Legado uids per type (28/12): two slots, opened
   * by the equipped Legado grade (II one, III two). Only a
   * Legado of the same category annexes (another
   * family is fine, 28/12).
   */
  annexed: Record<RelicType, (string | null)[]>;
  /** Results of sacrifices made among DEV copies (test only). */
  devOwned: OwnedRelic[];
  /** Generated DEV copies already consumed by a DEV sacrifice. */
  consumedDevUids: string[];
}

export function emptyRelicState(): RelicState {
  return {
    owned: [],
    equipped: { gauntlet: null, hammer: null, orb: null },
    annexed: { gauntlet: [null, null], hammer: [null, null], orb: [null, null] },
    devOwned: [],
    consumedDevUids: [],
  };
}

const isRelicRarity = (value: unknown): value is RelicRarity =>
  value === "common" ||
  value === "rare" ||
  value === "legendary" ||
  value === "legacy";

/** Does this family exist at this rarity? (Fluxo: rare+.) */
export function relicExistsAt(def: RelicDef, rarity: RelicRarity): boolean {
  return (
    RELIC_RARITIES.indexOf(rarity) >= RELIC_RARITIES.indexOf(def.minRarity) &&
    def.bands[rarity] !== undefined
  );
}

const rollInBand = (band: Band, random: () => number): number =>
  band[0] + Math.floor(random() * (band[1] - band[0] + 1));

/** Rolls one relic's attributes inside its rarity bands. */
export function rollRelic(
  def: RelicDef,
  rarity: RelicRarity,
  random: () => number = Math.random
): RelicRolls {
  const band = def.bands[rarity];
  if (!band) throw new Error(`${def.name} não existe em ${rarity}.`);
  const rolls: RelicRolls = { primary: rollInBand(band, random) };
  const percentBand =
    rarity === "legendary" || rarity === "legacy"
      ? def.percentBands?.[rarity]
      : undefined;
  if (percentBand) rolls.percent = rollInBand(percentBand, random);
  return rolls;
}

/** A fresh owned relic with rolled attributes (story drop). */
export function createOwnedRelic(
  uid: string,
  defId: string,
  rarity: RelicRarity,
  random: () => number = Math.random
): OwnedRelic {
  const def = relicDefById(defId);
  if (!def || !relicExistsAt(def, rarity))
    throw new Error(`Relíquia ${defId} não existe em ${rarity}.`);
  return { uid, defId, rarity, rolls: rollRelic(def, rarity, random) };
}

/**
 * Rolls of a relic, with the pre-27/12 fallback: a save
 * without rolls reads as the middle of the band, so nobody
 * is punished for having fused before attributes existed.
 */
export function relicRollsOf(relic: OwnedRelic): RelicRolls {
  const def = relicDefById(relic.defId);
  if (!def) return { primary: 0 };
  const band = def.bands[relic.rarity];
  const percentBand =
    relic.rarity === "legendary" || relic.rarity === "legacy"
      ? def.percentBands?.[relic.rarity]
      : undefined;
  const clamp = (value: number, b: Band) =>
    Math.min(b[1], Math.max(b[0], Math.round(value)));
  const primary =
    band && typeof relic.rolls?.primary === "number"
      ? clamp(relic.rolls.primary, band)
      : band
        ? Math.round((band[0] + band[1]) / 2)
        : 0;
  const rolls: RelicRolls = { primary };
  if (percentBand) {
    rolls.percent =
      typeof relic.rolls?.percent === "number"
        ? clamp(relic.rolls.percent, percentBand)
        : Math.round((percentBand[0] + percentBand[1]) / 2);
  }
  return rolls;
}

/**
 * Grade (27/12): where the primary roll landed inside its
 * band -- Grau I up to 30%, Grau II above 30%, Grau III
 * above 60%. It is what makes fusing a Grau III main feel
 * different from fusing a Grau I one.
 */
export function relicGrade(relic: OwnedRelic): RelicGrade {
  const def = relicDefById(relic.defId);
  const band = def?.bands[relic.rarity];
  if (!band || band[1] === band[0]) return 1;
  const position = (relicRollsOf(relic).primary - band[0]) / (band[1] - band[0]);
  if (position > RELICS.gradeCuts.grade3Above) return 3;
  if (position > RELICS.gradeCuts.grade2Above) return 2;
  return 1;
}

/** Annex slots an equipped relic opens: Legado II one, III two. */
export function relicAnnexSlots(relic: OwnedRelic | undefined): number {
  if (!relic || relic.rarity !== "legacy") return 0;
  return Math.max(0, relicGrade(relic) - 1);
}

/** Cost to raise this copy one grade; null already Grau III. */
export function relicGradeCost(
  relic: OwnedRelic
): { fragments: number; coins: number; nextGrade: RelicGrade } | null {
  const grade = relicGrade(relic);
  if (grade >= 3) return null;
  const cost = RELICS.gradeCost[relic.rarity][grade - 1];
  return { ...cost, nextGrade: (grade + 1) as RelicGrade };
}

/**
 * The same copy raised to the next grade (28/12): primary
 * moves to the first value of the next grade inside its
 * band and the percentage follows to the same position --
 * deterministic, the item + coins buy the grade, no reroll
 * gamble and no value ever goes down.
 */
export function raisedRelicGrade(relic: OwnedRelic): OwnedRelic | null {
  const def = relicDefById(relic.defId);
  const band = def?.bands[relic.rarity];
  const grade = relicGrade(relic);
  if (!def || !band || grade >= 3) return null;
  const cut =
    grade === 1 ? RELICS.gradeCuts.grade2Above : RELICS.gradeCuts.grade3Above;
  const rolls = relicRollsOf(relic);
  const primary = Math.min(
    band[1],
    Math.max(rolls.primary, band[0] + Math.floor((band[1] - band[0]) * cut) + 1)
  );
  const nextRolls: RelicRolls = { primary };
  const percentBand =
    relic.rarity === "legendary" || relic.rarity === "legacy"
      ? def.percentBands?.[relic.rarity]
      : undefined;
  if (percentBand) {
    const position = (primary - band[0]) / Math.max(1, band[1] - band[0]);
    nextRolls.percent = Math.min(
      percentBand[1],
      Math.max(
        rolls.percent ?? percentBand[0],
        Math.ceil(percentBand[0] + (percentBand[1] - percentBand[0]) * position)
      )
    );
  }
  return { ...relic, rolls: nextRolls };
}

function normalizeOwned(raw: unknown, devOnly: boolean): OwnedRelic[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const owned: OwnedRelic[] = [];
  for (const entry of raw as Partial<OwnedRelic>[]) {
    if (!entry || typeof entry.uid !== "string" || seen.has(entry.uid)) continue;
    if (typeof entry.defId !== "string" || !isRelicRarity(entry.rarity))
      continue;
    // Dead families (27/12) become the closest living one;
    // a common Fluxo (impossible now) becomes Sinergia.
    let defId = DEAD_FAMILY_DEF[entry.defId] ?? entry.defId;
    let def = relicDefById(defId);
    if (!def) continue;
    if (!relicExistsAt(def, entry.rarity)) {
      defId = "gauntlet-synergy";
      def = relicDefById(defId)!;
      if (!relicExistsAt(def, entry.rarity)) continue;
    }
    seen.add(entry.uid);
    const rolls =
      entry.rolls && typeof entry.rolls.primary === "number"
        ? {
            primary: entry.rolls.primary,
            ...(typeof entry.rolls.percent === "number"
              ? { percent: entry.rolls.percent }
              : {}),
          }
        : undefined;
    owned.push({
      uid: entry.uid,
      defId,
      rarity: entry.rarity,
      ...(rolls ? { rolls } : {}),
      ...(typeof entry.affix === "string" && entry.affix
        ? { affix: entry.affix }
        : {}),
      ...(devOnly || entry.devOnly ? { devOnly: true } : {}),
    });
  }
  return owned;
}

/** Old prepared artifact families -> closest living relic family. */
const LEGACY_ARTIFACT_DEF: Record<string, string> = {
  accuracy: "orb-element",
  critical: "orb-strength",
  resistance: "hammer-armor",
  mana: "gauntlet-mana",
  synergy: "gauntlet-synergy",
  forge: "hammer-weapon",
  elementalAffinity: "orb-element",
};

/**
 * Sanitizes untrusted save data. A pre-5.6 save has no relics:
 * the prepared artifacts list (nothing ever dropped, but if a
 * save somehow carries one) converts into owned relics so
 * nothing is lost. Equipped uids that no longer exist clear.
 */
export function normalizeRelics(
  raw: unknown,
  legacyArtifacts: { id: string; family: string; rarity: string }[] = []
): RelicState {
  const data = (raw ?? {}) as Partial<RelicState>;
  const hasState = raw != null && typeof raw === "object";
  let owned = normalizeOwned(data.owned, false).filter((r) => !r.devOnly);
  if (!hasState && legacyArtifacts.length > 0) {
    owned = normalizeOwned(
      legacyArtifacts.map((artifact, index) => ({
        uid: `legacy-${artifact.id || index}`,
        defId: LEGACY_ARTIFACT_DEF[artifact.family] ?? "gauntlet-synergy",
        rarity: isRelicRarity(artifact.rarity) ? artifact.rarity : "common",
      })),
      false
    );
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
  const state: RelicState = {
    owned,
    equipped,
    annexed: emptyRelicState().annexed,
    devOwned,
    consumedDevUids,
  };
  // Annexes sanitize against the real rules (28/12): main is
  // Legado, grade opens the slot, annex is Legado of the same
  // category (another family is fine), nothing repeats.
  const usable = new Map(
    [...owned, ...devOwned, ...devRelicCopies()].map((r) => [r.uid, r])
  );
  const taken = new Set(Object.values(equipped).filter(Boolean) as string[]);
  for (const type of RELIC_TYPES) {
    const mainUid = equipped[type];
    const main = mainUid ? usable.get(mainUid) : undefined;
    const rawSlots = Array.isArray(data.annexed?.[type])
      ? data.annexed[type]
      : [];
    state.annexed[type] = [0, 1].map((slot) => {
      const uid = rawSlots[slot];
      if (!main || main.rarity !== "legacy" || typeof uid !== "string")
        return null;
      if (relicGrade(main) < slot + 2 || taken.has(uid)) return null;
      const annex = usable.get(uid);
      if (
        !annex ||
        annex.rarity !== "legacy" ||
        relicDefById(annex.defId)?.type !== type
      )
        return null;
      if (Boolean(annex.devOnly) !== Boolean(main.devOnly)) return null;
      taken.add(uid);
      return uid;
    });
  }
  return state;
}

/** Deterministic per-uid random, so DEV copies never reroll. */
function seededRandom(seed: string): () => number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return () => {
    hash = Math.imul(hash ^ (hash >>> 15), 2246822519);
    hash ^= hash >>> 13;
    return ((hash >>> 0) % 100000) / 100000;
  };
}

/**
 * DEV copies (testing while relics drop only in the story):
 * enough of each family/rarity to equip and to sacrifice,
 * each with its own seeded rolls (grades vary on purpose).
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
      if (!relicExistsAt(def, rarity)) continue;
      for (let i = 1; i <= perRarity[rarity]; i++) {
        const uid = `dev-${def.id}-${rarity}-${i}`;
        copies.push({
          uid,
          defId: def.id,
          rarity,
          rolls: rollRelic(def, rarity, seededRandom(uid)),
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

/** Bonus of one owned relic: its rolls plus the fixed part. */
export function relicBonusOf(relic: OwnedRelic): RelicBonus {
  const def = relicDefById(relic.defId);
  const bonus: RelicBonus = { ...EMPTY_RELIC_BONUS };
  if (!def) return bonus;
  const rolls = relicRollsOf(relic);
  bonus[def.primary] = rolls.primary;
  if (def.percent && rolls.percent) {
    if (def.percent === "powerPercent") {
      // Potency: the percentage grows the primary effect.
      bonus[def.primary] = Math.round(
        rolls.primary * (1 + rolls.percent / 100)
      );
    } else {
      bonus[def.percent] = rolls.percent;
    }
  }
  Object.assign(bonus, def.fixed?.[relic.rarity] ?? {});
  return bonus;
}

/** Front effect text (pt-BR), brief: only what this copy does. */
export function relicEffectText(relic: OwnedRelic): string {
  const def = relicDefById(relic.defId);
  if (!def) return "";
  const rolls = relicRollsOf(relic);
  const bonus = relicBonusOf(relic);
  // With potency the text shows the rolled base plus the
  // potency %, not the already-boosted value twice.
  if (def.percent === "powerPercent" && rolls.percent)
    bonus[def.primary] = rolls.primary;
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
    parts.push(`+${bonus.cardDurationBonus} de duração nos cards`);
  if (bonus.elementalAtk)
    parts.push(`+${bonus.elementalAtk} de atk elemental`);
  if (bonus.elementalAtkPercent)
    parts.push(`+${bonus.elementalAtkPercent}% de atk elemental`);
  if (bonus.physicalAtk) parts.push(`+${bonus.physicalAtk} de atk físico`);
  if (bonus.physicalAtkPercent)
    parts.push(`+${bonus.physicalAtkPercent}% de atk físico`);
  if (def.percent === "powerPercent" && rolls.percent)
    parts.push(`+${rolls.percent}% de potência`);
  return parts.join(" · ");
}

/** Band text for the fuse preview: what the next rarity can roll. */
export function relicBandText(def: RelicDef, rarity: RelicRarity): string {
  const band = def.bands[rarity];
  if (!band) return "";
  const probe: OwnedRelic = {
    uid: "band",
    defId: def.id,
    rarity,
    rolls: { primary: band[0], percent: def.percentBands?.[rarity as "legendary"]?.[0] },
  };
  const low = relicEffectText(probe);
  const percentBand =
    rarity === "legendary" || rarity === "legacy"
      ? def.percentBands?.[rarity]
      : undefined;
  return percentBand
    ? `${low} até +${band[1]} · +${percentBand[1]}%`
    : `${low} até +${band[1]}`;
}

export type RelicBonuses = RelicBonus;

/** Total bonuses of the equipped relics, capped. */
export function equippedRelicBonuses(
  state: RelicState,
  devEnabled: boolean
): RelicBonuses {
  const usable = new Map(
    effectiveRelics(state, devEnabled).map((relic) => [relic.uid, relic])
  );
  const total: RelicBonuses = { ...EMPTY_RELIC_BONUS };
  const addBonus = (bonus: RelicBonus, share = 1) => {
    for (const key of Object.keys(EMPTY_RELIC_BONUS) as (keyof RelicBonus)[]) {
      if (share === 1) {
        total[key] += bonus[key];
      } else if (key === "manaBonus") {
        // Annex never grants starting mana: only the equipped
        // Fluxo main does (and the cap is 1 anyway).
        continue;
      } else if (key === "cardDurationBonus") {
        total[key] += Math.floor(bonus[key] * share);
      } else {
        total[key] += Math.round(bonus[key] * share);
      }
    }
  };
  for (const type of RELIC_TYPES) {
    const uid = state.equipped[type];
    const relic = uid ? usable.get(uid) : undefined;
    if (!relic) continue;
    const def = relicDefById(relic.defId);
    if (!def || def.type !== type) continue;
    addBonus(relicBonusOf(relic));
    // Annexed Legado of the same category (28/12): slot opened
    // by the main grade, effect at 50% / 25%.
    const slots = relicAnnexSlots(relic);
    (state.annexed?.[type] ?? []).slice(0, slots).forEach((annexUid, slot) => {
      const annex = annexUid ? usable.get(annexUid) : undefined;
      if (
        !annex ||
        annex.rarity !== "legacy" ||
        relicDefById(annex.defId)?.type !== type
      )
        return;
      addBonus(relicBonusOf(annex), RELICS.annexShares[slot]);
    });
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
  total.elementalAtk = Math.min(RELICS.atkFlatCap, total.elementalAtk);
  total.physicalAtk = Math.min(RELICS.atkFlatCap, total.physicalAtk);
  total.elementalAtkPercent = Math.min(
    RELICS.atkPercentCap,
    total.elementalAtkPercent
  );
  total.physicalAtkPercent = Math.min(
    RELICS.atkPercentCap,
    total.physicalAtkPercent
  );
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
