import {
  ARMOR_SUBCLASS_SLOT,
  type ArmorSubclass,
  type BiologicalKind,
  type CardRarity,
  type NexianCard,
} from "../types/CardsTypes";
import type { StatsChanges } from "../types/EffectTypes";
import type { NexianElement, People } from "../types/Types";
import { CRYSTAL_LABELS, forgeMaterialId, type MaterialRarity } from "./Economy";
import { armorReactionForCard } from "./ArmorReaction";

/**
 * Forge II -- create card (Fase 6, Humberto's decisions 26/12):
 *
 * - The piece is NEW, forged by the alchemist, not a copy of a
 *   card that has not dropped. The player names it (a suggested
 *   name fills the field).
 * - The Pergaminho de Forja IS the recipe, set before the forge:
 *   piece type (weapon / two-handed weapon / shield / armor) +
 *   rarity set on the scroll (common 60 coins, rare 180,
 *   legendary 600), never gambled and never chosen below the
 *   scroll. Inside the recipe the player only picks what the
 *   type leaves open: weapon physical, elemental or hybrid
 *   (both attacks, split budget), two-handed weapon the same at
 *   120% of two one-handed weapons, armor subclass (gauntlets
 *   physical OR elemental), shield nothing. Always + 3 normal
 *   materials of the piece's family/rarity. Luck lives only
 *   inside the effect band shown before spending -- good or
 *   great, never a lost forge.
 * - Gates follow the forge capacity ruler: rare from alchemist
 *   level 10, legendary/biological from 30.
 * - Common/rare are integers only; legendary/biological carry
 *   integer + contained percentage, inside the card ruler caps.
 * - Biological replaces "corrupted" (26/12): renegade weapon of
 *   a people, pays HP instead of mana, stronger than legendary
 *   but beatable -- the HP price is paid on every materialization.
 *   Canon: the human
 *   wears the biological weapon to gain a people's effect and/or
 *   an elemental skill, in three categories (26/12):
 *   people (new skill with the people's effect, no element,
 *   weaker stats, 30% HP), element (new skill of the element,
 *   28% HP), hybrid (one skill with both effects, 34% HP,
 *   scroll story-rare). The scroll carries piece type + category
 *   (weapon, two-handed weapon, shield or armor). Creation also
 *   spends the normal material plus the category material:
 *   Fragmento Biológico for people, Núcleo Elementar for
 *   element, both for hybrid; ordinary creation never spends
 *   either. Equipped, every biological piece opens its skill in battle
 *   beyond the stats; using it pays a smaller HP parcel, never
 *   synergy. Same people/element as the partner pays extra HP,
 *   both together more still.
 * - No passive amplifier (Humberto, 26/12 night): a biological
 *   piece does NOT make any passive stronger. The card describes
 *   the skill it grants; repeating the partner's people/element
 *   only pays extra HP to equip and to use it.
 */

export type CreationPath =
  | "weaponPhysical"
  | "weaponElemental"
  | "weaponHybrid"
  | "shieldResistance"
  | "armorDefense"
  /** Legacy created pieces only; no longer offered (26/12 night). */
  | "armorDuration";

export const CREATION_PATH_LABELS: Record<CreationPath, string> = {
  weaponPhysical: "Ataque físico",
  weaponElemental: "Ataque elemental",
  weaponHybrid: "Híbrida",
  shieldResistance: "Escudo · resistência",
  armorDefense: "Armadura · stats da peça",
  armorDuration: "Armadura · duração maior",
};

/** Choices the recipe leaves open beyond path/subclass. */
export interface CreationOptions {
  /** Weapon recipe is the two-handed type (120% of two weapons). */
  twoHanded?: boolean;
  /** Gauntlets only: physical OR elemental attack, never both. */
  gauntletAttackKind?: "physical" | "elemental";
}

export type CreationRarity = CardRarity; // corrupted = biological

