import { Nexians } from "../../data/NexiansData";
import type {
  EquippedSkill,
  NexianProps,
  SkillCategory,
  SkillRarity,
  SkillStat,
  SupportFieldAction,
  SupportSlotState,
} from "../types/NexianTypes";
import {
  MANIPULATION_STATS,
  SKILL_CATEGORIES,
  SKILL_RARITIES,
  SKILL_STAT_LABELS,
  SKILLS,
} from "./Skills";

/**
 * Esquadra de suportes (Fases 9-10, Humberto 29/12): dois slots ao lado do
 * principal; cada suporte é um nexian existente (sem trava de
 * nível/build por enquanto) com UMA habilidade existente dele, e
 * a categoria da habilidade define a ação de suporte:
 *
 * - Projeção: dano elemental menor + chance do efeito elemental.
 * - Revestimento: dano físico menor + quebra (desgaste de peça).
 * - Construção: escudo temporário, segunda camada de defesa.
 * - Campo: ação escolhida na montagem -- Restauração (cura leve;
 *   lendária/elite também limpa 1 negativo), Debuff elemental ou
 *   Ritmo (Velocidade/Precisão/Crítico por 2 rounds).
 * - Propulsão: Velocidade temporária.
 * - Manipulação: buff temporário de 1 atributo escolhido na
 *   montagem + -1 de cooldown numa habilidade relacionada.
 *
 * Regras de montagem: o principal não é suporte; o mesmo nexian
 * não ocupa os dois slots ("Suporte em uso em outro nexian"); a
 * mesma categoria só entra com ação/elemento/atributo diferente
 * (Campo cura + Campo debuff pode, cura + cura não). Sem custo,
 * só cooldown: 3 rounds, Manipulação 4. Em batalha, um suporte
 * por turno, antes da habilidade principal; o turno só passa na
 * habilidade principal.
 *
 * Nível próprio do suporte, derivado da habilidade escolhida:
 * base da raridade (comum 1, rara 3, lendária 5, elite 7) + grau
 * - 1. Comum I = 1, elite IV = 10.
 */

export const SUPPORT_SLOTS = 2;

export const SUPPORT_FIELD_ACTIONS: SupportFieldAction[] = [
  "restoration",
  "debuff",
  "rhythm",
];

export const SUPPORT_FIELD_ACTION_LABELS: Record<SupportFieldAction, string> = {
  restoration: "Restauração",
  debuff: "Debuff Elemental",
  rhythm: "Ritmo",
};

/**
 * Tipos de suporte que o jogador escolhe primeiro (Humberto,
 * 29/12): o nome do suporte é o que aparece na tela -- a
 * categoria da habilidade é detalhe escondido. Campo abre em
 * três tipos porque cada ação é um suporte diferente.
 */
export interface SupportType {
  id: string;
  category: SkillCategory;
  fieldAction?: SupportFieldAction;
  name: string;
  short: string;
  description: string;
}

export const SUPPORT_TYPES: SupportType[] = [
  {
    id: "disparo-elemental",
    category: "projection",
    name: "Disparo Elemental",
    short: "Dano + efeito do elemento",
    description:
      "Atira no inimigo: dano elemental menor, com chance do efeito do elemento.",
  },
  {
    id: "quebra",
    category: "coating",
    name: "Quebra",
    short: "Dano físico + desgaste",
    description:
      "Bate de perto: dano físico menor e chance de desgastar uma peça do inimigo.",
  },
  {
    id: "muralha",
    category: "construction",
    name: "Muralha",
    short: "Escudo no principal",
    description: "Levanta um escudo temporário no principal.",
  },
  {
    id: "restauracao",
    category: "field",
    fieldAction: "restoration",
    name: "Restauração",
    short: "Cura leve",
    description:
      "Cura leve no principal. Habilidade lendária/elite também limpa 1 efeito negativo.",
  },
  {
    id: "debuff-elemental",
    category: "field",
    fieldAction: "debuff",
    name: "Debuff Elemental",
    short: "Efeito no inimigo",
    description: "Aplica o efeito do elemento no inimigo, sem dano direto.",
  },
  {
    id: "ritmo",
    category: "field",
    fieldAction: "rhythm",
    name: "Ritmo",
    short: "Velocidade, Precisão e Crítico",
    description:
      "Velocidade, Precisão e Crítico do principal por 2 rounds.",
  },
  {
    id: "impulso",
    category: "propulsion",
    name: "Impulso",
    short: "Velocidade temporária",
    description: "Velocidade temporária do principal por 2 rounds.",
  },
  {
    id: "ajuste",
    category: "manipulation",
    name: "Ajuste",
    short: "Buff + recarga menor",
    description:
      "Buff temporário de 1 atributo e -1 de cooldown numa habilidade relacionada.",
  },
];

