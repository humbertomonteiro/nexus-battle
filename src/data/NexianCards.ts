import type {
  CardFamily,
  CardModifiers,
  NexianCard,
} from "../core/types/CardsTypes";
import type { StatsChanges } from "../core/types/EffectTypes";
import type { Element, People } from "../core/types/Types";

/**
 * Organized card set (Humberto, 22-23/12): six families (the old
 * ward family is gone — its three cards were transformed into
 * movement/shield/armor pieces with their own names and effects),
 * rarity mostly tied to cost with a cheap rare/legendary band paid
 * for in short duration (2-3 rounds), corrupted pays high HP instead
 * of mana and never self-destructs, no human cards, every slot has
 * at least 3 options, and each name promises an effect that exists:
 * biological-passive amplifiers, elemental catalysts, build pieces
 * with real debuffs (heavy gear costs speed/agility/accuracy).
 */

const pct = (stat: StatsChanges["stat"], value: number): StatsChanges => ({
  stat, value, type: "percentage",
});
const flat = (stat: StatsChanges["stat"], value: number): StatsChanges => ({
  stat, value, type: "fixed",
});
const passive = (people: People, percent = 50): CardModifiers => ({
  passiveBoost: { people, percent },
});
const elements = (list: Element[], percent = 20): CardModifiers => ({
  elementBoost: { elements: list, percent },
});

type CardSpec = Omit<NexianCard, "type" | "art"> & { art?: string };

const ELEMENTAL_WEAPONS = new Set([
  "Espada Sombria", "Lâmina de Forja", "Lança Etérea", "Vínculo Maligno",
]);

const card = (spec: CardSpec): NexianCard => ({
  type: "equipment",
  art: spec.art ?? spec.family,
  attackKind:
    spec.attackKind ??
    (ELEMENTAL_WEAPONS.has(spec.name) || spec.name.startsWith("Catalisador")
      ? "elemental"
      : spec.family === "oneHandWeapon" || spec.family === "twoHandWeapon"
        ? "physical"
        : undefined),
  ...spec,
});

