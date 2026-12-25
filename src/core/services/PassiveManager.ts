import {
  passiveDodgeChance,
  peoplePassives,
  type PassiveContext,
  type PassiveTrigger,
} from "../../data/PeoplePassives";
import type { Nexian } from "../entities/Nexian";
import type { PassiveResult } from "../types/Types";

export class PassiveManager {
  /**
   * Fires the nexian's biological passive for a trigger. The caller
   * owns the message: the result message is returned, never pushed
   * into a shared array (that duplicated Cura/Instinto in the feed).
   */
  applyPeoplePassive(
    trigger: PassiveTrigger,
    nexian: Nexian,
    target?: Nexian,
    finalDamage?: number,
    context?: PassiveContext
  ): PassiveResult {
    const passive = peoplePassives[nexian.people];
    if (!passive || passive.trigger !== trigger)
      return { message: "", effectApplied: false };
    // Dodge passives on cooldown do not even roll (Ilusão).
    if (trigger === "beforeHit" && nexian.hasEffect(`${passive.name}: recarga`))
      return { message: "", effectApplied: false };
    const chance =
      trigger === "beforeHit" ? passiveDodgeChance(nexian) : passive.chance;
    if (Math.random() * 100 >= chance)
      return { message: "", effectApplied: false };
    return passive.apply(nexian, target, finalDamage, {
      hpDamage: finalDamage,
      ...context,
    });
  }
}
