import type { Nexian } from "../entities/Nexian";
import type { Skill } from "../types/NexianTypes";
import type { Element, NexianElement } from "../types/Types";
import type { EffectManager } from "./EffectManager";
import type { EffectAnimationKind } from "../types/EffectTypes";

/**
 * Inherent elemental effects (Humberto, 25/12): every elemental
 * technique carries a light effect with a chance. Skill rarity
 * raises that chance (common keeps the base, rare +10, legendary
 * +20) and an elite skill guarantees it, stronger. This is the
 * ELEMENT's effect, separate from the category stat bonus.
 * Self buffs never stack
 * with themselves — reapplying refreshes a short 2-round duration.
 * Enemy effects only land on real HP damage (a shield absorbing
 * everything blocks them, same rule as the biological passives);
 * self effects proc when the technique connects, shield or not.
 * Luz no longer blinds: it makes the bearer faster.
 */
export const ELEMENTAL_EFFECT_CHANCE = 25;
export const ELECTROCUTED_CHANCE = 20;

export interface ElementalEffectInfo {
  name: string;
  /** Short verb for the one-line skill text (Humberto, 25/12):
   *  "20% de chance de eletrocutar" — full explanation behind "?". */
  verb: string;
  /** Front description: light proc and elite version. */
  description: string;
  target: "self" | "enemy";
}

export const ELEMENTAL_EFFECTS: Record<NexianElement, ElementalEffectInfo> = {
  fire: {
    name: "Queimadura",
    verb: "queimar",
    target: "enemy",
    description:
      "Fogo queima: 25% de chance de -1,5% do HP máximo por round por 2 rounds. Habilidade elite garante: -2,5% por round por 3 rounds.",
  },
  ice: {
    name: "Lentidão",
    verb: "deixar lento",
    target: "enemy",
    description:
      "Gelo deixa lento: 25% de chance de -10% de velocidade por 2 rounds. Habilidade elite garante: -20% de velocidade.",
  },
  lightning: {
    name: "Eletrocutado",
    verb: "eletrocutar",
    target: "enemy",
    description:
      "Raio eletrocuta: 20% de chance de o oponente não atacar no próximo turno (ainda pode materializar cards). Habilidade elite garante.",
  },
  darkness: {
    name: "Dreno de Sinergia",
    verb: "drenar sinergia",
    target: "enemy",
    description:
      "Trevas rouba sinergia: 25% de chance de roubar 4 de sinergia da dupla oponente. Habilidade elite garante: rouba 8.",
  },
  water: {
    name: "Purificação",
    verb: "purificar",
    target: "self",
    description:
      "Água purifica: 25% de chance de remover todos os efeitos negativos de si e recuperar 3% do HP máximo. Habilidade elite garante: recupera 6%.",
  },
  light: {
    name: "Luz Veloz",
    verb: "acelerar",
    target: "self",
    description:
      "Luz acelera: 25% de chance de +8% de velocidade por 2 rounds. Habilidade elite garante: +14% de velocidade. Luz não cega mais.",
  },
  wind: {
    name: "Vento nos Olhos",
    verb: "atrapalhar a mira",
    target: "enemy",
    description:
      "Vento atrapalha a mira: 25% de chance de -8% de precisão do oponente por 2 rounds. Habilidade elite garante: -15% de precisão.",
  },
  earth: {
    name: "Pele de Terra",
    verb: "endurecer a pele",
    target: "self",
    description:
      "Terra protege: 25% de chance de +10% de defesa por 2 rounds. Habilidade elite garante: +18% de defesa.",
  },
  forest: {
    name: "Seiva Viva",
    verb: "curar com seiva",
    target: "self",
    description:
      "Floresta cura: 25% de chance de recuperar 2% do HP máximo. Habilidade elite garante: recupera 5%.",
  },
};

export interface ElementalProcResult {
  messages: string[];
  /** Synergy to move from the defender's pair to the attacker's. */
  synergySteal: number;
  procced: boolean;
  /** Field animation kind when the effect procced (25/12). */
  animation?: EffectAnimationKind;
  /** Whose body shows it: self buffs on the attacker. */
  animationBearer?: "attacker" | "defender";
}

const ANIMATION_BY_ELEMENT: Record<NexianElement, EffectAnimationKind> = {
  fire: "queimadura",
  ice: "lentidao",
  lightning: "eletrocutado",
  darkness: "drenoSinergia",
  water: "purificacao",
  light: "luzVeloz",
  wind: "ventoOlhos",
  earth: "peleTerra",
  forest: "seivaViva",
};

const pct = (stat: "vel" | "def" | "accuracy" | "hp", value: number) => ({
  stat,
  value,
  type: "percentage" as const,
});

/**
 * Rolls/applies the inherent effect of an elemental technique that
 * connected. `hpDamage` gates enemy effects; heal techniques only
 * proc their self effect.
 */