/** Tipo de suporte de uma configuração já montada. */
export function supportTypeFor(support: SupportSlotState): SupportType {
  return (
    SUPPORT_TYPES.find(
      (type) =>
        type.category === support.skill.category &&
        (type.category !== "field" ||
          type.fieldAction === (support.fieldAction ?? "restoration"))
    ) ?? SUPPORT_TYPES[0]
  );
}

const SUPPORT_LEVEL_BASE: Record<SkillRarity, number> = {
  common: 1,
  rare: 3,
  legendary: 5,
  elite: 7,
};

/** Nível próprio do suporte: base da raridade + grau - 1 (1 a 10). */
export function supportLevel(skill: EquippedSkill): number {
  return SUPPORT_LEVEL_BASE[skill.rarity] + skill.grade - 1;
}

/** Recarga do suporte em rounds (uso em batalha é a Fase 10). */
export function supportCooldownRounds(category: SkillCategory): number {
  return category === "manipulation" ? 4 : 3;
}

const ELEMENT_LABELS: Record<EquippedSkill["element"], string> = {
  fire: "Fogo",
  water: "Água",
  earth: "Terra",
  wind: "Vento",
  ice: "Gelo",
  lightning: "Raio",
  forest: "Floresta",
  light: "Luz",
  darkness: "Trevas",
};

/**
 * Identidade da ação para a regra "mesma categoria só com ação
 * diferente": Campo distingue pela ação, Manipulação pelo
 * atributo, as outras pelo elemento da habilidade.
 */
export function supportActionKey(support: SupportSlotState): string {
  const { category, element } = support.skill;
  if (category === "field")
    return `field:${support.fieldAction ?? "restoration"}`;
  if (category === "manipulation")
    return `manipulation:${support.stat ?? support.skill.stat ?? "elementalAtk"}`;
  return `${category}:${element}`;
}

/**
 * Nome do suporte (Humberto, 29/12): é o que aparece no slot
 * do início, nunca a categoria. Ajuste leva o atributo porque
 * dois Ajustes só se distinguem por ele.
 */
export function supportName(support: SupportSlotState): string {
  const type = supportTypeFor(support);
  if (type.category === "manipulation")
    return `${type.name} · ${
      SKILL_STAT_LABELS[support.stat ?? support.skill.stat ?? "elementalAtk"]
    }`;
  return type.name;
}

/** Nome com elemento, para detalhe e confirmação curta. */
export function supportActionLabel(support: SupportSlotState): string {
  const { category, element } = support.skill;
  if (category === "field" || category === "manipulation")
    return supportName(support);
  return `${supportName(support)} de ${ELEMENT_LABELS[element]}`;
}

