import type { Element, NexianElement, Stats } from "./Types";
import type { Effect, ActiveEffect } from "./EffectTypes";

export type RaceName =
  | "dragon"
  | "meca"
  | "fairy"
  | "demon"
  | "elemental"
  | "beast"
  | "insectoid"
  | "mythical";

export interface Skill {
  name: string;
  damage: number;
  element: Element;
  effect: Effect;
  turnCooldown: number;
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
  race: RaceName;
  element: NexianElement;
  stats: Stats;
  evolutionRequirements: EvolutionRequirement[];
  skills: Skill[];
  level: number;
  exp: number;
  stage: number;
  synergy: number;
  temporaryStage?: number;
  temporaryStats?: Stats;
  activeEffects: ActiveEffect[];
  uniqueSkill: Skill;
  energyUniqueSkill?: number;
  energyUniqueSkillMax?: number;
}
