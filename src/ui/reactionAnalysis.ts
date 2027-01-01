import type { ArmorReaction } from "../core/services/ArmorReaction";

/**
 * Caixinha de análise da reação (Humberto, 01/01): clicar no
 * slot NÃO reage mais direto — abre a análise com custo,
 * resultado e consequência, e só o botão Reagir confirma.
 * Clicar em outro slot troca a caixinha; clicar fora fecha.
 * Texto puro aqui para a arena só montar e o teste travar.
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
