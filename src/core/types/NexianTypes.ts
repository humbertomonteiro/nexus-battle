import type { Element, NexianElement, People, Stats } from "./Types";
import type { Effect, ActiveEffect } from "./EffectTypes";
import type { AttributeTrainingState } from "../services/AttributeTraining";

export type TechniqueGrade = 0 | 1 | 2 | 3 | 4;

/** Elemental technique grade (Guia 3): I Básico to IV Supremo. */
export type SkillGrade = 1 | 2 | 3 | 4;

/** The six technique categories from Guia 3. */
export type SkillCategory =
  | "projection"
  | "coating"
  | "construction"
  | "field"
  | "propulsion"
  | "manipulation";

export type TechniqueCategory =
  | "physical"
  | SkillCategory
  | "support";

/** Skill rarity: caps the grade, raises elemental effect chance. */
export type SkillRarity = "common" | "rare" | "legendary" | "elite";

/** Stats a category bonus may raise (hpMax is training's domain). */
export type SkillStat =
  | "physicalAtk"
  | "elementalAtk"
  | "def"
  | "vel"
  | "critical"
  | "resistance"
  | "accuracy";

export interface SkillStatBonus {
  stat: SkillStat;
  /** Whole points, always present (grades I-II are integers only). */
  fixed: number;
  /** Contained percent, grades III-IV only (atk/def/vel). */
  percent?: number;
}

/** One mounted skill: element + category + rarity + grade. */
export interface EquippedSkill {
  element: NexianElement;
  category: SkillCategory;
  rarity: SkillRarity;
  grade: SkillGrade;
  /** Manipulation only: the chosen stat. */
  stat?: SkillStat;
  /** Legacy starter name; swapped skills use the catalog name. */
  name?: string;
}

/** The mounted kit: 4 elemental slots beside the physical strike. */
export interface SkillKitState {
  slots: EquippedSkill[];
}

/** Campo support action chosen while mounting the squad (Fase 9). */
export type SupportFieldAction = "restoration" | "debuff" | "rhythm";

/**
 * One configured support (Fase 9): an existing nexian plus one of
 * its existing skills, snapshotted so later kit swaps on that
 * nexian never silently rewrite the squad. Battle use is Fase 10.
 */
export interface SupportSlotState {
  nexianName: string;
  /** Slot the skill came from in that nexian's kit (0-3). */
  skillIndex: number;
  skill: EquippedSkill;
  /** Campo only: restoration, elemental debuff or rhythm. */
  fieldAction?: SupportFieldAction;
  /** Manipulação only: stat chosen while mounting. */
  stat?: SkillStat;
}

export type SkillAnimationKind =
  | "physical"
  | "projectile"
  | "defensive"
  | "construction"
  | "support";

export interface Skill {
  /** Unique per kit slot, so duplicate names keep own cooldowns. */
  id?: string;
  slotIndex?: number;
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
  rarity?: SkillRarity;
  /** Category stat bonuses while equipped (the skill's own effect). */
  statBonuses?: SkillStatBonus[];
  /** Extra points of chance for the element's inherent effect. */
  elementalChanceBonus?: number;
  /** Thalassai biological healing: restores this % of hpMax (self). */
  healPercent?: number;
  /** Campo (26/12): no direct damage; using it raises an area buff.
   *  Legendary/elite fields also cleanse and lightly heal. */
  field?: {
    criticalPoints: number;
    velPercent: number;
    accuracyPoints: number;
    elementalEffectDamagePercent: number;
    durationRounds: number;
    cleanse: boolean;
    healPercent?: number;
  };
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
  /**
   * Fase 8 save marker: absent on pre-evolution saves, whose Ignis
   * stage 1 was the current stage 2 art/stats and migrates up.
   * New/reset saves carry the marker and truly start at stage 1.
   */
  evolutionVersion?: number;
  /**
   * DEV evolution overlay: evolving with the DEV key on lands here
   * and never touches the real stage/stats, like the DEV kit.
   */
  devStage?: number;
  devStats?: Stats;
  /**
   * DEV level overlay (Humberto, 28/12): presets 1/15/35/60/80
   * for testing evolution/opponent scaling. Level, EXP and the
   * level-growth stats live here while the DEV key is on; the
   * real level/EXP/stats are never touched.
   */
  devLevel?: number;
  devExp?: number;
  activeEffects: ActiveEffect[];
  /** Attribute training build (25/12); absent in old saves. */
  training?: AttributeTrainingState;
  /** Mounted skill kit (25/12); absent in old saves (starter kit). */
  skillKit?: SkillKitState;
  /**
   * DEV kit overlay: edits made with the DEV key land here and
   * never touch the real kit, like the DEV relics.
   */
  devSkillKit?: SkillKitState;
}