/** O que a ação faz, curto, para a configuração completa. */
export function supportActionDescription(support: SupportSlotState): string {
  const { category, rarity } = support.skill;
  switch (category) {
    case "projection":
      return "Dano elemental menor, com chance do efeito do elemento.";
    case "coating":
      return "Dano físico menor e quebra: chance de desgastar uma peça do inimigo.";
    case "construction":
      return "Escudo temporário no principal, segunda camada de defesa.";
    case "field":
      if (support.fieldAction === "debuff")
        return "Aplica o efeito do elemento no inimigo, sem dano direto.";
      if (support.fieldAction === "rhythm")
        return "Velocidade, Precisão e Crítico do principal por 2 rounds.";
      return rarity === "legendary" || rarity === "elite"
        ? "Cura leve no principal e limpa 1 efeito negativo."
        : "Cura leve no principal. Lendária/elite também limpa 1 negativo.";
    case "propulsion":
      return "Velocidade temporária do principal por 2 rounds.";
    case "manipulation":
      return `Buff temporário de ${
        SKILL_STAT_LABELS[support.stat ?? support.skill.stat ?? "elementalAtk"]
      } e -1 de cooldown numa habilidade relacionada.`;
  }
}


/**
 * Força de batalha por nível próprio do suporte (Fase 10).
 * Uma régua só: quanto de HP a ação movimenta por uso, contando
 * dano/cura/escudo que realmente entra e a chance do efeito.
 * Dano pode errar ou ser absorvido, então pode ser maior; cura é
 * garantida, então é menor; escudo fica no meio porque pode
 * expirar sem uso. Valores simulados em AI×AI trocando só o
 * suporte; nenhum tipo pode passar de ~55% contra os outros.
 */
export interface SupportBattlePower {
  level: number;
  /** Disparo/Quebra: dano-base antes de def/resistência/escudo. */
  damage: number;
  /** Disparo/Debuff: chance do efeito do elemento. */
  elementalChance: number;
  /** Quebra: chance de desgastar 1 duração de uma peça. */
  wearChance: number;
  /** Muralha: escudo em % do HP máximo do principal. */
  shieldPercent: number;
  /** Restauração: cura em % do HP máximo do principal. */
  healPercent: number;
  /** Ritmo/Impulso: velocidade temporária em %. */
  velPercent: number;
  /** Ritmo: precisão temporária em pontos. */
  accuracyPoints: number;
  /** Ritmo: crítico temporário em pontos. */
  criticalPoints: number;
  /** Ajuste: pontos temporários no atributo escolhido. */
  statPoints: number;
  /** Cooperação da esquadra: sinergia por uso. */
  synergyGain: number;
}

export function supportBattlePower(
  support: SupportSlotState
): SupportBattlePower {
  const level = supportLevel(support.skill);
  const type = supportTypeFor(support).id;
  return {
    level,
    damage:
      type === "quebra"
        ? Math.round(8 + level * 1.8)
        : Math.round(10 + level * 2.2),
    elementalChance: Math.min(90, 45 + level * 5),
    wearChance: 22 + level * 3,
    shieldPercent: Math.round((4.5 + level * 0.8) * 10) / 10,
    healPercent: Math.round((3.5 + level * 0.65) * 10) / 10,
    velPercent:
      type === "impulso"
        ? Math.round((5 + level * 1.1) * 10) / 10
        : Math.round((2.5 + level * 0.7) * 10) / 10,
    accuracyPoints: 1 + Math.ceil(level * 0.4),
    criticalPoints: Math.ceil(level * 0.4),
    statPoints: 3 + Math.ceil(level * 0.8),
    synergyGain: 2,
  };
}

