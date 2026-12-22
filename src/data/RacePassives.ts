import { Nexian } from "../core/entities/Nexian";
import { EffectManager } from "../core/services/EffectManager";
import type { PassiveResult } from "../core/types/Types";

export type PassiveTriggerRace = "turnStart" | "onHit" | "onReceiveDamage";

export interface RacePassive {
  name: string;
  description: string;
  trigger: PassiveTriggerRace;
  chance: number;
  apply: (
    nexian: Nexian,
    target?: Nexian,
    finalDamage?: number
  ) => PassiveResult;
}

const effectManager = new EffectManager();

export const racePassives: Record<string, RacePassive> = {
  fairy: {
    name: "Ilusões Mágicas",
    description: "Chance de 15% de escapar de ataques",
    trigger: "onReceiveDamage",
    chance: 15,
    apply: (nexian) => {
      if (nexian.race === "fairy") {
        effectManager.applyEffect(
          {
            name: "Ilusões Mágicas",
            statsChanges: [],
            duration: 1,
            chance: 100,
            description: "Chance de escapar de ataques",
            target: "enemy",
          },
          nexian
        );
        return {
          message: `[Passiva Ilusões Mágicas]: 🧚 ${nexian.name} desviou do ataque com as ilusões das fadas!`,
          effectApplied: true,
        };
      }
      return {
        message: "",
        effectApplied: false,
      };
    },
  },
  beast: {
    name: "Fúria Selvagem",
    description:
      "Chance de 25% de atacar novamente com 50% do dano após acertar uma habilidade",
    trigger: "onHit",
    chance: 25,
    apply: (nexian, target, finalDamage) => {
      if (nexian.race === "beast" && target && finalDamage !== undefined) {
        const secondDamage = finalDamage * 0.5;
        target.stats.hp = Math.max(0, target.stats.hp - secondDamage);
        effectManager.applyEffect(
          {
            name: "Fúria Selvagem",
            statsChanges: [],
            duration: 1,
            chance: 100,
            description: "Chance de atacar novamente com 50% do dano",
            target: "self",
          },
          target
        );

        return {
          message: `[Passiva Fúria Selvagem]: 🐾 ${
            nexian.name
          } atacou novamente, causando ${secondDamage.toFixed(2)} de dano!`,
          effectApplied: true,
        };
      }
      return {
        message: "",
        effectApplied: false,
      };
    },
  },
  meca: {
    name: "Escudo Mecânico",
    description:
      "Chance de 30% de gerar um escudo que absorve 50% do dano ao receber dano",
    trigger: "onReceiveDamage",
    chance: 30,
    apply: (nexian, _, finalDamage) => {
      if (nexian.race === "meca" && finalDamage !== undefined) {
        effectManager.applyEffect(
          {
            name: "Escudo Mecânico",
            statsChanges: [],
            duration: 2,
            chance: 100,
            description: "Gera um escudo que absorve 50% do dano",
            target: "self",
          },
          nexian
        );

        return {
          message: `[Passiva Escudo Mecânico]: 🤖 ${nexian.name} gerou um Escudo plasmico que absorve 50% do dano por 2 turnos!`,
          effectApplied: true,
        };
      }
      return {
        message: "",
        effectApplied: false,
      };
    },
  },
  insectoid: {
    name: "Veneno Insetoide",
    description:
      "25% de Chance de envenenar o inimigo por 2 turnos ao acertar uma habilidade",
    trigger: "onHit",
    chance: 25,
    apply: (nexian, target) => {
      if (nexian.race === "insectoid" && target) {
        effectManager.applyEffect(
          {
            name: "Veneno Insetoide",
            statsChanges: [{ stat: "hp", value: -8, type: "percentage" }],
            duration: 2,
            chance: 100,
            description: "Envenena o inimigo por 2 turnos",
            target: "enemy",
          },
          target
        );

        return {
          message: `[Passiva Veneno Insectoid]: 🦟 ${target.name} foi envenenado por 2 turnos!`,
          effectApplied: true,
        };
      }
      return {
        message: "",
        effectApplied: false,
      };
    },
  },
  demon: {
    name: "Portal Demoníaco",
    description: "Chance de devolver metade do dano recebido ao atacante",
    trigger: "onReceiveDamage",
    chance: 25,
    apply: (nexian, target, finalDamage) => {
      if (nexian.race === "demon" && target && finalDamage !== undefined) {
        const reflectedDamage = finalDamage * 0.5;
        target.stats.hp = Math.max(0, target.stats.hp - reflectedDamage);
        effectManager.applyEffect(
          {
            name: "Portal Demoníaco",
            statsChanges: [],
            duration: 1,
            chance: 100,
            description: "Devolve metade do dano recebido",
            target: "enemy",
          },
          nexian
        );
        return {
          message: `[Passiva Portal Demoníaco]: 😈 ${
            nexian.name
          } devolveu ${reflectedDamage.toFixed(2)} de dano para ${
            target.name
          }!`,
          effectApplied: true,
        };
      }
      return {
        message: "",
        effectApplied: false,
      };
    },
  },
  elemental: {
    name: "Resiliência Elemental",
    description: "20% de Chance de desativar todos os efeitos negativos",
    trigger: "turnStart",
    chance: 20,
    apply: (nexian) => {
      if (nexian.race === "elemental") {
        const hasNegativeEffect = nexian.activeEffects.some((effect) =>
          effect.statsChanges.some((change) => change.value < 0)
        );
        if (hasNegativeEffect) {
          effectManager.removeNegativeEffects(nexian);
          return {
            message: `[Passiva Resiliência Elemental]: 🌐 ${nexian.name} resistiu a os efeitos negativos!`,
            effectApplied: true,
          };
        }
      }
      return {
        message: "",
        effectApplied: false,
      };
    },
  },
  mythical: {
    name: "Aura Mítica",
    description:
      "Aumenta todos os stats em 10% enquanto HP > 30%. Remove o bônus ao cair abaixo disso.",
    trigger: "turnStart",
    chance: 100,
    apply: (nexian) => {
      if (nexian.race === "mythical") {
        const hasAura = nexian.activeEffects.some(
          (effect) => effect.name === "Aura Mítica"
        );
        const isHealthy = nexian.stats.hp > nexian.stats.hpMax * 0.3;

        if (isHealthy && !hasAura) {
          effectManager.applyEffect(
            {
              name: "Aura Mítica",
              statsChanges: [
                { stat: "critical", value: 10, type: "percentage" },
                { stat: "agility", value: 10, type: "percentage" },
                { stat: "atk", value: 10, type: "percentage" },
                { stat: "def", value: 10, type: "percentage" },
                { stat: "vel", value: 10, type: "percentage" },
                { stat: "resistanceElemental", value: 10, type: "percentage" },
              ],
              duration: "all",
              chance: 100,
              description: "Aumenta todos os stats em 10% enquanto HP > 30%",
              target: "self",
            },
            nexian
          );
          return {
            message: `[Passiva Aura Mítica]: 🦄 ${nexian.name} ativou Aura Mítica! Todos os stats +10%.`,
            effectApplied: true,
          };
        }

        if (!isHealthy && hasAura) {
          nexian.setEffects(
            nexian.activeEffects.filter((e) => e.name !== "Aura Mítica")
          );
          return {
            message: `[Passiva Aura Mítica]: 🦄 ${nexian.name} perdeu a Aura Mítica! HP crítico.`,
            effectApplied: true,
          };
        }
      }
      return { message: "", effectApplied: false };
    },
  },
  dragon: {
    name: "Fúria Dracônica",
    description:
      "Quando está com apenas 30% de HP, aumenta ATK em 15% e CRÍTICO em 10%.",
    trigger: "turnStart",
    chance: 100,
    apply: (nexian) => {
      if (
        nexian.race === "dragon" &&
        nexian.stats.hp < nexian.stats.hpMax * 0.3
      ) {
        effectManager.applyEffect(
          {
            name: "Fúria Dracônica",
            statsChanges: [
              { stat: "atk", value: 15, type: "percentage" },
              {
                stat: "critical",
                value: 10,
                type: "percentage",
              },
            ],
            duration: "all",
            chance: 100,
            description: "Aumenta ATK em 15% e CRÍTICO em 10% quando HP < 30%",
            target: "self",
          },
          nexian
        );
        return {
          message: `[Passiva Furia Dracônica]: 🐉 ${nexian.name} aumentou ATK +15% e CRÍTICO +10%.`,
          effectApplied: true,
        };
      }
      return {
        message: "",
        effectApplied: false,
      };
    },
  },
};
