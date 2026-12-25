import type { NexianProps, Skill } from "../core/types/NexianTypes";
import type { Element, People, Stats } from "../core/types/Types";
import type { StatsChanges } from "../core/types/EffectTypes";

/**
 * Canon roster (Etapa 2.1): 9 nexians in the 6 peoples from the guides.
 * Kryon (meca/metal) was removed, not converted. Each kit is a physical
 * body strike + techniques grades I-IV using at most two elements
 * (primary + optional secondary). The former unique skill became the
 * grade IV technique; there is no unique energy anymore.
 */

// Fase 5.5: 8 stats -- agility merged into speed; each base vel
// below absorbed half the old agility (Ignis 20 + 10/2 = 25).
function stats(
  hp: number, physicalAtk: number, elementalAtk: number, def: number, vel: number,
  critical: number, resistance: number
): Stats {
  return {
    hp, hpMax: hp, physicalAtk, elementalAtk, def, vel, critical,
    resistance, accuracy: 100,
  };
}

interface SkillSpec {
  name: string;
  damage: number;
  element: Element;
  grade: Skill["grade"];
  category: Skill["category"];
  animation?: Skill["animation"];
  cooldown: number;
  effectName?: string;
  chance?: number;
  target?: "self" | "enemy";
  changes?: StatsChanges[];
  duration?: number;
  hpPerTurn?: boolean;
  healPercent?: number;
  description: string;
}

function skill(spec: SkillSpec): Skill {
  const animation =
    spec.animation ??
    (spec.healPercent
      ? "support"
      : spec.grade === 0 || spec.category === "coating" || spec.category === "propulsion"
        ? "physical"
        : spec.category === "construction"
          ? "construction"
          : spec.category === "support"
            ? "defensive"
            : "projectile");
  return {
    name: spec.name,
    animation,
    damage: spec.damage,
    element: spec.element,
    grade: spec.grade,
    category: spec.category,
    turnCooldown: spec.cooldown,
    healPercent: spec.healPercent,
    effect: {
      name: spec.effectName ?? spec.name,
      chance: spec.chance ?? 0,
      statsChanges: spec.changes ?? [],
      duration: spec.duration ?? 0,
      target: spec.target ?? "self",
      description: spec.description,
      hpPerTurn: spec.hpPerTurn,
    },
  };
}

const pct = (stat: StatsChanges["stat"], value: number): StatsChanges => ({
  stat, value, type: "percentage",
});

const physical = (name: string): Skill =>
  skill({
    name, damage: 14, element: "physical", grade: 0, category: "physical",
    cooldown: 0, description: "Golpe físico do corpo, sem elemento.",
  });

const PEOPLE_DROPS: Record<People, [string, string, string]> = {
  drakony: ["Escama de Drakony", "Essência de Drakony", "Coração de Drakony"],
  ferani: ["Raiz Selvagem", "Essência Silvestre", "Coração da Mata"],
  etheren: ["Pó de Etheren", "Orbe Luminosa", "Coração Estelar"],
  thalassai: ["Fragmento de Coral", "Essência de Pérola", "Gema Abissal"],
  nharuk: ["Fragmento Sombrio", "Essência do Vazio", "Coração de Nharuk"],
  kheprid: ["Fragmento de Quitina", "Glândula de Veneno", "Coração de Kheprid"],
};

function evolution(people: People, base: Stats) {
  const drops = PEOPLE_DROPS[people];
  // Evolution is hard (Humberto, 22/12): synergy 100 (Guia 3, 7.2),
  // once per battle, 2 rounds, then overload. No provisional thresholds.
  const grow = (
    hp: number, physicalAtk: number, elementalAtk: number, def: number, vel: number
  ): Stats => ({
    ...base, hp, hpMax: hp, physicalAtk, elementalAtk, def, vel,
    critical: base.critical + 2,
    resistance: base.resistance + 2,
    accuracy: (base.accuracy ?? 100) + 1,
  });
  return [
    { stage: 2, level: 20, synergy: 100, drop: drops[0],
      newStats: grow(base.hpMax + 30, base.physicalAtk + 5, base.elementalAtk + 5, base.def + 3, base.vel + 1) },
    { stage: 3, level: 50, synergy: 100, drop: drops[1],
      newStats: grow(base.hpMax + 70, base.physicalAtk + 9, base.elementalAtk + 9, base.def + 6, base.vel + 2) },
    { stage: 4, level: 80, synergy: 100, drop: drops[2],
      newStats: grow(base.hpMax + 180, base.physicalAtk + 15, base.elementalAtk + 15, base.def + 10, base.vel + 4) },
  ];
}