/** Texto curto com os números reais do nível, para hover/press. */
export function supportBattleDescription(
  support: SupportSlotState
): string {
  const power = supportBattlePower(support);
  const type = supportTypeFor(support).id;
  const stat =
    SKILL_STAT_LABELS[support.stat ?? support.skill.stat ?? "elementalAtk"];
  switch (type) {
    case "disparo-elemental":
      return `${power.damage} de dano elemental · ${power.elementalChance}% do efeito do elemento · recarga 3`;
    case "quebra":
      return `${power.damage} de dano físico · ${power.wearChance}% de desgastar 1 peça · recarga 3`;
    case "muralha":
      return `Escudo de ${power.shieldPercent}% do HP ao lado do HP · 2 rounds · não acumula outra Muralha · recarga 3`;
    case "restauracao":
      return `Cura ${power.healPercent}% do HP${
        support.skill.rarity === "legendary" ||
        support.skill.rarity === "elite"
          ? " e limpa 1 efeito negativo"
          : ""
      } · recarga 3`;
    case "debuff-elemental":
      return `${
        support.skill.rarity === "elite"
          ? "Efeito do elemento garantido e mais forte"
          : `${power.elementalChance}% do efeito do elemento`
      } no inimigo, sem dano direto · recarga 3`;
    case "ritmo":
      return `+${power.velPercent}% Velocidade · +${power.accuracyPoints} Precisão · +${power.criticalPoints} Crítico por 2 rounds · recarga 3`;
    case "impulso":
      return `+${power.velPercent}% Velocidade por 2 rounds · recarga 3`;
    case "ajuste":
      return `+${power.statPoints} de ${stat} por 2 rounds · -1 de cooldown numa habilidade relacionada · recarga 4`;
    default:
      return supportActionDescription(support);
  }
}

/**
 * Categorias relacionadas ao atributo do Ajuste: as que recebem
 * aquele atributo no bônus da habilidade. Campo entra no ATK
 * elemental/Precisão porque o buff de área mexe nos dois.
 */
export function supportRelatedCategories(
  stat: SkillStat
): SkillCategory[] {
  switch (stat) {
    case "physicalAtk":
      return ["coating", "propulsion", "construction"];
    case "elementalAtk":
      return ["projection", "construction", "field"];
    case "def":
      return ["coating", "construction"];
    case "resistance":
      return ["manipulation"];
    case "accuracy":
      return ["field"];
    default:
      return [];
  }
}

/**
 * Esquadra do inimigo de treinamento (Fase 10): espelha os tipos
 * e níveis que o jogador montou, com nexians diferentes do
 * principal inimigo. Sem suporte do jogador, sem suporte inimigo;
 * fases de história decidem a própria esquadra depois.
 */
export function trainingOpponentSupportSquad(
  playerSquad: (SupportSlotState | null)[],
  opponentMainName: string
): (SupportSlotState | null)[] {
  const used = new Set<string>([opponentMainName]);
  return playerSquad.map((wanted) => {
    if (!wanted) return null;
    const candidates = Nexians.filter((nexian) => !used.has(nexian.name));
    const withCategory = candidates.find((nexian) =>
      supportSkillOptions(nexian).some(
        (skill) => skill.category === wanted.skill.category
      )
    );
    const nexian = withCategory ?? candidates[0];
    if (!nexian) return null;
    used.add(nexian.name);
    const options = supportSkillOptions(nexian);
    const skillIndex = Math.max(
      0,
      options.findIndex((skill) => skill.category === wanted.skill.category)
    );
    const base = options[skillIndex] ?? options[0];
    if (!base) return null;
    return {
      nexianName: nexian.name,
      skillIndex,
      skill: {
        ...base,
        category: wanted.skill.category,
        rarity: wanted.skill.rarity,
        grade: wanted.skill.grade,
        stat: wanted.stat ?? wanted.skill.stat,
      },
      fieldAction: wanted.fieldAction,
      stat: wanted.stat,
    };
  });
}

/** Habilidades existentes do nexian (kit salvo ou kit inicial). */
export function supportSkillOptions(nexian: NexianProps): EquippedSkill[] {
  const template = Nexians.find((entry) => entry.name === nexian.name);
  const kit = nexian.skillKit ?? template?.skillKit;
  return (kit?.slots ?? []).map((slot) => ({ ...slot }));
}

/** Monta a configuração de um slot a partir de uma habilidade real. */
export function makeSupportConfig(
  nexian: NexianProps,
  skillIndex: number,
  options: { fieldAction?: SupportFieldAction; stat?: SkillStat } = {}
): SupportSlotState | null {
  const skill = supportSkillOptions(nexian)[skillIndex];
  if (!skill) return null;
  return {
    nexianName: nexian.name,
    skillIndex,
    skill,
    fieldAction:
      skill.category === "field"
        ? (options.fieldAction ?? "restoration")
        : undefined,
    stat:
      skill.category === "manipulation"
        ? (options.stat ?? skill.stat ?? "elementalAtk")
        : undefined,
  };
}

