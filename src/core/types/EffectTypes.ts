import type { StatType, Target } from "./Types";
import type { CardModifiers, EquipmentSlot } from "./CardsTypes";

export interface Effect {
  name: string;
  target: Target;
  statsChanges: StatsChanges[];
  duration: number | "all";
  chance: number;
  description: string;
  /** HP aplicado a cada turno (DoT). Sem isso, HP aplica uma vez só. */
  hpPerTurn?: boolean;
  /** Equipment card occupying a body slot (Etapa 2.2). */
  slot?: EquipmentSlot;
  /** Name of the card that materialized this equipment. */
  cardName?: string;
  /** Two-handed weapon: occupies rightHand + leftHand. */
  twoHanded?: boolean;
  /** Remaining shield/barrier resistance; damage hits this before HP. */
  barrier?: number;
  /** Resistance when materialized, for wear/crack display. */
  barrierMax?: number;
  /** Extra duration counters already lost to powerful hits. */
  defenseWear?: number;
  /** Shield (hand) vs barrier (protection) presentation. */
  defenseKind?: "shield" | "barrier";
  /** Card identity modifiers carried by equipped items. */
  modifiers?: CardModifiers;
}

export interface StatsChanges {
  stat: StatType;
  value: number;
  type: "fixed" | "percentage";
}

export interface ActiveEffect extends Effect {
  remainingTurns: number | "all";
}

/**
 * Anything that can bear active effects/equipment: the nexian partner
 * and the human alchemist (Etapa 2.3). Structural, so both satisfy it.
 */
export interface EffectBearer {
  name: string;
  stats: { hp: number; hpMax: number };
  activeEffects: ActiveEffect[];
  setEffects(effects: ActiveEffect[]): void;
}
