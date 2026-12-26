import {
  isCorruptedCard,
  type ArmorSubclass,
  type CardType,
  type NexianCard,
} from "../core/types/CardsTypes";
import type { StatsChanges } from "../core/types/EffectTypes";
import type { NexianElement, People } from "../core/types/Types";
import { armorReactionForCard } from "../core/services/ArmorReaction";
import {
  CREATION,
  biologicalIdentityText,
} from "../core/services/CardCreation";

/**
 * Card set under Humberto's card rules (26/12), written in
 * ~/workspace/your_files/nexus-battle-regras-cards.md:
 * - Stats by piece: weapon physical/elemental/critical (both
 *   attacks may coexist); shield resistance pool only; helmet
 *   accuracy/resistance/critical; chestplate defense/resistance
 *   (big defense); gauntlets physical OR elemental + resistance;
 *   greaves speed/accuracy/resistance.
 * - Common max 1 stat, ceiling near the rare floor, mana 1,
 *   duration 4+. Rare max 2 stats, ceiling near the legendary
 *   floor, mana 2 (3 near the ceiling), duration 4+. Legendary and
 *   biological min 2 flat stats + 1 percentage (shield pool is the
 *   conscious exception), duration 3-5 with more mana = more
 *   duration; biological pays HP instead.
 * - Percentage only legendary/biological. Debuff speed-only, on
 *   the wearer. Ruler: critical/resistance half in points,
 *   accuracy double in points.
 * - Two-handed weapons are worth 120% of two one-handed weapons
 *   of the same rarity (weighted budget), because using a shield
 *   pool loses the weapon.
 * - Element/people power only on biological pieces, which show
 *   people/element and what they change. Reactions: greaves dodge
 *   chance by rarity, chestplate breaks to avoid a critical with
 *   a warning, gauntlets counterattack, helmet annuls a dodge,
 *   shield pool pays mana.
 * Descriptions are generated from the stats so text never lies.
 */

const pct = (stat: StatsChanges["stat"], value: number): StatsChanges => ({
  stat, value, type: "percentage",
});
const flat = (stat: StatsChanges["stat"], value: number): StatsChanges => ({
  stat, value, type: "fixed",
});
type CardSpec = Omit<NexianCard, "type" | "art"> & { art?: string };

const STAT_LABEL: Record<string, string> = {
  physicalAtk: "atk físico",
  elementalAtk: "atk elemental",
  def: "def",
  vel: "velocidade",
  accuracy: "precisão",
  critical: "crítico",
  resistance: "resistência",
};

const ELEMENTAL_WEAPONS = new Set([
  "Espada Sombria", "Lâmina de Forja", "Lança Etérea",
]);

/**
 * Biological identity fields for a catalog piece (26/12): people
 * = effect of the people, element = own elemental skill the human
 * activates, hybrid = both. HP price by category.
 */
function biological(people?: People, element?: NexianElement) {
  const kind = people && element ? "hybrid" : people ? "people" : "element";
  return {
    corrupted: true as const,
    biological: { kind, people, element } as const,
    hpCostPercent: CREATION.biologicalHpCostPercent[kind],
    modifiers: {
      passiveBoost: people
        ? { people, percent: CREATION.biologicalPassiveBoostPercent }
        : undefined,
      elementalSkill: element
        ? {
            element,
            ...(kind === "hybrid"
              ? CREATION.biologicalSkill.hybrid
              : CREATION.biologicalSkill.element),
          }
        : undefined,
    },
  };
}

function describe(spec: CardSpec): string {
  const parts: string[] = [];
  if (spec.twoHanded) parts.push("Duas mãos");
  if (spec.resistancePool)
    parts.push(
      `Reação: escudo com resistência ${spec.resistancePool} — absorve o dano antes do HP`
    );
  for (const change of spec.statsChanges) {
    const sign = change.value >= 0 ? "+" : "";
    parts.push(
      `${sign}${change.value}${change.type === "percentage" ? "%" : ""} de ${
        STAT_LABEL[change.stat] ?? change.stat
      }`
    );
  }
  const price = spec.corrupted
    ? `Paga ${spec.hpCostPercent}% do HP máximo: `
    : "";
  const identity = spec.biological
    ? biologicalIdentityText(
        spec.biological.kind,
        spec.biological.people,
        spec.biological.element
      )
    : undefined;
  return `${price}${parts.join(", ")} por ${spec.durationTurns} rounds.${
    identity ? ` ${identity}` : ""
  }`;
}

