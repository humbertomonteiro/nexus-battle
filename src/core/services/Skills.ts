import type {
  EquippedSkill,
  Skill,
  SkillCategory,
  SkillGrade,
  SkillKitState,
  SkillRarity,
  SkillStat,
  SkillStatBonus,
} from "../types/NexianTypes";
import type { NexianElement, People } from "../types/Types";
import { CRYSTAL_LABELS } from "./Economy";
import { elementalEffectShortText } from "./ElementalEffects";

/**
 * Nexian skills (Humberto, 25/12): a skill is element + category +
 * grade, faithful to Guia 3 of the book. The kit is mounted only
 * inside the nexian's own elements (primary + secondary).
 *
 * - Category gives the skill's own effect: stat bonuses that stay
 *   on while the skill is equipped (the nexian's build, beside
 *   attribute training). Grades I-II are whole numbers only;
 *   III-IV may add a contained percent. Existing ceilings still
 *   rule (defense 50, critical 50, reduction floor).
 * - Rarity raises the chance of the ELEMENT's inherent effect
 *   (separate from the category bonus) and caps the grade:
 *   common up to II, rare up to III, legendary and elite up to IV.
 *   Elite guarantees the elemental effect, stronger, and never
 *   cools down in under 2 rounds (Humberto, 26/12): a grade I
 *   elite lightning skill electrocuted every single round.
 * - Grade rises with generic Essência Elemental. Swapping a skill
 *   costs 1 Cristal Elemental of the NEW skill's element and rolls
 *   the new rarity; the grade restarts at I.
 * - Strong healing is biological to the thalassai (book canon):
 *   only a thalassai's water Manipulation heals. Forest/light/water
 *   keep only their light inherent elemental effect.
 * - The old kit's per-skill chance effect is gone: one skill, one
 *   own effect (category stats) plus the element's effect.
 * - Campo deals NO direct damage (Humberto, 26/12): using it raises
 *   an area buff (critical, speed, accuracy, elemental-effect
 *   damage) and rolls the element's effect. Cleanse + light heal
 *   belong only to legendary/elite fields; strong healing stays
 *   thalassai biology. The field buff lasts longer than other
 *   techniques (no damage): 3 rounds at grades I-II, 4 at III-IV,
 *   with cooldown one round past the duration so it never stays
 *   permanent for free.
 * - Display name (Humberto, 26/12): category + element + rarity
 *   + grade, common without the rarity word -- "Campo de Água
 *   raro II", "Projeção de Fogo lendário III", "Revestimento de
 *   Raio elite IV". Proper names return only with story scrolls.
 *
 * Every number lives in SKILLS below for his approval.
 */

export const SKILL_CATEGORIES: SkillCategory[] = [
  "projection",
  "coating",
  "construction",
  "field",
  "propulsion",
  "manipulation",
];

export const SKILL_RARITIES: SkillRarity[] = [
  "common",
  "rare",
  "legendary",
  "elite",
];

/** Stats a Manipulation skill may choose (any stat, weaker). */
export const MANIPULATION_STATS: SkillStat[] = [
  "physicalAtk",
  "elementalAtk",
  "def",
  "vel",
  "critical",
  "resistance",
  "accuracy",
];

