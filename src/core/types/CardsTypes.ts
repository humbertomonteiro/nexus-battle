import type { StatsChanges } from "./EffectTypes";
import type { NexianElement, People } from "./Types";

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
 * 23/12): helmet accuracy/resistance/critical, chestplate defense/
 * resistance (the big defense piece), gauntlets physical OR elemental
 * attack + resistance (never both attacks), greaves speed/accuracy/
 * resistance (Humberto, 26/12 card rules). Weapon: physical attack,
 * elemental attack and critical (both attacks may coexist). Shield:
 * resistance pool only. Debuffs are speed-only, on the wearer, as the
 * price of an out-of-curve piece. Identity modifiers (passive/element
 * amplifiers) live only on biological pieces.
 */
export const ARMOR_ATTRIBUTE_MAP: Record<ArmorSubclass, readonly string[]> = {
  helmet: ["accuracy", "resistance", "critical"],
  chestplate: ["def", "resistance"],
  gauntlets: ["physicalAtk", "elementalAtk", "resistance"],
  greaves: ["vel", "accuracy", "resistance"],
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

/**
 * Biological categories (Humberto, 26/12, canon-faithful): in the
 * story the human wears the biological weapon to gain a people's
 * effect and/or an elemental skill. In the game the human does not
 * fight, so the piece carries it:
 * - "people": a new battle skill with the people's effect and no
 *   element (plus the passive amplifier), weaker, lower HP price.
 * - "element": a new battle skill of the element, with the
 *   element's effect chance -- stronger.
 * - "hybrid": ONE battle skill carrying both effects, very
 *   powerful, higher HP price, scroll is story-rare.
 * Every biological piece opens its skill in battle (Humberto,
 * 26/12): using it pays a smaller HP parcel, never synergy.
 * Same people/element as the partner nexian pays extra HP
 * (both together, more still) -- repeated power costs more.
 */
export type BiologicalKind = "people" | "element" | "hybrid";

export interface BiologicalIdentity {
  kind: BiologicalKind;
  people?: People;
  element?: NexianElement;
}

/** Extra identity a card can carry beyond flat stat changes. */
export interface CardModifiers {
  /** Amplifies the named people's biological passive by this %. */
  passiveBoost?: { people: People; percent: number };
  /**
   * The piece's own battle skill (every biological category):
   * equipped, it opens a new skill in battle beyond the stats.
   * People = people's effect, no element; element = element's
   * effect; hybrid = one skill with both effects. Using it pays
   * hpCostPercent of max HP (smaller than equipping).
   */
  biologicalSkill?: {
    kind: BiologicalKind;
    people?: People;
    element?: NexianElement;
    /** Skill base damage (added to physical/elemental attack). */
    damage: number;
    cooldownRounds: number;
    /** % of max HP paid per use, before same-people/element extra. */
    hpCostPercent: number;
    /** Chance % of the people/element effect proccing. */
    effectChance: number;
  };
  /** Legacy shape (pre habilidade biológica): read-only fallback. */
  elementalSkill?: {
    element: NexianElement;
    damage: number;
    synergyCost: number;
    cooldownRounds: number;
  };
  /** Amplifies elemental technique damage/healing of these elements. */
  elementBoost?: { elements: NexianElement[]; percent: number };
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
  /** Biological identity: people / element / hybrid (26/12). */
  biological?: BiologicalIdentity;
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
    kind?: BiologicalKind;
    people?: People;
    element?: NexianElement;
  };
  /** Base snapshot of a created card, so improvement re-applies
   *  over the forged base after save/load (no catalog entry). */
  baseCard?: NexianCard;
}

export function isCorruptedCard(card: NexianCard): boolean {
  return card.corrupted === true || card.rarity === "corrupted";
}