export const CREATION = {
  coins: { common: 60, rare: 180, legendary: 600, corrupted: 700 } as Record<
    CardRarity,
    number
  >,
  materialQuantity: 3,
  /** Alchemist level gate per rarity (forge capacity ruler). */
  levelGate: { common: 1, rare: 10, legendary: 30, corrupted: 30 } as Record<
    CardRarity,
    number
  >,
  /** HP price of a biological piece by category (% of max HP). */
  biologicalHpCostPercent: { people: 30, element: 28, hybrid: 34 } as Record<
    BiologicalKind,
    number
  >,
  /** Coins by biological category (people/element/hybrid). */
  biologicalCoins: { people: 600, element: 700, hybrid: 1000 } as Record<
    BiologicalKind,
    number
  >,
  /**
   * Category material per biological creation, beside the normal
   * material: people 3 fragments, element 3 cores, hybrid both.
   */
  biologicalMaterialQuantity: 3,
  /**
   * Own battle skill of every biological piece (Humberto's
   * description 26/12 night: Ímpeto, 21 de dano, cooldown 2,
   * 30% de chance de ativar a passiva; Fogo dano 25, 30% de
   * queimar; híbrida dano 25, 40% com os dois efeitos). Use pays
   * a smaller HP parcel than equipping.
   */
  biologicalSkill: {
    people: { damage: 21, cooldownRounds: 2, hpCostPercent: 12, effectChance: 30 },
    element: { damage: 25, cooldownRounds: 2, hpCostPercent: 8, effectChance: 30 },
    hybrid: { damage: 25, cooldownRounds: 2, hpCostPercent: 10, effectChance: 40 },
  },
  /**
   * Extra HP when the piece repeats the partner nexian's people
   * or element (Humberto, 26/12): repeated power costs more,
   * both together more than the sum. Equip / use parcels.
   */
  biologicalMatchExtra: {
    equip: { one: 3, both: 4 },
    use: { one: 1, both: 1 },
  },
} as const;

export const PEOPLE_LABELS_PT: Record<People, string> = {
  drakony: "Drakony",
  nharuk: "Nharuk",
  kheprid: "Kheprid",
  thalassai: "Thalassai",
  ferani: "Ferani",
  etheren: "Etheren",
};

export const PASSIVE_LABELS_PT: Record<People, string> = {
  drakony: "Ímpeto",
  nharuk: "Dreno",
  kheprid: "Veneno",
  thalassai: "Cura",
  ferani: "Instinto",
  etheren: "Ilusão",
};

/** The battle skill a biological piece is born with. */
export function biologicalSkillFor(
  kind: BiologicalKind,
  people?: People,
  element?: NexianElement
) {
  return { kind, people, element, ...CREATION.biologicalSkill[kind] };
}

/** Skill name as the battle shows it: Ímpeto / Fogo / Instinto de Trevas. */
export function biologicalSkillName(
  kind: BiologicalKind,
  people?: People,
  element?: NexianElement
): string {
  if (kind === "people") return PASSIVE_LABELS_PT[people!];
  if (kind === "element") return CRYSTAL_LABELS[element!];
  return `${PASSIVE_LABELS_PT[people!]} de ${CRYSTAL_LABELS[element!]}`;
}

/**
 * Extra HP % for repeating the partner's people/element.
 * `when` picks the equip parcel or the smaller use parcel.
 */
export function biologicalMatchExtraPercent(
  identity: { people?: People; element?: NexianElement } | undefined,
  partner: { people: People; elements: NexianElement[] },
  when: "equip" | "use"
): number {
  if (!identity) return 0;
  const samePeople = !!identity.people && identity.people === partner.people;
  const sameElement =
    !!identity.element && partner.elements.includes(identity.element);
  const extra = CREATION.biologicalMatchExtra[when];
  if (samePeople && sameElement) return extra.both;
  if (samePeople || sameElement) return extra.one;
  return 0;
}

export const CREATION_PEOPLES: People[] = [
  "drakony", "nharuk", "kheprid", "thalassai", "ferani", "etheren",
];

/** Piece type a scroll recipe is set for. */
export type CreationPieceType =
  | "weapon"
  | "two-handed-weapon"
  | "shield"
  | "armor";

export const CREATION_PIECE_TYPES: CreationPieceType[] = [
  "weapon", "two-handed-weapon", "shield", "armor",
];

export const CREATION_PIECE_TYPE_LABELS: Record<CreationPieceType, string> = {
  weapon: "Arma",
  "two-handed-weapon": "Arma de duas mãos",
  shield: "Escudo",
  armor: "Armadura",
};

