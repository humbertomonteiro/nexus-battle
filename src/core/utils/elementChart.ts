import type { Element, NexianElement } from "../types/Types";

/**
 * Tabela de vantagens elementais.
 * Chave = elemento da skill atacante.
 * Valor = elementos do Nexian alvo contra os quais há vantagem (x1.25).
 *
 * Desvantagem (x0.75) é calculada automaticamente como o inverso:
 * se B bate em A, então skill A vs Nexian B = desvantagem.
 *
 * Cada elemento tem exatamente 2 vantagens e 2 desvantagens.
 *
 * fire     > forest, ice      | fraco vs water, earth
 * water    > fire, metal      | fraco vs forest, electric
 * earth    > electric, fire   | fraco vs air, ice
 * air      > earth, shadow    | fraco vs electric, metal
 * light    > metal, ice       | fraco vs shadow, forest
 * shadow   > light, electric  | fraco vs air, metal
 * electric > water, air       | fraco vs earth, shadow
 * forest   > water, light     | fraco vs fire, ice
 * metal    > shadow, air      | fraco vs water, light
 * ice      > forest, earth    | fraco vs fire, light
 */
const ADVANTAGES: Partial<Record<Element, NexianElement[]>> = {
  fire:     ["forest", "ice"],
  water:    ["fire", "metal"],
  earth:    ["electric", "fire"],
  air:      ["earth", "shadow"],
  light:    ["metal", "ice"],
  shadow:   ["light", "electric"],
  electric: ["water", "air"],
  forest:   ["water", "light"],
  metal:    ["shadow", "air"],
  ice:      ["forest", "earth"],
};

export interface ElementMatchup {
  multiplier: number;
  label: string;
}

/** Retorna quais elementos de skill têm vantagem sobre o elemento do Nexian alvo. */
export function getWeaknesses(targetElement: NexianElement): NexianElement[] {
  return (Object.entries(ADVANTAGES) as [Element, NexianElement[]][])
    .filter(([, targets]) => targets.includes(targetElement))
    .map(([attacker]) => attacker as NexianElement);
}

/**
 * Retorna o multiplicador de dano elemental e um label para exibir no log.
 * Usa resistanceElemental do alvo para suavizar o efeito em direção ao neutro.
 */
export function getElementMultiplier(
  skillElement: Element,
  targetElement: NexianElement,
  targetResistance: number = 0
): ElementMatchup {
  if (skillElement === "any") return { multiplier: 1, label: "" };

  let baseMultiplier = 1;
  let label = "";

  const attackerAdvantages = ADVANTAGES[skillElement] ?? [];
  const defenderAdvantages = ADVANTAGES[targetElement] ?? [];

  if (attackerAdvantages.includes(targetElement)) {
    baseMultiplier = 1.25;
    label = "Super eficaz!";
  } else if (defenderAdvantages.includes(skillElement as NexianElement)) {
    baseMultiplier = 0.75;
    label = "Não é muito eficaz...";
  }

  if (baseMultiplier === 1) return { multiplier: 1, label: "" };

  // resistanceElemental reduz o efeito elemental em direção ao neutro (1.0)
  // Cap em 75 para nunca anular completamente a vantagem
  const resistance = Math.min(75, Math.max(0, targetResistance));
  const effectiveMultiplier = 1 + (baseMultiplier - 1) * (1 - resistance / 100);

  return { multiplier: effectiveMultiplier, label };
}
