import type { Element, NexianElement, People, Stats } from "./Types";
import type { Effect, ActiveEffect } from "./EffectTypes";

export type TechniqueGrade = 0 | 1 | 2 | 3 | 4;

export type TechniqueCategory =
  | "physical"
  | "projection"
  | "manipulation"
  | "coating"
  | "construction"
  | "field"
  | "propulsion"
  | "support";

export interface Skill {
  name: string;
  damage: number;
  element: Element;
  effect: Effect;
  turnCooldown: number;
  /** 0 = physical body strike; I-IV = elemental technique grades. */
  grade: TechniqueGrade;
  category: TechniqueCategory;
  /** Elemental healing technique: restores this % of hpMax (self). */
  healPercent?: number;
}

export interface EvolutionRequirement {
  stage: number;
  level: number;
  drop: string;
  newStats: Stats;
  synergy: number;
}

export interface NexianProps {
  name: string;
  people: People;
  element: NexianElement;
  /** Optional second element (predisposition). At most two elements. */
  secondaryElement?: NexianElement;
  stats: Stats;
  evolutionRequirements: EvolutionRequirement[];
  /** Physical strike + techniques grades I-IV. No unique skill. */
  skills: Skill[];
  level: number;
  exp: number;
  stage: number;
  synergy: number;
  temporaryStage?: number;
  temporaryStats?: Stats;
  activeEffects: ActiveEffect[];
}
