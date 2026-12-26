import type { Element, People } from "../core/types/Types";
import {
  isCorruptedCard,
  type ArmorSubclass,
  type CardRarity,
  type CardType,
  type EquipmentSlot,
  type NexianCard,
} from "../core/types/CardsTypes";

/** Front labels (pt-BR). Code identifiers stay in English. */
export const PEOPLE_LABELS: Record<People, string> = {
  drakony: "Drakony",
  nharuk: "Nharuk",
  kheprid: "Kheprid",
  thalassai: "Thalassai",
  ferani: "Ferani",
  etheren: "Etheren",
};

export const PASSIVE_LABELS: Record<People, string> = {
  drakony: "Ímpeto",
  nharuk: "Dreno",
  kheprid: "Veneno",
  thalassai: "Cura",
  ferani: "Instinto",
  etheren: "Ilusão",
};

export const ELEMENT_LABELS: Record<Element, string> = {
  fire: "Fogo",
  water: "Água",
  earth: "Terra",
  wind: "Vento",
  ice: "Gelo",
  lightning: "Raio",
  forest: "Floresta",
  light: "Luz",
  darkness: "Trevas",
  physical: "Físico",
};

export const SLOT_LABELS: Record<EquipmentSlot, string> = {
  rightHand: "Mão direita",
  leftHand: "Mão esquerda",
  head: "Elmo",
  chest: "Peitoral",
  arms: "Manoplas",
  legs: "Perneiras",
};

export const RARITY_LABELS: Record<CardRarity, string> = {
  common: "COMUM",
  rare: "RARA",
  legendary: "LENDÁRIA",
  corrupted: "BIOLÓGICA",
};

export const TYPE_LABELS: Record<CardType, string> = {
  weapon: "Arma",
  shield: "Escudo",
  armor: "Armadura",
};

export const ARMOR_SUBCLASS_LABELS: Record<ArmorSubclass, string> = {
  helmet: "Elmo",
  chestplate: "Peitoral",
  gauntlets: "Manoplas",
  greaves: "Perneiras",
};

/**
 * Full type label for a card (Fase 1): weapon says one/two hands,
 * armor says its subclass, and a corrupted version says so — the
 * type is still readable at a glance, with no old family names.
 */
export function cardTypeLabel(card: NexianCard): string {
  const base =
    card.cardType === "weapon"
      ? card.twoHanded
        ? "Arma de duas mãos"
        : "Arma de uma mão"
      : card.cardType === "armor" && card.armorSubclass
        ? `Armadura · ${ARMOR_SUBCLASS_LABELS[card.armorSubclass]}`
        : TYPE_LABELS[card.cardType];
  return isCorruptedCard(card)
    ? `${base} ${card.cardType === "shield" ? "biológico" : "biológica"}`
    : base;
}

/**
 * Biological identity line (Humberto, 26/12): every biological
 * piece shows its category -- people (effect of the people),
 * element (own elemental skill) or hybrid (both) -- and what it
 * changes, in the card, the list, the detail and the battle.
 */
export function biologicalIdentityText(card: NexianCard): string | null {
  if (!isCorruptedCard(card)) return null;
  const people =
    card.biological?.people ??
    card.modifiers?.passiveBoost?.people ??
    card.created?.people;
  const element =
    card.biological?.element ??
    card.modifiers?.elementalSkill?.element ??
    card.created?.element;
  const kind =
    card.biological?.kind ??
    (people && element ? "hybrid" : people ? "people" : element ? "element" : null);
  if (!kind) return "Biológica: paga HP em vez de mana.";
  const parts: string[] = [];
  if (people)
    parts.push(
      `${PEOPLE_LABELS[people]}: ${PASSIVE_LABELS[people]} ${card.modifiers?.passiveBoost?.percent ?? 50}% mais forte`
    );
  if (element) {
    const skill = card.modifiers?.elementalSkill;
    parts.push(
      skill
        ? `habilidade de ${ELEMENT_LABELS[element]} do humano (${skill.synergyCost} de sinergia, recarga ${skill.cooldownRounds})`
        : `habilidade de ${ELEMENT_LABELS[element]} do humano`
    );
  }
  const category =
    kind === "people"
      ? "Biológica de raça"
      : kind === "element"
        ? "Biológica de elemento"
        : "Biológica híbrida";
  return `${category} ${parts.join(" · ")}`;
}
