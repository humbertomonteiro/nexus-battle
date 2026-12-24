import type { Nexian } from "../entities/Nexian";
import type { Human } from "../entities/Human";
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
  /** HP damage that landed on the human (human-target attacks). */
  humanDamage?: number;
  /** HP damage the defending partner took at x1.5. */
  partnerDamage?: number;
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
    partnerHuman?: Human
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
    // nexian's body restores HP; cards never heal. Treats the most
    // wounded of the pair, human included; never revives the fallen.
    if (skill.healPercent) {
      const candidates: { name: string; stats: { hp: number; hpMax: number } }[] =
        [];
      if (attacker.stats.hp > 0) candidates.push(attacker);
      if (partnerHuman && partnerHuman.alive) candidates.push(partnerHuman);
      const patient = candidates.sort(
        (a, b) => a.stats.hp / a.stats.hpMax - b.stats.hp / b.stats.hpMax
      )[0];
      if (patient) {
        const heal = patient.stats.hpMax * (skill.healPercent / 100) *
          (1 + attacker.healPowerPercent(skill.element) / 100) *
          (1 + Math.max(0, attacker.getEffectiveStat("elementalAtk") - 20) / 200);
        const before = patient.stats.hp;
        patient.stats.hp = Math.min(
          patient.stats.hpMax,
          patient.stats.hp + heal
        );
        result.messages.push(
          `💧 ${attacker.name} usou ${skill.name} e restaurou ${Math.round(
            patient.stats.hp - before
          )} de HP de ${patient.name}!`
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
  estimateDamage(attacker: Nexian, skill: Skill, targetDef: number): number {
    if (skill.healPercent || skill.damage <= 0) return 0;
    const base =
      attacker.getEffectiveStat(BattleActor.attackStatFor(skill)) + skill.damage;
    const boost = 1 + attacker.elementBoostPercent(skill.element) / 100;
    return Math.max(1, Math.round(base * boost * (1 - targetDef / 100)));
  }

  /**
   * Strike aimed at the human (design v3, section 3). The human is
   * stationary: no evasion, low flat defense, own shield pool. The
   * bond partner may throw its body in front: damage is computed
   * against the partner's shield and what reaches HP is
   * multiplied by 1.5. Etheren Ilusão can make the strike miss the
   * pair entirely (15%).
   */
  attackHuman(
    attacker: Nexian,
    skill: Skill,
    human: Human,
    defender: Nexian,
    defendedByPartner: boolean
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
      humanDamage: 0,
      partnerDamage: 0,
    };

    if (defender.people === "etheren" && Math.random() * 100 < 15) {
      result.messages.push(
        `✨ ${attacker.name} mirou no humano, mas atingiu a ilusão de ${defender.name}!`
      );
      result.missed = true;
      return result;
    }

    const checkedCritical = this.processCriticalHit(attacker);
    result.criticalMultiplier = checkedCritical.multiplier;
    const baseDamage =
      attacker.getEffectiveStat(BattleActor.attackStatFor(skill)) + skill.damage;

    let damage: number;
    if (defendedByPartner) {
      const elementMatchup = getElementMultiplier(
        skill.element,
        defender.element,
        defender.getEffectiveStat("resistanceElemental")
      );
      damage = Math.max(
        1,
        baseDamage *
          checkedCritical.multiplier *
          elementMatchup.multiplier *
          (1 + attacker.elementBoostPercent(skill.element) / 100) *
          (1 + attacker.executeBonusPercent((defender.stats.hp / defender.stats.hpMax) * 100) / 100) *
          (1 - defender.getEffectiveStat("def") / 100)
      );
      const resistance = this.effectManager.absorbDefense(defender, damage, {
        criticalMultiplier: checkedCritical.multiplier,
      });
      result.defenseAbsorbed = resistance.absorbed;
      result.defenseBlockedAll = resistance.blockedAll;
    result.defenseWear = resistance.wear;
      result.messages.push(...resistance.messages);
      damage = resistance.remaining * 1.5;
      defender.stats.hp = Math.max(0, defender.stats.hp - damage);
      result.partnerDamage = damage;
      result.messages.push(
        `🛡️ ${defender.name} defendeu ${human.name} com o próprio corpo e recebeu ${Math.round(damage)} de dano (×1,5)!`
      );
    } else {
      // No element on the human body: neutral multiplier, low defense.
      damage = Math.max(
        1,
        baseDamage *
          checkedCritical.multiplier *
          (1 + attacker.elementBoostPercent(skill.element) / 100) *
          (1 + attacker.executeBonusPercent((human.stats.hp / human.stats.hpMax) * 100) / 100) *
          (1 - human.getEffectiveStat("def") / 100)
      );
      const resistance = this.effectManager.absorbDefense(human, damage, {
        criticalMultiplier: checkedCritical.multiplier,
      });
      result.defenseAbsorbed = resistance.absorbed;
      result.defenseBlockedAll = resistance.blockedAll;
    result.defenseWear = resistance.wear;
      result.messages.push(...resistance.messages);
      damage = resistance.remaining;
      human.stats.hp = Math.max(0, human.stats.hp - damage);
      result.humanDamage = damage;
      result.messages.push(
        `💥 ${attacker.name} usou ${skill.name} no humano ${human.name} e causou ${Math.round(damage)} de dano!`
      );
    }
    result.finalDamage = damage;

    if (checkedCritical.multiplier > 1) {
      result.messages.push(checkedCritical.message);
    }

    // On-hit biology: venom lands on the body that took the hit;
    // Nharuk drain still steals the opposing human's mana.
    if (defendedByPartner) {
      const passiveOnHit = this.passiveManager.applyPeoplePassive(
        "onHit", attacker, defender, damage
      );
      if (passiveOnHit.effectApplied) result.messages.push(passiveOnHit.message);
      result.drainMana = passiveOnHit.drainMana ?? false;
      result.drainSynergy = passiveOnHit.drainSynergy ?? 0;
      if (damage > 0) result.messages.push(...this.applyOnHitRiders(attacker, defender));
    } else if (attacker.people === "nharuk") {
      result.drainMana = true;
      result.messages.push(
        `[Dreno] 🌑 ${attacker.name} drenou a mana do alquimista oponente!`
      );
    }

    if (skill.effect.target === "self") {
      const applied = this.effectManager.applyEffect(skill.effect, attacker);
      result.effectApplied = applied.success;
      result.messages.push(...applied.messages);
    } else if (skill.effect.target === "enemy") {
      const applied = this.effectManager.applyEffect(
        skill.effect,
        defendedByPartner ? defender : human
      );
      result.effectApplied = applied.success;
      result.messages.push(...applied.messages);
    }

    if (damage > 0 || result.defenseAbsorbed > 0) {
      result.synergyGain = 5 + (checkedCritical.multiplier > 1 ? 3 : 0);
    }
    return result;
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
