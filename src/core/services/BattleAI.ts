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

    // Priorizar cartas de cura se HP < 60%
    const healCard = availableCards.find((card) => card.type === "heal");
    if (healthPercentage < 60 && healCard) {
      actions.push({ type: "card", data: healCard });
    }

    // Usar cartas de equipamento
    const equipmentCard = availableCards.find(
      (card) => card.type === "equipment"
    );
    if (equipmentCard) {
      actions.push({ type: "card", data: equipmentCard });
    }

    // Usar cartas de dano
    const damageCard = availableCards.find((card) => card.type === "damage");
    if (damageCard) {
      actions.push({ type: "card", data: damageCard });
    }

    // Escolher a skill com maior dano disponível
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
