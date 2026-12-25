import type { EffectAnimationKind } from "./EffectTypes";

export type TypeEffect = "equipment";

export type Target = "self" | "team" | "enemy" | "teamEnemy" | "all";

/** The 9 elements from the story guides, plus physical (body strike). */
export type Element =
  | "fire"
  | "water"
  | "earth"
  | "wind"
  | "ice"
  | "lightning"
  | "forest"
  | "light"
  | "darkness"
  | "physical";

export type NexianElement = Exclude<Element, "physical">;

/** The 6 peoples from the story guides (singular names on the front). */
export type People =
  | "drakony"
  | "nharuk"
  | "kheprid"
  | "thalassai"
  | "ferani"
  | "etheren";

export type ItemBag = { name: string; quantity: number };

export interface PassiveResult {
  message: string;
  effectApplied: boolean;
  /** Nharuk drain: Battle moves 1 mana between the pairs, if any. */
  drainMana?: boolean;
  /** Defender passive negated the incoming hit (Ilusão/Instinto). */
  dodged?: boolean;
  /** Instinto: share of the would-be damage returned to the attacker. */
  reflectPercent?: number;
  /** Field animation for this proc (25/12). */
  animation?: EffectAnimationKind;
}

export interface Stats {
  hp: number;
  hpMax: number;
  physicalAtk: number;
  elementalAtk: number;
  def: number;
  vel: number;
  critical: number;
  resistance: number;
  /** Hit chance points; 100 is the untrained baseline. */
  accuracy: number;
}

export type StatType =
  | "hp"
  | "physicalAtk"
  | "elementalAtk"
  | "def"
  | "vel"
  | "critical"
  | "resistance"
  | "accuracy";
