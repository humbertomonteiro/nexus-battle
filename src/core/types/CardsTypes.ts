import type { StatsChanges } from "./EffectTypes";
import type { Element, People } from "./Types";

/**
 * Rarity is mostly tied to cost (common 1-2, rare 3-4, legendary
 * 5-7), with a conscious cheap band (Humberto, 23/12): some rare and
 * legendary pieces cost little mana (rare 2, legendary 3-4) and pay
 * for it with a short duration (2-3 rounds) instead of the usual 4+.
 * "corrupted" is the corrupted version's rarity band (own frame and
 * drop chance); the version itself is the `corrupted` flag below.
 */
export type CardRarity = "common" | "rare" | "legendary" | "corrupted";

/**
 * The three card types (Humberto, 23/12, Fase 1): weapon, shield or
 * armor — nothing else. The old movement/perception family is gone
 * (perception became helmets, movement became greaves/gauntlets by
 * effect) and corrupted is no longer a type: it is a version of
 * these types with its own color that pays HP instead of mana.
 */
export type CardType = "weapon" | "shield" | "armor";

/** Armor subclasses, one per armor body slot. */
export type ArmorSubclass = "helmet" | "chestplate" | "gauntlets" | "greaves";

/** Six body slots: helmet, chestplate, gauntlets, greaves, both hands. */
export type EquipmentSlot =
  | "rightHand"
  | "leftHand"
  | "head"
  | "chest"
  | "arms"
  | "legs";

export const ARMOR_SUBCLASS_SLOT: Record<ArmorSubclass, EquipmentSlot> = {
  helmet: "head",
  chestplate: "chest",
  gauntlets: "arms",
  greaves: "legs",
};

/**
 * Positive attributes each armor subclass may grant (Humberto's map,
 * 23/12): helmet accuracy/resistance/human amplification, chestplate
 * defense/resistance/human amplification, gauntlets physical attack/
 * elemental attack/resistance/critical, greaves speed/
 * critical/resistance. "Resistance" is the resistance
 * stat, as armor resistance already worked; human amplification is
 * the humanAmplificationBonusPercent modifier (helmet/chestplate
 * only, converted from the old human guard in Fase 3). Debuffs (the
 * weight/price of a piece) and identity modifiers (passive/element
 * amplifiers) are not positive attributes and stay allowed.
 */
export const ARMOR_ATTRIBUTE_MAP: Record<ArmorSubclass, readonly string[]> = {
  helmet: ["accuracy", "resistance"],
  chestplate: ["def", "resistance"],
  gauntlets: ["physicalAtk", "elementalAtk", "resistance", "critical"],
  greaves: ["vel", "critical", "resistance"],
};

export const AMPLIFICATION_SUBCLASSES: readonly ArmorSubclass[] = [
  "helmet",
  "chestplate",
];

export interface CardUseResult {
  success: boolean;
  message: string;
  effect?: string;
  effectsApplied?: StatsChanges[];
  manaConsumed?: number;
  hpConsumed?: number;
}

/** Extra identity a card can carry beyond flat stat changes. */
export interface CardModifiers {
  /** Amplifies the named people's biological passive by this %. */
  passiveBoost?: { people: People; percent: number };
  /** Amplifies elemental technique damage/healing of these elements. */
  elementBoost?: { elements: Element[]; percent: number };
  /** Amplifies every elemental technique (damage and healing). */
  elementalPowerPercent?: number;
  /** Amplifies elemental healing techniques only. */
  healPowerPercent?: number;
  /** Extra damage % while the target is below the HP threshold. */
  executeBonus?: { hpThresholdPercent: number; percent: number };
  /** On-hit rider: chance to apply a named debuff/DoT to the target. */
  onHit?: {
    chance: number;
    effectName: string;
    duration: number;
    hpPerTurn?: boolean;
    statsChanges: StatsChanges[];
    description: string;
  };
  /** Extra elemental amplification % from the human (Fase 3;
   *  converted from the old guard-speed bonus, 1 guard = +2%). */
  humanAmplificationBonusPercent?: number;
}

/**
 * Cards are stored objects the human materializes on the partner nexian
 * only (no human cards). Equipment only: no elemental attack
 * cards, no heal cards. A corrupted card is a corrupted version of a
 * weapon/shield/armor piece: specific color, pays a high HP cost
 * instead of mana and lasts its rounds like any other card (never
 * self-destructs, never leaves the deck).
 */
export interface NexianCard {
  name: string;
  cardType: CardType;
  /** Armor only: which armor subclass (and body slot) this piece is. */
  armorSubclass?: ArmorSubclass;
  /** Corrupted version of its type: own color, pays HP, not mana. */
  corrupted?: boolean;
  /** Mana cost; corrupted cards use 0 and pay hpCostPercent instead. */
  manaCost: number;
  /** Corrupted only: % of the partner's max HP paid on materialization. */
  hpCostPercent?: number;
  rarity: CardRarity;
  durationTurns: number;
  statsChanges: StatsChanges[];
  type: "equipment";
  description: string;
  slot: EquipmentSlot;
  /** Weapons only: occupies both hands (one-handed otherwise). */
  twoHanded?: boolean;
  /** Shields can be played in the reaction window (only shields react). */
  reactive?: boolean;
  /** Defense resistance pool: a shield absorbs this much damage
   *  before HP. It is not a stat buff (Humberto, 23/12). */
  resistancePool?: number;
  modifiers?: CardModifiers;
  /** Which attack attribute this piece feeds, when it is a weapon. */
  attackKind?: "physical" | "elemental";
  /** Artwork key under public/assets/cards/. */
  art: string;
  /** Forge state applied by the alchemist (Fase 5); absent = 0%.
   *  The record of truth lives on the player (cardForge); this is
   *  the applied result the battle and the frame read. */
  forge?: {
    /** Capacity percentage reached, 0-100. */
    percent: number;
    affixes: ("durable" | "light" | "synergic")[];
    pendingAffixes?: number;
  };
  /** Development access copy (all cards unlocked for testing);
   *  not a real owned copy -- never dismantles. */
  devOnly?: boolean;
  /** Forged by the player (Fase 6): path + biological identity. */
  created?: {
    path: string;
    people?: People;
    element?: Element;
  };
  /** Base snapshot of a created card, so improvement re-applies
   *  over the forged base after save/load (no catalog entry). */
  baseCard?: NexianCard;
}

export function isCorruptedCard(card: NexianCard): boolean {
  return card.corrupted === true || card.rarity === "corrupted";
}
