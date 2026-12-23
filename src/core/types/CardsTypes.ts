import type { StatsChanges } from "./EffectTypes";
import type { Element, People } from "./Types";

/** Rarity is tied to cost: common 1-2, rare 3-4, legendary 5-8. */
export type CardRarity = "common" | "rare" | "legendary" | "corrupted";

/** The seven card families Humberto approved; each has its own color/symbol. */
export type CardFamily =
  | "oneHandWeapon"
  | "twoHandWeapon"
  | "shield"
  | "armor"
  | "movement"
  | "barrier"
  | "corrupted";

export type EquipmentSlot =
  | "rightHand"
  | "leftHand"
  | "head"
  | "chest"
  | "arms"
  | "legs"
  | "protection";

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
 * only (no human cards). Equipment/protection only: no elemental attack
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
  /** Shield and barrier families can be played in the reaction window. */
  reactive?: boolean;
  /** Defense resistance pool: shield/barrier absorb this much damage
   *  before HP. It is not a stat buff (Humberto, 23/12). */
  barrierPool?: number;
  /** Sincronia Vital: pool = 15 + 30% of current synergy. */
  barrierFromSynergy?: boolean;
  modifiers?: CardModifiers;
  /** Which attack attribute this piece feeds, when it is a weapon. */
  attackKind?: "physical" | "elemental";
  /** Family artwork key under public/assets/cards/. */
  art: string;
}

export function isCorruptedCard(card: NexianCard): boolean {
  return card.family === "corrupted";
}