/** Paths each piece type leaves open inside its recipe. */
export const CREATION_PATHS_BY_TYPE: Record<CreationPieceType, CreationPath[]> = {
  weapon: ["weaponPhysical", "weaponElemental", "weaponHybrid"],
  "two-handed-weapon": ["weaponPhysical", "weaponElemental", "weaponHybrid"],
  shield: ["shieldResistance"],
  armor: ["armorDefense"],
};

export function creationPieceType(
  path: CreationPath,
  twoHanded = false
): CreationPieceType {
  if (path === "shieldResistance") return "shield";
  if (path === "armorDefense" || path === "armorDuration") return "armor";
  return twoHanded ? "two-handed-weapon" : "weapon";
}

/**
 * The recipe set on a scroll: piece type + rarity, or, for a
 * biological scroll, piece type + category (people / element /
 * hybrid, no rarity).
 */
export interface ScrollRecipe {
  scrollId: string;
  pieceType: CreationPieceType;
  rarity: CardRarity;
  kind?: BiologicalKind;
  people?: People;
  element?: NexianElement;
}

/** Biological category from identity parts (hybrid = both). */
export function biologicalKindOf(
  people?: People,
  element?: NexianElement
): BiologicalKind | undefined {
  if (people && element) return "hybrid";
  if (people) return "people";
  if (element) return "element";
  return undefined;
}

/** Scroll material id for a set recipe. */
export function scrollMaterialId(
  pieceType: CreationPieceType,
  rarity: CardRarity,
  people?: People,
  element?: NexianElement
): string {
  if (rarity === "corrupted") {
    if (people && element)
      return `scroll-biological-${pieceType}-hybrid-${people}-${element}`;
    return people
      ? `scroll-biological-${pieceType}-people-${people}`
      : `scroll-biological-${pieceType}-element-${element}`;
  }
  return `scroll-${pieceType}-${rarity}`;
}

/** Reads the set recipe back from a scroll id (null: not a scroll). */
export function parseScrollId(id: string): ScrollRecipe | null {
  const ordinary = /^scroll-(weapon|two-handed-weapon|shield|armor)-(common|rare|legendary)$/.exec(id);
  if (ordinary)
    return {
      scrollId: id,
      pieceType: ordinary[1] as CreationPieceType,
      rarity: ordinary[2] as CardRarity,
    };
  const hybrid =
    /^scroll-biological-(weapon|two-handed-weapon|shield|armor)-hybrid-([a-z]+)-([a-z]+)$/.exec(id);
  if (hybrid) {
    const people = hybrid[2] as People;
    const element = hybrid[3] as NexianElement;
    if (!CREATION_PEOPLES.includes(people) || !(element in CRYSTAL_LABELS))
      return null;
    return {
      scrollId: id,
      pieceType: hybrid[1] as CreationPieceType,
      rarity: "corrupted",
      kind: "hybrid",
      people,
      element,
    };
  }
  const biological =
    /^scroll-biological-(weapon|two-handed-weapon|shield|armor)-(people|element)-([a-z]+)$/.exec(id);
  if (!biological) return null;
  const pieceType = biological[1] as CreationPieceType;
  if (biological[2] === "people") {
    const people = biological[3] as People;
    if (!CREATION_PEOPLES.includes(people)) return null;
    return { scrollId: id, pieceType, rarity: "corrupted", kind: "people", people };
  }
  const element = biological[3] as NexianElement;
  if (!(element in CRYSTAL_LABELS)) return null;
  return { scrollId: id, pieceType, rarity: "corrupted", kind: "element", element };
}

export interface CreationBand {
  /** Main effect integer band shown before spending. */
  mainMin: number;
  mainMax: number;
  /** Percentage band (legendary/biological only). */
  percentMin: number;
  percentMax: number;
  manaCost: number;
  durationTurns: number;
  /** Human line of the band, e.g. "atk físico +6 a +9". */
  label: string;
}

/**
 * Effect band per path + rarity, inside the card ruler:
 * common integer, rare integer well above common, legendary
 * integer + %, biological one step above legendary (paid in HP).
 * Hybrid weapon splits the same budget between physical and
 * elemental attack (common exception: the two attacks are one
 * split main effect, no third stat). Two-handed is worth 120%
 * of two one-handed weapons and pays speed, because a shield
 * pool makes the player lose it.
 */
