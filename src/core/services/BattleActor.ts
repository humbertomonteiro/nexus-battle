import type { Nexian } from "../entities/Nexian";
import type { Skill } from "../types/NexianTypes";
import type { EffectManager } from "./EffectManager";
import type { PassiveManager } from "./PassiveManager";
import { getElementMultiplier } from "../utils/elementChart";

interface BattleResult {
  /** Damage that reached HP (after barrier absorption). */
  finalDamage: number;
  messages: string[];
  effectApplied: boolean;
  synergyGain: number;
  drainMana: boolean;
  barrierAbsorbed: number;
  barrierBlockedAll: boolean;
}

export class BattleActor {
  constructor(
    private effectManager: EffectManager,
    private passiveManager: PassiveManager
  ) {}

  attack(attacker: Nexian, target: Nexian, skill: Skill): BattleResult {
    const result: BattleResult = {
      finalDamage: 0,
      messages: [],
      effectApplied: false,
      synergyGain: 0,
      drainMana: false,
      barrierAbsorbed: 0,
      barrierBlockedAll: false,
    };

    // Elemental healing technique (water/forest/light support): the
    // nexian's own body restores HP; cards never heal.
    if (skill.healPercent) {
      const heal = attacker.stats.hpMax * (skill.healPercent / 100);
      attacker.stats.hp = Math.min(
        attacker.stats.hpMax,
        attacker.stats.hp + heal
      );
      result.messages.push(
        `💧 ${attacker.name} usou ${skill.name} e restaurou ${Math.round(heal)} de HP!`
      );
      result.effectApplied = true;
      result.synergyGain = 4;
      return result;
    }

    // Verificar evasão
    if (this.checkEvasion(target)) {
      return {
        ...result,
        messages: [
          ...result.messages,
          `💨 ${target.name} desviou do ataque ${skill.name}!`,
        ],
        finalDamage: 0,
      };
    }

    // Calcular dano
    if (skill.damage <= 0) {
      return {
        ...result,
        messages: [...result.messages, "Dano da skill é 0!"],
        finalDamage: 0,
      };
    }

    const checkedCritical = this.processCriticalHit(attacker);
    const baseDamage = attacker.getEffectiveStat("atk") + skill.damage;

    const elementMatchup = getElementMultiplier(
      skill.element,
      target.element,
      target.getEffectiveStat("resistanceElemental")
    );

    let finalDamage = Math.max(
      1,
      baseDamage *
        checkedCritical.multiplier *
        elementMatchup.multiplier *
        (1 - target.getEffectiveStat("def") / 100)
    );

    if (elementMatchup.label) {
      result.messages.push(`⚡ ${elementMatchup.label}`);
    }

    // Aplicar passiva onReceiveDamage
    const passiveRaceResultOnReceiveDamage =
      this.passiveManager.applyPeoplePassive(
        "onReceiveDamage",
        target,
        attacker,
        finalDamage
      );

    if (passiveRaceResultOnReceiveDamage.effectApplied)
      result.messages.push(passiveRaceResultOnReceiveDamage.message);

    if (target.activeEffects.find((e) => e.name === "Ilusão")) {
      finalDamage = 0;
      result.messages.push(
        `✨ ${target.name} desviou do ataque: atingiu a ilusão!`
      );
    }

    // Barreira absorve antes do HP (slot protection / Fortaleza).
    const barrier = this.effectManager.absorbBarrier(target, finalDamage);
    result.barrierAbsorbed = barrier.absorbed;
    result.barrierBlockedAll = barrier.blockedAll;
    result.messages.push(...barrier.messages);
    finalDamage = barrier.remaining;

    // Aplicar dano ao alvo
    target.stats.hp = Math.max(0, target.stats.hp - finalDamage);
    result.messages.push(
      `💥 ${attacker.name} usou ${skill.name} e causou ${Math.round(
        finalDamage
      )} de dano em ${target.name}!`
    );

    const passiveResultOnHit = this.passiveManager.applyPeoplePassive(
      "onHit",
      attacker,
      target,
      finalDamage
    );
    if (passiveResultOnHit.effectApplied)
      result.messages.push(passiveResultOnHit.message);
    result.drainMana = passiveResultOnHit.drainMana ?? false;

    if (checkedCritical.multiplier > 1) {
      result.messages.push(checkedCritical.message);
    }
    const resultDamagePercentage = this.checkedSuperDamage(finalDamage, target);
    if (resultDamagePercentage.success) {
      result.messages.push(resultDamagePercentage.message);
    }

    // Aplicar efeito da habilidade
    if (skill.effect.target === "self") {
      const effectApplied = this.effectManager.applyEffect(
        skill.effect,
        attacker
      );
      if (effectApplied.success) {
        result.effectApplied = true;
      }

      result.messages.push(...effectApplied.messages);
    } else if (skill.effect.target === "enemy") {
      const effectApplied = this.effectManager.applyEffect(
        skill.effect,
        target
      );
      if (effectApplied.success) {
        result.effectApplied = true;
      }

      result.messages.push(...effectApplied.messages);
    }

    // Synergy calibration (Humberto, 22/12): hit +5, critical +8 total.
    // With equip +12, a perfect round gains +17: evolution (100) around
    // round 6 playing perfectly, round 7-8 or never in normal play.
    let synergyGain = 5;
    if (checkedCritical.multiplier > 1) synergyGain += 3;

    return {
      ...result,
      finalDamage,
      synergyGain,
    };
  }

  private processCriticalHit(attacker: Nexian): {
    multiplier: number;
    message: string;
  } {
    const criticalChance = attacker.getEffectiveStat("critical");
    const isCritical = Math.random() * 100 < criticalChance;

    if (isCritical) {
      const multiplierRoll = Math.random() * 100;
      let criticalMultiplier: number;
      if (multiplierRoll < 50) {
        criticalMultiplier = 1.25;
      } else if (multiplierRoll < 75) {
        criticalMultiplier = 1.5;
      } else if (multiplierRoll < 90) {
        criticalMultiplier = 1.75;
      } else {
        criticalMultiplier = 2;
      }
      return {
        multiplier: criticalMultiplier,
        message: `⚡ CRÍTICO X ${criticalMultiplier}!`,
      };
    } else {
      return {
        multiplier: 1,
        message: "",
      };
    }
  }

  private checkEvasion(target: Nexian): boolean {
    const dodgeChance = Math.min(
      75,
      (0.4 * target.getEffectiveStat("agility") +
        0.2 * target.getEffectiveStat("vel")) *
        (1 + target.level / 100)
    );
    return Math.random() * 100 < dodgeChance;
  }

  private checkedSuperDamage(
    finalDamage: number,
    target: Nexian
  ): { success: boolean; message: string } {
    const damagePercentage = (finalDamage / target.stats.hpMax) * 100;
    if (damagePercentage >= 30) {
      return {
        message: "🗡️🗡️ Dano pesado!",
        success: true,
      };
    }
    return {
      message: "",
      success: false,
    };
  }
}
