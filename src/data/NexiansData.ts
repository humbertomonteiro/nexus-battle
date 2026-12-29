import type {
  EquippedSkill,
  NexianProps,
  Skill,
  SkillKitState,
} from "../core/types/NexianTypes";
import type { NexianElement, People, Stats } from "../core/types/Types";
import { resolveEquippedSkill } from "../core/services/Skills";
import {
  IGNIS_EVOLUTION_VERSION,
  IGNIS_PERMANENT_EVOLUTION,
  ignisStageStats,
} from "../core/services/NexianEvolution";

/**
 * Canon roster (Etapa 2.1): 9 nexians in the 6 peoples from the guides.
 * Kryon (meca/metal) was removed, not converted. Each kit is a physical
 * body strike + 4 mounted elemental skills (element + category +
 * rarity + grade, Guia 3) using at most two elements (primary +
 * optional secondary). The starter kit below keeps the old kit's
 * elements/categories; grades I-II start common, III rare and
 * IV legendary, so every grade respects its rarity cap. The player
 * remounts the kit in the nexian screen (crystal swap, essence up).
 *
 * Strong healing is biological to the thalassai: only Nerys keeps a
 * heal technique (water Manipulation). Lykara/Sylphira/Harold lost
 * the old 15% elemental heal and gained a damage technique instead;
 * forest/light/water keep only their light inherent effect.
 */

// Fase 5.5: 8 stats -- agility merged into speed; each base vel
// below absorbed half the old agility (Ignis 20 + 10/2 = 25).
function stats(
  hp: number, physicalAtk: number, elementalAtk: number, def: number, vel: number,
  critical: number, resistance: number, accuracy = 100
): Stats {
  return {
    hp, hpMax: hp, physicalAtk, elementalAtk, def, vel, critical,
    resistance, accuracy,
  };
}

const physical = (name: string): Skill => ({
  id: "physical",
  name,
  animation: "physical",
  damage: 14,
  element: "physical",
  grade: 0,
  category: "physical",
  turnCooldown: 0,
  effect: {
    name,
    chance: 0,
    statsChanges: [],
    duration: 0,
    target: "self",
    description: "Golpe físico do corpo, sem elemento.",
  },
});

type SlotSpec = [
  element: NexianElement,
  category: EquippedSkill["category"],
  stat?: EquippedSkill["stat"],
];

/** Starter slots in grade order I, II, III, IV. */
function starterKit(slots: [SlotSpec, SlotSpec, SlotSpec, SlotSpec]): SkillKitState {
  const rarity = ["common", "common", "rare", "legendary"] as const;
  return {
    slots: slots.map(([element, category, stat], i) => ({
      element,
      category,
      stat,
      rarity: rarity[i],
      grade: (i + 1) as EquippedSkill["grade"],
    })),
  };
}

const PEOPLE_DROPS: Record<People, [string, string, string]> = {
  drakony: ["Escama de Drakony", "Essência de Drakony", "Coração de Drakony"],
  ferani: ["Raiz Selvagem", "Essência Silvestre", "Coração da Mata"],
  etheren: ["Pó de Etheren", "Orbe Luminosa", "Coração Estelar"],
  thalassai: ["Fragmento de Coral", "Essência de Pérola", "Gema Abissal"],
  nharuk: ["Fragmento Sombrio", "Essência do Vazio", "Coração de Nharuk"],
  kheprid: ["Fragmento de Quitina", "Glândula de Veneno", "Coração de Kheprid"],
};

