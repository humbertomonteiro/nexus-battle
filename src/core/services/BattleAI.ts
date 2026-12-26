import { Battle } from "../entities/Battle";
import { type Player } from "../entities/Player";
import { isCorruptedCard, type NexianCard } from "../types/CardsTypes";
import { type Skill } from "../types/NexianTypes";
import { occupiedSlots } from "./CardManager";
import { BattleActor } from "./BattleActor";
import type { ActiveEffect } from "../types/EffectTypes";

/**
 * Enemy AI under the same rules (design v3, section 7): rising mana,
 * materializes as many cards as mana allows, no mana cheating. Equipment assembly
 * follows the curve: cheap piece early, better pieces as mana grows;
 * empty body slots first, substitution only for a clearly better piece.
 * Fase 3: the human is an amplifier, never a target — the AI fights
 * the opposing nexian and reacts under the same rules.
 */
export class BattleAI {
  static chooseActions(
    battle: Battle,
    playerId: "player1" | "player2"
  ): {
    type: "skill" | "card" | "pass" | "biological";
    data?: Skill | NexianCard | string;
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
      if (isCorruptedCard(card)) {
        // Pact only from a healthy body: pay the HP and keep a reserve.
        const hpCost = Math.ceil(
          (activeNexian.stats.hpMax * (card.hpCostPercent ?? 0)) / 100
        );
        return healthPercentage > 65 && activeNexian.stats.hp > hpCost + 25;
      }
      return true;
    });

    const actions: {
      type: "skill" | "card" | "pass" | "biological";
      data?: Skill | NexianCard | string;
    }[] = [];

    const ownNexianDown = activeNexian.stats.hp <= 0;

    // Extra action (doubled speed, second pass): technique only, the
    // human already gave support this round. Never waste it passing
    // while a technique is available.
    const isExtraTurn =
      state.isExtraActionTurn && state.currentTurn === playerId;
    if (!isExtraTurn && !ownNexianDown) {
      // No per-round limit (Humberto, 23/12): materialize piece by
      // piece while mana allows. Virtual mana/equipment track the
      // plan so the AI never overspends or re-buys an occupied slot
      // in the same turn; corrupted pact stays a single, careful buy.
      let virtualMana = player.mana;
      const virtualEquipped: ActiveEffect[] = [...state.equipment[playerId]];
      const planned = new Set<string>();
      for (let guard = 0; guard < 8; guard++) {
        const pool = affordable.filter(
          (c) =>
            !planned.has(c.name) &&
            c.manaCost <= virtualMana &&
            // One corrupted pact per turn is enough risk.
            !(isCorruptedCard(c) && planned.size > 0)
        );
        if (pool.length === 0) break;
        let card: NexianCard | undefined;
        {
          card = this.chooseEquipmentCard(
            pool,
            virtualEquipped,
            healthPercentage,
            activeNexian
          );
        }
        if (!card) break;
        // Keep a little mana reserve early instead of dumping the
        // whole pool on substitutions: empty-slot assembly first,
        // and stop when only pricey upgrades remain below round 4.
        actions.push({ type: "card", data: card });
        planned.add(card.name);
        virtualMana -= card.manaCost;
        virtualEquipped.push({
          cardName: card.name,
          slot: card.slot,
          twoHanded: card.twoHanded,
        } as ActiveEffect);
        if (isCorruptedCard(card)) break;
      }
    }
    if (ownNexianDown) {
      // Defensive only: a fallen nexian ends the one-duo battle above.
      return actions;
    }

    // Biological piece skill (26/12): the human activates it
    // paying synergy when it is ready and synergy is not needed
    // for evolution right now -- same rules as the player.
    if (!isExtraTurn) {
      const synergy = state.battleSynergy[playerId];
      const option = battle
        .biologicalSkillOptions(playerId)
        .find(
          (o) =>
            o.cooldownLeft === 0 &&
            o.affordable &&
            synergy - o.synergyCost >= 10
        );
      if (option) actions.push({ type: "biological", data: option.cardName });
    }

    // Elemental healing technique when the nexian is badly hurt.
    const healSkill = availableSkills.find((skill) => skill.healPercent);
    if (healthPercentage < 40 && healSkill) {
      actions.push({ type: "skill", data: healSkill });
      return actions;
    }

    // Campo (26/12): legendary/elite field cleanses + lightly
    // heals when hurt or debuffed. Opening it early just for the
    // buff is a player choice — the AI only spends the turn on a
    // field with no damaging technique available (sim: early
    // opening widened the roster range, Varkoth/Mentis fell).
    const fieldSkill = availableSkills.find((skill) => skill.field);
    if (fieldSkill?.field) {
      const debuffed = activeNexian.activeEffects.some((e) => e.negative);
      if (
        fieldSkill.field.cleanse &&
        (healthPercentage < 60 || debuffed)
      ) {
        actions.push({ type: "skill", data: fieldSkill });
        return actions;
      }
    }

    if (availableSkills.length > 0) {
      const skillPower = (skill: Skill) =>
        activeNexian.getEffectiveStat(BattleActor.attackStatFor(skill)) +
        skill.damage;
      const damaging = availableSkills.filter(
        (skill) => skill.damage > 0 && !skill.field
      );
      const pool = damaging.length > 0 ? damaging : availableSkills;
      const bestSkill = pool.reduce((best, skill) =>
        skillPower(skill) > skillPower(best) ? skill : best
      );
      actions.push({ type: "skill", data: bestSkill });
    } else {
      actions.push({ type: "pass" });
    }

    return actions;
  }

  /**
   * Reaction decision under the same rules as the player: reactive
   * shield resistance on a strong hit.
   */
  static decideReaction(
    battle: Battle,
    deciderId: "player1" | "player2"
  ): { reactiveCard?: NexianCard; armorCardName?: string } {
    const pending = battle.getPendingReaction();
    if (!pending || pending.decisionSide !== deciderId) return {};
    const state = battle.getBattleState();
    const partner = state[pending.defender].activeNexian;
    const strong = pending.estimatedDamage >= partner.stats.hpMax * 0.15;

    // Attacker stage: annul a dodge when the hit matters.
    if (pending.stage === "annulDodge") {
      const helmet = pending.armorReactions.find((r) => r.kind === "annulDodge");
      return helmet && strong ? { armorCardName: helmet.cardName } : {};
    }

    // Critical warning: break the chestplate when the critical
    // would hurt badly or drop the partner; keep a legendary
    // chestplate unless it saves the nexian.
    if (pending.criticalIncoming) {
      const chest = pending.armorReactions.find(
        (r) => r.kind === "breakCritical"
      );
      const critDamage = pending.estimatedDamage * 1.5;
      if (
        chest &&
        (critDamage >= partner.stats.hp ||
          critDamage >= partner.stats.hpMax * 0.3)
      ) {
        return { armorCardName: chest.cardName };
      }
    }

    let reactiveCard: NexianCard | undefined;
    if (
      pending.estimatedDamage >= partner.stats.hpMax * 0.18 &&
      pending.reactiveCards.length > 0
    ) {
      reactiveCard = [...pending.reactiveCards].sort((a, b) => {
        const score = (c: NexianCard) => c.resistancePool ?? 0;
        return score(b) - score(a);
      })[0];
    }
    if (!reactiveCard && pending.armorReactions.length > 0 && strong) {
      // Dodge first on a strong hit, then counterattack.
      const order = ["greaves", "gauntlets"];
      const useful = pending.armorReactions
        .filter((r) => order.includes(r.armorSubclass))
        .sort(
          (a, b) =>
            order.indexOf(a.armorSubclass) - order.indexOf(b.armorSubclass)
        );
      if (useful.length > 0) return { armorCardName: useful[0].cardName };
    }
    return { reactiveCard };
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
        if (m.elementalSkill) return true;
        return Boolean(
          m.elementBoost?.elements.some(
            (e) => e === nexian.element || e === nexian.secondaryElement
          )
        );
      })
      .filter((card) => isEmptySlot(card))
      .sort((a, b) => b.manaCost - a.manaCost)[0];
    if (buildCard && healthPercentage >= 45) return buildCard;

    // Hurt: resistance/shield first (cards never heal; healing is elemental).
    if (healthPercentage < 60) {
      const shield = affordable
        .filter((card) => card.cardType === "shield")
        .sort((a, b) => (b.resistancePool ?? 0) - (a.resistancePool ?? 0))[0];
      if (shield) return shield;
    }

    // Assemble piece by piece: strongest affordable piece for an empty
    // slot; only substitute when the new piece is clearly pricier.
    const emptySlotCards = affordable
      .filter((card) => isEmptySlot(card))
      .sort((a, b) => b.manaCost - a.manaCost);
    if (emptySlotCards.length > 0) return emptySlotCards[0];

    const equippedNames = new Set(equipped.map((e) => e.cardName));
    const upgrade = affordable
      .filter(
        (card) =>
          !equippedNames.has(card.name) &&
          (card.manaCost >= 4 || card.rarity === "legendary")
      )
      .sort((a, b) => b.manaCost - a.manaCost)[0];
    return upgrade;
  }
}
