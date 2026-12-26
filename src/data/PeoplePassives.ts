import { Nexian } from "../core/entities/Nexian";
import { EffectManager } from "../core/services/EffectManager";
import type { PassiveResult, People } from "../core/types/Types";

/**
 * Biological passives, rebalanced 25/12 (Humberto's design):
 * a passive only fires on real HP damage — a shield absorbing the
 * whole hit blocks Ímpeto/Veneno/Dreno. Dodge passives (Instinto,
 * Ilusão) roll before the hit lands. Values live in PASSIVE_VALUES
 * so the front descriptions and the battle math never drift apart.
 */
export type PassiveTrigger =
  | "turnStart"
  | "onHit"
  | "onHpDamage"
  | "beforeHit";

export interface PassiveContext {
  /** Damage that reached HP (onHit / onHpDamage). */
  hpDamage?: number;
  /** Contact strike: body blow or physical-with-element technique. */
  contact?: boolean;
}

export interface PeoplePassive {
  name: string;
  description: string;
  trigger: PassiveTrigger;
  chance: number;
  apply: (
    nexian: Nexian,
    target?: Nexian,
    finalDamage?: number,
    context?: PassiveContext
  ) => PassiveResult;
}

export const PASSIVE_VALUES = {
  impeto: { boostPercent: 15, boostCap: 25, cooldown: 3 },
  dreno: { mana: 1, cooldown: 2, boostedCooldown: 1 },
  veneno: { hpPercentPerRound: 2, rounds: 2, velPercent: 15, cooldown: 3 },
  instinto: { dodgeChance: 15, dodgeCap: 25, reflectPercent: 30 },
  cura: { hpPercentPerTurn: 2 },
  ilusao: { dodgeChance: 18, dodgeCap: 30, cooldown: 2 },
} as const;

const effectManager = new EffectManager();
const none: PassiveResult = { message: "", effectApplied: false };

function cooldownMarker(nexian: Nexian, passiveName: string, rounds: number) {
  effectManager.applyEffect(
    {
      name: `${passiveName}: recarga`,
      statsChanges: [],
      duration: rounds,
      chance: 100,
      kind: "cooldown",
      description: `Recarga da passiva ${passiveName} — ela só dispara de novo quando este contador acabar.`,
      target: "self",
    },
    nexian
  );
}

/**
 * Passive amplifier cards scale the value, never past its cap.
 * `people` is whose passive it is: a biological piece of another
 * people grants that passive amplified (Drakony + Thalassai card
 * heals, Humberto 26/12), capped the same.
 */
function boosted(
  base: number,
  nexian: Nexian,
  cap: number,
  people: People = nexian.people
): number {
  return Math.min(cap, base * (1 + nexian.passiveBoostPercent(people) / 100));
}

