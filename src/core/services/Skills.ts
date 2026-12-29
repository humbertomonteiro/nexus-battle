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

/**
 * Stats a Manipulation skill may choose (Humberto, 28/12): the
 * chosen stat takes 3 shares, so speed and critical are out --
 * stacking them would break turn order and burst damage.
 */
export const MANIPULATION_STATS: SkillStat[] = [
  "physicalAtk",
  "elementalAtk",
  "def",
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
  /**
   * Category use profile (Humberto, 28/12): elemental categories
   * burst harder; physical categories hit softer and pressure the
   * enemy build. Percent of the grade damage ladder.
   */
  categoryDamagePercent: {
    projection: 115,
    coating: 90,
    construction: 100,
    field: 0,
    propulsion: 95,
    manipulation: 85,
  } as Record<SkillCategory, number>,
  /** Extra cooldown rounds by category (Projeção pays for burst). */
  categoryCooldownBonus: {
    projection: 1,
    coating: 0,
    construction: 0,
    field: 0,
    propulsion: 0,
    manipulation: 0,
  } as Record<SkillCategory, number>,
  /**
   * Physical pressure chance by grade: Revestimento wears one
   * random equipped piece (-1 duration); Propulsão interrupts the
   * target Campo (-1 duration). Shield absorbing everything blocks.
   */
  pressureChanceByGrade: { 1: 20, 2: 25, 3: 30, 4: 35 } as Record<SkillGrade, number>,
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
 * Category stat bonuses by grade (Humberto, 28/12): every
 * damaging category spends 3 shares. One share of atk/def/vel
 * is +1 / +2 / +2 and +2% / +3 and +3% (grades I-IV); one
 * share of critical/resistance/accuracy is +1/+2/+3/+4 points.
 * x2/x3 multiply the share, never the nexian's whole stat.
 * Campo keeps its old table (4 shares: it deals no damage).
 */
const SHARE_FIXED: Record<SkillGrade, number> = { 1: 1, 2: 2, 3: 2, 4: 3 };
const SHARE_PERCENT: Record<SkillGrade, number> = { 1: 0, 2: 0, 3: 2, 4: 3 };

function share(stat: SkillStat, grade: SkillGrade, shares = 1): SkillStatBonus {
  if (stat === "critical" || stat === "resistance" || stat === "accuracy")
    return fixed(stat, grade * shares);
  const percent = SHARE_PERCENT[grade] * shares;
  return percent
    ? fixedPct(stat, SHARE_FIXED[grade] * shares, percent)
    : fixed(stat, SHARE_FIXED[grade] * shares);
}

const byGrade = (
  make: (grade: SkillGrade) => SkillStatBonus[]
): Record<SkillGrade, SkillStatBonus[]> => ({
  1: make(1),
  2: make(2),
  3: make(3),
  4: make(4),
});

const CATEGORY_BONUSES: Record<
  Exclude<SkillCategory, "manipulation">,
  Record<SkillGrade, SkillStatBonus[]>
> = {
  // Projeção = ATK elemental x2 + crítico (build elemental
  // agressiva; precisão saiu para igualar as 3 partes).
  projection: byGrade((g) => [share("elementalAtk", g, 2), share("critical", g)]),
  // Revestimento = ATK físico x2 + defesa (build física
  // defensiva; resistência saiu pelo mesmo motivo).
  coating: byGrade((g) => [share("physicalAtk", g, 2), share("def", g)]),
  // Construção = ATK elemental + ATK físico + defesa
  // (híbrida defensiva).
  construction: byGrade((g) => [
    share("elementalAtk", g),
    share("physicalAtk", g),
    share("def", g),
  ]),
  // Campo como estava (Humberto, 26/12): velocidade + precisão
  // + ATK elemental + crítico, sem dano direto; o buff de área
  // ao usar está em SKILLS.fieldBuffByGrade.
  field: {
    1: [fixed("vel", 1), fixed("accuracy", 2), fixed("elementalAtk", 1), fixed("critical", 1)],
    2: [fixed("vel", 2), fixed("accuracy", 3), fixed("elementalAtk", 1), fixed("critical", 2)],
    3: [fixedPct("vel", 2, 2), fixed("accuracy", 4), fixedPct("elementalAtk", 2, 1), fixed("critical", 2)],
    4: [fixedPct("vel", 3, 3), fixed("accuracy", 6), fixedPct("elementalAtk", 2, 2), fixed("critical", 3)],
  },
  // Propulsão = ATK elemental + ATK físico + velocidade
  // (híbrida veloz). Velocidade é meia parte (28/12): ela decide
  // ordem, esquiva e ação extra, então vale mais que uma parte
  // comum -- +1/+1/+1 e +1%/+2 e +2%. ATKs seguem parte cheia.
  propulsion: byGrade((g) => [
    share("elementalAtk", g),
    share("physicalAtk", g),
    g === 1
      ? fixed("vel", 1)
      : g === 2
        ? fixed("vel", 1)
        : fixedPct("vel", g - 2, g - 2),
  ]),
};

/** Manipulation: the chosen stat takes all 3 shares. */
function manipulationBonus(stat: SkillStat, grade: SkillGrade): SkillStatBonus[] {
  return [share(stat, grade, 3)];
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

/** Short use-profile line for plaques/help (Humberto, 28/12). */
export function categoryProfileText(
  category: SkillCategory,
  grade: SkillGrade
): string {
  const chance = SKILLS.pressureChanceByGrade[grade];
  switch (category) {
    case "projection":
      return "dano 115% · recarga +1";
    case "coating":
      return `dano 90% · contato · ${chance}% de desgastar equipamento (-1 duração)`;
    case "construction":
      return "dano 100% · usa o maior ATK · golpe elemental";
    case "propulsion":
      return `dano 95% · usa o maior ATK · contato físico · ignora metade da esquiva · ${chance}% de interromper o Campo (-1 duração)`;
    case "manipulation":
      return "dano 85% · utilidade do atributo escolhido";
    case "field":
      return "sem dano · buff de área";
  }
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
      : SKILLS.cooldownByGrade[equipped.grade] +
        SKILLS.categoryCooldownBonus[equipped.category];
  const turnCooldown =
    equipped.rarity === "elite"
      ? Math.max(baseCooldown, SKILLS.eliteMinCooldown)
      : baseCooldown;
  return {
    id: `slot-${slotIndex}`,
    slotIndex,
    name: equippedSkillName(equipped),
    animation: heal ? "support" : ANIMATION_BY_CATEGORY[equipped.category],
    damage:
      heal || field
        ? 0
        : Math.round(
            (SKILLS.damageByGrade[equipped.grade] *
              SKILLS.categoryDamagePercent[equipped.category]) /
              100
          ),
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
        ? `Cura biológica thalassai: restaura ${SKILLS.thalassaiHealByGrade[equipped.grade]}% do HP máximo. Efeito: ${bonusText(bonuses)}. ${elementText}`
        : field
          ? `Campo ${fieldSkillShortText({ field } as Skill)}. Efeito: ${bonusText(bonuses)}. ${elementText}`
          : `Efeito: ${bonusText(bonuses)}. Perfil: ${categoryProfileText(equipped.category, equipped.grade)}. ${elementText}`,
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
        entry.category === "manipulation"
          ? MANIPULATION_STATS.includes(entry.stat as SkillStat)
            ? (entry.stat as SkillStat)
            : // Old saves (28/12): speed/critical left Manipulation.
              entry.stat === "vel"
              ? "accuracy"
              : "elementalAtk"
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
