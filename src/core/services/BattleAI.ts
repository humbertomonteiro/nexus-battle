import { Battle } from "../entities/Battle";
import { type Player } from "../entities/Player";
import { type NexianCard } from "../types/CardsTypes";
import { type Skill } from "../types/NexianTypes";
import { occupiedSlots } from "./CardManager";
import type { ActiveEffect } from "../types/EffectTypes";

/**
 * Enemy AI under the same rules (design v3, section 7): rising mana,
 * one materialization per round, no mana cheating. Equipment assembly
 * follows the curve: cheap piece early, better pieces as mana grows;
 * empty body slots first, substitution only for a clearly better piece.
 * Reactive shield / human hunting land in Etapa 2.3.
 */
export class BattleAI {
  static chooseActions(
    battle: Battle,
    playerId: "player1" | "player2"
  ): { type: "skill" | "card" | "pass"; data?: Skill | NexianCard }[] {
    const state = battle.getBattleState();
    const player = state[playerId] as Player;
    const activeNexian = player.activeNexian;
    const healthPercentage =
      (activeNexian.stats.hp / activeNexian.stats.hpMax) * 100;

    const availableSkills = battle.getAvailableSkills(playerId);
    const affordable = battle
      .getAvailableCards(playerId)
      .filter((card) => player.mana >= card.manaCost && !card.corrupted);

    const actions: {
      type: "skill" | "card" | "pass";
      data?: Skill | NexianCard;
    }[] = [];

    if (!state.materializedThisRound[playerId]) {
      const card = this.chooseEquipmentCard(
        affordable,
        state.equipment[playerId],
        healthPercentage
      );
      if (card) actions.push({ type: "card", data: card });
    }

    // Elemental healing technique when badly hurt.
    const healSkill = availableSkills.find((skill) => skill.healPercent);
    if (healthPercentage < 40 && healSkill) {
      actions.push({ type: "skill", data: healSkill });
      return actions;
    }

    if (availableSkills.length > 0) {
      const bestSkill = availableSkills.reduce((best, skill) =>
        skill.damage > best.damage ? skill : best
      );
      actions.push({ type: "skill", data: bestSkill });
    } else {
      actions.push({ type: "pass" });
    }

    return actions;
  }

  private static chooseEquipmentCard(
    affordable: NexianCard[],
    equipped: ActiveEffect[],
    healthPercentage: number
  ): NexianCard | undefined {
    if (affordable.length === 0) return undefined;

    const occupied = new Set<string>();
    for (const item of equipped) {
      for (const slot of occupiedSlots(item)) occupied.add(slot);
    }
    const isEmptySlot = (card: NexianCard) =>
      card.twoHanded
        ? !occupied.has("rightHand") && !occupied.has("leftHand")
        : !occupied.has(card.slot) ||
          // One-handed item can still take the free hand.
          ((card.slot === "rightHand" || card.slot === "leftHand") &&
            (!occupied.has("rightHand") || !occupied.has("leftHand")));

    // Hurt: barrier first (cards never heal; healing is elemental).
    if (healthPercentage < 60) {
      const protection = affordable
        .filter((card) => card.slot === "protection")
        .sort((a, b) => (b.barrierPool ?? 0) - (a.barrierPool ?? 0))[0];
      if (protection) return protection;
    }

    // Assemble piece by piece: strongest affordable piece for an empty
    // slot; only substitute when the new piece is clearly pricier.
    const emptySlotCards = affordable
      .filter((card) => card.slot !== "protection" && isEmptySlot(card))
      .sort((a, b) => b.manaCost - a.manaCost);
    if (emptySlotCards.length > 0) return emptySlotCards[0];

    const equippedNames = new Set(equipped.map((e) => e.cardName));
    const upgrade = affordable
      .filter(
        (card) =>
          card.slot !== "protection" &&
          !equippedNames.has(card.name) &&
          card.manaCost >= 4
      )
      .sort((a, b) => b.manaCost - a.manaCost)[0];
    return upgrade;
  }
}
