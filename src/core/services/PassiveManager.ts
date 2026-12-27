import {
  passiveDodgeChance,
  peoplePassives,
  type PassiveContext,
  type PassiveTrigger,
} from "../../data/PeoplePassives";
import type { Nexian } from "../entities/Nexian";
import type { PassiveResult, People } from "../types/Types";

/** Guard effects granted by the biological skill (Instinto/Ilusão). */
export const BIOLOGICAL_GUARDS = {
  ferani: "Instinto biológico",
  etheren: "Ilusão biológica",
} as const;

export class PassiveManager {
  /**
   * Fires the nexian's biological passive for a trigger -- and
   * the passive of any biological piece of another people it
   * wears (Humberto, 26/12: a Drakony with a Thalassai card
   * heals; the power comes from the weapon, not the body).
   * The caller owns the message: results are returned, never
   * pushed into a shared array.
   */
  applyPeoplePassive(
    trigger: PassiveTrigger,
    nexian: Nexian,
    target?: Nexian,
    finalDamage?: number,
    context?: PassiveContext
  ): PassiveResult {
    if (trigger === "beforeHit") {
      const guard = this.biologicalGuard(nexian);
      if (guard) return guard;
    }
    const peoples: People[] = [nexian.people];
    for (const effect of nexian.activeEffects) {
      // Identity comes from the piece itself (no amplifier):
      // a foreign people's piece grants that passive at base.
      const people =
        effect.biological?.people ?? effect.modifiers?.biologicalSkill?.people;
      if (people && !peoples.includes(people)) peoples.push(people);
    }
    const results: PassiveResult[] = [];
    for (const people of peoples) {
      const passive = peoplePassives[people];
      if (!passive || passive.trigger !== trigger) continue;
      // Dodge passives on cooldown do not even roll (Ilusão).
      if (trigger === "beforeHit" && nexian.hasEffect(`${passive.name}: recarga`))
        continue;
      const chance =
        trigger === "beforeHit"
          ? passiveDodgeChance(nexian, people)
          : passive.chance;
      if (Math.random() * 100 >= chance) continue;
      const result = passive.apply(nexian, target, finalDamage, {
        hpDamage: finalDamage,
        ...context,
      });
      if (result.effectApplied) results.push(result);
      if (result.dodged) return result;
    }
    if (results.length === 0) return { message: "", effectApplied: false };
    return {
      message: results.map((r) => r.message).filter(Boolean).join(" "),
      effectApplied: true,
      drainMana: results.some((r) => r.drainMana) || undefined,
      animation: results.find((r) => r.animation)?.animation,
    };
  }

  /**
   * Instinto/Ilusão guard from the biological skill: negates the
   * next hit whole (Instinto returns 30%), then it is spent.
   * The chance roll happened when the skill granted it.
   */
  private biologicalGuard(nexian: Nexian): PassiveResult | null {
    for (const [people, name] of Object.entries(BIOLOGICAL_GUARDS)) {
      const guard = nexian.activeEffects.find((e) => e.name === name);
      if (!guard) continue;
      nexian.setEffects(nexian.activeEffects.filter((e) => e !== guard));
      const ferani = people === "ferani";
      return {
        message: ferani
          ? `[Instinto] 🐾 ${nexian.name} desviou pelo Instinto da peça biológica e devolveu parte do golpe!`
          : `[Ilusão] ✨ O golpe atingiu a ilusão da peça biológica de ${nexian.name}!`,
        effectApplied: true,
        animation: ferani ? "instinto" : "ilusao",
        dodged: true,
        reflectPercent: ferani ? 30 : undefined,
      };
    }
    return null;
  }
}
