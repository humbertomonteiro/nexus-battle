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
 * Etapa 2.2: slots with substitution/discard, real duration counters,
 * rising mana and barrier pools. Reactive window UI lands in 2.3.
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
  /** Barrier absorption pool (protection slot; Fortaleza chest too). */
  barrierPool?: number;
  /**
   * Sincronia Vital: pool proportional to current battle synergy
   * (15 + 30% of synergy, so 15 at 0 and 45 at 100) instead of fixed.
   */
  barrierFromSynergy?: boolean;
  maximumUses?: number;
  corrupted?: boolean;
}