export function creationBand(
  path: CreationPath,
  rarity: CardRarity,
  armorSubclass: ArmorSubclass = "chestplate",
  kind: BiologicalKind = "element",
  options: CreationOptions = {}
): CreationBand {
  const twoHanded =
    !!options.twoHanded &&
    (path === "weaponPhysical" ||
      path === "weaponElemental" ||
      path === "weaponHybrid");
  const hybridWeapon = path === "weaponHybrid";
  const mainStat = creationMainStat(path, armorSubclass, options);
  const table: Record<string, Record<CardRarity, [number, number]>> = {
    physicalAtk: { common: [5, 7], rare: [8, 10], legendary: [9, 11], corrupted: [12, 15] },
    elementalAtk: { common: [5, 7], rare: [8, 10], legendary: [9, 11], corrupted: [12, 15] },
    def: { common: [5, 6], rare: [7, 9], legendary: [10, 12], corrupted: [12, 15] },
    vel: { common: [5, 6], rare: [7, 9], legendary: [10, 12], corrupted: [12, 14] },
    // Accuracy is double in points on the ruler.
    accuracy: { common: [10, 12], rare: [12, 16], legendary: [16, 20], corrupted: [20, 24] },
    pool: { common: [20, 26], rare: [38, 46], legendary: [62, 72], corrupted: [70, 82] },
  };
  const key = path === "shieldResistance" ? "pool" : mainStat;
  let [mainMin, mainMax] = table[key][rarity];
  if (rarity === "corrupted") {
    // Category ladder: people weaker (near legendary, paid with
    // the people's effect), element the reference, hybrid above.
    const shift = kind === "people" ? -2 : kind === "hybrid" ? 1 : -1;
    const scale = key === "pool" ? 4 : key === "accuracy" ? 2 : 1;
    mainMin += shift * scale;
    mainMax += shift * scale;
  }
  if (hybridWeapon) {
    // Each attack carries part of the one-weapon budget; the
    // pair together stays inside the rarity ruler.
    const hybridTable: Record<CardRarity, [number, number]> = {
      common: [3, 4],
      rare: [6, 7],
      legendary: [7, 9],
      corrupted:
        kind === "people" ? [8, 10] : kind === "hybrid" ? [10, 12] : [9, 11],
    };
    [mainMin, mainMax] = hybridTable[rarity];
  }
  if (twoHanded) {
    // 120% of two one-handed weapons of the same rarity/category.
    const twoHandedTable: Record<CardRarity, [number, number]> = hybridWeapon
      ? {
          common: [7, 9],
          rare: [15, 17],
          legendary: [17, 21],
          corrupted:
            kind === "people"
              ? [19, 23]
              : kind === "hybrid"
                ? [21, 25]
                : [20, 24],
        }
      : {
          common: [12, 15],
          rare: [19, 22],
          legendary: [22, 26],
          corrupted:
            kind === "people"
              ? [24, 28]
              : kind === "hybrid"
                ? [28, 32]
                : [26, 30],
        };
    [mainMin, mainMax] = twoHandedTable[rarity];
  }
  if (path === "armorDuration") {
    // Legacy pieces only: longer duration trades a little main stat.
    mainMin = Math.max(1, mainMin - 1);
    mainMax = Math.max(mainMin, mainMax - 1);
  }
  let percent =
    rarity === "legendary"
      ? { min: 8, max: 12 }
      : rarity === "corrupted"
        ? kind === "people"
          ? { min: 8, max: 12 }
          : kind === "hybrid"
            ? { min: 12, max: 18 }
            : { min: 10, max: 15 }
        : { min: 0, max: 0 };
  if (hybridWeapon && percent.max > 0) {
    // The percentage feeds both attacks, so each side is smaller.
    percent =
      rarity === "legendary"
        ? { min: 6, max: 9 }
        : kind === "people"
          ? { min: 6, max: 9 }
          : kind === "hybrid"
            ? { min: 10, max: 15 }
            : { min: 8, max: 12 };
  }
  if (twoHanded && percent.max > 0) {
    percent = { min: percent.min + 2, max: percent.max + 4 };
  }
  const manaCost = twoHanded
    ? rarity === "common"
      ? 1
      : rarity === "rare"
        ? 3
        : rarity === "legendary"
          ? 5
          : 0
    : rarity === "common"
      ? 1
      : rarity === "rare"
        ? 2
        : rarity === "legendary"
          ? path === "armorDuration"
            ? 5
            : 4
          : 0;
  const durationTurns = twoHanded
    ? 4
    : rarity === "legendary"
      ? path === "armorDuration"
        ? 4
        : 3
      : rarity === "corrupted"
        ? path === "armorDuration"
          ? 5
          : 4
        : path === "armorDuration"
          ? 5
          : 4;
  const secondary = creationSecondary(
    path,
    rarity,
    armorSubclass,
    kind,
    options
  );
  const speedDebuff = twoHanded
    ? rarity === "common"
      ? -4
      : rarity === "rare"
        ? -5
        : -6
    : 0;
  const percentText =
    percent.max > 0 && path !== "shieldResistance"
      ? ` e +${percent.min}% a +${percent.max}%${hybridWeapon ? " nos dois" : ""}`
      : "";
  const mainLabel = hybridWeapon
    ? "atk físico e elemental"
    : path === "shieldResistance"
      ? "resistência do escudo"
      : STAT_LABEL_PT[mainStat];
  return {
    mainMin,
    mainMax,
    percentMin: path === "shieldResistance" ? 0 : percent.min,
    percentMax: path === "shieldResistance" ? 0 : percent.max,
    manaCost,
    durationTurns,
    label: `${twoHanded ? "duas mãos · " : ""}${mainLabel} +${mainMin} a +${mainMax}${hybridWeapon ? " cada" : ""}${percentText}${
      secondary ? ` · ${secondary.label}` : ""
    }${speedDebuff ? ` · ${speedDebuff} de velocidade` : ""} · ${
      rarity === "corrupted"
        ? `paga ${CREATION.biologicalHpCostPercent[kind]}% do HP`
        : `${manaCost} de mana`
    } · dura ${durationTurns} rounds`,
  };
}

