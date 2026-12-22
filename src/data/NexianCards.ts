import type { NexianCard } from "../core/types/CardsTypes";
import type { StatsChanges } from "../core/types/EffectTypes";

/**
 * Equipment/protection cards only (design v3, section 5). The former
 * 9 damage + 5 heal cards became stored objects; costs already follow
 * the rising-mana curve (basic 1, common 2, strong 3-4, elite 5-6,
 * legendary 7-9). Etapa 2.2: one item per body slot, substitution
 * discards, duration counters, protection = barrier absorption pool.
 * Descriptions state only real effects.
 */

const pct = (stat: StatsChanges["stat"], value: number): StatsChanges => ({
  stat, value, type: "percentage",
});

type CardSpec = Omit<NexianCard, "type" | "target"> &
  Partial<Pick<NexianCard, "target">>;

const card = (spec: CardSpec): NexianCard => ({
  type: "equipment", target: "partner", ...spec,
});

export const equipmentCards: NexianCard[] = [
  // Starter pieces (basic tier, cost 1)
  card({ name: "Peitoral Leve", slot: "chest", rarity: "common", manaCost: 1,
    durationTurns: 3, statsChanges: [pct("def", 15)],
    description: "Peitoral de baixo nível: +15% de def por 3 turnos." }),
  card({ name: "Escudo de Ferro", slot: "leftHand", rarity: "common", manaCost: 1,
    durationTurns: 2,
    statsChanges: [pct("def", 20), pct("resistanceElemental", 20),
      pct("agility", -10), pct("vel", -10)],
    description: "+20% de def e resistência, -10% de agilidade e velocidade, por 2 turnos." }),
  card({ name: "Lente de Mira Armazenada", slot: "head", rarity: "common", manaCost: 1,
    durationTurns: 3, statsChanges: [pct("critical", 10), pct("agility", 5)],
    description: "+10% de crítico e +5% de agilidade por 3 turnos." }),
  card({ name: "Núcleo de Massa", slot: "arms", rarity: "common", manaCost: 1,
    durationTurns: 1, statsChanges: [pct("atk", 25), pct("vel", -10)],
    description: "Próximo golpe bem mais pesado: +25% de atk e -10% de velocidade por 1 turno." }),
  // Common tier, cost 2
  card({ name: "Garras Armazenadas", slot: "arms", rarity: "common", manaCost: 2,
    durationTurns: 3, statsChanges: [pct("atk", 15), pct("critical", 5)],
    description: "+15% de atk e +5% de crítico por 3 turnos." }),
  card({ name: "Lâmina Envenenada Armazenada", slot: "rightHand", rarity: "common",
    manaCost: 2, durationTurns: 3,
    statsChanges: [pct("atk", 12), pct("critical", 5)],
    description: "Lâmina tratada: +12% de atk e +5% de crítico por 3 turnos." }),
  card({ name: "Sincronia Vital", slot: "protection", rarity: "common", manaCost: 2,
    durationTurns: 3, reactive: true, target: "either", barrierFromSynergy: true,
    statsChanges: [],
    description: "Barreira proporcional à sinergia atual (15 + 30% dela) por 3 turnos. Não restaura HP." }),
  card({ name: "Manoplas de Ataque", slot: "arms", rarity: "common", manaCost: 2,
    durationTurns: 5,
    statsChanges: [pct("atk", 15), pct("critical", 5), pct("def", 10), pct("agility", -10)],
    description: "+15% de atk, +5% de crítico, +10% de def e -10% de agilidade por 5 turnos." }),
  card({ name: "Garra Dilaceradora", slot: "rightHand", rarity: "common", manaCost: 2,
    durationTurns: 5, statsChanges: [pct("atk", 18), pct("critical", 3)],
    description: "+18% de atk e +3% de crítico por 5 turnos." }),
  card({ name: "Amplificador de Impacto", slot: "arms", rarity: "rare", manaCost: 2,
    durationTurns: 3, statsChanges: [pct("atk", 20)],
    description: "+20% de atk por 3 turnos." }),
  // Strong tier, cost 3-4
  card({ name: "Peitoral de Raízes", slot: "chest", rarity: "rare", manaCost: 3,
    durationTurns: 3, statsChanges: [pct("def", 30), pct("vel", -10)],
    description: "+30% de def e -10% de velocidade por 3 turnos. Não regenera HP." }),
  card({ name: "Colete de Suporte Vital", slot: "chest", rarity: "rare", manaCost: 3,
    durationTurns: 3,
    statsChanges: [pct("def", 20), pct("resistanceElemental", 15)],
    description: "+20% de def e +15% de resistência por 3 turnos. Não restaura HP." }),
  card({ name: "Lâminas Gêmeas", slot: "rightHand", twoHanded: true, rarity: "common",
    manaCost: 3, durationTurns: 4,
    statsChanges: [pct("atk", 15), pct("agility", 8), pct("critical", 2)],
    description: "Duas mãos: +15% de atk, +8% de agilidade e +2% de crítico por 4 turnos." }),
  card({ name: "Propulsor Sônico", slot: "legs", rarity: "common", manaCost: 3,
    durationTurns: 3,
    statsChanges: [pct("vel", 15), pct("agility", 10), pct("def", -10)],
    description: "+15% de velocidade, +10% de agilidade e -10% de def por 3 turnos." }),
  card({ name: "Botas de Impulso", slot: "legs", rarity: "rare", manaCost: 4,
    durationTurns: 3, statsChanges: [pct("vel", 20), pct("agility", 10)],
    description: "+20% de velocidade e +10% de agilidade por 3 turnos." }),
  card({ name: "Maça de Impacto Armazenada", slot: "rightHand", rarity: "rare",
    manaCost: 4, durationTurns: 3,
    statsChanges: [pct("atk", 20), pct("critical", 5)],
    description: "+20% de atk e +5% de crítico por 3 turnos." }),
  // Elite tier, cost 5-6
  card({ name: "Núcleo de Sobrecarga", slot: "arms", rarity: "rare", manaCost: 5,
    durationTurns: 1, statsChanges: [pct("atk", 30), pct("critical", 20)],
    description: "Sobrecarga de 1 turno: +30% de atk e +20% de crítico." }),
  card({ name: "Fortaleza Armazenada", slot: "chest", rarity: "legendary", manaCost: 6,
    durationTurns: 3, barrierPool: 40,
    statsChanges: [pct("def", 50), pct("atk", -50)],
    description: "+50% de def, -50% de atk e barreira de 40 por 3 turnos. Não restaura HP." }),
  card({ name: "Lança Etérea", slot: "rightHand", twoHanded: true, rarity: "legendary",
    manaCost: 6, durationTurns: 5,
    statsChanges: [pct("atk", 25), pct("critical", 25), pct("def", 25), pct("agility", 25)],
    description: "Duas mãos: +25% de atk, crítico, def e agilidade por 5 turnos." }),
  // Legendary tier, cost 7-9
  card({ name: "Armadura de Âncora", slot: "chest", rarity: "legendary", manaCost: 7,
    durationTurns: 3, statsChanges: [pct("def", 40), pct("vel", -15)],
    description: "Peitoral pesado: +40% de def e -15% de velocidade por 3 turnos." }),
  card({ name: "Lâmina de Forja", slot: "rightHand", twoHanded: true, rarity: "legendary",
    manaCost: 7, durationTurns: 3,
    statsChanges: [pct("atk", 35), pct("critical", 15)],
    description: "Arma de duas mãos: +35% de atk e +15% de crítico por 3 turnos." }),
  // Human-only emergency pieces (target: human): protection/light armor
  // priced so equipping the partner is almost always the better mana.
  card({ name: "Peitoral de Emergência", slot: "chest", rarity: "common",
    manaCost: 2, durationTurns: 3, target: "human",
    statsChanges: [pct("def", 25)],
    description: "Só para o humano: +25% de def por 3 turnos. Uso de emergência." }),
  card({ name: "Barreira Pessoal", slot: "protection", rarity: "rare",
    manaCost: 3, durationTurns: 2, reactive: true, target: "human",
    barrierPool: 40, statsChanges: [],
    description: "Só para o humano: barreira que absorve até 40 de dano por 2 turnos. Não restaura HP." }),
  card({ name: "Casulo de Emergência", slot: "protection", rarity: "legendary",
    manaCost: 8, durationTurns: 2, reactive: true, target: "either", barrierPool: 80,
    statsChanges: [],
    description: "Barreira grande que absorve até 80 de dano por 2 turnos. Não devolve HP." }),
];

