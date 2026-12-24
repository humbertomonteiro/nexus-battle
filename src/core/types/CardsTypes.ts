import type { StatsChanges } from "./EffectTypes";
import type { Element, People } from "./Types";

/**
 * Rarity is mostly tied to cost (common 1-2, rare 3-4, legendary
 * 5-7), with a conscious cheap band (Humberto, 23/12): some rare and
 * legendary pieces cost little mana (rare 2, legendary 3-4) and pay
 * for it with a short duration (2-3 rounds) instead of the usual 4+.
 */
export type CardRarity = "common" | "rare" | "legendary" | "corrupted";

/** The six card families; each has its own color/symbol. The old
 *  ward family was removed (23/12): it was a shield without the
 *  hand-slot cost that makes the shield a decision. */
export type CardFamily =
  | "oneHandWeapon"
  | "twoHandWeapon"
  | "shield"
  | "armor"
  | "movement"
  | "corrupted";

/** Six body slots: helmet, chestplate, gauntlets, greaves, both hands. */
export type EquipmentSlot =
  | "rightHand"
  | "leftHand"
  | "head"
  | "chest"
  | "arms"
  | "legs";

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
  /** Extra guard speed in the human-target account (anchor armor). */
  guardSpeedBonus?: number;
}

/**
 * Cards are stored objects the human materializes on the partner nexian
 * only (no human cards). Equipment only: no elemental attack
 * cards, no heal cards. Corrupted cards pay a high HP cost instead of
 * mana and last their rounds like any other card (never self-destruct).
 */
export interface NexianCard {
  name: string;
  family: CardFamily;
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
  twoHanded?: boolean;
  /** Shields can be played in the reaction window (only shields react). */
  reactive?: boolean;
  /** Defense resistance pool: a shield absorbs this much damage
   *  before HP. It is not a stat buff (Humberto, 23/12). */
  resistancePool?: number;
  modifiers?: CardModifiers;
  /** Which attack attribute this piece feeds, when it is a weapon. */
  attackKind?: "physical" | "elemental";
  /** Family artwork key under public/assets/cards/. */
  art: string;
}

export function isCorruptedCard(card: NexianCard): boolean {
  return card.family === "corrupted";
}