const STAT_LABEL_PT: Record<string, string> = {
  physicalAtk: "atk físico",
  elementalAtk: "atk elemental",
  def: "def",
  vel: "velocidade",
  accuracy: "precisão",
  critical: "crítico",
  resistance: "resistência",
};

/** Main stat a created piece is born with, by piece (26/12). */
export function creationMainStat(
  path: CreationPath,
  armorSubclass: ArmorSubclass = "chestplate",
  options: CreationOptions = {}
): StatsChanges["stat"] {
  if (path === "weaponPhysical" || path === "weaponHybrid")
    return "physicalAtk";
  if (path === "weaponElemental") return "elementalAtk";
  if (path === "shieldResistance") return "resistance";
  switch (armorSubclass) {
    case "helmet":
      return "accuracy";
    case "chestplate":
      return "def";
    case "gauntlets":
      return options.gauntletAttackKind === "elemental"
        ? "elementalAtk"
        : "physicalAtk";
    case "greaves":
      return "vel";
  }
}

/**
 * Second flat stat (rare and above; common has max 1, shield pool
 * only, hybrid weapon's second attack is its second stat).
 * Critical/resistance are half in points, accuracy double.
 */
export function creationSecondary(
  path: CreationPath,
  rarity: CardRarity,
  armorSubclass: ArmorSubclass = "chestplate",
  kind: BiologicalKind = "element",
  options: CreationOptions = {}
): { stat: StatsChanges["stat"]; value: number; label: string } | null {
  if (
    rarity === "common" ||
    path === "shieldResistance" ||
    path === "weaponHybrid"
  )
    return null;
  const strong = rarity === "legendary" || rarity === "corrupted";
  const bio = rarity === "corrupted" && kind !== "people";
  if (path === "weaponPhysical" || path === "weaponElemental") {
    const value = options.twoHanded
      ? rarity === "rare"
        ? 5
        : rarity === "legendary"
          ? 7
          : kind === "people"
            ? 6
            : kind === "hybrid"
              ? 8
              : 7
      : bio
        ? 4
        : strong
          ? 3
          : 2;
    return { stat: "critical", value, label: `+${value} de crítico` };
  }
  switch (armorSubclass) {
    case "helmet": {
      const value = bio ? 4 : strong ? 3 : 2;
      return { stat: "resistance", value, label: `+${value} de resistência` };
    }
    case "chestplate": {
      const value = bio ? 4 : strong ? 3 : 2;
      return { stat: "resistance", value, label: `+${value} de resistência` };
    }
    case "gauntlets": {
      const value = bio ? 4 : strong ? 3 : 2;
      return { stat: "resistance", value, label: `+${value} de resistência` };
    }
    case "greaves": {
      const value = bio ? 10 : strong ? 8 : 6;
      return { stat: "accuracy", value, label: `+${value} de precisão` };
    }
  }
}

