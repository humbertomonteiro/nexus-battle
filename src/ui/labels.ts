import type { Element, People } from "../core/types/Types";
import type { CardFamily, CardRarity, EquipmentSlot } from "../core/types/CardsTypes";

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
  protection: "Proteção",
};

export const RARITY_LABELS: Record<CardRarity, string> = {
  common: "COMUM",
  rare: "RARA",
  legendary: "LENDÁRIA",
  corrupted: "CORROMPIDA",
};

export const FAMILY_LABELS: Record<CardFamily, string> = {
  oneHandWeapon: "Arma de uma mão",
  twoHandWeapon: "Arma de duas mãos",
  shield: "Escudo",
  armor: "Armadura",
  movement: "Movimento/Percepção",
  barrier: "Barreira",
  corrupted: "Corrompido",
};