function normalizeSkill(
  raw: unknown,
  nexian: NexianProps
): EquippedSkill | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Partial<EquippedSkill>;
  const elements = [nexian.element, nexian.secondaryElement].filter(Boolean);
  if (!data.element || !elements.includes(data.element)) return null;
  if (!data.category || !SKILL_CATEGORIES.includes(data.category)) return null;
  if (!data.rarity || !SKILL_RARITIES.includes(data.rarity)) return null;
  if (
    typeof data.grade !== "number" ||
    data.grade < 1 ||
    data.grade > SKILLS.gradeCapByRarity[data.rarity]
  )
    return null;
  const stat =
    data.category === "manipulation"
      ? data.stat && MANIPULATION_STATS.includes(data.stat)
        ? data.stat
        : "elementalAtk"
      : undefined;
  return {
    element: data.element,
    category: data.category,
    rarity: data.rarity,
    grade: data.grade as EquippedSkill["grade"],
    stat,
  };
}

function normalizeSlot(raw: unknown): SupportSlotState | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Partial<SupportSlotState>;
  const nexian = Nexians.find((entry) => entry.name === data.nexianName);
  if (!nexian) return null;
  const skill = normalizeSkill(data.skill, nexian);
  if (!skill) return null;
  const skillIndex =
    typeof data.skillIndex === "number" &&
    data.skillIndex >= 0 &&
    data.skillIndex < 4
      ? Math.floor(data.skillIndex)
      : 0;
  return {
    nexianName: nexian.name,
    skillIndex,
    skill,
    fieldAction:
      skill.category === "field"
        ? data.fieldAction && SUPPORT_FIELD_ACTIONS.includes(data.fieldAction)
          ? data.fieldAction
          : "restoration"
        : undefined,
    stat:
      skill.category === "manipulation"
        ? data.stat && MANIPULATION_STATS.includes(data.stat)
          ? data.stat
          : (skill.stat ?? "elementalAtk")
        : undefined,
  };
}

/**
 * Sanitiza a esquadra salva: sempre 2 slots; principal, nexian
 * repetido e ação repetida na mesma categoria caem para vazio,
 * sem quebrar save antigo (ausente = dois slots vazios).
 */
export function normalizeSupportSquad(
  raw: unknown,
  mainNexianName: string
): (SupportSlotState | null)[] {
  const saved = Array.isArray(raw) ? raw : [];
  const squad: (SupportSlotState | null)[] = [];
  const usedNexians = new Set<string>();
  const usedActions = new Set<string>();
  for (let slot = 0; slot < SUPPORT_SLOTS; slot++) {
    const support = normalizeSlot(saved[slot]);
    if (
      !support ||
      support.nexianName === mainNexianName ||
      usedNexians.has(support.nexianName) ||
      usedActions.has(supportActionKey(support))
    ) {
      squad.push(null);
      continue;
    }
    usedNexians.add(support.nexianName);
    usedActions.add(supportActionKey(support));
    squad.push(support);
  }
  return squad;
}

/** Motivo de uma configuração não poder entrar no slot, ou null. */
export function supportSlotBlockReason(
  squad: (SupportSlotState | null)[],
  slotIndex: number,
  candidate: SupportSlotState,
  mainNexianName: string
): string | null {
  if (candidate.nexianName === mainNexianName)
    return "O principal não pode ser suporte.";
  const other = squad[1 - slotIndex];
  if (other?.nexianName === candidate.nexianName)
    return "Suporte em uso em outro nexian.";
  if (other && supportActionKey(other) === supportActionKey(candidate))
    return "Mesma categoria só com ação, elemento ou atributo diferente.";
  return null;
}
