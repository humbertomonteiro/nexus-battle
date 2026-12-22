export type TypeEffect = "damage" | "heal" | "equipment" | "buff" | "debuff";

export type Target = "self" | "team" | "enemy" | "teamEnemy" | "all";

export type Element =
  | "fire"
  | "water"
  | "air"
  | "earth"
  | "ice"
  | "metal"
  | "electric"
  | "forest"
  | "light"
  | "shadow"
  | "any";

export type NexianElement = Exclude<Element, "any">;

export type ItemBag = { name: string; quantity: number };

export interface PassiveResult {
  message: string;
  effectApplied: boolean;
}

export interface Stats {
  hp: number;
  hpMax: number;
  atk: number;
  def: number;
  vel: number;
  critical: number;
  agility: number;
  resistanceElemental: number;
}

export type StatType =
  | "hp"
  | "atk"
  | "def"
  | "vel"
  | "critical"
  | "agility"
  | "resistanceElemental";
