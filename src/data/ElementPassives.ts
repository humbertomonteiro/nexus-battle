import { Nexian } from "../core/entities/Nexian";
import { EffectManager } from "../core/services/EffectManager";
import type { Skill } from "../core/types/NexianTypes";
import type { PassiveResult } from "../core/types/Types";

export type PassiveTriggerElement = "onSkill" | "onHit";

export interface ElementPassive {
  name: string;
  description: string;
  trigger: PassiveTriggerElement;
  chance: number;
  apply: (nexian: Nexian, skill: Skill, target?: Nexian) => PassiveResult;
}

const effectManager = new EffectManager();

export const elementPassives: Record<string, ElementPassive> = {
  water: {
    name: "Fonte da Vida",
    trigger: "onHit",
    description: "30% de chance de curar 5% do HP a cada uso",
    chance: 30,
    apply: (nexian, skill) => {
      if (skill.element === "water") {
        const heal = nexian.stats.hpMax * 0.05;
        nexian.stats.hp = Math.min(nexian.stats.hpMax, nexian.stats.hp + heal);

        return {
          message: `[Passiva Fonte da Vida]: 💧 ${
            nexian.name
          } curou ${heal.toFixed(2)} de HP.`,
          effectApplied: true,
        };
      }

      return {
        message: ``,
        effectApplied: false,
      };
    },
  },
  earth: {
    name: "Carapaça Rochosa",
    description:
      "Quando atinge 30% do HP aumenta DEF em 200% e reduz VEL em 5% por 4 turnos",
    trigger: "onHit",
    chance: 100,
    apply: (nexian, skill) => {
      if (
        nexian.stats.hp <= nexian.stats.hpMax * 0.3 &&
        !nexian.activeEffects.some((e) => e.name === "Carapaça Rochosa") &&
        skill.element === "earth"
      ) {
        const result = effectManager.applyEffect(
          {
            name: "carapaça rochosa",
            statsChanges: [
              { stat: "def", value: 200, type: "percentage" },
              { stat: "vel", value: -5, type: "percentage" },
            ],
            duration: 4,
            description:
              "20% de chance de aumenta DEF 200% e reduz VEL em 5% por 4 turnos",
            chance: 100,
            target: "self",
          },
          nexian
        );

        if (result.success) {
          return {
            message: `[Passiva Carapaça Rochosa]: 🪨 ${nexian.name} alterou DEF +20% e VEL -5%.`,
            effectApplied: true,
          };
        } else {
          return {
            message: ``,
            effectApplied: false,
          };
        }
      }
      return {
        message: "",
        effectApplied: false,
      };
    },
  },
  air: {
    name: "Vento Veloz",
    description: "Chance de 25% de aumenta VEL e AGILITY em 10% por 3 turnos",
    trigger: "onHit",
    chance: 25,
    apply: (nexian, skill) => {
      if (skill.element === "air") {
        const result = effectManager.applyEffect(
          {
            name: "vento veloz",
            statsChanges: [
              { stat: "vel", value: 10, type: "percentage" },
              {
                stat: "agility",
                value: 10,
                type: "percentage",
              },
            ],
            duration: 3,
            description:
              "Chance de 25% de aumenta VEL e AGILITY em 10% por 3 turnos",
            chance: 100,
            target: "self",
          },
          nexian
        );

        if (result.success) {
          return {
            message: `[Passiva Vento Veloz]: 🌬️ ${nexian.name} aumentou VEL e AGILITY +10% por 3 turnos.`,
            effectApplied: true,
          };
        } else {
          return {
            message: "",
            effectApplied: false,
          };
        }
      }
      return {
        message: "",
        effectApplied: false,
      };
    },
  },
  ice: {
    name: "Congelar",
    description:
      "15% de chance de congelar inimigo por 1 turno ao usar habilidade de gelo",
    trigger: "onHit",
    chance: 15,
    apply: (nexian, skill, target) => {
      if (skill.element === "ice" && target) {
        const result = effectManager.applyEffect(
          {
            name: "freeze",
            statsChanges: [],
            duration: 1,
            description:
              "Chance de congelar inimigo por 1 turno ao usar habilidade de gelo",
            chance: 100,
            target: "enemy",
          },
          target
        );

        if (result.success) {
          return {
            message: `[Passiva Freeze]: ❄️ ${nexian.name} ativou Congelar!.`,
            effectApplied: true,
          };
        } else {
          return {
            message: ``,
            effectApplied: false,
          };
        }
      }
      return {
        message: "",
        effectApplied: false,
      };
    },
  },
  electric: {
    name: "Eletrocutar",
    description:
      "15% de chance de eletrocutar inimigo por 1 turno ao usar habilidade de raio",
    trigger: "onHit",
    chance: 15,
    apply: (_, skill, target) => {
      if (skill.element === "electric" && target) {
        const result = effectManager.applyEffect(
          {
            name: "paralyze",
            statsChanges: [],
            duration: 1,
            description:
              "Chance de eletrocutar inimigo por 1 turno ao usar habilidade de raio",
            chance: 100,
            target: "enemy",
          },
          target
        );

        if (result.success) {
          return {
            message: `[Passiva Paralyze]: ⚡ ${target.name} foi eletrocutado por 1 turno!`,
            effectApplied: true,
          };
        } else {
          return {
            message: ``,
            effectApplied: false,
          };
        }
      }
      return {
        message: "",
        effectApplied: false,
      };
    },
  },
  metal: {
    name: "Enferrujar",
    description:
      "Chance de 20% de reduzir do inimigo VEL em 10% e AGILITY em 15%",
    trigger: "onHit",
    chance: 20,
    apply: (_, skill, target) => {
      if (target && skill.element === "metal") {
        const result = effectManager.applyEffect(
          {
            name: "enferrujar",
            statsChanges: [
              { stat: "vel", value: -10, type: "percentage" },
              {
                stat: "agility",
                value: -15,
                type: "percentage",
              },
            ],
            duration: 3,
            description:
              "RChance de 30% de reduzir do inimigo VEL em 10% e AGILITY em 15%",
            chance: 100,
            target: "enemy",
          },
          target
        );

        if (result.success) {
        }

        return {
          message: `[Passiva Enferrujar]: 🛠️ ${target.name} teve VEL e AGILITY reduzidos por 3 turnos!`,
          effectApplied: true,
        };
      }
      return {
        message: "",
        effectApplied: false,
      };
    },
  },
  light: {
    name: "Cegar",
    description: "15% de chance de cegar o inimigo",
    trigger: "onHit",
    chance: 15,
    apply: (_, skill, target) => {
      if (target && skill.element === "light") {
        const result = effectManager.applyEffect(
          {
            name: "blind",
            statsChanges: [],
            duration: 1,
            description: "15% de chance de cegar o inimigo",
            chance: 100,
            target: "enemy",
          },
          target
        );

        if (result.success) {
          return {
            message: `[Passiva blind]: 💡 ${target.name} foi cegado por 1 turno!`,
            effectApplied: true,
          };
        } else {
          return {
            message: ``,
            effectApplied: false,
          };
        }
      }
      return {
        message: ``,
        effectApplied: false,
      };
    },
  },
  shadow: {
    name: "Sugar Vida",
    description: "Habilidades de trevas curam 5% do HP máximo do atacante",
    trigger: "onHit",
    chance: 40,
    apply: (nexian, skill, target) => {
      if (target && skill.element === "shadow") {
        const heal = nexian.stats.hpMax * 0.05;
        nexian.stats.hp = Math.min(nexian.stats.hpMax, nexian.stats.hp + heal);
        return {
          message: `[Passiva Sugar Vida]: 🖤 ${
            nexian.name
          } absorveu ${heal.toFixed(2)} de HP.`,
          effectApplied: true,
        };
      }
      return {
        message: ``,
        effectApplied: false,
      };
    },
  },
  forest: {
    name: "Natureza Curativa",
    description: "30% de chance de curar 5% do HP a cada turno",
    trigger: "onHit",
    chance: 30,
    apply: (nexian, skill) => {
      if (skill.element === "forest") {
        const heal = nexian.stats.hpMax * 0.05;
        nexian.stats.hp = Math.min(nexian.stats.hpMax, nexian.stats.hp + heal);

        return {
          message: `[Passiva Natureza Curativa]: 🌿 ${
            nexian.name
          } curou ${heal.toFixed(2)} de HP.`,
          effectApplied: true,
        };
      }
      return {
        message: ``,
        effectApplied: false,
      };
    },
  },
  fire: {
    name: "burn",
    description: "20% de chance de aplicar queimar por 3 turnos",
    trigger: "onHit",
    chance: 20,
    apply: (_, skill, target) => {
      if (target && skill.element === "fire") {
        const result = effectManager.applyEffect(
          {
            name: "burn",
            hpPerTurn: true,
            statsChanges: [{ stat: "hp", value: -6, type: "percentage" }],
            duration: 3,
            description: "20% de chance de aplicar queimar por 3 turnos",
            chance: 100,
            target: "enemy",
          },
          target
        );

        if (result.success) {
          return {
            message: `[Passiva Burn]: 🔥${target.name} sofre Burn por 3 turnos!`,
            effectApplied: true,
          };
        } else {
          return {
            message: ``,
            effectApplied: false,
          };
        }
      }
      return {
        message: ``,
        effectApplied: false,
      };
    },
  },
};
