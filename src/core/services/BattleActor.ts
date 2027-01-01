import type { Nexian } from "../entities/Nexian";
import type { Skill } from "../types/NexianTypes";
import type { EffectManager } from "./EffectManager";
import type { NaturalDodge, PassiveManager } from "./PassiveManager";
import { getElementMultiplier } from "../utils/elementChart";
import { applyElementalEffect } from "./ElementalEffects";
import { SKILLS } from "./Skills";
import type { EffectAnimationKind } from "../types/EffectTypes";

/** Effect proc to animate, relative to the strike (25/12). */
export interface RelativeEffectAnimation {
  kind: EffectAnimationKind;
  bearer: "attacker" | "defender";
}

interface BattleResult {
  /** Damage that reached HP (after shield absorption). */
  finalDamage: number;
  messages: string[];
  effectApplied: boolean;
  synergyGain: number;
  drainMana: boolean;
  /** Trevas inherent effect: synergy to steal from the defender pair. */
  synergySteal: number;
  defenseAbsorbed: number;
  defenseBlockedAll: boolean;
  /** Extra defense-counter rounds lost to a powerful hit. */
  defenseWear: number;
  criticalMultiplier: number;
  /** Attack missed entirely (evasion / Ilusão) — arena dodges. */
  missed?: boolean;
  /** Biological/elemental procs to show on the field (25/12). */
  effectAnimations: RelativeEffectAnimation[];
}

/** Fixed critical multiplier: predictable for player and balance. */
export const CRITICAL_DAMAGE_MULTIPLIER = 1.5;

export class BattleActor {
  /**
   * Fixed damage type by category (Humberto, 28/12): Revestimento
   * and Propulsão are body/contact physical; Projeção, Construção
   * and Manipulação are elemental. The type decides resistance,
   * elemental advantage/effect and contact passives.
   */
  static attackTypeFor(skill: Skill): "physicalAtk" | "elementalAtk" {
    return skill.grade === 0 ||
      skill.element === "physical" ||
      skill.category === "coating" ||
      skill.category === "propulsion"
      ? "physicalAtk"
      : "elementalAtk";
  }

  /** Back-compat name: the stat matching the fixed damage type. */
  static attackStatFor(skill: Skill): "physicalAtk" | "elementalAtk" {
    return BattleActor.attackTypeFor(skill);
  }

  /**
   * Attack number feeding the damage (Humberto, 28/12): the hybrid
   * categories Construção/Propulsão use the HIGHER of physical and
   * elemental attack, while keeping their fixed type above -- a
   * physical build's Construção still lands elemental (resistance,
   * advantage, effect, no contact) and an elemental build's
   * Propulsão still lands contact physical (ignores resistance,
   * triggers Dreno/Veneno).
   */
  static attackValueFor(attacker: Nexian, skill: Skill): number {
    if (skill.category === "construction" || skill.category === "propulsion")
      return Math.max(
        attacker.getEffectiveStat("physicalAtk"),
        attacker.getEffectiveStat("elementalAtk")
      );
    return attacker.getEffectiveStat(BattleActor.attackTypeFor(skill));
  }

  constructor(
    private effectManager: EffectManager,
    private passiveManager: PassiveManager
  ) {}

