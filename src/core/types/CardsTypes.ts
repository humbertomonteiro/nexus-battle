import type { StatsChanges } from "./EffectTypes";
import type { StatType } from "./Types";
import type { Element, TypeEffect, Target } from "./Types";

export type CardRarity = "common" | "rare" | "legendary";

export interface CardUseResult {
  success: boolean;
  message: string;
  effect?: string;
  healApplied?: number;
  damageApplied?: number;
  effectsApplied?: { stat: StatType; value: number }[];
  manaConsumed?: number;
}

export interface NexianCard {
  name: string;
  manaCost: number;
  rarity: CardRarity;
  turnCooldown: number | "all";
  statsChanges: StatsChanges[];
  value: number;
  type: TypeEffect;
  description: string;
  chance: number;
  element?: Element;
  effectsDebuff?: { stat: StatType; value: number }[];
  maximumUses?: number;
  currupted?: boolean;
}
