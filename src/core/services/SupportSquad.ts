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
 * Esquadra de suportes (Fase 9, Humberto 29/12): configuração
 * apenas -- a batalha entra na Fase 10. Dois slots ao lado do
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
 * só cooldown: 3 rounds, Manipulação 4. Um suporte por round e o
 * uso antes do ataque do principal são regra da Fase 10.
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
