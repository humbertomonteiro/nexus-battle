import type { Nexian } from "../entities/Nexian";
import type { Skill } from "../types/NexianTypes";
import type { EffectManager } from "./EffectManager";
import type { PassiveManager } from "./PassiveManager";
import { getElementMultiplier } from "../utils/elementChart";

interface BattleResult {
  /** Damage that reached HP (after shield absorption). */
  finalDamage: number;
  messages: string[];
  effectApplied: boolean;
  synergyGain: number;
  drainMana: boolean;
  drainSynergy?: number;
  defenseAbsorbed: number;
  defenseBlockedAll: boolean;
  /** Extra defense-counter rounds lost to a powerful hit. */
  defenseWear: number;
  criticalMultiplier: number;
  /** Attack missed entirely (evasion / Ilusão) — arena dodges. */
  missed?: boolean;
}

export class BattleActor {
  /** Physical body strike scales with physical attack; every graded
   *  elemental technique scales with elemental attack (23/12). */
  static attackStatFor(skill: Skill): "physicalAtk" | "elementalAtk" {
    return skill.grade === 0 ||
      skill.element === "physical" ||
      skill.category === "coating" ||
      skill.category === "propulsion"
      ? "physicalAtk"
      : "elementalAtk";
  }

  constructor(
    private effectManager: EffectManager,
    private passiveManager: PassiveManager
  ) {}

  attack(
    attacker: Nexian,
    target: Nexian,
    skill: Skill,
    amplificationPercent = 0
  ): BattleResult {
    const result: BattleResult = {
      finalDamage: 0,
      messages: [],
      effectApplied: false,
      synergyGain: 0,
      drainMana: false,
      defenseAbsorbed: 0,
      defenseBlockedAll: false,
      defenseWear: 0,
      criticalMultiplier: 1,
    };

    // Elemental healing technique (water/forest/light support): the
    // nexian's body restores its own HP; cards never heal and the
    // human is not a patient anymore (Fase 3). The human's
    // amplification feeds the technique like any elemental one.
    if (skill.healPercent) {
      if (attacker.stats.hp > 0) {
        const heal = attacker.stats.hpMax * (skill.healPercent / 100) *
          (1 + attacker.healPowerPercent(skill.element) / 100) *
          (1 + amplificationPercent / 100) *
          (1 + Math.max(0, attacker.getEffectiveStat("elementalAtk") - 20) / 200);
        const before = attacker.stats.hp;
        attacker.stats.hp = Math.min(
          attacker.stats.hpMax,
          attacker.stats.hp + heal
        );
        result.messages.push(
          `💧 ${attacker.name} usou ${skill.name} e restaurou ${Math.round(
            attacker.stats.hp - before
          )} de HP!`
        );
      }
      result.effectApplied = true;
      result.synergyGain = 4;
      return result;
    }

    // Ilusão ativa: o golpe acerta a ilusão e erra o corpo.
    if (target.activeEffects.find((e) => e.name === "Ilusão")) {
      return {
        ...result,
        messages: [
          ...result.messages,
          `✨ ${target.name} desviou do ataque: atingiu a ilusão!`,
        ],
        finalDamage: 0,
        missed: true,
      };
    }

    // Verificar evasão
    if (this.checkEvasion(attacker, target)) {
      return {
        ...result,
        messages: [
          ...result.messages,
          `💨 ${target.name} desviou do ataque ${skill.name}!`,
        ],
        finalDamage: 0,
        missed: true,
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
    result.criticalMultiplier = checkedCritical.multiplier;
    const baseDamage =
      attacker.getEffectiveStat(BattleActor.attackStatFor(skill)) + skill.damage;

    const elementMatchup = getElementMultiplier(
      skill.element,
      target.element,
      target.getEffectiveStat("resistanceElemental")
    );

    const elementBoost = 1 + attacker.elementBoostPercent(skill.element) / 100;
    const executeBoost =
      1 + attacker.executeBonusPercent((target.stats.hp / target.stats.hpMax) * 100) / 100;
    let finalDamage = Math.max(
      1,
      baseDamage *
        checkedCritical.multiplier *
        elementMatchup.multiplier *
        elementBoost *
        (1 + amplificationPercent / 100) *
        executeBoost *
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

    // Escudo absorve antes do HP.
    const resistance = this.effectManager.absorbDefense(target, finalDamage, {
      criticalMultiplier: checkedCritical.multiplier,
    });
    result.defenseAbsorbed = resistance.absorbed;
    result.defenseBlockedAll = resistance.blockedAll;
    result.defenseWear = resistance.wear;
    result.messages.push(...resistance.messages);
    finalDamage = resistance.remaining;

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
    result.drainSynergy = passiveResultOnHit.drainSynergy ?? 0;
    if (finalDamage > 0) {
      result.messages.push(...this.applyOnHitRiders(attacker, target));
    }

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

  /**
   * Rough pre-resolution estimate for the reaction window and the AI:
   * no crit, no element swing. Strong hit = >= 25% of target hpMax.
   */
  estimateDamage(attacker: Nexian, skill: Skill, targetDef: number, amplificationPercent = 0): number {
    if (skill.healPercent || skill.damage <= 0) return 0;
    const base =
      attacker.getEffectiveStat(BattleActor.attackStatFor(skill)) + skill.damage;
    const boost = 1 + attacker.elementBoostPercent(skill.element) / 100;
    return Math.max(1, Math.round(base * boost * (1 + amplificationPercent / 100) * (1 - targetDef / 100)));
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

  /**
   * Accuracy vs evasion: base accuracy 100 keeps the old dodge feel;
   * accuracy buffs/debuffs shift the miss chance by 0.7pp per point,
   * clamped so hits never become guaranteed or hopeless.
   */
  missChance(attacker: Nexian, target: Nexian): number {
    const dodgeChance =
      (0.4 * target.getEffectiveStat("agility") +
        0.2 * target.getEffectiveStat("vel")) *
      (1 + target.level / 100);
    const accuracyShift = (100 - attacker.getEffectiveStat("accuracy")) * 0.7;
    return Math.max(0, Math.min(50, dodgeChance + accuracyShift));
  }

  private checkEvasion(attacker: Nexian, target: Nexian): boolean {
    return Math.random() * 100 < this.missChance(attacker, target);
  }

  private applyOnHitRiders(attacker: Nexian, target: Nexian): string[] {
    const messages: string[] = [];
    for (const rider of attacker.onHitRiders()) {
      if (target.hasEffect(rider.effectName)) continue;
      if (Math.random() * 100 >= rider.chance) continue;
      const applied = this.effectManager.applyEffect(
        {
          name: rider.effectName,
          target: "enemy",
          duration: rider.duration,
          chance: 100,
          hpPerTurn: rider.hpPerTurn,
          statsChanges: rider.statsChanges,
          description: rider.description,
        },
        target
      );
      if (applied.success) {
        messages.push(`✦ ${rider.effectName} atingiu ${target.name}!`);
      }
    }
    return messages;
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
