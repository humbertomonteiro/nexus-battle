import {
  isCorruptedCard,
  type ArmorSubclass,
  type CardModifiers,
  type CardType,
  type NexianCard,
} from "../core/types/CardsTypes";
import type { StatsChanges } from "../core/types/EffectTypes";
import type { Element, People } from "../core/types/Types";
import { armorReactionForCard } from "../core/services/ArmorReaction";

/**
 * Card set (Humberto, 22-23/12; Fase 1 types): only weapon, shield
 * or armor. Armor subclasses are helmet/chestplate/gauntlets/
 * greaves with his attribute map (see ARMOR_ATTRIBUTE_MAP): the old
 * movement/perception pieces became helmets (perception) and
 * greaves/chestplate (movement), with off-map positive attributes
 * converted at the same magnitude (defense on a helmet/greaves/
 * gauntlets became resistance, elemental attack on a chestplate
 * became resistance, agility on a chestplate became resistance,
 * critical on a helmet became resistance, the war crown's attack/
 * critical became accuracy + human defense, synchronized steps'
 * human defense became critical, and Vínculo Maligno moved from
 * helmet to gauntlets, where its critical/elemental attack belong).
 * Corrupted is a version of these types (own color, pays high HP
 * instead of mana, never self-destructs). Rarity mostly tied to
 * cost with a cheap rare/legendary band paid for in short duration
 * (2-3 rounds), no human cards, every slot has at least 3 options,
 * each name promises an effect that exists, and heavy gear keeps
 * its real debuffs (speed/accuracy).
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

const card = (spec: CardSpec): NexianCard => {
  const built: NexianCard = {
  type: "equipment",
  // Existing artwork keys stay (no new binaries): one/two-handed
  // weapon, shield, armor and corrupted family illustrations.
  art:
    spec.art ??
    (spec.corrupted
      ? "corrupted"
      : spec.cardType === "weapon"
        ? spec.twoHanded
          ? "twoHandWeapon"
          : "oneHandWeapon"
        : spec.cardType),
  attackKind:
    spec.attackKind ??
    (ELEMENTAL_WEAPONS.has(spec.name) || spec.name.startsWith("Catalisador")
      ? "elemental"
      : spec.cardType === "weapon"
        ? "physical"
        : undefined),
  ...spec,
  };
  // Armor reaction written on the card (Humberto, 25/12).
  const reaction = armorReactionForCard(built);
  if (reaction) built.description = `${built.description} ${reaction.label}.`;
  return built;
};

export const ALL_CARDS: NexianCard[] = [
  // ── Arma de uma mão (rightHand) ──────────────────────────────────
  // Balanceamento 25/12: comum/rara valores inteiros, lendária e
  // corrompida inteiro + percentual; duração 4+ (3 só rara/lendária
  // de mana baixa); debuff é no próprio usuário, como pagamento por
  // card fora da curva; debuff no inimigo só em arma biológica
  // renegada (Lâmina Envenenada, Maça, Lâmina de Forja).
  card({ name: "Espada Curta", cardType: "weapon", slot: "rightHand",
    rarity: "common", manaCost: 1, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 3), flat("accuracy", 4)],
    description: "+3 de atk físico e +4 de precisão por 4 rounds." }),
  card({ name: "Lâmina Envenenada", cardType: "weapon", slot: "rightHand",
    rarity: "common", manaCost: 2, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 4)],
    modifiers: { onHit: { chance: 35, effectName: "Veneno da lâmina",
      duration: 2, hpPerTurn: true,
      statsChanges: [pct("hp", -2), pct("vel", -10)],
      description: "Veneno: -2% de HP por round e -10% de velocidade." } },
    description: "Arma biológica renegada: +4 de atk físico; ao acertar, 35% de envenenar (-2% de HP/round e -10% de velocidade por 2 rounds)." }),
  card({ name: "Garra Dilaceradora", cardType: "weapon", slot: "rightHand",
    rarity: "common", manaCost: 2, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 4), flat("critical", 2)],
    description: "+4 de atk físico e +2 de crítico por 4 rounds." }),
  card({ name: "Espada Sombria", cardType: "weapon", slot: "leftHand",
    rarity: "rare", manaCost: 2, durationTurns: 3,
    statsChanges: [flat("elementalAtk", 6)],
    modifiers: { executeBonus: { hpThresholdPercent: 50, percent: 15 } },
    description: "+6 de atk elemental e +15% de dano extra contra inimigos com menos de 50% de HP, por 3 rounds." }),
  card({ name: "Maça de Impacto", art: "equipment/mace", cardType: "weapon", slot: "rightHand",
    rarity: "rare", manaCost: 4, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 9), flat("accuracy", -5)],
    modifiers: { onHit: { chance: 25, effectName: "Impacto atordoante",
      duration: 2,
      statsChanges: [pct("vel", -15)],
      description: "Impacto: -15% de velocidade." } },
    description: "Arma biológica renegada: +9 de atk físico e -5 de precisão; ao acertar, 25% de atordoar o passo (-15% de velocidade por 2 rounds)." }),
  card({ name: "Lâmina de Forja", cardType: "weapon", slot: "rightHand",
    rarity: "legendary", manaCost: 3, durationTurns: 3,
    statsChanges: [flat("elementalAtk", 8), pct("elementalAtk", 10), flat("accuracy", -5)],
    modifiers: { onHit: { chance: 40, effectName: "Queimadura da forja",
      duration: 2, hpPerTurn: true,
      statsChanges: [pct("hp", -2)],
      description: "Queimadura: -2% de HP por round." } },
    description: "Arma biológica renegada: +8 de atk elemental e +10% de atk elemental, -5 de precisão; ao acertar, 40% de queimar (-2% de HP/round), por 3 rounds." }),

  // ── Arma de duas mãos (rightHand + leftHand) ─────────────────────
  card({ name: "Lâminas Gêmeas", cardType: "weapon", slot: "rightHand",
    twoHanded: true, rarity: "rare", manaCost: 2, durationTurns: 3,
    statsChanges: [flat("physicalAtk", 5), flat("vel", 3), flat("accuracy", 4)],
    description: "Duas mãos: +5 de atk físico, +3 de velocidade e +4 de precisão por 3 rounds." }),
  card({ name: "Machado de Guerra", art: "equipment/axe", cardType: "weapon", slot: "rightHand",
    twoHanded: true, rarity: "rare", manaCost: 4, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 11), flat("vel", -4), flat("accuracy", -8)],
    description: "Duas mãos: +11 de atk físico, -4 de velocidade e -8 de precisão por 4 rounds." }),
  card({ name: "Lança Etérea", cardType: "weapon", slot: "rightHand",
    twoHanded: true, rarity: "legendary", manaCost: 6, durationTurns: 4,
    statsChanges: [flat("elementalAtk", 12), pct("elementalAtk", 15), flat("vel", 4),
      flat("critical", 6), flat("accuracy", 10)],
    description: "Duas mãos: +12 de atk elemental e +15% de atk elemental, +4 de velocidade, +6 de crítico e +10 de precisão por 4 rounds." }),
  card({ name: "Espada Colossal", cardType: "weapon", slot: "rightHand",
    twoHanded: true, rarity: "legendary", manaCost: 4, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 12), pct("physicalAtk", 12), flat("vel", -6),
      flat("accuracy", -10)],
    description: "Duas mãos: +12 de atk físico e +12% de atk físico, -6 de velocidade e -10 de precisão por 4 rounds." }),

  // ── Escudo de uma mão (leftHand, também reação de mana) ──────────
  card({ name: "Escudo de Ferro", cardType: "shield", slot: "leftHand",
    reactive: true, rarity: "common", manaCost: 1, durationTurns: 4,
    resistancePool: 24,
    statsChanges: [flat("vel", -4)],
    description: "Reação: escudo com resistência 24 — absorve o dano antes do HP; peso: -4 de velocidade, por 4 rounds." }),
  card({ name: "Escudo Leve", cardType: "shield", slot: "leftHand",
    reactive: true, rarity: "common", manaCost: 2, durationTurns: 5,
    resistancePool: 22,
    statsChanges: [flat("vel", -2)],
    description: "Reação: escudo leve com resistência 22 — absorve o dano antes do HP; peso mínimo: -2 de velocidade, por 5 rounds." }),
  card({ name: "Escudo de Metal Pesado", cardType: "shield", slot: "leftHand",
    reactive: true, rarity: "rare", manaCost: 3, durationTurns: 4,
    resistancePool: 48,
    statsChanges: [flat("vel", -7), flat("accuracy", -8)],
    description: "Reação: escudo pesado com resistência 48 — absorve o dano antes do HP; peso: -7 de velocidade e -8 de precisão, por 4 rounds." }),
  card({ name: "Escudo de Basalto", cardType: "shield", slot: "leftHand",
    reactive: true, rarity: "rare", manaCost: 2, durationTurns: 3,
    resistancePool: 40,
    statsChanges: [flat("vel", -5), flat("accuracy", -5)],
    description: "Reação: escudo de pedra vulcânica com resistência 40 — absorve o dano antes do HP; peso: -5 de velocidade e -5 de precisão, por 3 rounds." }),
  card({ name: "Égide do Castelo", cardType: "shield", slot: "leftHand",
    reactive: true, rarity: "legendary", manaCost: 3, durationTurns: 3,
    resistancePool: 72,
    statsChanges: [flat("vel", -3)],
    description: "Reação: égide com resistência 72 — absorve o dano antes do HP; peso: -3 de velocidade, por 3 rounds." }),

  // ── Armadura: elmo, peitoral, manoplas, perneiras ────────────────
  card({ name: "Elmo de Ferro", art: "equipment/helmet", cardType: "armor", armorSubclass: "helmet", slot: "head",
    rarity: "common", manaCost: 1, durationTurns: 4,
    statsChanges: [flat("resistance", 3), flat("vel", -1)],
    description: "+3 de resistência e -1 de velocidade por 4 rounds." }),
  card({ name: "Coroa de Guerra", art: "equipment/helmet", cardType: "armor", armorSubclass: "helmet", slot: "head",
    rarity: "rare", manaCost: 4, durationTurns: 4,
    statsChanges: [flat("accuracy", 14), flat("def", -3)],
    modifiers: { humanAmplificationBonusPercent: 4 },
    description: "Coroa de comando: +14 de precisão e +4% de amplificação do humano, -3 de def, por 4 rounds." }),
  card({ name: "Peitoral Leve", cardType: "armor", armorSubclass: "chestplate", slot: "chest",
    rarity: "common", manaCost: 1, durationTurns: 4,
    statsChanges: [flat("def", 3)],
    description: "Peitoral de baixo nível: +3 de def por 4 rounds." }),
  card({ name: "Peitoral de Raízes", cardType: "armor", armorSubclass: "chestplate", slot: "chest",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("def", 7), flat("resistance", 2),
      flat("vel", -3)],
    description: "+7 de def e +2 de resistência, -3 de velocidade, por 4 rounds." }),
  card({ name: "Colete Elemental", cardType: "armor", armorSubclass: "chestplate", slot: "chest",
    rarity: "rare", manaCost: 4, durationTurns: 4,
    statsChanges: [flat("def", 4), flat("resistance", 4)],
    description: "+4 de def e +4 de resistência por 4 rounds." }),
  card({ name: "Armadura de Âncora", cardType: "armor", armorSubclass: "chestplate", slot: "chest",
    rarity: "legendary", manaCost: 6, durationTurns: 4,
    statsChanges: [flat("def", 12), pct("def", 15), flat("vel", -7),
      flat("accuracy", -5)],
    modifiers: { humanAmplificationBonusPercent: 6 },
    description: "Âncora: +12 de def e +15% de def e +6% de amplificação do humano, mas -7 de velocidade e -5 de precisão por 4 rounds." }),
  card({ name: "Armadura Casulo", cardType: "armor", armorSubclass: "chestplate", slot: "chest",
    rarity: "legendary", manaCost: 3, durationTurns: 3,
    statsChanges: [flat("def", 10), pct("def", 10), flat("resistance", 4),
      flat("vel", -8), flat("accuracy", -5)],
    modifiers: { humanAmplificationBonusPercent: 4 },
    description: "Casulo de guerra: +10 de def e +10% de def, +4 de resistência e +4% de amplificação do humano, mas -8 de velocidade e -5 de precisão por 3 rounds." }),
  card({ name: "Manoplas de Ferro", art: "equipment/gauntlets", cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "common", manaCost: 2, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 4), flat("resistance", 1), flat("vel", -1)],
    description: "+4 de atk físico e +1 de resistência, -1 de velocidade, por 4 rounds." }),
  card({ name: "Manoplas do Ímpeto", art: "equipment/gauntlets", cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 6)], modifiers: passive("drakony"),
    description: "Drakony: Ímpeto 50% mais forte e +6 de atk físico por 4 rounds." }),
  card({ name: "Garras do Dreno", art: "equipment/gauntlets", cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 6)], modifiers: passive("nharuk"),
    description: "Nharuk: Dreno com recarga de 1 round em vez de 2, e +6 de atk físico por 4 rounds." }),
  card({ name: "Ferrões de Quitina", art: "equipment/gauntlets", cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 6)], modifiers: passive("kheprid"),
    description: "Kheprid: Veneno 50% mais forte e +6 de atk físico por 4 rounds." }),
  card({ name: "Catalisador Ígneo", art: "equipment/catalyst", cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("elementalAtk", 7)], modifiers: elements(["fire", "lightning"], 6),
    description: "+7 de atk elemental e +6% extra em Fogo/Raio por 4 rounds." }),
  card({ name: "Catalisador Abissal", art: "equipment/catalyst", cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("elementalAtk", 7)], modifiers: elements(["water", "ice", "darkness"], 6),
    description: "+7 de atk elemental e +6% extra em Água/Gelo/Trevas por 4 rounds." }),
  card({ name: "Catalisador Primordial", art: "equipment/catalyst", cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("elementalAtk", 7)], modifiers: elements(["earth", "forest", "wind", "light"], 6),
    description: "+7 de atk elemental e +6% extra em Terra/Floresta/Vento/Luz por 4 rounds." }),
  card({ name: "Perneiras de Ferro", art: "equipment/greaves", cardType: "armor", armorSubclass: "greaves", slot: "legs",
    rarity: "common", manaCost: 2, durationTurns: 4,
    statsChanges: [flat("resistance", 3), flat("vel", -2)],
    description: "+3 de resistência e -2 de velocidade por 4 rounds." }),

  // ── Armadura (ex-movimento/percepção: elmo, peitoral, perneiras) ─
  card({ name: "Lente de Mira", art: "equipment/amulet", cardType: "armor", armorSubclass: "helmet", slot: "head",
    rarity: "common", manaCost: 1, durationTurns: 4,
    statsChanges: [flat("accuracy", 5), flat("resistance", 1)],
    description: "+5 de precisão e +1 de resistência por 4 rounds." }),
  card({ name: "Amuleto da Maré", art: "equipment/amulet", cardType: "armor", armorSubclass: "helmet", slot: "head",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("accuracy", 6)],
    modifiers: { ...passive("thalassai"), healPowerPercent: 20 },
    description: "Thalassai: Cura 50% mais forte; curas elementais +20% e +6 de precisão, por 4 rounds." }),
  card({ name: "Manto da Ilusão", art: "equipment/mantle", cardType: "armor", armorSubclass: "chestplate", slot: "chest",
    rarity: "rare", manaCost: 4, durationTurns: 4,
    statsChanges: [flat("resistance", 3), flat("def", -3)],
    modifiers: passive("etheren"),
    description: "Etheren: Ilusão 50% mais frequente, +3 de resistência e -3 de def por 4 rounds." }),
  card({ name: "Passos Sincronizados", art: "equipment/greaves", cardType: "armor", armorSubclass: "greaves", slot: "legs",
    rarity: "common", manaCost: 2, durationTurns: 4,
    statsChanges: [flat("vel", 4), flat("critical", 2)],
    description: "A dupla se move como um só: +4 de velocidade e +2 de crítico por 4 rounds." }),
  card({ name: "Botas de Impulso", art: "equipment/greaves", cardType: "armor", armorSubclass: "greaves", slot: "legs",
    rarity: "rare", manaCost: 2, durationTurns: 3,
    statsChanges: [flat("vel", 7)],
    description: "+7 de velocidade por 3 rounds." }),
  card({ name: "Grevas do Instinto", art: "equipment/greaves", cardType: "armor", armorSubclass: "greaves", slot: "legs",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("vel", 4)], modifiers: passive("ferani"),
    description: "Ferani: Instinto 50% mais forte e +4 de velocidade por 4 rounds." }),
  card({ name: "Propulsor Sônico", art: "equipment/greaves", cardType: "armor", armorSubclass: "greaves", slot: "legs",
    rarity: "rare", manaCost: 4, durationTurns: 4,
    statsChanges: [flat("vel", 11), flat("def", -3),
      flat("accuracy", -5)],
    description: "Build de velocidade: +11 de velocidade, -3 de def e -5 de precisão, por 4 rounds." }),

  // ── Armadura corrompida (versão corrompida: paga HP, não se destrói) ─
  card({ name: "Alma Corrompida", art: "equipment/gauntlets", cardType: "armor", armorSubclass: "gauntlets", corrupted: true, slot: "arms",
    rarity: "corrupted", manaCost: 0, hpCostPercent: 25, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 10), pct("physicalAtk", 10), flat("critical", 8), flat("accuracy", -6)],
    description: "Paga 25% do HP máximo: +10 de atk físico e +10% de atk físico e +8 de crítico, -6 de precisão, por 4 rounds." }),
  card({ name: "Sacrifício Eterno", art: "equipment/greaves", cardType: "armor", armorSubclass: "greaves", corrupted: true, slot: "legs",
    rarity: "corrupted", manaCost: 0, hpCostPercent: 25, durationTurns: 4,
    statsChanges: [flat("vel", 10), pct("vel", 10), flat("def", -5)],
    description: "Paga 25% do HP máximo: +10 de velocidade e +10% de velocidade, -5 de def, por 4 rounds." }),
  card({ name: "Pacto das Sombras", cardType: "armor", armorSubclass: "chestplate", corrupted: true, slot: "chest",
    rarity: "corrupted", manaCost: 0, hpCostPercent: 30, durationTurns: 4,
    statsChanges: [flat("def", 7), pct("def", 12), flat("resistance", 5),
      flat("physicalAtk", -4), flat("elementalAtk", -4)],
    description: "Paga 30% do HP máximo: +7 de def e +12% de def e +5 de resistência, -4 de atk físico/elemental, por 4 rounds." }),
  card({ name: "Vínculo Maligno", cardType: "armor", armorSubclass: "gauntlets", corrupted: true, slot: "arms",
    rarity: "corrupted", manaCost: 0, hpCostPercent: 35, durationTurns: 4,
    statsChanges: [flat("elementalAtk", 8), pct("elementalAtk", 15), flat("critical", 12), flat("vel", -4),
      flat("accuracy", -8)],
    description: "Paga 35% do HP máximo: +8 de atk elemental e +15% de atk elemental e +12 de crítico, -4 de velocidade e -8 de precisão, por 4 rounds." }),
];

export const equipmentCards: NexianCard[] = ALL_CARDS.filter(
  (c) => !isCorruptedCard(c)
);
export const corruptedCards: NexianCard[] = ALL_CARDS.filter(isCorruptedCard);

export function cardByName(name: string): NexianCard | undefined {
  return ALL_CARDS.find((c) => c.name === name);
}

/**
 * Starter deck/collection: 10 cards from the first battle (Humberto,
 * 23/12) — five cost 1, five cost 2, every body slot covered, a
 * reaction shield, greaves, and one rare touch (Espada Sombria,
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

/** The three types, in display order (weapon, shield, armor). */
export const CARD_TYPE_ORDER: CardType[] = ["weapon", "shield", "armor"];

/** Armor subclasses, in display order (helmet to greaves). */
export const ARMOR_SUBCLASS_ORDER: ArmorSubclass[] = [
  "helmet", "chestplate", "gauntlets", "greaves",
];
