import type { ArmorReaction } from "../core/services/ArmorReaction";
import type { EquipmentSlot } from "../core/types/CardsTypes";

/**
 * Reação direta no slot (Humberto, 01/01): clicar no slot
 * reage na hora, com texto curto e o número principal no
 * próprio slot. Caixinha só para escolher entre vários
 * escudos; custo/resultado/consequência ficam no botão
 * Detalhes. Texto puro aqui para a arena só montar e o
 * teste travar.
 */
export interface ReactionAnalysis {
  title: string;
  cost: string;
  result: string;
  consequence?: string;
}

const VERB_BY_KIND: Record<ArmorReaction["kind"], string> = {
  dodge: "Desviar",
  counter: "Contra-atacar",
  breakCritical: "Quebrar peitoral",
  // Elmo sempre por extenso (30/12): só perneiras.
  annulDodge: "Anular desvio das perneiras",
};

export function armorReactionVerb(kind: ArmorReaction["kind"]): string {
  return VERB_BY_KIND[kind];
}

/** Texto curto do slot que reage direto, com o número principal. */
export function armorReactionLabel(
  reaction: ArmorReaction,
  estimatedDamage: number,
  options: { counterTotal?: number; criticalDamage?: number } = {},
): string {
  switch (reaction.kind) {
    case "annulDodge":
      return "Evitar desvio";
    case "breakCritical":
      return `Evitar crítico ~${options.criticalDamage ?? estimatedDamage}`;
    case "counter":
      return `Contra-atacar ~${options.counterTotal ?? reaction.counterDamage} de dano`;
    case "dodge":
      return `Desviar ${reaction.dodgeChance ?? 0}% de chance`;
  }
}

/** Texto curto do escudo que reage direto (um só na mão). */
export function shieldReactionLabel(card: {
  resistancePool?: number;
}): string {
  const pool = card.resistancePool ?? 0;
  return pool > 0 ? `Absorver ${pool} de dano` : "Absorver o golpe";
}

export function armorReactionAnalysis(
  reaction: ArmorReaction,
  estimatedDamage: number,
  options: {
    /** Counter total already including the atk percent. */
    counterTotal?: number;
    /** Duration left on the equipped piece, when known. */
    remainingTurns?: number | "all";
    /** Incoming critical estimate; estimatedDamage stays normal. */
    criticalDamage?: number;
  } = {},
): ReactionAnalysis {
  const title = `${VERB_BY_KIND[reaction.kind]} — ${reaction.cardName}`;
  const incomingDamage = options.criticalDamage ?? estimatedDamage;
  if (reaction.kind === "breakCritical") {
    return {
      title,
      cost: "A peça quebra",
      result: `Com crítico: ~${incomingDamage} de dano. Quebrando o peitoral: ~${estimatedDamage}, sem o multiplicador do crítico`,
      consequence: "O peitoral sai de campo",
    };
  }
  const cost = `1 de duração + ${reaction.synergyCost} de sinergia`;
  const lastDuration =
    options.remainingTurns === 1
      ? "É a última duração: a peça cai depois de reagir"
      : undefined;
  if (reaction.kind === "dodge") {
    return {
      title,
      cost,
      result: `${reaction.dodgeChance ?? 0}% de chance de desviar: se desviar, dano 0; se não, ~${incomingDamage} de dano`,
      consequence: lastDuration,
    };
  }
  if (reaction.kind === "counter") {
    const total = options.counterTotal ?? reaction.counterDamage;
    return {
      title,
      cost,
      result: `Contra-ataque de ~${total} de dano no atacante; você ainda recebe ~${incomingDamage}`,
      consequence: lastDuration,
    };
  }
  return {
    title,
    cost,
    result: `O desvio das perneiras é anulado e o golpe acerta (~${incomingDamage} de dano)`,
    consequence: lastDuration,
  };
}

