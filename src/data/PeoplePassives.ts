import { Nexian } from "../core/entities/Nexian";
import { EffectManager } from "../core/services/EffectManager";
import type { PassiveResult, People } from "../core/types/Types";

export type PassiveTrigger = "turnStart" | "onHit" | "onReceiveDamage";

export interface PeoplePassive {
  name: string;
  description: string;
  trigger: PassiveTrigger;
  chance: number;
  apply: (
    nexian: Nexian,
    target?: Nexian,
    finalDamage?: number,
    human?: { name: string; stats: { hp: number; hpMax: number } }
  ) => PassiveResult;
}

/**
 * The 6 biological abilities from the guides (design v3, section 6).
 * Etapa 2.3: Ferani Instinto adds +2 guard speed only in the
 * human-target account (Battle); Thalassai Cura heals the most
 * wounded of the pair, human included; Nharuk drain moves mana
 * through Battle.
 */
const effectManager = new EffectManager();
const none: PassiveResult = { message: "", effectApplied: false };

function marker(nexian: Nexian, name: string, turns: number) {
  effectManager.applyEffect(
    { name, statsChanges: [], duration: turns, chance: 100,
      description: "", target: "self" },
    nexian
  );
}

export const peoplePassives: Record<People, PeoplePassive> = {
  drakony: {
    name: "Ímpeto",
    description: "Ao ser atingido: +20% de atk físico/elemental por 2 turnos (1x a cada 3 rounds).",
    trigger: "onReceiveDamage",
    chance: 100,
    apply: (nexian) => {
      if (nexian.hasEffect("Ímpeto: recarga")) return none;
      marker(nexian, "Ímpeto: recarga", 3);
      const boost = 1 + nexian.passiveBoostPercent() / 100;
      const atkGain = Math.round(20 * boost);
      effectManager.applyEffect(
        { name: "Ímpeto", duration: 2, chance: 100, target: "self",
          description: `+${atkGain}% de atk físico/elemental por 2 turnos.`,
          statsChanges: [
            { stat: "physicalAtk", value: atkGain, type: "percentage" },
            { stat: "elementalAtk", value: atkGain, type: "percentage" },
          ] },
        nexian
      );
      return { message: `[Ímpeto] 🔥 ${nexian.name} concentrou mana no corpo: +${atkGain}% de atk físico/elemental!`,
        effectApplied: true };
    },
  },
  nharuk: {
    name: "Dreno",
    description: "Ao acertar: rouba 1 de mana do humano oponente (ou 5 de sinergia).",
    trigger: "onHit",
    chance: 100,
    apply: (nexian) => {
      const boost = nexian.passiveBoostPercent();
      const drainSynergy = boost > 0 ? Math.round(10 * (boost / 50)) : 0;
      return {
        message: `[Dreno] 🌑 ${nexian.name} drenou a mana do alquimista oponente!`,
        effectApplied: true,
        drainMana: true,
        drainSynergy,
      };
    },
  },
  kheprid: {
    name: "Veneno",
    description: "Ao acertar: veneno de -3% de HP/turno e -15% de vel/agilidade por 3 turnos (a cada 2 rounds).",
    trigger: "onHit",
    chance: 100,
    apply: (nexian, target) => {
      if (!target || nexian.hasEffect("Veneno: recarga")) return none;
      if (target.hasEffect("Veneno")) return none;
      marker(nexian, "Veneno: recarga", 2);
      const boost = 1 + nexian.passiveBoostPercent() / 100;
      const hpTick = Math.round(3 * boost * 10) / 10;
      const slow = Math.round(15 * boost);
      effectManager.applyEffect(
        { name: "Veneno", duration: 3, chance: 100, target: "enemy",
          hpPerTurn: true,
          description: `-${hpTick}% de HP por turno e -${slow}% de velocidade e agilidade.`,
          statsChanges: [
            { stat: "hp", value: -hpTick, type: "percentage" },
            { stat: "vel", value: -slow, type: "percentage" },
            { stat: "agility", value: -slow, type: "percentage" },
          ] },
        target
      );
      return { message: `[Veneno] 🦂 ${target.name} foi envenenado e ficou entorpecido!`,
        effectApplied: true };
    },
  },
  ferani: {
    name: "Instinto",
    description: "Sentidos intensificados: +15% de agilidade e +2 de velocidade de guarda na conta de atacar o humano.",
    trigger: "turnStart",
    chance: 100,
    apply: (nexian) => {
      if (nexian.hasEffect("Instinto")) return none;
      const agilityGain = Math.round(15 * (1 + nexian.passiveBoostPercent() / 100));
      effectManager.applyEffect(
        { name: "Instinto", duration: 2, chance: 100, target: "self",
          description: `+${agilityGain}% de agilidade.`,
          statsChanges: [{ stat: "agility", value: agilityGain, type: "percentage" }] },
        nexian
      );
      return { message: `[Instinto] 🐾 Os sentidos de ${nexian.name} estão afiados!`,
        effectApplied: true };
    },
  },
  thalassai: {
    name: "Cura",
    description: "No início do turno, o mais ferido da dupla (nexian ou humano) recupera 2% do HP máximo.",
    trigger: "turnStart",
    chance: 100,
    apply: (nexian, _target, _finalDamage, human) => {
      const nexianRatio = nexian.stats.hp / nexian.stats.hpMax;
      const humanRatio =
        human && human.stats.hp > 0
          ? human.stats.hp / human.stats.hpMax
          : 1;
      const patient =
        human && humanRatio < nexianRatio && human.stats.hp < human.stats.hpMax
          ? human
          : nexian.stats.hp < nexian.stats.hpMax
            ? nexian
            : null;
      if (!patient) return none;
      const heal = patient.stats.hpMax * 0.02 * (1 + nexian.passiveBoostPercent() / 100);
      patient.stats.hp = Math.min(
        patient.stats.hpMax,
        patient.stats.hp + heal
      );
      return { message: `[Cura] 💧 ${patient.name} recuperou ${heal.toFixed(0)} de HP.`,
        effectApplied: true };
    },
  },
  etheren: {
    name: "Ilusão",
    description: "15% de chance de o ataque atingir a ilusão e errar.",
    trigger: "onReceiveDamage",
    chance: 15,
    apply: (nexian) => {
      effectManager.applyEffect(
        { name: "Ilusão", statsChanges: [], duration: 1, chance: 100,
          description: "O ataque atinge a ilusão.", target: "self" },
        nexian
      );
      return { message: `[Ilusão] ✨ ${nexian.name} trocou de lugar com a ilusão!`,
        effectApplied: true };
    },
  },
};