  attack(
    attacker: Nexian,
    target: Nexian,
    skill: Skill,
    amplificationPercent = 0,
    options: {
      forcedCritical?: boolean;
      /** Support strike: base is the support level's power alone,
       *  never the main nexian's attack stat (Fase 10). */
      fixedBaseDamage?: number;
      /** Support strike: the support's race passive never enters. */
      suppressAttackerPassive?: boolean;
      /**
       * Natural dodge pre-rolled at declaration (30/12): a dodge
       * object misses exactly that way, null lands for sure --
       * neither re-rolls Instinto/Ilusão/evasion. Undefined keeps
       * the old in-attack rolls (no reaction window).
       */
      forcedDodge?: NaturalDodge | null;
    } = {}
  ): BattleResult {
    const result: BattleResult = {
      finalDamage: 0,
      messages: [],
      effectApplied: false,
      synergyGain: 0,
      drainMana: false,
      synergySteal: 0,
      defenseAbsorbed: 0,
      defenseBlockedAll: false,
      defenseWear: 0,
      criticalMultiplier: 1,
      effectAnimations: [],
    };

    // Thalassai biological healing (water Manipulation only): the
    // nexian's body restores its own HP; cards never heal and the
    // human is not a patient anymore (Fase 3). The human's
    // amplification feeds the technique like any elemental one.
    if (skill.healPercent) {
      if (attacker.stats.hp > 0) {
        const charge = this.consumeCharge(attacker, result);
        const heal = attacker.stats.hpMax * (skill.healPercent / 100) *
          (1 + attacker.healPowerPercent(skill.element) / 100) *
          (1 + amplificationPercent / 100) *
          (1 + charge / 100) *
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
      // Água/Floresta/Luz self effect can proc on the heal technique.
      const elemental = applyElementalEffect(
        this.effectManager, attacker, target, skill, 0
      );
      result.messages.push(...elemental.messages);
      if (elemental.animation)
        result.effectAnimations.push({
          kind: elemental.animation,
          bearer: elemental.animationBearer ?? "attacker",
        });
      result.effectApplied = true;
      result.synergyGain = 4;
      return result;
    }

    // Campo (Humberto, 26/12): no direct damage. Using it raises
    // the longer area buff (3-4 rounds) and rolls the element's effect in
    // the area; legendary/elite fields also cleanse negative
    // effects and lightly heal (strong heal stays thalassai).
    if (skill.field) {
      const f = skill.field;
      const charge = this.consumeCharge(attacker, result);
      this.effectManager.applyEffect(
        {
          name: "Campo ativo",
          target: "self",
          duration: f.durationRounds,
          chance: 100,
          kind: "status",
          refreshable: true,
          description: `Buff de área do Campo: +${f.criticalPoints} de Crítico, +${f.velPercent}% de Velocidade, +${f.accuracyPoints} de Precisão e +${f.elementalEffectDamagePercent}% de dano do efeito elemental.`,
          statsChanges: [
            { stat: "critical", value: f.criticalPoints, type: "fixed" },
            { stat: "vel", value: f.velPercent, type: "percentage" },
            { stat: "accuracy", value: f.accuracyPoints, type: "fixed" },
          ],
          elementalEffectDamagePercent:
            f.elementalEffectDamagePercent + charge,
        },
        attacker
      );
      result.messages.push(
        `🌀 ${attacker.name} abriu ${skill.name}: buff de área por ${f.durationRounds} rounds!`
      );
      if (f.cleanse) {
        const removed = this.effectManager.removeNegativeEffects(attacker);
        result.messages.push(...removed);
        if (removed.length > 0)
          result.messages.push(
            `✨ O Campo de ${attacker.name} limpou os efeitos negativos!`
          );
        if (f.healPercent && attacker.stats.hp > 0) {
          const heal =
            attacker.stats.hpMax * (f.healPercent / 100) *
            (1 + attacker.healPowerPercent(skill.element) / 100) *
            (1 + amplificationPercent / 100) *
            (1 + charge / 100);
          const before = attacker.stats.hp;
          attacker.stats.hp = Math.min(
            attacker.stats.hpMax,
            attacker.stats.hp + heal
          );
          result.messages.push(
            `💚 O Campo restaurou ${Math.round(attacker.stats.hp - before)} de HP de ${attacker.name}!`
          );
          result.effectAnimations.push({ kind: "cura", bearer: "attacker" });
        }
      }
      const elemental = applyElementalEffect(
        this.effectManager, attacker, target, skill, 0,
        { ignoreHpGate: true }
      );
      result.messages.push(...elemental.messages);
      if (elemental.animation)
        result.effectAnimations.push({
          kind: elemental.animation,
          bearer: elemental.animationBearer ?? "defender",
        });
      result.synergySteal = elemental.synergySteal;
      result.effectApplied = true;
      result.synergyGain = 4;
      return result;
    }

    // Calcular dano
    if (skill.damage <= 0) {
      return {
        ...result,
        messages: [...result.messages, "Dano da skill é 0!"],
        finalDamage: 0,
      };
    }

    const checkedCritical =
      options.forcedCritical === undefined
        ? this.processCriticalHit(attacker)
        : options.forcedCritical
          ? { multiplier: 1.5, message: "⚡ CRÍTICO X 1.5!" }
          : { multiplier: 1, message: "" };
    result.criticalMultiplier = checkedCritical.multiplier;
    const baseDamage =
      options.fixedBaseDamage ??
      BattleActor.attackValueFor(attacker, skill) + skill.damage;

    const elementMatchup = getElementMultiplier(
      skill.element,
      target.element,
      target.getEffectiveStat("resistance")
    );

    const elementBoost =
      1 + attacker.elementBoostPercent(skill.element) / 100;
    const executeBoost =
      1 + attacker.executeBonusPercent((target.stats.hp / target.stats.hpMax) * 100) / 100;
    // Ímpeto charge intensifies this skill, whatever its kind (25/12).
    // Support strikes never consume it: race passive stays out.
    const charge = options.suppressAttackerPassive
      ? 0
      : this.consumeCharge(attacker, result);
    let finalDamage = Math.max(
      1,
      baseDamage *
        checkedCritical.multiplier *
        elementMatchup.multiplier *
        elementBoost *
        (1 + amplificationPercent / 100) *
        (1 + charge / 100) *
        executeBoost *
        (1 - target.getEffectiveStat("def") / 100)
    );

    if (elementMatchup.label) {
      result.messages.push(`⚡ ${elementMatchup.label}`);
    }

    // Dodge passives roll before the hit lands: Ilusão negates it,
    // Instinto negates and returns part of the would-be damage
    // (through the attacker's shield, like any hit). With a
    // pre-rolled natural dodge (reaction window, 30/12) nothing
    // re-rolls: the committed outcome is the declared one.
    if (options.forcedDodge !== undefined) {
      const forced = options.forcedDodge;
      if (forced) {
        this.passiveManager.commitNaturalDodge(target, forced);
        result.messages.push(forced.message);
        if (forced.animation)
          result.effectAnimations.push({
            kind: forced.animation as EffectAnimationKind,
            bearer: "defender",
          });
        if (forced.reflectPercent) {
          const reflected = Math.max(
            1,
            Math.round((finalDamage * forced.reflectPercent) / 100)
          );
          const absorbed = this.effectManager.absorbDefense(
            attacker,
            reflected
          );
          result.messages.push(...absorbed.messages);
          attacker.stats.hp = Math.max(
            0,
            attacker.stats.hp - absorbed.remaining
          );
          result.messages.push(
            `🐾 ${attacker.name} sofreu ${Math.round(absorbed.remaining)} de dano devolvido pelo Instinto!`
          );
        }
        return { ...result, finalDamage: 0, missed: true };
      }
    } else {
    const dodge = this.passiveManager.applyPeoplePassive(
      "beforeHit",
      target,
      attacker,
      finalDamage
    );
    if (dodge.dodged) {
      result.messages.push(dodge.message);
      if (dodge.animation)
        result.effectAnimations.push({ kind: dodge.animation, bearer: "defender" });
      if (dodge.reflectPercent) {
        const reflected = Math.max(
          1,
          Math.round((finalDamage * dodge.reflectPercent) / 100)
        );
        const absorbed = this.effectManager.absorbDefense(attacker, reflected);
        result.messages.push(...absorbed.messages);
        attacker.stats.hp = Math.max(0, attacker.stats.hp - absorbed.remaining);
        result.messages.push(
          `🐾 ${attacker.name} sofreu ${Math.round(absorbed.remaining)} de dano devolvido pelo Instinto!`
        );
      }
      return { ...result, finalDamage: 0, missed: true };
    }

    }
    // Speed evasion rolls after the dodge passives: Instinto/Ilusão
    // are the defender's identity and get first claim on the miss.
    if (
      options.forcedDodge === undefined &&
      this.checkEvasion(attacker, target, skill)
    ) {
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

    // Physical pressure (Humberto, 28/12): Revestimento wears a
    // random equipped piece, Propulsão interrupts the target Campo.
    // A shield absorbing everything blocks it -- finalDamage > 0 is
    // the clean-contact gate, same as the people passives below.
    if (
      finalDamage > 0 &&
      skill.grade >= 1 &&
      skill.grade <= 4 &&
      options.fixedBaseDamage === undefined
    ) {
      const pressure = this.applyCategoryPressure(target, skill);
      result.messages.push(...pressure.messages);
      result.defenseWear += pressure.wear;
      if (pressure.animation)
        result.effectAnimations.push({
          kind: pressure.animation,
          bearer: "defender",
        });
    }

    // Biological passives only fire on real HP damage (25/12): a
    // shield absorbing everything blocks Ímpeto, Veneno and Dreno.
    if (finalDamage > 0 && target.stats.hp > 0) {
      const onHpDamage = this.passiveManager.applyPeoplePassive(
        "onHpDamage",
        target,
        attacker,
        finalDamage,
        { hpDamage: finalDamage }
      );
      if (onHpDamage.effectApplied) {
        result.messages.push(onHpDamage.message);
        if (onHpDamage.animation)
          result.effectAnimations.push({
            kind: onHpDamage.animation,
            bearer: "defender",
          });
      }
    }
    if (finalDamage > 0 && !options.suppressAttackerPassive) {
      const passiveResultOnHit = this.passiveManager.applyPeoplePassive(
        "onHit",
        attacker,
        target,
        finalDamage,
        {
          hpDamage: finalDamage,
          contact: BattleActor.attackTypeFor(skill) === "physicalAtk",
        }
      );
      if (passiveResultOnHit.effectApplied) {
        result.messages.push(passiveResultOnHit.message);
        if (passiveResultOnHit.animation)
          result.effectAnimations.push({
            kind: passiveResultOnHit.animation,
            bearer:
              passiveResultOnHit.animation === "veneno"
                ? "defender"
                : "attacker",
          });
      }
      result.drainMana = passiveResultOnHit.drainMana ?? false;
      result.messages.push(...this.applyOnHitRiders(attacker, target));
    }

    // Inherent elemental effect (light chance / elite guaranteed).
    const elemental = applyElementalEffect(
      this.effectManager, attacker, target, skill, finalDamage
    );
    result.messages.push(...elemental.messages);
    if (elemental.animation)
      result.effectAnimations.push({
        kind: elemental.animation,
        bearer: elemental.animationBearer ?? "defender",
      });
    result.synergySteal = elemental.synergySteal;
    if (elemental.procced) result.effectApplied = true;

    if (checkedCritical.multiplier > 1) {
      result.messages.push(checkedCritical.message);
    }
    const resultDamagePercentage = this.checkedSuperDamage(finalDamage, target);
    if (resultDamagePercentage.success) {
      result.messages.push(resultDamagePercentage.message);
    }

    // No per-skill chance effect anymore (25/12): the skill's own
    // effect is its category stat bonus while equipped, and the
    // element's inherent effect procced above. The old kit stacked
    // a third chance effect on top of both; it is gone.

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

  /** Spends an Ímpeto charge, returning its +% (0 when none). */
  private consumeCharge(attacker: Nexian, result: BattleResult): number {
    const charge = attacker.activeEffects.find(
      (e) => e.kind === "charge" && (e.nextSkillBoostPercent ?? 0) > 0
    );
    if (!charge) return 0;
    attacker.setEffects(attacker.activeEffects.filter((e) => e !== charge));
    result.messages.push(
      `🔥 Ímpeto: a habilidade de ${attacker.name} saiu ${charge.nextSkillBoostPercent}% mais forte!`
    );
    result.effectAnimations.push({ kind: "impeto", bearer: "attacker" });
    return charge.nextSkillBoostPercent ?? 0;
  }

  /**
   * Rough pre-resolution estimate for the reaction window and the AI:
   * no crit, no element swing. Strong hit = >= 25% of target hpMax.
   */
  estimateDamage(attacker: Nexian, skill: Skill, targetDef: number, amplificationPercent = 0): number {
    if (skill.healPercent || skill.damage <= 0) return 0;
    const base =
      BattleActor.attackValueFor(attacker, skill) + skill.damage;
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
      const criticalMultiplier = CRITICAL_DAMAGE_MULTIPLIER;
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
   * Accuracy vs evasion: base accuracy 100 keeps the old dodge feel.
   * Below 100, each missing point adds 0.7pp of miss chance. Above
   * 100, each excess point cancels 1 point of the target's speed in
   * this natural-dodge calculation only (Humberto, 01/01), never
   * cutting that speed parcel below half. People passives and the
   * greaves reaction roll separately and are not reduced here.
   */
  missChance(attacker: Nexian, target: Nexian, skill?: Skill): number {
    // Fase 5.5: agility merged into speed (base vel absorbed half
    // the old agility), so dodge reads speed alone at 0.34/point --
    // calibrated to land near the old 0.4*agility + 0.2*vel feel.
    // Propulsão (28/12) ignores half the speed dodge: momentum
    // closes the gap before the target slips away.
    const accuracy = attacker.getEffectiveStat("accuracy");
    const targetVel = target.getEffectiveStat("vel");
    const accuracyExcess = Math.max(0, accuracy - 100);
    const dodgeVel = Math.max(targetVel / 2, targetVel - accuracyExcess);
    const dodgeChance =
      0.34 *
      dodgeVel *
      (1 + target.level / 100) *
      (skill?.category === "propulsion" ? 0.5 : 1);
    const accuracyShift = Math.max(0, 100 - accuracy) * 0.7;
    return Math.max(0, Math.min(50, dodgeChance + accuracyShift));
  }

  private checkEvasion(
    attacker: Nexian,
    target: Nexian,
    skill?: Skill
  ): boolean {
    return Math.random() * 100 < this.missChance(attacker, target, skill);
  }

  /**
   * Category pressure on clean contact (Humberto, 28/12):
   * Revestimento wears one random equipped piece (-1 duration,
   * falling at zero); Propulsão interrupts the target's Campo
   * (-1 duration, ending at zero). Chance by grade; no target
   * piece/Campo means nothing happens.
   */
  private applyCategoryPressure(
    target: Nexian,
    skill: Skill
  ): { messages: string[]; wear: number; animation?: "desgaste" | "interrupcao" } {
    const chance =
      SKILLS.pressureChanceByGrade[skill.grade as 1 | 2 | 3 | 4];
    if (skill.category === "coating") {
      const pieces = target.activeEffects.filter(
        (e) => e.slot && e.remainingTurns !== "all"
      );
      if (pieces.length === 0 || Math.random() * 100 >= chance)
        return { messages: [], wear: 0 };
      const piece = pieces[Math.floor(Math.random() * pieces.length)];
      const label = piece.cardName ?? piece.name;
      piece.defenseWear = (piece.defenseWear ?? 0) + 1;
      piece.remainingTurns = (piece.remainingTurns as number) - 1;
      if (piece.remainingTurns <= 0) {
        target.setEffects(target.activeEffects.filter((e) => e !== piece));
        return {
          messages: [
            `🔨 Desgaste: o Revestimento derrubou a última duração de ${label}!`,
          ],
          wear: 1,
          animation: "desgaste",
        };
      }
      return {
        messages: [
          `🔨 Desgaste: ${label} perdeu 1 de duração (${piece.remainingTurns} restante(s)).`,
        ],
        wear: 1,
        animation: "desgaste",
      };
    }
    if (skill.category === "propulsion") {
      const campo = target.activeEffects.find(
        (e) => e.name === "Campo ativo" && e.remainingTurns !== "all"
      );
      if (!campo || Math.random() * 100 >= chance)
        return { messages: [], wear: 0 };
      campo.remainingTurns = (campo.remainingTurns as number) - 1;
      if (campo.remainingTurns <= 0) {
        target.setEffects(target.activeEffects.filter((e) => e !== campo));
        return {
          messages: [
            `💨 Interrupção: a Propulsão encerrou o Campo de ${target.name}!`,
          ],
          wear: 0,
          animation: "interrupcao",
        };
      }
      return {
        messages: [
          `💨 Interrupção: o Campo de ${target.name} perdeu 1 de duração (${campo.remainingTurns} restante(s)).`,
        ],
        wear: 0,
        animation: "interrupcao",
      };
    }
    return { messages: [], wear: 0 };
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
