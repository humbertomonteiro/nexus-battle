import type { StatType, Target } from "./Types";
import type { EquipmentSlot } from "./CardsTypes";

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
  /** Remaining barrier absorption pool; damage hits this before HP. */
  barrier?: number;
}

export interface StatsChanges {
  stat: StatType;
  value: number;
  type: "fixed" | "percentage";
}

export interface ActiveEffect extends Effect {
  remainingTurns: number | "all";
}
