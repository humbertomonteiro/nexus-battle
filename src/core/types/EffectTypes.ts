import type { StatType, Target } from "./Types";

export interface Effect {
  name: string;
  target: Target;
  statsChanges: StatsChanges[];
  duration: number | "all";
  chance: number;
  description: string;
}

export interface StatsChanges {
  stat: StatType;
  value: number;
  type: "fixed" | "percentage";
}

export interface ActiveEffect extends Effect {
  remainingTurns: number | "all";
}
