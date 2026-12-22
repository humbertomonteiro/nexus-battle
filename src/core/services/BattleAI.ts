import { Battle } from "../entities/Battle";
import { type Player } from "../entities/Player";
import { type NexianCard } from "../types/CardsTypes";
import { type Skill } from "../types/NexianTypes";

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
    const availableCards = battle
      .getAvailableCards(playerId)
      .filter((card) => player.mana >= card.manaCost);

    const actions: {
      type: "skill" | "card" | "pass";
      data?: Skill | NexianCard;
    }[] = [];

    // Protection card when hurt (cards never heal; healing is elemental).
    const protectionCard = availableCards.find(
      (card) => card.slot === "protection"
    );
    if (healthPercentage < 60 && protectionCard) {
      actions.push({ type: "card", data: protectionCard });
    }

    const equipmentCard = availableCards.find(
      (card) => card.slot !== "protection"
    );
    if (equipmentCard) {
      actions.push({ type: "card", data: equipmentCard });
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
}
