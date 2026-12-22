import type { StatsChanges } from "./EffectTypes";

export type CardRarity = "common" | "rare" | "legendary";

export type EquipmentSlot =
  | "rightHand"
  | "leftHand"
  | "head"
  | "chest"
  | "arms"
  | "legs"
  | "protection";

export type CardTarget = "partner" | "human" | "either";

export interface CardUseResult {
  success: boolean;
  message: string;
  effect?: string;
  effectsApplied?: StatsChanges[];
  manaConsumed?: number;
}

/**
 * Cards are stored objects the human materializes: equipment/protection
 * only. No elemental attack cards, no heal cards, no card element.
 * Slot/substitution/reactive rules land in Etapa 2.2/2.3; the data
 * already carries slot, duration and the new mana curve costs.
 */
export interface NexianCard {
  name: string;
  manaCost: number;
  rarity: CardRarity;
  durationTurns: number | "all";
  statsChanges: StatsChanges[];
  type: "equipment";
  description: string;
  slot: EquipmentSlot;
  twoHanded?: boolean;
  target: CardTarget;
  reactive?: boolean;
  maximumUses?: number;
  corrupted?: boolean;
}