export function shieldReactionAnalysis(
  card: { name: string; manaCost: number; resistancePool?: number },
  estimatedDamage: number,
  occupantName?: string,
  criticalDamage?: number,
): ReactionAnalysis {
  const pool = card.resistancePool ?? 0;
  const incomingDamage = criticalDamage ?? estimatedDamage;
  return {
    title: `Absorver — ${card.name}`,
    cost: `${card.manaCost} de mana que sobrou`,
    result:
      pool > 0
        ? `O escudo absorve até ${pool} do dano antes do HP (~${incomingDamage} vindo)`
        : `O escudo entra para absorver o golpe (~${incomingDamage} vindo)`,
    consequence: occupantName
      ? `Descarta ${occupantName} para o escudo entrar`
      : "Entra na mão livre",
  };
}

/**
 * Detalhes das reações (Humberto, 01/01): os ícones de todas
 * as peças que reagem ficam em cima, na ordem dos slots, e só
 * uma explicação aparece por vez. Reação aberta ganha destaque
 * (cor/bg); ao abrir, mostra a primeira reação aberta na ordem
 * dos ícones — uma só, a dela; várias, a primeira — e clicar
 * em outro ícone troca a explicação, fechando a anterior.
 */
export type ReactionDetailSlot = Extract<
  EquipmentSlot,
  "head" | "chest" | "arms" | "legs" | "leftHand"
>;

export const REACTION_DETAIL_ORDER: ReactionDetailSlot[] = [
  "head",
  "chest",
  "arms",
  "legs",
  "leftHand",
];

const REACTION_DETAIL_PIECE: Record<ReactionDetailSlot, string> = {
  head: "Elmo",
  chest: "Peitoral",
  arms: "Manoplas",
  legs: "Perneiras",
  leftHand: "Escudo",
};

const REACTION_DETAIL_GENERIC: Record<ReactionDetailSlot, ReactionAnalysis> = {
  head: {
    title: "Anular desvio das perneiras",
    cost: "1 de duração + sinergia",
    result:
      "Quando o inimigo desvia com as perneiras, o elmo anula esse desvio e o golpe acerta",
  },
  chest: {
    title: "Evitar crítico",
    cost: "A peça quebra",
    result:
      "Em um golpe crítico que acertaria, o peitoral quebra e o dano perde o multiplicador do crítico",
    consequence: "O peitoral sai de campo",
  },
  arms: {
    title: "Contra-atacar",
    cost: "1 de duração + sinergia",
    result:
      "Ao receber um golpe que acertaria, as manoplas devolvem um contra-ataque no atacante; o dano do golpe ainda entra",
  },
  legs: {
    title: "Desviar",
    cost: "1 de duração + sinergia",
    result:
      "Ao receber um golpe que acertaria, as perneiras dão chance de desviar e zerar o dano",
  },
  leftHand: {
    title: "Absorver",
    cost: "A mana que sobrou",
    result:
      "Um escudo ainda na mão entra absorvendo o dano pelo pool de resistência antes do HP",
    consequence: "Se a mão tiver arma, ela é descartada para o escudo entrar",
  },
};

export interface ReactionDetailItem {
  slot: ReactionDetailSlot;
  piece: string;
  /** Reação aberta nesta janela: destaque de cor/bg. */
  available: boolean;
  analysis: ReactionAnalysis;
}

export function reactionDetailItems(
  available: Partial<Record<ReactionDetailSlot, ReactionAnalysis>>,
): ReactionDetailItem[] {
  return REACTION_DETAIL_ORDER.map((slot) => ({
    slot,
    piece: REACTION_DETAIL_PIECE[slot],
    available: Boolean(available[slot]),
    analysis: available[slot] ?? REACTION_DETAIL_GENERIC[slot],
  }));
}

/**
 * Explicação que já abre com o painel: a primeira reação aberta
 * na ordem dos ícones (uma só, a dela; várias, a primeira).
 */
export function reactionDetailInitialSlot(
  items: ReactionDetailItem[],
): ReactionDetailSlot {
  return (items.find((item) => item.available) ?? items[0]).slot;
}
