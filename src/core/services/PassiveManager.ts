import { peoplePassives, type PassiveTrigger } from "../../data/PeoplePassives";
import type { Nexian } from "../entities/Nexian";
import type { PassiveResult } from "../types/Types";

export class PassiveManager {
  applyPeoplePassive(
    trigger: PassiveTrigger,
    nexian: Nexian,
    target?: Nexian,
    finalDamage?: number,
    messages: string[] = []
  ): PassiveResult {
    const passive = peoplePassives[nexian.people];
    if (passive && passive.trigger === trigger) {
      if (Math.random() * 100 < passive.chance) {
        const result = passive.apply(nexian, target, finalDamage);
        if (result.message) messages.push(result.message);
        return result;
      }
    }
    return { message: "", effectApplied: false };
  }
}