const card = (spec: CardSpec): NexianCard => {
  const built: NexianCard = {
    type: "equipment",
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
      (ELEMENTAL_WEAPONS.has(spec.name)
        ? "elemental"
        : spec.cardType === "weapon"
          ? "physical"
          : undefined),
    ...spec,
    description: describe(spec),
  };
  const reaction = armorReactionForCard(built);
  if (reaction) built.description = `${built.description} ${reaction.label}.`;
  return built;
};

export const ALL_CARDS: NexianCard[] = [
  card({ name: "Espada Curta", cardType: "weapon", slot: "rightHand",
    rarity: "common", manaCost: 1, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 6)], description: "" }),
  card({ name: "Lâmina Afiada", cardType: "weapon", slot: "rightHand",
    rarity: "common", manaCost: 1, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 7)], description: "" }),
  card({ name: "Garra Dilaceradora", cardType: "weapon", slot: "rightHand",
    rarity: "common", manaCost: 1, durationTurns: 4,
    statsChanges: [flat("critical", 3)], description: "" }),
  card({ name: "Espada Sombria", cardType: "weapon", slot: "leftHand",
    rarity: "rare", manaCost: 2, durationTurns: 4,
    statsChanges: [flat("elementalAtk", 8), flat("critical", 2)], description: "" }),
  card({ name: "Maça de Impacto", art: "equipment/mace", cardType: "weapon", slot: "rightHand",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 12), flat("vel", -3)], description: "" }),
  card({ name: "Lâmina de Forja", cardType: "weapon", slot: "rightHand",
    rarity: "legendary", manaCost: 4, durationTurns: 3,
    statsChanges: [flat("elementalAtk", 10), flat("critical", 3), pct("elementalAtk", 10)], description: "" }),
  card({ name: "Lâminas Gêmeas", twoHanded: true, cardType: "weapon", slot: "rightHand",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 15), flat("critical", 7)], description: "" }),
  card({ name: "Machado de Guerra", art: "equipment/axe", twoHanded: true, cardType: "weapon", slot: "rightHand",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 19), flat("critical", 5), flat("vel", -6)], description: "" }),
  card({ name: "Lança Etérea", twoHanded: true, cardType: "weapon", slot: "rightHand",
    rarity: "legendary", manaCost: 6, durationTurns: 5,
    statsChanges: [flat("elementalAtk", 20), flat("critical", 9), pct("elementalAtk", 15)], description: "" }),
  card({ name: "Espada Colossal", twoHanded: true, cardType: "weapon", slot: "rightHand",
    rarity: "legendary", manaCost: 5, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 22), flat("critical", 8), pct("physicalAtk", 12), flat("vel", -8)], description: "" }),
  card({ name: "Escudo de Ferro", reactive: true, resistancePool: 25, cardType: "shield", slot: "leftHand",
    rarity: "common", manaCost: 1, durationTurns: 4,
    statsChanges: [flat("vel", -3)], description: "" }),
  card({ name: "Escudo Leve", reactive: true, resistancePool: 21, cardType: "shield", slot: "leftHand",
    rarity: "common", manaCost: 1, durationTurns: 5,
    statsChanges: [flat("vel", -1)], description: "" }),
  card({ name: "Escudo de Metal Pesado", reactive: true, resistancePool: 48, cardType: "shield", slot: "leftHand",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("vel", -6)], description: "" }),
  card({ name: "Escudo de Basalto", reactive: true, resistancePool: 40, cardType: "shield", slot: "leftHand",
    rarity: "rare", manaCost: 2, durationTurns: 4,
    statsChanges: [flat("vel", -4)], description: "" }),
  card({ name: "Égide do Castelo", reactive: true, resistancePool: 72, cardType: "shield", slot: "leftHand",
    rarity: "legendary", manaCost: 4, durationTurns: 3,
    statsChanges: [flat("vel", -3)], description: "" }),
  card({ name: "Elmo de Ferro", art: "equipment/helmet", cardType: "armor", armorSubclass: "helmet", slot: "head",
    rarity: "common", manaCost: 1, durationTurns: 4,
    statsChanges: [flat("resistance", 3), flat("vel", -1)], description: "" }),
  card({ name: "Coroa de Guerra", art: "equipment/helmet", cardType: "armor", armorSubclass: "helmet", slot: "head",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("accuracy", 16), flat("critical", 2)], description: "" }),
  card({ name: "Lente de Mira", art: "equipment/amulet", cardType: "armor", armorSubclass: "helmet", slot: "head",
    rarity: "common", manaCost: 1, durationTurns: 4,
    statsChanges: [flat("accuracy", 12)], description: "" }),
  card({ name: "Amuleto da Mira", art: "equipment/amulet", cardType: "armor", armorSubclass: "helmet", slot: "head",
    rarity: "rare", manaCost: 2, durationTurns: 4,
    statsChanges: [flat("accuracy", 14), flat("resistance", 2)], description: "" }),
  card({ name: "Peitoral Leve", cardType: "armor", armorSubclass: "chestplate", slot: "chest",
    rarity: "common", manaCost: 1, durationTurns: 4,
    statsChanges: [flat("def", 6)], description: "" }),
  card({ name: "Peitoral de Raízes", cardType: "armor", armorSubclass: "chestplate", slot: "chest",
    rarity: "rare", manaCost: 2, durationTurns: 4,
    statsChanges: [flat("def", 8), flat("resistance", 2), flat("vel", -2)], description: "" }),
  card({ name: "Colete Elemental", cardType: "armor", armorSubclass: "chestplate", slot: "chest",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("def", 7), flat("resistance", 3)], description: "" }),
  card({ name: "Manto Reforçado", art: "equipment/mantle", cardType: "armor", armorSubclass: "chestplate", slot: "chest",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("def", 5), flat("resistance", 4)], description: "" }),
  card({ name: "Armadura de Âncora", cardType: "armor", armorSubclass: "chestplate", slot: "chest",
    rarity: "legendary", manaCost: 6, durationTurns: 5,
    statsChanges: [flat("def", 13), flat("resistance", 3), pct("def", 15), flat("vel", -6)], description: "" }),
  card({ name: "Armadura Casulo", cardType: "armor", armorSubclass: "chestplate", slot: "chest",
    rarity: "legendary", manaCost: 4, durationTurns: 3,
    statsChanges: [flat("def", 11), flat("resistance", 3), pct("def", 10), flat("vel", -5)], description: "" }),
  card({ name: "Manoplas de Ferro", art: "equipment/gauntlets", cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "common", manaCost: 1, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 6), flat("vel", -1)], description: "" }),
  card({ name: "Manoplas de Guerra", art: "equipment/gauntlets", cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 9), flat("resistance", 2)], description: "" }),
  card({ name: "Garras de Aço", art: "equipment/gauntlets", cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "rare", manaCost: 2, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 7), flat("resistance", 2)], description: "" }),
  card({ name: "Manoplas de Quitina", art: "equipment/gauntlets", cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "rare", manaCost: 2, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 8), flat("resistance", 2)], description: "" }),
  card({ name: "Manoplas Ígneas", art: "equipment/catalyst", cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "rare", manaCost: 2, durationTurns: 4,
    statsChanges: [flat("elementalAtk", 8), flat("resistance", 2)], description: "" }),
  card({ name: "Manoplas Abissais", art: "equipment/catalyst", cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "rare", manaCost: 2, durationTurns: 4,
    statsChanges: [flat("elementalAtk", 8), flat("resistance", 2)], description: "" }),
  card({ name: "Manoplas Primordiais", art: "equipment/catalyst", cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("elementalAtk", 9), flat("resistance", 2)], description: "" }),
  card({ name: "Perneiras de Ferro", art: "equipment/greaves", cardType: "armor", armorSubclass: "greaves", slot: "legs",
    rarity: "common", manaCost: 1, durationTurns: 4,
    statsChanges: [flat("resistance", 3), flat("vel", -2)], description: "" }),
  card({ name: "Passos Sincronizados", art: "equipment/greaves", cardType: "armor", armorSubclass: "greaves", slot: "legs",
    rarity: "common", manaCost: 1, durationTurns: 4,
    statsChanges: [flat("vel", 6)], description: "" }),
  card({ name: "Botas de Impulso", art: "equipment/greaves", cardType: "armor", armorSubclass: "greaves", slot: "legs",
    rarity: "rare", manaCost: 2, durationTurns: 4,
    statsChanges: [flat("vel", 8), flat("accuracy", 6)], description: "" }),
  card({ name: "Grevas Velozes", art: "equipment/greaves", cardType: "armor", armorSubclass: "greaves", slot: "legs",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("vel", 9), flat("accuracy", 8)], description: "" }),
  card({ name: "Propulsor Sônico", art: "equipment/greaves", cardType: "armor", armorSubclass: "greaves", slot: "legs",
    rarity: "rare", manaCost: 3, durationTurns: 4,
    statsChanges: [flat("vel", 11), flat("accuracy", 4)], description: "" }),
  card({ name: "Alma Biológica", art: "equipment/gauntlets", ...biological("drakony", "fire"), cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "corrupted", manaCost: 0, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 11), flat("resistance", 3), pct("physicalAtk", 12), flat("vel", -3)], description: "" }),
  card({ name: "Sacrifício Eterno", art: "equipment/greaves", ...biological("ferani", "wind"), cardType: "armor", armorSubclass: "greaves", slot: "legs",
    rarity: "corrupted", manaCost: 0, durationTurns: 4,
    statsChanges: [flat("vel", 12), flat("resistance", 3), pct("vel", 12)], description: "" }),
  card({ name: "Pacto das Sombras", ...biological("etheren", "darkness"), cardType: "armor", armorSubclass: "chestplate", slot: "chest",
    rarity: "corrupted", manaCost: 0, durationTurns: 4,
    statsChanges: [flat("def", 12), flat("resistance", 4), pct("def", 12), flat("vel", -4)], description: "" }),
  card({ name: "Vínculo Maligno", ...biological("nharuk", "darkness"), cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "corrupted", manaCost: 0, durationTurns: 5,
    statsChanges: [flat("elementalAtk", 11), flat("resistance", 3), pct("elementalAtk", 15), flat("vel", -4)], description: "" }),
  // Biological of people (26/12): effect of the people, weaker,
  // 15% HP. One per people.
  card({ name: "Garra do Ímpeto", ...biological("drakony"), cardType: "weapon", slot: "rightHand",
    rarity: "corrupted", manaCost: 0, durationTurns: 4,
    statsChanges: [flat("physicalAtk", 10), flat("critical", 3), pct("physicalAtk", 10), flat("vel", -3)], description: "" }),
  card({ name: "Presa do Dreno", art: "equipment/gauntlets", ...biological("nharuk"), cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "corrupted", manaCost: 0, durationTurns: 4,
    statsChanges: [flat("elementalAtk", 10), flat("resistance", 3), pct("elementalAtk", 10)], description: "" }),
  card({ name: "Ferrões do Veneno", art: "equipment/greaves", ...biological("kheprid"), cardType: "armor", armorSubclass: "greaves", slot: "legs",
    rarity: "corrupted", manaCost: 0, durationTurns: 4,
    statsChanges: [flat("vel", 10), flat("accuracy", 8), pct("vel", 10)], description: "" }),
  card({ name: "Manto da Maré Viva", art: "equipment/mantle", ...biological("thalassai"), cardType: "armor", armorSubclass: "chestplate", slot: "chest",
    rarity: "corrupted", manaCost: 0, durationTurns: 4,
    statsChanges: [flat("def", 10), flat("resistance", 3), pct("def", 10), flat("vel", -3)], description: "" }),
  card({ name: "Elmo do Instinto", art: "equipment/helmet", ...biological("ferani"), cardType: "armor", armorSubclass: "helmet", slot: "head",
    rarity: "corrupted", manaCost: 0, durationTurns: 4,
    statsChanges: [flat("accuracy", 18), flat("critical", 3), pct("accuracy", 10)], description: "" }),
  card({ name: "Véu da Ilusão", art: "equipment/amulet", ...biological("etheren"), cardType: "armor", armorSubclass: "helmet", slot: "head",
    rarity: "corrupted", manaCost: 0, durationTurns: 4,
    statsChanges: [flat("resistance", 4), flat("critical", 3), pct("resistance", 10)], description: "" }),
  // Biological of element (26/12): own elemental skill the human
  // activates paying synergy, 25% HP. One per element.
  card({ name: "Lâmina Ígnea Viva", ...biological(undefined, "fire"), cardType: "weapon", slot: "rightHand", attackKind: "elemental",
    rarity: "corrupted", manaCost: 0, durationTurns: 4,
    statsChanges: [flat("elementalAtk", 12), flat("critical", 4), pct("elementalAtk", 15)], description: "" }),
  card({ name: "Manoplas da Correnteza", art: "equipment/catalyst", ...biological(undefined, "water"), cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "corrupted", manaCost: 0, durationTurns: 4,
    statsChanges: [flat("elementalAtk", 12), flat("resistance", 3), pct("elementalAtk", 15)], description: "" }),
  card({ name: "Escudo de Rocha Viva", reactive: true, resistancePool: 78, ...biological(undefined, "earth"), cardType: "shield", slot: "leftHand",
    rarity: "corrupted", manaCost: 0, durationTurns: 4,
    statsChanges: [flat("vel", -5)], description: "" }),
  card({ name: "Perneiras do Vendaval", art: "equipment/greaves", ...biological(undefined, "wind"), cardType: "armor", armorSubclass: "greaves", slot: "legs",
    rarity: "corrupted", manaCost: 0, durationTurns: 4,
    statsChanges: [flat("vel", 12), flat("accuracy", 10), pct("vel", 15)], description: "" }),
  card({ name: "Elmo da Geada", art: "equipment/helmet", ...biological(undefined, "ice"), cardType: "armor", armorSubclass: "helmet", slot: "head",
    rarity: "corrupted", manaCost: 0, durationTurns: 4,
    statsChanges: [flat("accuracy", 20), flat("resistance", 4), pct("accuracy", 15)], description: "" }),
  card({ name: "Lança do Trovão", ...biological(undefined, "lightning"), cardType: "weapon", slot: "rightHand", attackKind: "elemental",
    rarity: "corrupted", manaCost: 0, durationTurns: 4,
    statsChanges: [flat("elementalAtk", 13), flat("critical", 4), pct("elementalAtk", 15), flat("vel", -3)], description: "" }),
  card({ name: "Peitoral de Seiva", ...biological(undefined, "forest"), cardType: "armor", armorSubclass: "chestplate", slot: "chest",
    rarity: "corrupted", manaCost: 0, durationTurns: 4,
    statsChanges: [flat("def", 12), flat("resistance", 4), pct("def", 15), flat("vel", -4)], description: "" }),
  card({ name: "Grevas do Amanhecer", art: "equipment/greaves", ...biological(undefined, "light"), cardType: "armor", armorSubclass: "greaves", slot: "legs",
    rarity: "corrupted", manaCost: 0, durationTurns: 4,
    statsChanges: [flat("vel", 12), flat("resistance", 3), pct("vel", 15)], description: "" }),
  card({ name: "Garras do Abismo", art: "equipment/gauntlets", ...biological(undefined, "darkness"), cardType: "armor", armorSubclass: "gauntlets", slot: "arms",
    rarity: "corrupted", manaCost: 0, durationTurns: 4,
    statsChanges: [flat("elementalAtk", 12), flat("resistance", 3), pct("elementalAtk", 15), flat("vel", -3)], description: "" }),
];

export const equipmentCards: NexianCard[] = ALL_CARDS.filter(
  (c) => !isCorruptedCard(c)
);
export const corruptedCards: NexianCard[] = ALL_CARDS.filter(isCorruptedCard);

export function cardByName(name: string): NexianCard | undefined {
  return ALL_CARDS.find((c) => c.name === name);
}

/**
 * Starter deck/collection: 10 cards, every body slot covered, a
 * reaction shield and one rare touch (Espada Sombria). Commons
 * cost 1 mana (26/12 rules), so round 1 already combos and round
 * 2 brings the rare piece.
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
