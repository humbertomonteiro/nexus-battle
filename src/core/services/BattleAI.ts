import { Battle, type TargetKind } from "../entities/Battle";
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
 * Etapa 2.3: hunts the human only when the speed account opens and
 * it is worth it, closes its own guard when the account is open
 * against it, defends its human and reacts under the same rules.
 */
export class BattleAI {
  static chooseActions(
    battle: Battle,
    playerId: "player1" | "player2"
  ): {
    type: "skill" | "card" | "pass";
    data?: Skill | NexianCard;
    targetKind?: TargetKind;
    wearerKind?: TargetKind;
  }[] {
    if (battle.isBattleOver()) return [];
    const state = battle.getBattleState();
    const player = state[playerId] as Player;
    const activeNexian = player.activeNexian;
    const healthPercentage =
      (activeNexian.stats.hp / activeNexian.stats.hpMax) * 100;

    const availableSkills = battle.getAvailableSkills(playerId);
    const affordable = battle.getAvailableCards(playerId).filter((card) => {
      if (player.mana < card.manaCost) return false;
      if (card.family === "corrupted") {
        // Pact only from a healthy body: pay the HP and keep a reserve.
        const hpCost = Math.ceil(
          (activeNexian.stats.hpMax * (card.hpCostPercent ?? 0)) / 100
        );
        return healthPercentage > 65 && activeNexian.stats.hp > hpCost + 25;
      }
      return true;
    });

    const actions: {
      type: "skill" | "card" | "pass";
      data?: Skill | NexianCard;
      targetKind?: TargetKind;
      wearerKind?: TargetKind;
    }[] = [];

    const opponentId = playerId === "player1" ? "player2" : "player1";
    const ownNexianDown = activeNexian.stats.hp <= 0;

    // Extra action (doubled speed, second pass): technique only, the
    // human already gave support this round. Never waste it passing
    // while a technique is available.
    const isExtraTurn =
      state.isExtraActionTurn && state.currentTurn === playerId;
    if (!state.materializedThisRound[playerId] && !isExtraTurn) {
      // Guard open against our human: speed gear on the defender, or
      // barrier on the human (imminent-death use is now).
      const guardOpen =
        state.humanTargetOpportunity[opponentId].available &&
        !state.humanTargetOpportunity[opponentId].exposed;
      let card: NexianCard | undefined;
      if (!ownNexianDown && guardOpen) {
        // Close the guard: speed gear, anchor armor, shield or barrier
        // on the partner (no human cards anymore).
        card =
          affordable
            .filter(
              (c) =>
                c.statsChanges.some((ch) => ch.stat === "vel" && ch.value > 0) ||
                (c.modifiers?.guardSpeedBonus ?? 0) > 0
            )
            .sort((a, b) => b.manaCost - a.manaCost)[0] ??
          affordable
            .filter((c) => c.family === "shield" || c.family === "barrier")
            .sort((a, b) => b.manaCost - a.manaCost)[0];
      }
      if (!card && !ownNexianDown) {
        card = this.chooseEquipmentCard(
          affordable,
          state.equipment[playerId],
          healthPercentage,
          activeNexian
        );
      }
      if (card) actions.push({ type: "card", data: card, wearerKind: "nexian" });
    }

    if (ownNexianDown) {
      // Defensive only: a fallen nexian ends the one-duo battle above.
      return actions;
    }

    // Elemental healing technique when the pair is badly hurt (the
    // technique itself treats the most wounded, human included).
    const healSkill = availableSkills.find((skill) => skill.healPercent);
    const humanPercentage =
      (state.humans[playerId].stats.hp / state.humans[playerId].stats.hpMax) *
      100;
    if ((healthPercentage < 40 || humanPercentage < 40) && healSkill) {
      actions.push({ type: "skill", data: healSkill });
      return actions;
    }

    if (availableSkills.length > 0) {
      const bestSkill = availableSkills.reduce((best, skill) =>
        skill.damage > best.damage ? skill : best
      );
      actions.push({
        type: "skill",
        data: bestSkill,
        targetKind: this.chooseTargetKind(battle, playerId, bestSkill),
      });
    } else {
      actions.push({ type: "pass" });
    }

    return actions;
  }