export interface CreationMaterialCost {
  materialId: string;
  quantity: number;
  /** Normal forge material, or the biological category material. */
  role: "normal" | "biologicalFragment" | "elementalCore";
}

export interface CreationCost {
  coins: number;
  /** Normal material (kept for simple callers). */
  materialId: string;
  materialQuantity: number;
  /** Every material slot around the scroll, in display order. */
  materials: CreationMaterialCost[];
  scrollId: string;
}

/**
 * Creation cost: coins + scroll + 3 normal materials of the
 * piece's family/rarity (legendary family for biological).
 * Biological ALSO spends its category material -- Fragmento
 * Biológico for people, Núcleo Elementar for element, both for
 * hybrid. Ordinary creation never spends either (26/12 night).
 */
export function creationCost(
  path: CreationPath,
  rarity: CardRarity,
  armorSubclass: ArmorSubclass = "chestplate",
  scrollId: string = scrollMaterialId(creationPieceType(path), rarity),
  kind: BiologicalKind = "element",
  options: CreationOptions = {}
): CreationCost {
  void options;
  const family =
    path === "weaponPhysical" ||
    path === "weaponElemental" ||
    path === "weaponHybrid" ||
    path === "shieldResistance"
      ? "metal"
      : armorSubclass === "chestplate" || armorSubclass === "greaves"
        ? "leather"
        : "fiber";
  const materialId = forgeMaterialId(
    family,
    rarity === "corrupted" ? "legendary" : (rarity as MaterialRarity)
  );
  const materials: CreationMaterialCost[] = [
    {
      materialId,
      quantity: CREATION.materialQuantity,
      role: "normal",
    },
  ];
  if (rarity === "corrupted") {
    if (kind === "people" || kind === "hybrid")
      materials.push({
        materialId: "corrupted-fragment",
        quantity: CREATION.biologicalMaterialQuantity,
        role: "biologicalFragment",
      });
    if (kind === "element" || kind === "hybrid")
      materials.push({
        materialId: "elemental-core",
        quantity: CREATION.biologicalMaterialQuantity,
        role: "elementalCore",
      });
  }
  return {
    coins:
      rarity === "corrupted"
        ? CREATION.biologicalCoins[kind]
        : CREATION.coins[rarity],
    materialId,
    materialQuantity: CREATION.materialQuantity,
    materials,
    scrollId,
  };
}

const SUBCLASS_NAME: Record<ArmorSubclass, string> = {
  helmet: "Elmo",
  chestplate: "Peitoral",
  gauntlets: "Manoplas",
  greaves: "Perneiras",
};

/** Suggested name that fills the field; the player can rename. */
export function suggestedCreationName(
  path: CreationPath,
  rarity: CardRarity,
  armorSubclass: ArmorSubclass = "chestplate",
  people?: People,
  element?: NexianElement,
  options: CreationOptions = {}
): string {
  const base = options.twoHanded
    ? path === "weaponHybrid"
      ? "Arma Híbrida Colossal"
      : path === "weaponElemental"
        ? "Lança Colossal Forjada"
        : "Espada Colossal Forjada"
    : path === "weaponPhysical"
      ? "Espada Forjada"
      : path === "weaponElemental"
        ? "Lâmina Forjada"
        : path === "weaponHybrid"
          ? "Lâmina Híbrida Forjada"
          : path === "shieldResistance"
            ? "Escudo Forjado"
            : armorSubclass === "gauntlets" &&
                options.gauntletAttackKind === "elemental"
              ? "Manoplas Elementais Forjadas"
              : `${SUBCLASS_NAME[armorSubclass]} Forjad${
                  armorSubclass === "gauntlets" ||
                  armorSubclass === "greaves"
                    ? "as"
                    : "o"
                }`;
  if (rarity === "corrupted" && people && element)
    return `${base} ${PEOPLE_LABELS_PT[people]} de ${CRYSTAL_LABELS[element]}`;
  if (rarity === "corrupted" && people)
    return `${base} ${PEOPLE_LABELS_PT[people]}`;
  if (rarity === "corrupted" && element)
    return `${base} de ${CRYSTAL_LABELS[element]}`;
  return base;
}