export const SKILLS = {
  /** Elemental slots in the kit (beside the physical strike). */
  slots: 4,
  /** Damage by grade I-IV (below the old ladder: the category
   *  stat bonus and the elemental proc ride on top now). */
  damageByGrade: { 1: 16, 2: 21, 3: 27, 4: 34 } as Record<SkillGrade, number>,
  /** Cooldown (rounds) by grade: stronger grade, longer wait. */
  cooldownByGrade: { 1: 1, 2: 2, 3: 3, 4: 4 } as Record<SkillGrade, number>,
  /** Elite floor: guaranteed effect never repeats every round. */
  eliteMinCooldown: 2,
  /** Thalassai water Manipulation heal, % of hpMax by grade. */
  thalassaiHealByGrade: { 1: 10, 2: 15, 3: 18, 4: 22 } as Record<SkillGrade, number>,
  /** Campo area buff on use, by grade (refreshable). */
  fieldBuffByGrade: {
    1: { criticalPoints: 2, velPercent: 4, accuracyPoints: 4, elementalEffectDamagePercent: 10 },
    2: { criticalPoints: 3, velPercent: 6, accuracyPoints: 6, elementalEffectDamagePercent: 15 },
    3: { criticalPoints: 4, velPercent: 8, accuracyPoints: 8, elementalEffectDamagePercent: 20 },
    4: { criticalPoints: 5, velPercent: 10, accuracyPoints: 10, elementalEffectDamagePercent: 25 },
  } as Record<SkillGrade, { criticalPoints: number; velPercent: number; accuracyPoints: number; elementalEffectDamagePercent: number }>,
  /** Campo buff duration by grade: longer, it deals no damage. */
  fieldDurationByGrade: { 1: 3, 2: 3, 3: 4, 4: 4 } as Record<SkillGrade, number>,
  /** Legendary/elite Campo light heal, % of hpMax by grade. */
  fieldHealPercentByGrade: {
    legendary: { 1: 4, 2: 5, 3: 6, 4: 8 },
    elite: { 1: 6, 2: 7, 3: 8, 4: 10 },
  } as Record<"legendary" | "elite", Record<SkillGrade, number>>,
  /** Highest grade each rarity reaches. */
  gradeCapByRarity: {
    common: 2,
    rare: 3,
    legendary: 4,
    elite: 4,
  } as Record<SkillRarity, SkillGrade>,
  /**
   * Extra chance (points) of the element's inherent effect.
   * Common keeps the base chance; elite guarantees it (100).
   */
  elementalChanceBonusByRarity: {
    common: 0,
    rare: 10,
    legendary: 20,
    elite: 100,
  } as Record<SkillRarity, number>,
  /** Essência Elemental to raise grade I->II, II->III, III->IV. */
  essenceCostByGrade: { 1: 1, 2: 2, 3: 4 } as Record<number, number>,
  essenceMaterialId: "elemental-essence",
  /** Cristais Elementais of the new element per swap. */
  crystalCostPerSwap: 1,
  /** Rarity roll when swapping (percent). */
  swapRarityRoll: { common: 50, rare: 32, legendary: 14, elite: 4 } as Record<
    SkillRarity,
    number
  >,
} as const;

export const GRADE_LABELS: Record<SkillGrade, string> = {
  1: "I Básico",
  2: "II Desenvolvido",
  3: "III Avançado",
  4: "IV Supremo",
};

export const CATEGORY_LABELS: Record<SkillCategory, string> = {
  projection: "Projeção",
  coating: "Revestimento",
  construction: "Construção",
  field: "Campo",
  propulsion: "Propulsão",
  manipulation: "Manipulação",
};

export const RARITY_LABELS: Record<SkillRarity, string> = {
  common: "Comum",
  rare: "Rara",
  legendary: "Lendária",
  elite: "Elite",
};

export const SKILL_STAT_LABELS: Record<SkillStat, string> = {
  physicalAtk: "ATK físico",
  elementalAtk: "ATK elemental",
  def: "Defesa",
  vel: "Velocidade",
  critical: "Crítico",
  resistance: "Resistência",
  accuracy: "Precisão",
};

const fixed = (stat: SkillStat, value: number): SkillStatBonus => ({
  stat,
  fixed: value,
});
const fixedPct = (
  stat: SkillStat,
  value: number,
  percent: number
): SkillStatBonus => ({ stat, fixed: value, percent });

/**
 * Category stat bonuses by grade. Specialized categories beat
 * Manipulation in their own stats; Manipulation picks any single
 * stat and stays below the specialist. Critical/resistance/
 * accuracy bonuses are points; percent only rides atk/def/vel.
 */
const CATEGORY_BONUSES: Record<
  Exclude<SkillCategory, "manipulation">,
  Record<SkillGrade, SkillStatBonus[]>