function evolution(name: string, people: People, base: Stats) {
  const drops = PEOPLE_DROPS[people];
  // Fase 8 (28/12): Ignis has the approved four-stage line and
  // permanent-evolution levels; synergy 100 still uses the next
  // stage temporarily in battle. Other nexians keep the old
  // temporary-evolution table until their stages are created.
  if (name === "Ignis") {
    return IGNIS_PERMANENT_EVOLUTION.map((cost) => ({
      stage: cost.stage,
      level: cost.level,
      synergy: 100,
      drop: drops[cost.stage - 2],
      newStats: ignisStageStats(cost.stage),
    }));
  }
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
  base: Stats, physicalName: string,
  slots: [SlotSpec, SlotSpec, SlotSpec, SlotSpec]
): NexianProps {
  const skillKit = starterKit(slots);
  return {
    name, people, element, secondaryElement,
    stats: base,
    skills: [
      physical(physicalName),
      ...skillKit.slots.map((slot, i) => resolveEquippedSkill(people, slot, i)),
    ],
    skillKit,
    evolutionRequirements: evolution(name, people, base),
    activeEffects: [], stage: 1, level: 0, synergy: 0, exp: 0,
    ...(name === "Ignis"
      ? { evolutionVersion: IGNIS_EVOLUTION_VERSION }
      : {}),
  };
}

export const Nexians: NexianProps[] = [
  nexian("Ignis", "drakony", "fire", "lightning",
    // Fase 8 stage 1; the former base is stage 2 in the table.
    stats(130, 24, 21, 15, 23, 6, 2), "Ataque de garras", [
      ["fire", "projection"],
      ["lightning", "coating"],
      ["fire", "field"],
      ["fire", "coating"],
    ]),
  nexian("Storm", "drakony", "lightning", "wind",
    stats(165, 25, 27, 20, 23, 7, 4), "Ataque de garras", [
      ["lightning", "projection"],
      ["wind", "propulsion"],
      ["lightning", "field"],
      ["lightning", "projection"],
    ]),
  nexian("Lykara", "ferani", "forest", "earth",
    stats(152, 24, 20, 20, 28, 6, 4), "Investida frontal", [
      ["forest", "manipulation", "accuracy"],
      // Was the 15% forest heal; strong heal is thalassai biology.
      ["forest", "manipulation", "accuracy"],
      ["earth", "construction"],
      ["forest", "coating"],
    ]),
  nexian("Jeneryn", "ferani", "earth", undefined,
    stats(158, 25, 19, 22, 19, 14, 6), "Ataque físico", [
      ["earth", "construction"],
      ["earth", "coating"],
      ["earth", "field"],
      ["earth", "field"],
    ]),
  nexian("Sylphira", "etheren", "light", undefined,
    stats(147, 19, 27, 14, 30, 12, 6), "Ataque físico", [
      ["light", "coating"],
      // Was the 15% light heal; light accelerates, it does not heal.
      ["light", "propulsion"],
      ["light", "projection"],
      ["light", "projection"],
    ]),
  nexian("Harold", "etheren", "light", "fire",
    stats(165, 18, 24, 17, 30, 16, 8), "Ataque físico", [
      ["light", "coating"],
      // Was the 15% light heal; strong heal is thalassai biology.
      ["light", "propulsion"],
      ["fire", "projection"],
      ["light", "coating"],
    ]),
  // Nerys stats raised 25/12 (hp 146->162, atkE 26->28, def 16->18): AI x AI sim
  // had her at 5-10% wins at level 1 -- glaring outlier, water is
  // weak to 3 roster elements and strong against 1. Playtest decides.
  nexian("Nerys", "thalassai", "water", "ice",
    stats(162, 22, 28, 18, 25, 7, 6), "Mordida", [
      ["water", "construction"],
      // Thalassai biological heal (water Manipulation), grade II = 15%.
      ["water", "manipulation", "elementalAtk"],
      ["ice", "coating"],
      ["water", "field"],
    ]),
  nexian("Varkoth", "nharuk", "darkness", "fire",
    stats(150, 29, 24, 14, 28, 10, 4), "Garra", [
      ["darkness", "propulsion"],
      ["fire", "coating"],
      ["darkness", "projection"],
      ["darkness", "field"],
    ]),
  nexian("Mentis", "kheprid", "wind", undefined,
    stats(141, 27, 23, 16, 26, 14, 4), "Ferrão", [
      ["wind", "projection"],
      ["wind", "propulsion"],
      ["wind", "manipulation", "accuracy"],
      ["wind", "field"],
    ]),
];