  /**
   * Hunt the human only when the button exists for the AI and it is
   * worth it (design v3, section 7): never round 1; human hurt, or
   * opponent synergy about to evolve, or battering the partner is
   * wasteful. After a partner defense, only insist if it kills —
   * repeating feeds the opponent +15 synergy. Exposed human (partner
   * down) is always the target.
   */
  private static chooseTargetKind(
    battle: Battle,
    playerId: "player1" | "player2",
    skill: Skill
  ): TargetKind {
    const state = battle.getBattleState();
    const opponentId = playerId === "player1" ? "player2" : "player1";
    const opportunity = state.humanTargetOpportunity[playerId];
    if (!opportunity.available) return "nexian";
    if (state.round < 2) return "nexian";

    const human = state.humans[opponentId];
    const partner = state[opponentId].activeNexian;
    const estimated = Math.max(
      1,
      Math.round(
        (state[playerId].activeNexian.getEffectiveStat("atk") + skill.damage) *
          (1 - human.getEffectiveStat("def") / 100)
      )
    );
    const killsHuman = estimated >= human.stats.hp;
    if (state.humanDefenses[opponentId] > 0 && !killsHuman) return "nexian";

    const partnerBarrier = state.equipment[opponentId].reduce(
      (sum, e) => sum + (e.barrier ?? 0),
      0
    );
    const worthIt =
      human.stats.hp <= 40 ||
      state.battleSynergy[opponentId] >= 70 ||
      partnerBarrier >= 30 ||
      partner.getEffectiveStat("def") >= 30;
    return worthIt ? "human" : "nexian";
  }

  /**
   * Reaction decision under the same rules as the player: defend the
   * human when the hit kills or leaves it critical (unless the
   * partner is about to fall), reactive barrier on a strong hit.
   */
  static decideReaction(
    battle: Battle,
    defenderId: "player1" | "player2"
  ): { defend: boolean; reactiveCard?: NexianCard; wearerKind?: TargetKind } {
    const pending = battle.getPendingReaction();
    if (!pending || pending.defender !== defenderId) return { defend: false };
    const state = battle.getBattleState();
    const human = state.humans[defenderId];
    const partner = state[defenderId].activeNexian;

    let defend = false;
    if (pending.targetKind === "human" && pending.canDefend) {
      const leavesCritical =
        human.stats.hp - pending.estimatedDamage < 15;
      const partnerCanPay = partner.stats.hp / partner.stats.hpMax > 0.2;
      defend = leavesCritical && partnerCanPay;
    }

    const targetHpMax =
      pending.targetKind === "human" ? human.stats.hpMax : partner.stats.hpMax;
    let reactiveCard: NexianCard | undefined;
    if (
      !defend &&
      pending.estimatedDamage >= targetHpMax * 0.25 &&
      pending.reactiveCards.length > 0
    ) {
      // Barrier pool first, then the strongest shield defense.
      reactiveCard = [...pending.reactiveCards].sort((a, b) => {
        const score = (c: NexianCard) =>
          (c.barrierPool ?? (c.barrierFromSynergy ? 30 : 0)) +
          c.statsChanges
            .filter((ch) => ch.stat === "def")
            .reduce((sum, ch) => sum + ch.value, 0);
        return score(b) - score(a);
      })[0];
    }
    return { defend, reactiveCard, wearerKind: "nexian" };
  }

  private static chooseEquipmentCard(
    affordable: NexianCard[],
    equipped: ActiveEffect[],
    healthPercentage: number,
    nexian?: { people: string; element: string; secondaryElement?: string }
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

    // Build identity first: passive amplifier / elemental catalyst
    // that actually matches this nexian beats a generic piece.
    const buildCard = affordable
      .filter((card) => {
        const m = card.modifiers;
        if (!m || !nexian) return false;
        if (m.passiveBoost?.people === nexian.people) return true;
        return Boolean(
          m.elementBoost?.elements.some(
            (e) => e === nexian.element || e === nexian.secondaryElement
          )
        );
      })
      .filter((card) => isEmptySlot(card))
      .sort((a, b) => b.manaCost - a.manaCost)[0];
    if (buildCard && healthPercentage >= 45) return buildCard;

    // Hurt: barrier/shield first (cards never heal; healing is elemental).
    if (healthPercentage < 60) {
      const protection = affordable
        .filter((card) => card.family === "barrier" || card.family === "shield")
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
