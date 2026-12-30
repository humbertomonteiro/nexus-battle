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

/**
 * Natural dodge pre-rolled at attack declaration (Humberto,
 * 30/12), like the critical: the defender decides the reaction
 * without knowing it, but if the hit would already miss by
 * Instinto, Ilusão or the speed/precision calculation, the armor
 * reaction is not spent. Rolling has NO side effect; the guard
 * consumption / Ilusão cooldown only commit when the hit resolves.
 */
export interface NaturalDodge {
  kind: "guard" | "passive" | "evasion";
  people?: People;
  message: string;
  animation?: string;
  reflectPercent?: number;
}

export class PassiveManager {
  /** Pre-roll Instinto/Ilusão (guard first) without side effects. */
  rollNaturalDodge(nexian: Nexian): NaturalDodge | null {
    for (const [people, name] of Object.entries(BIOLOGICAL_GUARDS)) {
      if (!nexian.activeEffects.some((e) => e.name === name)) continue;
      const ferani = people === "ferani";
      return {
        kind: "guard",
        people: people as People,
        message: ferani
          ? `[Instinto] 🐾 ${nexian.name} desviou pelo Instinto da peça biológica e devolveu parte do golpe!`
          : `[Ilusão] ✨ O golpe atingiu a ilusão da peça biológica de ${nexian.name}!`,
        animation: ferani ? "instinto" : "ilusao",
        reflectPercent: ferani ? 30 : undefined,
      };
    }
    const peoples: People[] = [nexian.people];
    for (const effect of nexian.activeEffects) {
      const people =
        effect.biological?.people ?? effect.modifiers?.biologicalSkill?.people;
      if (people && !peoples.includes(people)) peoples.push(people);
    }
    for (const people of peoples) {
      const passive = peoplePassives[people];
      if (!passive || passive.trigger !== "beforeHit") continue;
      if (nexian.hasEffect(`${passive.name}: recarga`)) continue;
      if (Math.random() * 100 >= passiveDodgeChance(nexian, people)) continue;
      return {
        kind: "passive",
        people,
        message:
          people === "ferani"
            ? `[Instinto] 🐾 ${nexian.name} desviou por reflexo e devolveu parte do golpe!`
            : `[Ilusão] ✨ ${nexian.name} trocou de lugar com a ilusão!`,
        animation: people === "ferani" ? "instinto" : "ilusao",
        reflectPercent: people === "ferani" ? 30 : undefined,
      };
    }
    return null;
  }

  /** Commit a pre-rolled dodge: spend the guard / start Ilusão cooldown. */
  commitNaturalDodge(nexian: Nexian, dodge: NaturalDodge): void {
    if (dodge.kind === "guard" && dodge.people) {
      const name =
        BIOLOGICAL_GUARDS[dodge.people as keyof typeof BIOLOGICAL_GUARDS];
      if (name)
        nexian.setEffects(nexian.activeEffects.filter((e) => e.name !== name));
    }
    if (dodge.kind === "passive" && dodge.people === "etheren") {
      // Same cooldown the passive itself would start (2 rounds).
      const passive = peoplePassives.etheren;
      passive.apply(nexian);
    }
  }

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
