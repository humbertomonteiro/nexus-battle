import type { Nexian } from "../entities/Nexian";
import type { Skill } from "../types/NexianTypes";
import type { EffectManager } from "./EffectManager";
import type { PassiveManager } from "./PassiveManager";
import { getElementMultiplier } from "../utils/elementChart";

interface BattleResult {
  finalDamage: number;
  energy: number;
  messages: string[];
  effectApplied: boolean;
  synergyGain: number;
}

export class BattleActor {
  constructor(
    private effectManager: EffectManager,
    private passiveManager: PassiveManager
  ) {}

  attack(attacker: Nexian, target: Nexian, skill: Skill): BattleResult {
    const result: BattleResult = {
      finalDamage: 0,
      energy: 0,
      messages: [],
      effectApplied: false,
      synergyGain: 0,
    };

    // Aplicar passivas onSkill no atacante
    const passiveElementResultOnSkill = this.passiveManager.applyElementPassive(
      "onSkill",
      attacker,
      skill,
      target
    );

    if (passiveElementResultOnSkill.effectApplied)
      result.messages.push(passiveElementResultOnSkill.message);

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
      this.passiveManager.applyRacePassive(
        "onReceiveDamage",
        target,
        attacker,
        finalDamage
      );

    if (passiveRaceResultOnReceiveDamage.effectApplied)
      result.messages.push(passiveRaceResultOnReceiveDamage.message);

    // Aplicar Escudo Mecânico
    if (target.activeEffects.find((e) => e.name === "Escudo Mecânico")) {
      finalDamage *= 0.5;
      result.messages.push("🛡️ Escudo Mecânico reduziu o dano pela metade!");
    }

    if (target.activeEffects.find((e) => e.name === "Ilusões Mágicas")) {
      finalDamage = 0;
      result.messages.push(
        `🧚 ${target.name} desviou do ataque com Ilusões Mágicas!`
      );
    }

    // Aplicar dano ao alvo
    target.stats.hp = Math.max(0, target.stats.hp - finalDamage);
    result.messages.push(
      `💥 ${attacker.name} usou ${skill.name} e causou ${Math.round(
        finalDamage
      )} de dano em ${target.name}!`
    );

    // Aplicar passivas onHit
    const passiveElementResultOnHit = this.passiveManager.applyElementPassive(
      "onHit",
      attacker,
      skill,
      target
    );
    const passiveRaceResultOnHit = this.passiveManager.applyRacePassive(
      "onHit",
      attacker,
      target,
      finalDamage
    );

    if (passiveElementResultOnHit.effectApplied)
      result.messages.push(passiveElementResultOnHit.message);
    if (passiveRaceResultOnHit.effectApplied)
      result.messages.push(passiveRaceResultOnHit.message);

    // Calcular energia
    let extraEnergy = 0;
    if (checkedCritical.multiplier > 1) {
      extraEnergy += 1;
      result.messages.push(checkedCritical.message);
    }
    const resultDamagePercentage = this.checkedSuperDamage(finalDamage, target);
    if (resultDamagePercentage.success) {
      extraEnergy += 1;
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

    const newEnergy = attacker.energyUniqueSkill! + 1 + extraEnergy;
    attacker.updateEnergyUniqueSkill(newEnergy, result.messages);

    // Etapa 1: acerto gera sinergia de verdade p/ evolução acontecer.
    let synergyGain = 6;
    if (checkedCritical.multiplier > 1) synergyGain += 5;
    if (elementMatchup.multiplier > 1) synergyGain += 4;
    if (result.effectApplied) synergyGain += 2;

    return {
      ...result,
      finalDamage,
      energy: extraEnergy,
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
        message: `⚡ CRÍTICO X ${criticalMultiplier}! +1 energia e Sinergia aumentada`,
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
        message: "🗡️🗡️ Dano pesado! Sinergia aumentada +1",
        success: true,
      };
    }
    return {
      message: "",
      success: false,
    };
  }
}