const rollIn = (min: number, max: number, random: () => number): number =>
  min + Math.floor(Math.min(0.999999, Math.max(0, random())) * (max - min + 1));

export interface CreationRequest {
  path: CreationPath;
  rarity: CardRarity;
  armorSubclass?: ArmorSubclass;
  /** The scroll whose set recipe this creation follows. */
  scrollId?: string;
  /** Biological only: category from the scroll (people/element/hybrid). */
  kind?: BiologicalKind;
  people?: People;
  element?: NexianElement;
  /** Two-handed weapon recipe (occupies both hands). */
  twoHanded?: boolean;
  /** Gauntlets only: physical OR elemental attack. */
  gauntletAttackKind?: "physical" | "elemental";
  name: string;
}

/**
 * Identity line every biological piece shows (26/12): category,
 * people/element and what it changes. One text for catalog,
 * creation, inventory and battle -- never drifts.
 */
export function biologicalIdentityText(
  kind: BiologicalKind,
  people?: People,
  element?: NexianElement
): string {
  const skill = CREATION.biologicalSkill[kind];
  const chanceText =
    kind === "people"
      ? `${skill.effectChance}% de chance de ativar a passiva`
      : kind === "element"
        ? `${skill.effectChance}% de chance de ativar o efeito de ${CRYSTAL_LABELS[element!]}`
        : `${skill.effectChance}% de chance de ativar a passiva e o efeito de ${CRYSTAL_LABELS[element!]}`;
  const skillText =
    `habilidade nova em batalha: ${biologicalSkillName(kind, people, element)}, ` +
    `${skill.damage} de dano, cooldown ${skill.cooldownRounds}, ` +
    `${chanceText}, usar paga ${skill.hpCostPercent}% do HP`;
  const extraText =
    `mesma raça ou elemento do parceiro paga +${CREATION.biologicalMatchExtra.equip.one}% de HP ao equipar ` +
    `(+${CREATION.biologicalMatchExtra.equip.both}% se os dois)`;
  if (kind === "people")
    return `Biológica de raça ${PEOPLE_LABELS_PT[people!]}: ${skillText}; ${extraText}.`;
  if (kind === "element")
    return `Biológica de elemento ${CRYSTAL_LABELS[element!]}: ${skillText}; ${extraText}.`;
  return `Biológica híbrida ${PEOPLE_LABELS_PT[people!]} de ${CRYSTAL_LABELS[element!]}: ${skillText}; ${extraText}.`;
}

/**
 * Forges the new piece: rolls inside the band shown before
 * spending. The returned card carries its own base snapshot so
 * the improvement forge can re-apply over it after save/load.
 */