> = {
  // Projeção = crítico + ataque elemental.
  projection: {
    1: [fixed("critical", 2), fixed("elementalAtk", 1)],
    2: [fixed("critical", 3), fixed("elementalAtk", 2)],
    3: [fixed("critical", 4), fixedPct("elementalAtk", 2, 2)],
    4: [fixed("critical", 5), fixedPct("elementalAtk", 3, 3)],
  },
  // Revestimento = resistência + defesa.
  coating: {
    1: [fixed("resistance", 2), fixed("def", 1)],
    2: [fixed("resistance", 3), fixed("def", 2)],
    3: [fixed("resistance", 4), fixedPct("def", 2, 2)],
    4: [fixed("resistance", 5), fixedPct("def", 3, 3)],
  },
  // Construção = ataque elemental + ataque físico + defesa +
  // resistência (Humberto, 26/12: a forma construída também
  // protege). Defesa/resistência abaixo do Revestimento,
  // especialista nelas (res 2/3/4/5 e def 1/2/2+2%/3+3% lá).
  construction: {
    1: [fixed("elementalAtk", 1), fixed("physicalAtk", 1), fixed("def", 1), fixed("resistance", 1)],
    2: [fixed("elementalAtk", 2), fixed("physicalAtk", 1), fixed("def", 1), fixed("resistance", 1)],
    3: [fixedPct("elementalAtk", 3, 2), fixedPct("physicalAtk", 2, 1), fixedPct("def", 1, 1), fixed("resistance", 2)],
    4: [fixedPct("elementalAtk", 4, 3), fixedPct("physicalAtk", 2, 2), fixedPct("def", 1, 2), fixed("resistance", 2)],
  },
  // Campo = velocidade + precisão + ataque elemental + crítico
  // (Humberto, 26/12), sem dano direto: o buff de área ao usar
  // está em SKILLS.fieldBuffByGrade. ATK elemental abaixo da
  // Projeção/Construção e crítico abaixo da Projeção/Propulsão.
  field: {
    1: [fixed("vel", 1), fixed("accuracy", 2), fixed("elementalAtk", 1), fixed("critical", 1)],
    2: [fixed("vel", 2), fixed("accuracy", 3), fixed("elementalAtk", 1), fixed("critical", 2)],
    3: [fixedPct("vel", 2, 2), fixed("accuracy", 4), fixedPct("elementalAtk", 2, 1), fixed("critical", 2)],
    4: [fixedPct("vel", 3, 3), fixed("accuracy", 6), fixedPct("elementalAtk", 2, 2), fixed("critical", 3)],
  },
  // Propulsão = crítico + ataque físico + ataque elemental +
  // velocidade (Humberto, 26/12: impulso também move o corpo).
  // Velocidade abaixo do Campo, especialista nela (+1/+2/+2 e
  // +2%/+3 e +3% lá; aqui +1 fixo, percentual contido III-IV).
  propulsion: {
    1: [fixed("critical", 1), fixed("physicalAtk", 1), fixed("elementalAtk", 1), fixed("vel", 1)],
    2: [fixed("critical", 2), fixed("physicalAtk", 1), fixed("elementalAtk", 1), fixed("vel", 1)],
    3: [fixed("critical", 3), fixedPct("physicalAtk", 2, 1), fixedPct("elementalAtk", 2, 1), fixedPct("vel", 1, 1)],
    4: [fixed("critical", 4), fixedPct("physicalAtk", 2, 2), fixedPct("elementalAtk", 2, 2), fixedPct("vel", 1, 2)],
  },
};

/** Manipulation: any one stat, below the specialized category. */
function manipulationBonus(stat: SkillStat, grade: SkillGrade): SkillStatBonus[] {
  if (stat === "critical" || stat === "resistance")
    return [fixed(stat, grade)]; // +1/+2/+3/+4, specialist reaches +5
  if (stat === "accuracy")
    return [fixed(stat, [1, 2, 3, 5][grade - 1])]; // Campo reaches +6
  // atk/def/vel: +1/+1/+2/+3 whole points, specialist reaches
  // +3/+4 fixed plus percent on top.
  return [fixed(stat, [1, 1, 2, 3][grade - 1])];
}

export function skillStatBonuses(skill: EquippedSkill): SkillStatBonus[] {
  if (skill.category === "manipulation")
    return manipulationBonus(skill.stat ?? "elementalAtk", skill.grade);
  return CATEGORY_BONUSES[skill.category][skill.grade].map((b) => ({ ...b }));
}

export function bonusText(bonuses: SkillStatBonus[]): string {
  return bonuses
    .map((b) => {
      const pct = b.percent ? ` e +${b.percent}%` : "";
      const points =
        b.stat === "critical" || b.stat === "resistance" || b.stat === "accuracy"
          ? " pontos"
          : "";
      return `+${b.fixed}${points}${pct} de ${SKILL_STAT_LABELS[b.stat]}`;
    })
    .join(", ");
}