export function applyElementalEffect(
  effectManager: EffectManager,
  attacker: Nexian,
  defender: Nexian,
  skill: Skill,
  hpDamage: number,
  options: { ignoreHpGate?: boolean } = {}
): ElementalProcResult {
  const none: ElementalProcResult = { messages: [], synergySteal: 0, procced: false };
  if (skill.element === "physical" || skill.grade === 0) return none;
  const element = skill.element as NexianElement;
  const info = ELEMENTAL_EFFECTS[element];
  // Elite rarity guarantees the stronger version. Legacy skills
  // without rarity keep the old rule (grade IV was the elite).
  const elite =
    skill.rarity === "elite" || (skill.rarity === undefined && skill.grade === 4);
  // Campo manifests in the area: no direct damage, still rolls.
  if (info.target === "enemy" && hpDamage <= 0 && !options.ignoreHpGate)
    return none;
  const effectDamageBoost = 1 + attacker.elementalEffectDamagePercent() / 100;
  const chance =
    (element === "lightning" ? ELECTROCUTED_CHANCE : ELEMENTAL_EFFECT_CHANCE) +
    (skill.elementalChanceBonus ?? 0);
  if (!elite && Math.random() * 100 >= chance) return none;

  const messages: string[] = [];
  let synergySteal = 0;
  const status = (
    bearer: Nexian,
    duration: number,
    statsChanges: ReturnType<typeof pct>[],
    extra: { hpPerTurn?: boolean; negative?: boolean; blocksAttack?: boolean } = {}
  ) => {
    effectManager.applyEffect(
      {
        name: info.name,
        target: info.target,
        duration,
        chance: 100,
        kind: "status",
        refreshable: true,
        description: info.description,
        statsChanges,
        ...extra,
      },
      bearer
    );
  };

  switch (element) {
    case "fire":
      status(defender, elite ? 3 : 2, [pct("hp", (elite ? -2.5 : -1.5) * effectDamageBoost)], {
        hpPerTurn: true,
        negative: true,
      });
      messages.push(`🔥 Queimadura: ${defender.name} está queimando!`);
      break;
    case "ice":
      status(defender, 2, [pct("vel", elite ? -20 : -10)], { negative: true });
      messages.push(`❄️ Lentidão: ${defender.name} ficou lento!`);
      break;
    case "lightning":
      // Duration 2 in tick terms = exactly one attack opportunity
      // lost: effects tick at the bearer's turn start, so a 1 would
      // expire before the attack it should block (old blind bug).
      status(defender, 2, [], { negative: true, blocksAttack: true });
      messages.push(
        `⚡ Eletrocutado: ${defender.name} não ataca no próximo turno (cards ainda pode)!`
      );
      break;
    case "darkness":
      synergySteal = Math.round((elite ? 8 : 4) * effectDamageBoost);
      messages.push(
        `🌑 Trevas roubou ${synergySteal} de sinergia da dupla de ${defender.name}!`
      );
      break;
    case "water": {
      // Purification also mends: water is the thalassai element and
      // removing a debuff alone never won a damage race (sim 25/12).
      const removed = effectManager.removeNegativeEffects(attacker);
      const percent = elite ? 6 : 3;
      const before = attacker.stats.hp;
      attacker.stats.hp = Math.min(
        attacker.stats.hpMax,
        attacker.stats.hp + (attacker.stats.hpMax * percent) / 100
      );
      const healed = Math.round(attacker.stats.hp - before);
      if (removed.length === 0 && healed <= 0) return none;
      messages.push(
        `💧 Purificação: ${attacker.name} se purificou e recuperou ${healed} de HP!`
      );
      messages.push(...removed);
      break;
    }
    case "light":
      status(attacker, 2, [pct("vel", elite ? 14 : 8)]);
      messages.push(`✨ Luz Veloz: ${attacker.name} ficou mais rápido!`);
      break;
    case "wind":
      status(defender, 2, [pct("accuracy", elite ? -15 : -8)], {
        negative: true,
      });
      messages.push(`🌪️ Vento nos Olhos: a mira de ${defender.name} piorou!`);
      break;
    case "earth":
      status(attacker, 2, [pct("def", elite ? 18 : 10)]);
      messages.push(`🪨 Pele de Terra: ${attacker.name} ficou mais resistente!`);
      break;
    case "forest": {
      const percent = elite ? 5 : 2;
      const before = attacker.stats.hp;
      attacker.stats.hp = Math.min(
        attacker.stats.hpMax,
        attacker.stats.hp + (attacker.stats.hpMax * percent) / 100
      );
      const healed = Math.round(attacker.stats.hp - before);
      if (healed <= 0) return none;
      messages.push(`🌿 Seiva Viva: ${attacker.name} recuperou ${healed} de HP!`);
      break;
    }
  }
  return {
    messages,
    synergySteal,
    procced: true,
    animation: ANIMATION_BY_ELEMENT[element],
    animationBearer: info.target === "self" ? "attacker" : "defender",
  };
}

export function elementalEffectDescription(element: Element): string | null {
  if (element === "physical") return null;
  return ELEMENTAL_EFFECTS[element as NexianElement].description;
}

/**
 * One-line skill text (Humberto, 25/12): only the effect name as a
 * verb plus the real chance, rarity bonus included — e.g.
 * "20% de chance de eletrocutar". Elite guarantees it, stronger.
 * The full explanation lives behind the "?" (HelpTip).
 */
export function elementalEffectShortText(
  element: Element,
  chanceBonus = 0,
  elite = false
): string | null {
  if (element === "physical") return null;
  const info = ELEMENTAL_EFFECTS[element as NexianElement];
  if (elite) return `${info.name} garantido e mais forte`;
  const base =
    element === "lightning" ? ELECTROCUTED_CHANCE : ELEMENTAL_EFFECT_CHANCE;
  return `${base + chanceBonus}% de chance de ${info.verb}`;
}
