import type { Element, NexianElement, People, Stats } from "./Types";
import type { Effect, ActiveEffect } from "./EffectTypes";
import type { AttributeTrainingState } from "../services/AttributeTraining";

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

export type SkillAnimationKind =
  | "physical"
  | "projectile"
  | "defensive"
  | "construction"
  | "support";

export interface Skill {
  name: string;
  /** Field choreography: body displacement, projectile, guard stance,
   *  condensed weapon/object construction, or support glow. */
  animation: SkillAnimationKind;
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
  /** Attribute training build (25/12); absent in old saves. */
  training?: AttributeTrainingState;
}
