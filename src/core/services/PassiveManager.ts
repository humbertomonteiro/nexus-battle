import { peoplePassives, type PassiveTrigger } from "../../data/PeoplePassives";
import type { Nexian } from "../entities/Nexian";
import type { PassiveResult } from "../types/Types";

export class PassiveManager {
  applyPeoplePassive(
    trigger: PassiveTrigger,
    nexian: Nexian,
    target?: Nexian,
    finalDamage?: number,
    messages: string[] = [],
    human?: { name: string; stats: { hp: number; hpMax: number } }
  ): PassiveResult {
    const passive = peoplePassives[nexian.people];
    if (passive && passive.trigger === trigger) {
      // Etheren Ilusão amplified by equipment: +1pp per 2% boost, cap 35%.
      const chance =
        nexian.people === "etheren" && trigger === "onReceiveDamage"
          ? Math.min(35, passive.chance + nexian.passiveBoostPercent() / 2)
          : passive.chance;
      if (Math.random() * 100 < chance) {
        const result = passive.apply(nexian, target, finalDamage, human);
        if (result.message) messages.push(result.message);
        return result;
      }
    }
    return { message: "", effectApplied: false };
  }
}