const GRADE_ROMAN: Record<SkillGrade, string> = {
  1: "I",
  2: "II",
  3: "III",
  4: "IV",
};

/** Rarity word inside the display name; common stays silent. */
const RARITY_NAME_WORD: Record<SkillRarity, string> = {
  common: "",
  rare: "raro",
  legendary: "lendário",
  elite: "elite",
};

/**
 * Display name (Humberto, 26/12): category + element + rarity +
 * grade, common without the rarity word. The plaque then needs
 * only the cooldown seal.
 */
export function catalogSkillName(
  element: NexianElement,
  category: SkillCategory,
  rarity: SkillRarity,
  grade: SkillGrade
): string {
  const rarityWord = RARITY_NAME_WORD[rarity];
  return `${CATEGORY_LABELS[category]} de ${CRYSTAL_LABELS[element]}${rarityWord ? ` ${rarityWord}` : ""} ${GRADE_ROMAN[grade]}`;
}

/** Display name of one equipped slot. */
export const equippedSkillName = (skill: EquippedSkill): string =>
  catalogSkillName(skill.element, skill.category, skill.rarity, skill.grade);

export const isThalassaiHeal = (
  people: People,
  skill: EquippedSkill
): boolean =>
  people === "thalassai" &&
  skill.element === "water" &&
  skill.category === "manipulation";

const ANIMATION_BY_CATEGORY: Record<SkillCategory, Skill["animation"]> = {
  projection: "projectile",
  coating: "physical",
  construction: "construction",
  field: "support",
  propulsion: "physical",
  manipulation: "projectile",
};

/** Campo activation payload; cleanse/light heal only legendary+. */
export function fieldSkillPayload(equipped: EquippedSkill) {
  if (equipped.category !== "field") return undefined;
  const high = equipped.rarity === "legendary" || equipped.rarity === "elite";
  return {
    ...SKILLS.fieldBuffByGrade[equipped.grade],
    durationRounds: SKILLS.fieldDurationByGrade[equipped.grade],
    cleanse: high,
    healPercent: high
      ? SKILLS.fieldHealPercentByGrade[equipped.rarity as "legendary" | "elite"][equipped.grade]
      : undefined,
  };
}

/** Short Campo line for plaque/arena: no damage, area buff. */
export function fieldSkillShortText(skill: Skill): string | null {
  if (!skill.field) return null;
  const f = skill.field;
  const base = `sem dano · buff de área +${f.criticalPoints} Crítico, +${f.velPercent}% Vel, +${f.accuracyPoints} Precisão, +${f.elementalEffectDamagePercent}% efeito elemental (${f.durationRounds} rounds)`;
  return f.cleanse
    ? `${base} · limpa efeitos negativos e cura leve de ${f.healPercent}%`
    : base;
}

/** Resolves one equipped slot into the battle Skill shape. */
export function resolveEquippedSkill(
  people: People,
  equipped: EquippedSkill,
  slotIndex: number
): Skill {
  const heal = isThalassaiHeal(people, equipped);
  const field = fieldSkillPayload(equipped);
  const bonuses = skillStatBonuses(equipped);
  const chanceBonus = SKILLS.elementalChanceBonusByRarity[equipped.rarity];
  // Short skill text (Humberto, 25/12): effect verb + real chance.
  const elementText = `${elementalEffectShortText(
    equipped.element,
    chanceBonus,
    equipped.rarity === "elite"
  )}.`;
  // Thalassai heal: strong biology, short 2-round wait.
  // Campo: cooldown one round past the buff duration, so the
  // longer field always has a gap before it can open again.
  // Elite: never under the floor, whatever the grade, so the
  // guaranteed elemental effect always leaves a breathing round.
  const baseCooldown = heal
    ? 2
    : field
      ? field.durationRounds + 1
      : SKILLS.cooldownByGrade[equipped.grade];
  const turnCooldown =
    equipped.rarity === "elite"
      ? Math.max(baseCooldown, SKILLS.eliteMinCooldown)
      : baseCooldown;
  return {
    id: `slot-${slotIndex}`,
    slotIndex,
    name: equippedSkillName(equipped),
    animation: heal ? "support" : ANIMATION_BY_CATEGORY[equipped.category],
    damage: heal || field ? 0 : SKILLS.damageByGrade[equipped.grade],
    element: equipped.element,
    grade: equipped.grade,
    category: equipped.category,
    rarity: equipped.rarity,
    statBonuses: bonuses,
    elementalChanceBonus: chanceBonus,
    turnCooldown,
    healPercent: heal ? SKILLS.thalassaiHealByGrade[equipped.grade] : undefined,
    field,
    effect: {
      name: CATEGORY_LABELS[equipped.category],
      chance: 0,
      statsChanges: [],
      duration: 0,
      target: "self",
      description: heal
        ? `Cura biológica thalassai: restaura ${SKILLS.thalassaiHealByGrade[equipped.grade]}% do HP máximo. Equipado: ${bonusText(bonuses)}. ${elementText}`
        : field
          ? `Campo ${fieldSkillShortText({ field } as Skill)}. Equipado: ${bonusText(bonuses)}. ${elementText}`
          : `${CATEGORY_LABELS[equipped.category]} equipado: ${bonusText(bonuses)}. ${elementText}`,
    },
  };
}