export function forgeCreatedCard(
  request: CreationRequest,
  random: () => number = Math.random
): NexianCard {
  const { path, rarity } = request;
  const subclass = request.armorSubclass ?? "chestplate";
  const kind =
    request.kind ?? biologicalKindOf(request.people, request.element) ?? "element";
  const options: CreationOptions = {
    twoHanded: request.twoHanded,
    gauntletAttackKind: request.gauntletAttackKind,
  };
  const twoHanded =
    !!request.twoHanded &&
    (path === "weaponPhysical" ||
      path === "weaponElemental" ||
      path === "weaponHybrid");
  const band = creationBand(path, rarity, subclass, kind, options);
  const main = rollIn(band.mainMin, band.mainMax, random);
  const secondMain =
    path === "weaponHybrid"
      ? rollIn(band.mainMin, band.mainMax, random)
      : main;
  const percent =
    band.percentMax > 0 ? rollIn(band.percentMin, band.percentMax, random) : 0;
  const biological = rarity === "corrupted";
  const stat = creationMainStat(path, subclass, options);
  const secondary = creationSecondary(path, rarity, subclass, kind, options);
  const speedDebuff = twoHanded
    ? rarity === "common"
      ? -4
      : rarity === "rare"
        ? -5
        : -6
    : 0;
  const statsChanges: StatsChanges[] =
    path === "shieldResistance"
      ? []
      : path === "weaponHybrid"
        ? [
            { stat: "physicalAtk", value: main, type: "fixed" },
            { stat: "elementalAtk", value: secondMain, type: "fixed" },
            ...(percent > 0
              ? [
                  {
                    stat: "physicalAtk",
                    value: percent,
                    type: "percentage",
                  } as StatsChanges,
                  {
                    stat: "elementalAtk",
                    value: percent,
                    type: "percentage",
                  } as StatsChanges,
                ]
              : []),
            ...(speedDebuff
              ? [{ stat: "vel", value: speedDebuff, type: "fixed" } as StatsChanges]
              : []),
          ]
        : [
            { stat, value: main, type: "fixed" },
            ...(secondary
              ? [
                  {
                    stat: secondary.stat,
                    value: secondary.value,
                    type: "fixed",
                  } as StatsChanges,
                ]
              : []),
            ...(percent > 0
              ? [{ stat, value: percent, type: "percentage" } as StatsChanges]
              : []),
            ...(speedDebuff
              ? [{ stat: "vel", value: speedDebuff, type: "fixed" } as StatsChanges]
              : []),
          ];
  const effectText =
    path === "shieldResistance"
      ? `Escudo com resistência ${main} — absorve o dano antes do HP`
      : statsChanges
          .map(
            (change) =>
              `${change.value > 0 ? "+" : ""}${change.value}${
                change.type === "percentage" ? "%" : ""
              } de ${STAT_LABEL_PT[change.stat]}`
          )
          .join(", ");
  const biologicalText = biological
    ? ` ${biologicalIdentityText(kind, request.people, request.element)}`
    : "";
  const card: NexianCard = {
    name: request.name.trim(),
    cardType:
      path === "shieldResistance"
        ? "shield"
        : path === "armorDefense" || path === "armorDuration"
          ? "armor"
          : "weapon",
    armorSubclass:
      path === "armorDefense" || path === "armorDuration" ? subclass : undefined,
    corrupted: biological || undefined,
    biological: biological
      ? { kind, people: request.people, element: request.element }
      : undefined,
    manaCost: band.manaCost,
    hpCostPercent: biological
      ? CREATION.biologicalHpCostPercent[kind]
      : undefined,
    rarity,
    durationTurns: band.durationTurns,
    statsChanges,
    type: "equipment",
    description: `${
      biological
        ? `Paga ${CREATION.biologicalHpCostPercent[kind]}% do HP máximo: `
        : ""
    }${twoHanded ? "Duas mãos, " : ""}${effectText} por ${band.durationTurns} rounds.${biologicalText}`,
    slot:
      path === "shieldResistance"
        ? "leftHand"
        : path === "armorDefense" || path === "armorDuration"
          ? ARMOR_SUBCLASS_SLOT[subclass]
          : "rightHand",
    twoHanded: twoHanded || undefined,
    reactive: path === "shieldResistance" ? true : undefined,
    resistancePool: path === "shieldResistance" ? main : undefined,
    modifiers: biological
      ? {
          biologicalSkill: biologicalSkillFor(
            kind,
            request.people,
            request.element
          ),
        }
      : undefined,
    attackKind:
      path === "weaponPhysical"
        ? "physical"
        : path === "weaponElemental"
          ? "elemental"
          : path === "weaponHybrid"
            ? "hybrid"
            : undefined,
    art: biological
      ? "corrupted"
      : path === "shieldResistance"
        ? "shield"
        : path === "armorDefense" || path === "armorDuration"
          ? "armor"
          : twoHanded
            ? "twoHandWeapon"
            : "oneHandWeapon",
    created: {
      path,
      kind: biological ? kind : undefined,
      people: request.people,
      element: request.element,
      twoHanded: twoHanded || undefined,
      gauntletAttackKind:
        subclass === "gauntlets" &&
        (path === "armorDefense" || path === "armorDuration")
          ? request.gauntletAttackKind
          : undefined,
    },
  };
  const reaction = armorReactionForCard(card);
  if (reaction) card.description = `${card.description} ${reaction.label}.`;
  card.baseCard = JSON.parse(JSON.stringify(card)) as NexianCard;
  return card;
}