function nexian(
  name: string, people: People, element: NexianProps["element"],
  secondaryElement: NexianProps["secondaryElement"],
  base: Stats, skills: Skill[]
): NexianProps {
  return {
    name, people, element, secondaryElement,
    stats: base, skills,
    evolutionRequirements: evolution(people, base),
    activeEffects: [], stage: 1, level: 0, synergy: 0, exp: 0,
  };
}

export const Nexians: NexianProps[] = [
  nexian("Ignis", "drakony", "fire", "lightning",
    stats(155, 29, 25, 18, 25, 8, 3), [
      physical("Ataque de garras"),
      skill({ name: "Chama Incandescente", damage: 18, element: "fire", grade: 1,
        category: "projection", cooldown: 1, chance: 50, duration: 2,
        changes: [pct("critical", 8)],
        description: "50% de chance de +8% de crítico por 2 turnos." }),
      skill({ name: "Garra Trovão", damage: 24, element: "lightning", grade: 2,
        category: "coating", cooldown: 2, chance: 70, duration: 2,
        changes: [pct("physicalAtk", 8), pct("critical", 8)],
        description: "70% de chance de +8% de atk físico e crítico por 2 turnos." }),
      skill({ name: "Erupção", damage: 30, element: "fire", grade: 3,
        category: "field", cooldown: 3, chance: 60, duration: 3,
        target: "enemy", hpPerTurn: true, changes: [pct("hp", -3)],
        description: "60% de chance de queimar: -3% de HP por turno, por 3 turnos." }),
      skill({ name: "Dragão de Fogo Eterno", damage: 38, element: "fire", grade: 4,
        category: "coating", cooldown: 4, chance: 100, duration: 4,
        changes: [pct("physicalAtk", 15), pct("critical", 15)],
        description: "+15% de atk físico e crítico por 4 turnos." }),
    ]),
  nexian("Storm", "drakony", "lightning", "wind",
    stats(165, 25, 27, 20, 23, 7, 4), [
      physical("Ataque de garras"),
      skill({ name: "Trovão Voraz", damage: 18, element: "lightning", grade: 1,
        category: "projection", cooldown: 1, chance: 50, duration: 2,
        target: "enemy", changes: [pct("vel", -10)],
        description: "50% de chance de -10% de velocidade do inimigo por 2 turnos." }),
      skill({ name: "Rajada Cortante", damage: 24, element: "wind", grade: 2,
        category: "propulsion", cooldown: 2, chance: 70, duration: 2,
        changes: [pct("vel", 5)],
        description: "70% de chance de +5% de velocidade por 2 turnos." }),
      skill({ name: "Tempestade", damage: 30, element: "lightning", grade: 3,
        category: "field", cooldown: 3, chance: 70, duration: 2,
        changes: [pct("elementalAtk", 10)],
        description: "70% de chance de +10% de atk elemental por 2 turnos." }),
      skill({ name: "Rugido do Trovão", damage: 38, element: "lightning", grade: 4,
        category: "projection", cooldown: 4, chance: 100, duration: 3,
        target: "enemy", changes: [pct("def", -15)],
        description: "-15% de def do inimigo por 3 turnos." }),
    ]),
  nexian("Lykara", "ferani", "forest", "earth",
    stats(152, 24, 20, 20, 28, 6, 4), [
      physical("Investida frontal"),
      skill({ name: "Chicote de Espinhos", damage: 18, element: "forest", grade: 1,
        category: "manipulation", cooldown: 1, chance: 50, duration: 2,
        changes: [pct("def", 8)],
        description: "50% de chance de +8% de def por 2 turnos." }),
      skill({ name: "Seiva Restauradora", damage: 0, element: "forest", grade: 2,
        category: "support", cooldown: 3, healPercent: 15,
        description: "Cura elemental: restaura 15% do HP máximo do nexian, amplificada pelo humano." }),
      skill({ name: "Prisão de Pedra", damage: 24, element: "earth", grade: 3,
        category: "construction", cooldown: 3, chance: 70, duration: 2,
        target: "enemy", changes: [pct("vel", -15)],
        description: "70% de chance de -15% de velocidade do inimigo por 2 turnos." }),
      skill({ name: "Fúria da Floresta", damage: 38, element: "forest", grade: 4,
        category: "coating", cooldown: 4, chance: 100, duration: 4,
        changes: [pct("physicalAtk", 15)],
        description: "+15% de atk físico por 4 turnos." }),
    ]),
  nexian("Jeneryn", "ferani", "earth", undefined,
    stats(158, 25, 19, 22, 19, 14, 6), [
      physical("Ataque físico"),
      skill({ name: "Garra de Pedra", damage: 18, element: "earth", grade: 1,
        category: "construction", animation: "construction", cooldown: 1, chance: 50, duration: 2,
        changes: [pct("def", 8)],
        description: "50% de chance de +8% de def por 2 turnos." }),
      skill({ name: "Pele de Rocha", damage: 24, element: "earth", grade: 2,
        category: "coating", animation: "defensive", cooldown: 2, chance: 100, duration: 3,
        changes: [pct("def", 20)],
        description: "+20% de def por 3 turnos." }),
      skill({ name: "Tremor", damage: 30, element: "earth", grade: 3,
        category: "field", cooldown: 3, chance: 70, duration: 2,
        target: "enemy", changes: [pct("vel", -15)],
        description: "70% de chance de -15% de velocidade do inimigo por 2 turnos." }),
      skill({ name: "Sismo Tectônico", damage: 38, element: "earth", grade: 4,
        category: "field", cooldown: 4, chance: 100, duration: 4,
        changes: [pct("physicalAtk", 12), pct("elementalAtk", 12), pct("critical", 12)],
        description: "+12% de atk físico/elemental e crítico por 4 turnos." }),
    ]),
  nexian("Sylphira", "etheren", "light", undefined,
    stats(147, 19, 27, 14, 30, 12, 6), [
      physical("Ataque físico"),
      skill({ name: "Clarão", damage: 18, element: "light", grade: 1,
        category: "projection", cooldown: 1, chance: 50, duration: 2,
        target: "enemy", changes: [pct("critical", -10)],
        description: "50% de chance de -10% de crítico do inimigo por 2 turnos." }),
      skill({ name: "Luz Restauradora", damage: 0, element: "light", grade: 2,
        category: "support", cooldown: 3, healPercent: 15,
        description: "Cura elemental: restaura 15% do HP máximo do nexian, amplificada pelo humano." }),
      skill({ name: "Raio Radiante", damage: 24, element: "light", grade: 3,
        category: "projection", cooldown: 3, chance: 70, duration: 2,
        changes: [pct("critical", 10)],
        description: "70% de chance de +10% de crítico por 2 turnos." }),
      skill({ name: "Julgamento Celestial", damage: 38, element: "light", grade: 4,
        category: "projection", cooldown: 4, chance: 100, duration: 2,
        changes: [pct("vel", 18), pct("critical", 10)],
        description: "+18% de velocidade e +10% de crítico por 2 turnos. Luz não cega mais: acelera." }),
    ]),
  nexian("Harold", "etheren", "light", "fire",
    stats(165, 18, 24, 17, 30, 16, 8), [
      physical("Ataque físico"),
      skill({ name: "Luz Purificadora", damage: 18, element: "light", grade: 1,
        category: "projection", cooldown: 1, chance: 70, duration: 2,
        target: "enemy", changes: [pct("def", -10)],
        description: "70% de chance de -10% de def do inimigo por 2 turnos." }),
      skill({ name: "Manto Restaurador", damage: 0, element: "light", grade: 2,
        category: "support", cooldown: 3, healPercent: 15,
        description: "Cura elemental: restaura 15% do HP máximo do nexian, amplificada pelo humano." }),
      skill({ name: "Chama do Solar", damage: 24, element: "fire", grade: 3,
        category: "projection", cooldown: 3, chance: 60, duration: 3,
        target: "enemy", hpPerTurn: true, changes: [pct("hp", -3)],
        description: "60% de chance de queimar: -3% de HP por turno, por 3 turnos." }),
      skill({ name: "Aurora Celestial", damage: 38, element: "light", grade: 4,
        category: "coating", cooldown: 4, chance: 100, duration: 4,
        changes: [pct("physicalAtk", 12), pct("critical", 12)],
        description: "+12% de atk físico e crítico por 4 turnos." }),
    ]),
  // Nerys stats raised 25/12 (hp 146->162, atkE 26->28, def 16->18): AI x AI sim
  // had her at 5-10% wins at level 1 -- glaring outlier, water is
  // weak to 3 roster elements and strong against 1. Playtest decides.
  nexian("Nerys", "thalassai", "water", "ice",
    stats(162, 22, 28, 18, 25, 7, 6), [
      physical("Mordida"),
      skill({ name: "Jato de Água", damage: 18, element: "water", grade: 1,
        category: "projection", cooldown: 1, chance: 50, duration: 2,
        target: "enemy", changes: [pct("vel", -10)],
        description: "50% de chance de -10% de velocidade do inimigo por 2 turnos." }),
      skill({ name: "Maré Restauradora", damage: 0, element: "water", grade: 2,
        category: "support", cooldown: 3, healPercent: 15,
        description: "Cura elemental: restaura 15% do HP máximo do nexian, amplificada pelo humano." }),
      skill({ name: "Toque Glacial", damage: 24, element: "ice", grade: 3,
        category: "coating", cooldown: 3, chance: 70, duration: 2,
        target: "enemy", changes: [pct("vel", -15)],
        description: "70% de chance de -15% de velocidade do inimigo por 2 turnos." }),
      skill({ name: "Maelstrom", damage: 38, element: "water", grade: 4,
        category: "field", cooldown: 4, chance: 100, duration: 3,
        target: "enemy", changes: [pct("physicalAtk", -15), pct("elementalAtk", -15)],
        description: "-15% de atk físico/elemental do inimigo por 3 turnos." }),
    ]),
  nexian("Varkoth", "nharuk", "darkness", "fire",
    stats(150, 29, 24, 14, 28, 10, 4), [
      physical("Garra"),
      skill({ name: "Garra Dilacerante", damage: 18, element: "darkness", grade: 1,
        category: "coating", cooldown: 1, chance: 60, duration: 3,
        target: "enemy", hpPerTurn: true, changes: [pct("hp", -3)],
        description: "60% de chance de sangramento: -3% de HP por turno, por 3 turnos." }),
      skill({ name: "Chama Sombria", damage: 24, element: "fire", grade: 2,
        category: "projection", cooldown: 2, chance: 60, duration: 3,
        target: "enemy", hpPerTurn: true, changes: [pct("hp", -3)],
        description: "60% de chance de queimar: -3% de HP por turno, por 3 turnos." }),
      skill({ name: "Pulso Sombrio", damage: 30, element: "darkness", grade: 3,
        category: "projection", cooldown: 3, chance: 70, duration: 2,
        target: "enemy", changes: [pct("critical", -15)],
        description: "70% de chance de -15% de crítico do inimigo por 2 turnos." }),
      skill({ name: "Domínio Abissal", damage: 38, element: "darkness", grade: 4,
        category: "field", cooldown: 4, chance: 100, duration: 3,
        target: "enemy", changes: [pct("physicalAtk", -15), pct("elementalAtk", -15), pct("def", -15)],
        description: "-15% de atk físico/elemental e def do inimigo por 3 turnos." }),
    ]),
  nexian("Mentis", "kheprid", "wind", undefined,
    stats(141, 27, 23, 16, 26, 14, 4), [
      physical("Ferrão"),
      skill({ name: "Vendaval Cortante", damage: 18, element: "wind", grade: 1,
        category: "projection", cooldown: 1, chance: 50, duration: 2,
        target: "enemy", changes: [pct("vel", -5)],
        description: "50% de chance de -5% de velocidade do inimigo por 2 turnos." }),
      skill({ name: "Asas Velozes", damage: 24, element: "wind", grade: 2,
        category: "propulsion", cooldown: 2, chance: 100, duration: 2,
        changes: [pct("vel", 15)],
        description: "+15% de velocidade por 2 turnos." }),
      skill({ name: "Prisão de Vento", damage: 30, element: "wind", grade: 3,
        category: "manipulation", cooldown: 3, chance: 70, duration: 2,
        target: "enemy", changes: [pct("vel", -20)],
        description: "70% de chance de -20% de velocidade do inimigo por 2 turnos." }),
      skill({ name: "Furacão", damage: 38, element: "wind", grade: 4,
        category: "field", cooldown: 4, chance: 100, duration: 3,
        target: "enemy", changes: [pct("def", -15)],
        description: "-15% de def do inimigo por 3 turnos." }),
    ]),
];