/** Elemental slots unlocked by stage (physical strike always on). */
export function unlockedSkillSlots(stage: number): number {
  if (stage < 1 || stage > 4) throw new Error("Invalid stage");
  if (stage === 1) return 2;
  if (stage === 2) return 3;
  return 4;
}

const isElement = (value: unknown): value is NexianElement =>
  typeof value === "string" && value in CRYSTAL_LABELS;

/**
 * Sanitizes a saved kit against the nexian's elements. Anything
 * invalid falls back to the starter slot in that position, so an
 * old or corrupted save never loses the kit shape.
 */
export function normalizeSkillKit(
  raw: unknown,
  elements: NexianElement[],
  starter: SkillKitState
): SkillKitState {
  const slotsRaw =
    raw && typeof raw === "object" && Array.isArray((raw as SkillKitState).slots)
      ? (raw as SkillKitState).slots
      : [];
  const slots: EquippedSkill[] = [];
  for (let i = 0; i < SKILLS.slots; i++) {
    const entry = slotsRaw[i] as Partial<EquippedSkill> | undefined;
    const fallback = starter.slots[i] ?? starter.slots[0];
    if (
      !entry ||
      !isElement(entry.element) ||
      !elements.includes(entry.element) ||
      !SKILL_CATEGORIES.includes(entry.category as SkillCategory) ||
      !SKILL_RARITIES.includes(entry.rarity as SkillRarity)
    ) {
      slots.push({ ...fallback });
      continue;
    }
    const rarity = entry.rarity as SkillRarity;
    const cap = SKILLS.gradeCapByRarity[rarity];
    const grade = Math.max(
      1,
      Math.min(cap, Math.floor(entry.grade ?? 1) || 1)
    ) as SkillGrade;
    slots.push({
      element: entry.element,
      category: entry.category as SkillCategory,
      rarity,
      grade,
      stat:
        entry.category === "manipulation" &&
        MANIPULATION_STATS.includes(entry.stat as SkillStat)
          ? (entry.stat as SkillStat)
          : entry.category === "manipulation"
            ? "elementalAtk"
            : undefined,
      // Proper names left the kit (26/12): display name is
      // category + element + rarity + grade, derived on resolve.
      name: undefined,
    });
  }
  return { slots };
}

export const cloneSkillKit = (kit: SkillKitState): SkillKitState => ({
  slots: kit.slots.map((s) => ({ ...s })),
});

/** Rarity roll for a swap, by the approved split. */
export function rollSwapRarity(random: () => number = Math.random): SkillRarity {
  const roll = random() * 100;
  const split = SKILLS.swapRarityRoll;
  if (roll < split.common) return "common";
  if (roll < split.common + split.rare) return "rare";
  if (roll < split.common + split.rare + split.legendary) return "legendary";
  return "elite";
}

/** Essence cost to raise this skill one grade, or null at cap. */
export function skillUpgradeCost(skill: EquippedSkill): number | null {
  if (skill.grade >= SKILLS.gradeCapByRarity[skill.rarity]) return null;
  return SKILLS.essenceCostByGrade[skill.grade] ?? null;
}
