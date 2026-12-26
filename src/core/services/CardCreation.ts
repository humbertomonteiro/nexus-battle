import {
  ARMOR_SUBCLASS_SLOT,
  type ArmorSubclass,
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
 *   piece type (weapon/shield/armor) + rarity set on the scroll
 *   (common 60 coins, rare 180, legendary 600), never gambled and
 *   never chosen below the scroll. Inside the recipe the player
 *   only picks what the type leaves open: weapon physical or
 *   elemental, armor subclass (and defense or duration), shield
 *   nothing. Always + 3 materials of the piece's family/rarity.
 *   Luck lives only inside the effect band shown before
 *   spending -- good or great, never a lost forge.
 * - Gates follow the forge capacity ruler: rare from alchemist
 *   level 10, legendary/biological from 30.
 * - Common/rare are integers only; legendary/biological carry
 *   integer + contained percentage, inside the card ruler caps.
 * - Biological replaces "corrupted" (26/12): renegade weapon of
 *   a people, pays HP instead of mana, one step stronger than
 *   legendary but beatable -- the HP price is paid on every
 *   materialization and the passive amplifier caps (see Nexian).
 *   Its scroll carries piece type + element OR people (no
 *   rarity): the piece is born with that people's passive
 *   amplifier, or with an elemental reaction (element boost for
 *   skills of that element) -- one identity, set on the scroll.
 * - People-passive amplifiers live ONLY on biological pieces
 *   now; ordinary cards lost them (26/12).
 */

export type CreationPath =
  | "weaponPhysical"
  | "weaponElemental"
  | "shieldResistance"
  | "armorDefense"
  | "armorDuration";

export const CREATION_PATH_LABELS: Record<CreationPath, string> = {
  weaponPhysical: "Arma · dano físico",
  weaponElemental: "Arma · dano elemental",
  shieldResistance: "Escudo · resistência",
  armorDefense: "Armadura · stats da peça",
  armorDuration: "Armadura · duração maior",
};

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
  /** HP price of a biological piece (% of partner max HP). */
  biologicalHpCostPercent: 20,
  /** Passive amplifier a biological piece is born with. */
  biologicalPassiveBoostPercent: 50,
  /** Elemental reaction: skill power of the scroll's element. */
  biologicalElementBoostPercent: 10,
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

export const CREATION_PEOPLES: People[] = [
  "drakony", "nharuk", "kheprid", "thalassai", "ferani", "etheren",
];

/** Piece type a scroll recipe is set for. */
export type CreationPieceType = "weapon" | "shield" | "armor";

export const CREATION_PIECE_TYPES: CreationPieceType[] = [
  "weapon", "shield", "armor",
];

/** Paths each piece type leaves open inside its recipe. */
export const CREATION_PATHS_BY_TYPE: Record<CreationPieceType, CreationPath[]> = {
  weapon: ["weaponPhysical", "weaponElemental"],
  shield: ["shieldResistance"],
  armor: ["armorDefense", "armorDuration"],
};

export function creationPieceType(path: CreationPath): CreationPieceType {
  if (path === "shieldResistance") return "shield";
  if (path === "armorDefense" || path === "armorDuration") return "armor";
  return "weapon";
}

/**
 * The recipe set on a scroll: piece type + rarity, or, for a
 * biological scroll, piece type + element OR people (no rarity).
 */
export interface ScrollRecipe {
  scrollId: string;
  pieceType: CreationPieceType;
  rarity: CardRarity;
  people?: People;
  element?: NexianElement;
}

/** Scroll material id for a set recipe. */
export function scrollMaterialId(
  pieceType: CreationPieceType,
  rarity: CardRarity,
  people?: People,
  element?: NexianElement
): string {
  if (rarity === "corrupted")
    return people
      ? `scroll-biological-${pieceType}-people-${people}`
      : `scroll-biological-${pieceType}-element-${element}`;
  return `scroll-${pieceType}-${rarity}`;
}

/** Reads the set recipe back from a scroll id (null: not a scroll). */
export function parseScrollId(id: string): ScrollRecipe | null {
  const ordinary = /^scroll-(weapon|shield|armor)-(common|rare|legendary)$/.exec(id);
  if (ordinary)
    return {
      scrollId: id,
      pieceType: ordinary[1] as CreationPieceType,
      rarity: ordinary[2] as CardRarity,
    };
  const biological =
    /^scroll-biological-(weapon|shield|armor)-(people|element)-([a-z]+)$/.exec(id);
  if (!biological) return null;
  const pieceType = biological[1] as CreationPieceType;
  if (biological[2] === "people") {
    const people = biological[3] as People;
    if (!CREATION_PEOPLES.includes(people)) return null;
    return { scrollId: id, pieceType, rarity: "corrupted", people };
  }
  const element = biological[3] as NexianElement;
  if (!(element in CRYSTAL_LABELS)) return null;
  return { scrollId: id, pieceType, rarity: "corrupted", element };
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
 * Effect band per path + rarity, inside the 25/12 card ruler:
 * common integer, rare integer well above common, legendary
 * integer + %, biological one step above legendary (paid in HP).
 */
export function creationBand(
  path: CreationPath,
  rarity: CardRarity,
  armorSubclass: ArmorSubclass = "chestplate"
): CreationBand {
  // Card rules 26/12: stats by piece, common max 1 stat (mana 1,
  // duration 4+), rare max 2 (mana 2, duration 4+), legendary /
  // biological min 2 flat + 1 percentage (shield pool excepted),
  // duration 3-5 with more mana = more duration.
  const mainStat = creationMainStat(path, armorSubclass);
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
  if (path === "armorDuration") {
    // Longer duration trades a little main stat.
    mainMin = Math.max(1, mainMin - 1);
    mainMax = Math.max(mainMin, mainMax - 1);
  }
  const percent =
    rarity === "legendary"
      ? { min: 8, max: 12 }
      : rarity === "corrupted"
        ? { min: 12, max: 18 }
        : { min: 0, max: 0 };
  const manaCost =
    rarity === "common"
      ? 1
      : rarity === "rare"
        ? 2
        : rarity === "legendary"
          ? path === "armorDuration"
            ? 5
            : 4
          : 0;
  const durationTurns =
    rarity === "legendary"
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
  const secondary = creationSecondary(path, rarity, armorSubclass);
  const percentText =
    percent.max > 0 && path !== "shieldResistance"
      ? ` e +${percent.min}% a +${percent.max}%`
      : "";
  const mainLabel =
    path === "shieldResistance"
      ? "resistência do escudo"
      : STAT_LABEL_PT[mainStat];
  return {
    mainMin,
    mainMax,
    percentMin: path === "shieldResistance" ? 0 : percent.min,
    percentMax: path === "shieldResistance" ? 0 : percent.max,
    manaCost,
    durationTurns,
    label: `${mainLabel} +${mainMin} a +${mainMax}${percentText}${
      secondary ? ` · ${secondary.label}` : ""
    } · ${
      rarity === "corrupted"
        ? `paga ${CREATION.biologicalHpCostPercent}% do HP`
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
  armorSubclass: ArmorSubclass = "chestplate"
): StatsChanges["stat"] {
  if (path === "weaponPhysical") return "physicalAtk";
  if (path === "weaponElemental") return "elementalAtk";
  if (path === "shieldResistance") return "resistance";
  switch (armorSubclass) {
    case "helmet":
      return "accuracy";
    case "chestplate":
      return "def";
    case "gauntlets":
      return "physicalAtk";
    case "greaves":
      return "vel";
  }
}

/**
 * Second flat stat (rare and above; common has max 1, shield pool
 * only). Critical/resistance are half in points, accuracy double.
 */
export function creationSecondary(
  path: CreationPath,
  rarity: CardRarity,
  armorSubclass: ArmorSubclass = "chestplate"
): { stat: StatsChanges["stat"]; value: number; label: string } | null {
  if (rarity === "common" || path === "shieldResistance") return null;
  const strong = rarity === "legendary" || rarity === "corrupted";
  const bio = rarity === "corrupted";
  if (path === "weaponPhysical" || path === "weaponElemental") {
    const value = bio ? 4 : strong ? 3 : 2;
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

export interface CreationCost {
  coins: number;
  materialId: string;
  materialQuantity: number;
  scrollId: string;
}

/** Material family a created piece spends (same map as dismantle). */
export function creationCost(
  path: CreationPath,
  rarity: CardRarity,
  armorSubclass: ArmorSubclass = "chestplate",
  scrollId: string = scrollMaterialId(creationPieceType(path), rarity)
): CreationCost {
  const materialId =
    rarity === "corrupted"
      ? "corrupted-fragment"
      : forgeMaterialId(
          path === "weaponPhysical" ||
            path === "weaponElemental" ||
            path === "shieldResistance"
            ? "metal"
            : armorSubclass === "chestplate" || armorSubclass === "greaves"
              ? "leather"
              : "fiber",
          rarity as MaterialRarity
        );
  return {
    coins: CREATION.coins[rarity],
    materialId,
    materialQuantity: CREATION.materialQuantity,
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
  element?: NexianElement
): string {
  const base =
    path === "weaponPhysical"
      ? "Espada Forjada"
      : path === "weaponElemental"
        ? "Lâmina Forjada"
        : path === "shieldResistance"
          ? "Escudo Forjado"
          : `${SUBCLASS_NAME[armorSubclass]} Forjad${
              armorSubclass === "gauntlets" || armorSubclass === "greaves"
                ? "as"
                : "o"
            }`;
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
  /** Biological only: element OR people, from the scroll. */
  people?: People;
  element?: NexianElement;
  name: string;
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
  const band = creationBand(path, rarity, subclass);
  const main = rollIn(band.mainMin, band.mainMax, random);
  const percent =
    band.percentMax > 0 ? rollIn(band.percentMin, band.percentMax, random) : 0;
  const biological = rarity === "corrupted";
  const stat = creationMainStat(path, subclass);
  const secondary = creationSecondary(path, rarity, subclass);
  const statsChanges: StatsChanges[] =
    path === "shieldResistance"
      ? []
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
        ];
  const mainLabel = STAT_LABEL_PT[stat];
  const effectText =
    path === "shieldResistance"
      ? `Escudo com resistência ${main} — absorve o dano antes do HP`
      : `+${main} de ${mainLabel}${secondary ? ` e ${secondary.label}` : ""}${percent > 0 ? ` e +${percent}% de ${mainLabel}` : ""}`;
  const biologicalText = !biological
    ? ""
    : request.people
      ? ` Biológica ${PEOPLE_LABELS_PT[request.people]}: ${
          PASSIVE_LABELS_PT[request.people]
        } ${CREATION.biologicalPassiveBoostPercent}% mais forte.`
      : request.element
        ? ` Biológica de ${CRYSTAL_LABELS[request.element]}: habilidades de ${
            CRYSTAL_LABELS[request.element]
          } +${CREATION.biologicalElementBoostPercent}%.`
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
    manaCost: band.manaCost,
    hpCostPercent: biological ? CREATION.biologicalHpCostPercent : undefined,
    rarity,
    durationTurns: band.durationTurns,
    statsChanges,
    type: "equipment",
    description: `${
      biological
        ? `Paga ${CREATION.biologicalHpCostPercent}% do HP máximo: `
        : ""
    }${effectText} por ${band.durationTurns} rounds.${biologicalText}`,
    slot:
      path === "shieldResistance"
        ? "leftHand"
        : path === "armorDefense" || path === "armorDuration"
          ? ARMOR_SUBCLASS_SLOT[subclass]
          : "rightHand",
    reactive: path === "shieldResistance" ? true : undefined,
    resistancePool: path === "shieldResistance" ? main : undefined,
    modifiers: biological
      ? {
          passiveBoost:
            request.people
              ? {
                  people: request.people,
                  percent: CREATION.biologicalPassiveBoostPercent,
                }
              : undefined,
          elementBoost: request.element
            ? {
                elements: [request.element],
                percent: CREATION.biologicalElementBoostPercent,
              }
            : undefined,
        }
      : undefined,
    attackKind:
      path === "weaponPhysical"
        ? "physical"
        : path === "weaponElemental"
          ? "elemental"
          : undefined,
    art: biological
      ? "corrupted"
      : path === "shieldResistance"
        ? "shield"
        : path === "armorDefense" || path === "armorDuration"
          ? "armor"
          : "oneHandWeapon",
    created: {
      path,
      people: request.people,
      element: request.element,
    },
  };
  const reaction = armorReactionForCard(card);
  if (reaction) card.description = `${card.description} ${reaction.label}.`;
  card.baseCard = JSON.parse(JSON.stringify(card)) as NexianCard;
  return card;
}
