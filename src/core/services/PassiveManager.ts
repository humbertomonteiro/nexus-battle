import {
  elementPassives,
  type PassiveTriggerElement,
} from "../../data/ElementPassives";
import { racePassives, type PassiveTriggerRace } from "../../data/RacePassives";
import type { Nexian } from "../entities/Nexian";
import type { PassiveResult } from "../types/Types";
import type { Skill } from "../types/NexianTypes";

export class PassiveManager {
  applyRacePassive(
    trigger: PassiveTriggerRace,
    nexian: Nexian,
    target?: Nexian,
    finalDamage?: number,
    messages: string[] = []
  ): PassiveResult {
    const passive = racePassives[nexian.race];
    if (passive && passive.trigger === trigger) {
      const chance = passive.chance;
      if (Math.random() * 100 < chance) {
        const result = passive.apply(nexian, target, finalDamage);
        if (result.message) {
          messages.push(result.message);
        }
        return result;
      }
    }

    return {
      message: "",
      effectApplied: false,
    };
  }

  applyElementPassive(
    trigger: PassiveTriggerElement,
    nexian: Nexian,
    skill: Skill,
    target?: Nexian,
    messages: string[] = []
  ): PassiveResult {
    const passive = elementPassives[skill.element];
    if (passive && passive.trigger === trigger) {
      const chance = passive.chance;
      if (Math.random() * 100 < chance) {
        const result = passive.apply(nexian, skill, target);
        if (result.message) {
          messages.push(result.message);
        }
        return result;
      }
    }
    return {
      message: "",
      effectApplied: false,
    };
  }
}