export const peoplePassives: Record<People, PeoplePassive> = {
  drakony: {
    name: "Ímpeto",
    description:
      "Ao sofrer dano no HP, a próxima habilidade fica 15% mais forte (dano, cura ou efeito), um uso só. Recarga de 3 rounds. Escudo que absorve tudo bloqueia.",
    trigger: "onHpDamage",
    chance: 100,
    apply: (nexian, _target, _damage, context) => {
      if ((context?.hpDamage ?? 0) <= 0) return none;
      if (nexian.hasEffect("Ímpeto: recarga") || nexian.hasEffect("Ímpeto"))
        return none;
      const v = PASSIVE_VALUES.impeto;
      const percent = Math.round(boosted(v.boostPercent, nexian, v.boostCap, "drakony"));
      cooldownMarker(nexian, "Ímpeto", v.cooldown);
      effectManager.applyEffect(
        {
          name: "Ímpeto",
          duration: "all",
          chance: 100,
          target: "self",
          kind: "charge",
          nextSkillBoostPercent: percent,
          description: `Próxima habilidade +${percent}% (dano, cura ou efeito). Um uso só.`,
          statsChanges: [],
        },
        nexian
      );
      return {
        message: `[Ímpeto] 🔥 ${nexian.name} concentrou mana no corpo: próxima habilidade +${percent}%!`,
        effectApplied: true,
        animation: "impeto",
      };
    },
  },
  nharuk: {
    name: "Dreno",
    description:
      "Ao acertar em contato físico com dano no HP, rouba 1 de mana do oponente, se ele tiver. Não rouba sinergia nem cria mana. Recarga de 2 rounds.",
    trigger: "onHit",
    chance: 100,
    apply: (nexian, _target, _damage, context) => {
      if ((context?.hpDamage ?? 0) <= 0) return none;
      if (context && context.contact === false) return none;
      if (nexian.hasEffect("Dreno: recarga")) return none;
      const v = PASSIVE_VALUES.dreno;
      const cooldown =
        nexian.passiveBoostPercent("nharuk") > 0 ? v.boostedCooldown : v.cooldown;
      cooldownMarker(nexian, "Dreno", cooldown);
      return {
        message: `[Dreno] 🌑 ${nexian.name} drenou a mana do alquimista oponente!`,
        effectApplied: true,
        animation: "dreno",
        drainMana: true,
      };
    },
  },
  kheprid: {
    name: "Veneno",
    description:
      "Ao acertar com dano no HP, envenena: -2% do HP máximo por round por 2 rounds e -15% de velocidade. Recarga de 3 rounds.",
    trigger: "onHit",
    chance: 100,
    apply: (nexian, target, _damage, context) => {
      if (!target || (context?.hpDamage ?? 0) <= 0) return none;
      if (nexian.hasEffect("Veneno: recarga")) return none;
      if (target.hasEffect("Veneno")) return none;
      const v = PASSIVE_VALUES.veneno;
      cooldownMarker(nexian, "Veneno", v.cooldown);
      const hpTick =
        Math.round(boosted(v.hpPercentPerRound, nexian, 4, "kheprid") * 10) / 10;
      const slow = Math.round(boosted(v.velPercent, nexian, 25, "kheprid"));
      effectManager.applyEffect(
        {
          name: "Veneno",
          duration: v.rounds,
          chance: 100,
          target: "enemy",
          kind: "status",
          negative: true,
          hpPerTurn: true,
          description: `-${hpTick}% do HP máximo por round e -${slow}% de velocidade, por ${v.rounds} rounds.`,
          statsChanges: [
            { stat: "hp", value: -hpTick, type: "percentage" },
            { stat: "vel", value: -slow, type: "percentage" },
          ],
        },
        target
      );
      return {
        message: `[Veneno] 🦂 ${target.name} foi envenenado e ficou entorpecido!`,
        effectApplied: true,
        animation: "veneno",
      };
    },
  },
  ferani: {
    name: "Instinto",
    description:
      "Reflexo selvagem: 15% de chance de desviar do golpe inteiro e devolver 30% do dano ao atacante.",
    trigger: "beforeHit",
    chance: PASSIVE_VALUES.instinto.dodgeChance,
    apply: (nexian) => ({
      message: `[Instinto] 🐾 ${nexian.name} desviou por reflexo e devolveu parte do golpe!`,
      effectApplied: true,
        animation: "instinto",
      dodged: true,
      reflectPercent: PASSIVE_VALUES.instinto.reflectPercent,
    }),
  },
  thalassai: {
    name: "Cura",
    description:
      "No início do turno, se estiver ferido, recupera 2% do HP máximo.",
    trigger: "turnStart",
    chance: 100,
    apply: (nexian) => {
      if (nexian.stats.hp >= nexian.stats.hpMax) return none;
      const percent =
        PASSIVE_VALUES.cura.hpPercentPerTurn *
        (1 + nexian.passiveBoostPercent("thalassai") / 100);
      const heal = (nexian.stats.hpMax * percent) / 100;
      const before = nexian.stats.hp;
      nexian.stats.hp = Math.min(nexian.stats.hpMax, nexian.stats.hp + heal);
      return {
        message: `[Cura] 💧 ${nexian.name} recuperou ${Math.round(
          nexian.stats.hp - before
        )} de HP.`,
        effectApplied: true,
        animation: "cura",
      };
    },
  },
  etheren: {
    name: "Ilusão",
    description:
      "18% de chance de o golpe atingir a ilusão e errar. Depois de funcionar, recarga de 2 rounds.",
    trigger: "beforeHit",
    chance: PASSIVE_VALUES.ilusao.dodgeChance,
    apply: (nexian) => {
      if (nexian.hasEffect("Ilusão: recarga")) return none;
      cooldownMarker(nexian, "Ilusão", PASSIVE_VALUES.ilusao.cooldown);
      return {
        message: `[Ilusão] ✨ ${nexian.name} trocou de lugar com a ilusão!`,
        effectApplied: true,
        animation: "ilusao",
        dodged: true,
      };
    },
  },
};

/** Dodge chance with amplifier cards, capped (Instinto/Ilusão). */
export function passiveDodgeChance(
  nexian: Nexian,
  people: People = nexian.people
): number {
  if (people === "ferani")
    return boosted(
      PASSIVE_VALUES.instinto.dodgeChance,
      nexian,
      PASSIVE_VALUES.instinto.dodgeCap,
      people
    );
  if (people === "etheren")
    return boosted(
      PASSIVE_VALUES.ilusao.dodgeChance,
      nexian,
      PASSIVE_VALUES.ilusao.dodgeCap,
      people
    );
  return 0;
}
