import type { Element, People } from "../core/types/Types";
import type { HumanStatKey } from "../core/entities/Human";
import {
  isCorruptedCard,
  type ArmorSubclass,
  type CardRarity,
  type CardType,
  type EquipmentSlot,
  type NexianCard,
} from "../core/types/CardsTypes";
import { biologicalIdentityText as creationBiologicalIdentityText } from "../core/services/CardCreation";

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
 * piece shows its category -- people / element / hybrid -- the
 * new battle skill it opens and what it changes, in the card,
 * the list, the detail and the battle. One text, from
 * CardCreation, so catalog/creation/front never drift.
 */
/** Identity of a biological piece: people / element / both (27/12,
 *  the card badge shows these icons instead of a skull). */
export function biologicalIdentityOf(card: NexianCard) {
  const people =
    card.biological?.people ??
    card.modifiers?.biologicalSkill?.people ??
    card.created?.people;
  const element =
    card.biological?.element ??
    card.modifiers?.biologicalSkill?.element ??
    card.modifiers?.elementalSkill?.element ??
    card.created?.element;
  const kind =
    card.biological?.kind ??
    card.modifiers?.biologicalSkill?.kind ??
    (people && element ? "hybrid" : people ? "people" : element ? "element" : null);
  return { kind, people, element };
}

export function biologicalIdentityText(card: NexianCard): string | null {
  if (!isCorruptedCard(card)) return null;
  const { kind, people, element } = biologicalIdentityOf(card);
  if (!kind) return "Biológica: paga HP em vez de mana.";
  return creationBiologicalIdentityText(kind, people, element);
}

/** The 8 build stats, front names (pt-BR). */
export const STAT_LABELS: Record<HumanStatKey, string> = {
  hpMax: "HP",
  physicalAtk: "ATK Físico",
  elementalAtk: "ATK Elemental",
  def: "Defesa",
  vel: "Velocidade",
  resistance: "Resistência",
  critical: "Crítico",
  accuracy: "Precisão",
};