export const corruptedCards: NexianCard[] = [
  card({ name: "Alma Corrompida", slot: "arms", rarity: "legendary", manaCost: 0,
    durationTurns: "all", maximumUses: 1, corrupted: true,
    statsChanges: [pct("atk", 50), pct("critical", 30), pct("hp", -20)],
    description: "+50% de atk e +30% de crítico na batalha, mas perde 20% do HP. Uso único." }),
  card({ name: "Sacrifício Eterno", slot: "legs", rarity: "legendary", manaCost: 0,
    durationTurns: "all", maximumUses: 1, corrupted: true,
    statsChanges: [pct("vel", 40), pct("agility", 40), pct("def", -25)],
    description: "+40% de velocidade e agilidade na batalha, mas -25% de def. Uso único." }),
  card({ name: "Pacto das Sombras", slot: "chest", rarity: "legendary", manaCost: 0,
    durationTurns: "all", maximumUses: 1, corrupted: true,
    statsChanges: [pct("resistanceElemental", 50), pct("hp", -30)],
    description: "+50% de resistência na batalha, mas perde 30% do HP. Uso único." }),
  card({ name: "Vínculo Maligno", slot: "arms", rarity: "legendary", manaCost: 0,
    durationTurns: "all", maximumUses: 1, corrupted: true,
    statsChanges: [pct("critical", 40), pct("atk", 30), pct("vel", -20)],
    description: "+40% de crítico e +30% de atk na batalha, mas -20% de velocidade. Uso único." }),
];

export const ALL_CARDS: NexianCard[] = [...equipmentCards, ...corruptedCards];

export function cardByName(name: string): NexianCard | undefined {
  return ALL_CARDS.find((c) => c.name === name);
}

/** Starter deck for the rising-mana curve: three cost 1, two cost 2. */
export const starterCards: NexianCard[] = [
  "Peitoral Leve",
  "Escudo de Ferro",
  "Lente de Mira Armazenada",
  "Garras Armazenadas",
  "Sincronia Vital",
].map((name) => cardByName(name)!);