export const ALL_CARDS: NexianCard[] = [
  // ── Arma de uma mão (rightHand) ──────────────────────────────────
  card({ name: "Espada Curta", family: "oneHandWeapon", slot: "rightHand",
    rarity: "common", manaCost: 1, durationTurns: 4,
    statsChanges: [pct("physicalAtk", 12), flat("accuracy", 4)],
    description: "+12% de atk físico e +4 de precisão por 4 rounds." }),
  card({ name: "Lâmina Envenenada", family: "oneHandWeapon", slot: "rightHand",
    rarity: "common", manaCost: 2, durationTurns: 4,
    statsChanges: [pct("physicalAtk", 10)],
    modifiers: { onHit: { chance: 35, effectName: "Veneno da lâmina",
      duration: 2, hpPerTurn: true,
      statsChanges: [pct("hp", -2), pct("vel", -10)],
      description: "Veneno: -2% de HP por round e -10% de velocidade." } },
    description: "+10% de atk físico; ao acertar, 35% de envenenar (-2% de HP/round e -10% de velocidade por 2 rounds)." }),
  card({ name: "Garra Dilaceradora", family: "oneHandWeapon", slot: "rightHand",
    rarity: "common", manaCost: 2, durationTurns: 4,
    statsChanges: [pct("physicalAtk", 16), pct("critical", 3)],
    description: "+16% de atk físico e +3% de crítico por 4 rounds." }),
  card({ name: "Espada Sombria", family: "oneHandWeapon", slot: "leftHand",
    rarity: "rare", manaCost: 2, durationTurns: 3,
    statsChanges: [pct("elementalAtk", 18)],
    modifiers: { executeBonus: { hpThresholdPercent: 50, percent: 20 } },
    description: "+18% de atk elemental e +20% de dano extra contra inimigos com menos de 50% de HP, por 3 rounds." }),
  card({ name: "Maça de Impacto", art: "equipment/mace", family: "oneHandWeapon", slot: "rightHand",
    rarity: "rare", manaCost: 4, durationTurns: 4,
    statsChanges: [pct("physicalAtk", 20), flat("accuracy", -5)],
    modifiers: { onHit: { chance: 25, effectName: "Impacto atordoante",
      duration: 2,
      statsChanges: [pct("vel", -15), pct("agility", -15)],
      description: "Impacto: -15% de velocidade e agilidade." } },
    description: "+20% de atk físico e -5 de precisão; ao acertar, 25% de atordoar o passo (-15% de velocidade/agilidade por 2 rounds)." }),
  card({ name: "Lâmina de Forja", family: "oneHandWeapon", slot: "rightHand",
    rarity: "legendary", manaCost: 3, durationTurns: 2,
    statsChanges: [pct("elementalAtk", 28), flat("accuracy", -5)],
    modifiers: { onHit: { chance: 40, effectName: "Queimadura da forja",
      duration: 2, hpPerTurn: true,
      statsChanges: [pct("hp", -3)],
      description: "Queimadura: -3% de HP por round." } },
    description: "+28% de atk elemental e -5 de precisão; ao acertar, 40% de queimar (-3% de HP/round), por 2 rounds." }),

  // ── Arma de duas mãos (rightHand + leftHand) ─────────────────────
  card({ name: "Lâminas Gêmeas", family: "twoHandWeapon", slot: "rightHand",
    twoHanded: true, rarity: "rare", manaCost: 2, durationTurns: 3,
    statsChanges: [pct("physicalAtk", 15), pct("agility", 10), flat("accuracy", 6)],
    description: "Duas mãos: +15% de atk físico, +10% de agilidade e +6 de precisão por 3 rounds." }),
  card({ name: "Machado de Guerra", art: "equipment/axe", family: "twoHandWeapon", slot: "rightHand",
    twoHanded: true, rarity: "rare", manaCost: 4, durationTurns: 4,
    statsChanges: [pct("physicalAtk", 26), pct("vel", -10), flat("accuracy", -8)],
    description: "Duas mãos: +26% de atk físico, -10% de velocidade e -8 de precisão por 4 rounds." }),
  card({ name: "Lança Etérea", family: "twoHandWeapon", slot: "rightHand",
    twoHanded: true, rarity: "legendary", manaCost: 6, durationTurns: 4,
    statsChanges: [pct("elementalAtk", 22), pct("agility", 15), pct("critical", 10),
      flat("accuracy", 10)],
    description: "Duas mãos: +22% de atk elemental, +15% de agilidade, +10% de crítico e +10 de precisão por 4 rounds." }),
  card({ name: "Espada Colossal", family: "twoHandWeapon", slot: "rightHand",
    twoHanded: true, rarity: "legendary", manaCost: 4, durationTurns: 2,
    statsChanges: [pct("physicalAtk", 38), pct("vel", -15), pct("agility", -10),
      flat("accuracy", -10)],
    description: "Duas mãos: +38% de atk físico, -15% de velocidade, -10% de agilidade e -10 de precisão por 2 rounds." }),

  // ── Escudo de uma mão (leftHand, também reação) ──────────────────
  card({ name: "Escudo de Ferro", family: "shield", slot: "leftHand",
    reactive: true, rarity: "common", manaCost: 1, durationTurns: 4,
    resistancePool: 24,
    statsChanges: [pct("vel", -10), pct("agility", -10)],
    description: "Reação: escudo com resistência 24 — absorve o dano antes do HP; peso: -10% de velocidade/agilidade, por 4 rounds." }),
  card({ name: "Escudo Leve", family: "shield", slot: "leftHand",
    reactive: true, rarity: "common", manaCost: 2, durationTurns: 5,
    resistancePool: 20,
    statsChanges: [pct("vel", -5)],
    description: "Reação: escudo leve com resistência 20 — absorve o dano antes do HP; peso mínimo: -5% de velocidade, por 5 rounds." }),
  card({ name: "Escudo de Metal Pesado", family: "shield", slot: "leftHand",
    reactive: true, rarity: "rare", manaCost: 3, durationTurns: 4,
    resistancePool: 48,
    statsChanges: [pct("vel", -20), pct("agility", -15), flat("accuracy", -8)],
    description: "Reação: escudo pesado com resistência 48 — absorve o dano antes do HP; peso: -20% de velocidade, -15% de agilidade e -8 de precisão, por 4 rounds." }),
  card({ name: "Escudo de Basalto", family: "shield", slot: "leftHand",
    reactive: true, rarity: "rare", manaCost: 2, durationTurns: 3,
    resistancePool: 44,
    statsChanges: [pct("vel", -15), pct("agility", -10), flat("accuracy", -5)],
    description: "Reação: escudo de pedra vulcânica com resistência 44 — absorve o dano antes do HP; peso: -15% de velocidade, -10% de agilidade e -5 de precisão, por 3 rounds." }),
  card({ name: "Égide do Castelo", family: "shield", slot: "leftHand",
    reactive: true, rarity: "legendary", manaCost: 3, durationTurns: 3,
    resistancePool: 72,
    statsChanges: [pct("vel", -10), pct("agility", -5)],
    description: "Reação: égide com resistência 72 — absorve o dano antes do HP; peso: -10% de velocidade e -5% de agilidade, por 3 rounds." }),

  // ── Armadura (elmo, peitoral, manoplas, perneiras) ───────────────
  card({ name: "Elmo de Ferro", art: "equipment/helmet", family: "armor", slot: "head",
    rarity: "common", manaCost: 1, durationTurns: 4,
    statsChanges: [pct("def", 15), pct("agility", -5)],
    description: "+15% de def e -5% de agilidade por 4 rounds." }),
  card({ name: "Coroa de Guerra", art: "equipment/helmet", family: "armor", slot: "head",
    rarity: "rare", manaCost: 4, durationTurns: 4,
    statsChanges: [pct("physicalAtk", 15), pct("critical", 10), pct("def", -10)],
    description: "Build de crítico: +15% de atk físico e +10% de crítico, -10% de def, por 4 rounds." }),
  card({ name: "Peitoral Leve", family: "armor", slot: "chest",
    rarity: "common", manaCost: 1, durationTurns: 4,
    statsChanges: [pct("def", 15)],
    description: "Peitoral de baixo nível: +15% de def por 4 rounds." }),
  card({ name: "Peitoral de Raízes", family: "armor", slot: "chest",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [pct("def", 30), pct("resistanceElemental", 20),
      pct("vel", -10)],
    description: "+30% de def e +20% de resistência, -10% de velocidade, por 4 rounds." }),
  card({ name: "Colete Elemental", family: "armor", slot: "chest",
    rarity: "rare", manaCost: 4, durationTurns: 4,
    statsChanges: [pct("def", 10), pct("elementalAtk", 15)],
    description: "+10% de def e +15% de atk elemental por 4 rounds." }),
  card({ name: "Armadura de Âncora", family: "armor", slot: "chest",
    rarity: "legendary", manaCost: 6, durationTurns: 4,
    statsChanges: [pct("def", 45), pct("vel", -20), pct("agility", -10),
      flat("accuracy", -5)],
    modifiers: { guardSpeedBonus: 3 },
    description: "Âncora: +45% de def e +3 de guarda do humano, mas -20% de velocidade, -10% de agilidade e -5 de precisão por 4 rounds." }),
  card({ name: "Armadura Casulo", family: "armor", slot: "chest",
    rarity: "legendary", manaCost: 3, durationTurns: 2,
    statsChanges: [pct("def", 55), pct("resistanceElemental", 25),
      pct("vel", -25), pct("agility", -15), flat("accuracy", -5)],
    modifiers: { guardSpeedBonus: 2 },
    description: "Casulo de guerra: +55% de def, +25% de resistência e +2 de guarda do humano, mas -25% de velocidade, -15% de agilidade e -5 de precisão por 2 rounds." }),
  card({ name: "Manoplas de Ferro", art: "equipment/gauntlets", family: "armor", slot: "arms",
    rarity: "common", manaCost: 2, durationTurns: 4,
    statsChanges: [pct("physicalAtk", 10), pct("def", 10), pct("agility", -5)],
    description: "+10% de atk físico e def, -5% de agilidade, por 4 rounds." }),
  card({ name: "Manoplas do Ímpeto", art: "equipment/gauntlets", family: "armor", slot: "arms",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [pct("physicalAtk", 8)], modifiers: passive("drakony"),
    description: "Drakony: Ímpeto 50% mais forte e +8% de atk físico por 4 rounds." }),
  card({ name: "Garras do Dreno", art: "equipment/gauntlets", family: "armor", slot: "arms",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [pct("physicalAtk", 8)], modifiers: passive("nharuk"),
    description: "Nharuk: Dreno 50% mais forte (rouba também sinergia) e +8% de atk físico por 4 rounds." }),
  card({ name: "Ferrões de Quitina", art: "equipment/gauntlets", family: "armor", slot: "arms",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [pct("physicalAtk", 8)], modifiers: passive("kheprid"),
    description: "Kheprid: Veneno 50% mais forte e +8% de atk físico por 4 rounds." }),
  card({ name: "Catalisador Ígneo", art: "equipment/catalyst", family: "armor", slot: "arms",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [pct("elementalAtk", 18)], modifiers: elements(["fire", "lightning"], 8),
    description: "+18% de atk elemental e +8% extra em Fogo/Raio por 4 rounds." }),
  card({ name: "Catalisador Abissal", art: "equipment/catalyst", family: "armor", slot: "arms",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [pct("elementalAtk", 18)], modifiers: elements(["water", "ice", "darkness"], 8),
    description: "+18% de atk elemental e +8% extra em Água/Gelo/Trevas por 4 rounds." }),
  card({ name: "Catalisador Primordial", art: "equipment/catalyst", family: "armor", slot: "arms",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [pct("elementalAtk", 18)], modifiers: elements(["earth", "forest", "wind", "light"], 8),
    description: "+18% de atk elemental e +8% extra em Terra/Floresta/Vento/Luz por 4 rounds." }),
  card({ name: "Perneiras de Ferro", art: "equipment/greaves", family: "armor", slot: "legs",
    rarity: "common", manaCost: 2, durationTurns: 4,
    statsChanges: [pct("def", 15), pct("vel", -10)],
    description: "+15% de def e -10% de velocidade por 4 rounds." }),

  // ── Movimento/Percepção ──────────────────────────────────────────
  card({ name: "Lente de Mira", art: "equipment/amulet", family: "movement", slot: "head",
    rarity: "common", manaCost: 1, durationTurns: 4,
    statsChanges: [flat("accuracy", 10), pct("critical", 5)],
    description: "+10 de precisão e +5% de crítico por 4 rounds." }),
  card({ name: "Amuleto da Maré", art: "equipment/amulet", family: "movement", slot: "head",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [],
    modifiers: { ...passive("thalassai"), healPowerPercent: 20 },
    description: "Thalassai: Cura 50% mais forte; curas elementais +20%, por 4 rounds." }),
  card({ name: "Manto da Ilusão", art: "equipment/mantle", family: "movement", slot: "chest",
    rarity: "rare", manaCost: 4, durationTurns: 4,
    statsChanges: [pct("agility", 10), pct("def", -10)],
    modifiers: passive("etheren"),
    description: "Etheren: Ilusão 50% mais frequente, +10% de agilidade e -10% de def por 4 rounds." }),
  card({ name: "Passos Sincronizados", art: "equipment/greaves", family: "movement", slot: "legs",
    rarity: "common", manaCost: 2, durationTurns: 4,
    statsChanges: [pct("vel", 12), pct("agility", 8)],
    modifiers: { guardSpeedBonus: 2 },
    description: "A dupla se move como um só: +12% de velocidade, +8% de agilidade e +2 de guarda do humano por 4 rounds." }),
  card({ name: "Botas de Impulso", art: "equipment/greaves", family: "movement", slot: "legs",
    rarity: "rare", manaCost: 2, durationTurns: 3,
    statsChanges: [pct("vel", 20), pct("agility", 10)],
    description: "+20% de velocidade e +10% de agilidade por 3 rounds." }),
  card({ name: "Grevas do Instinto", art: "equipment/greaves", family: "movement", slot: "legs",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [pct("agility", 10)], modifiers: passive("ferani"),
    description: "Ferani: Instinto 50% mais forte e +10% de agilidade por 4 rounds." }),
  card({ name: "Propulsor Sônico", art: "equipment/greaves", family: "movement", slot: "legs",
    rarity: "rare", manaCost: 4, durationTurns: 4,
    statsChanges: [pct("vel", 25), pct("agility", 15), pct("def", -10),
      flat("accuracy", -5)],
    description: "Build de velocidade: +25% de velocidade e +15% de agilidade, -10% de def e -5 de precisão, por 4 rounds." }),

  // ── Corrompido (paga HP alto, não se destrói) ────────────────────
  card({ name: "Alma Corrompida", art: "equipment/gauntlets", family: "corrupted", slot: "arms",
    rarity: "corrupted", manaCost: 0, hpCostPercent: 25, durationTurns: 3,
    statsChanges: [pct("physicalAtk", 35), pct("critical", 20), flat("accuracy", -10)],
    description: "Paga 25% do HP máximo: +35% de atk físico e +20% de crítico, -10 de precisão, por 3 rounds." }),
  card({ name: "Sacrifício Eterno", art: "equipment/greaves", family: "corrupted", slot: "legs",
    rarity: "corrupted", manaCost: 0, hpCostPercent: 25, durationTurns: 4,
    statsChanges: [pct("vel", 30), pct("agility", 30), pct("def", -20)],
    description: "Paga 25% do HP máximo: +30% de velocidade/agilidade, -20% de def, por 4 rounds." }),
  card({ name: "Pacto das Sombras", family: "corrupted", slot: "chest",
    rarity: "corrupted", manaCost: 0, hpCostPercent: 30, durationTurns: 4,
    statsChanges: [pct("resistanceElemental", 40), pct("def", 20),
      pct("physicalAtk", -15), pct("elementalAtk", -15)],
    description: "Paga 30% do HP máximo: +40% de resistência e +20% de def, -15% de atk físico/elemental, por 4 rounds." }),
  card({ name: "Vínculo Maligno", family: "corrupted", slot: "head",
    rarity: "corrupted", manaCost: 0, hpCostPercent: 35, durationTurns: 4,
    statsChanges: [pct("critical", 30), pct("elementalAtk", 20), pct("vel", -15),
      flat("accuracy", -10)],
    description: "Paga 35% do HP máximo: +30% de crítico e +20% de atk elemental, -15% de velocidade e -10 de precisão, por 4 rounds." }),
];

export const equipmentCards: NexianCard[] = ALL_CARDS.filter(
  (c) => c.family !== "corrupted"
);
export const corruptedCards: NexianCard[] = ALL_CARDS.filter(
  (c) => c.family === "corrupted"
);

export function cardByName(name: string): NexianCard | undefined {
  return ALL_CARDS.find((c) => c.name === name);
}

/**
 * Starter deck/collection: 10 cards from the first battle (Humberto,
 * 23/12) — five cost 1, five cost 2, every body slot covered, a
 * reaction shield, movement, and one rare touch (Espada Sombria,
 * cheap band) so the first battles already teach real mana choices:
 * round 1 picks one piece, round 2 already combos.
 */
export const starterCards: NexianCard[] = [
  "Espada Curta",
  "Escudo de Ferro",
  "Peitoral Leve",
  "Lente de Mira",
  "Elmo de Ferro",
  "Garra Dilaceradora",
  "Escudo Leve",
  "Manoplas de Ferro",
  "Passos Sincronizados",
  "Espada Sombria",
].map((name) => cardByName(name)!);

export const FAMILY_ORDER: CardFamily[] = [
  "oneHandWeapon", "twoHandWeapon", "shield", "armor",
  "movement", "corrupted",
];
