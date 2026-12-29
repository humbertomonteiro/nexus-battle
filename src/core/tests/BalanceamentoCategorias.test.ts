import { Nexian } from "../entities/Nexian";
import { amplificationForManaCap } from "../entities/Human";
import { Nexians } from "../../data/NexiansData";
import { BattleActor } from "../services/BattleActor";
import { EffectManager } from "../services/EffectManager";
import { PassiveManager } from "../services/PassiveManager";
import { resolveEquippedSkill, SKILLS } from "../services/Skills";
import type { EquippedSkill } from "../types/NexianTypes";

// Balanceamento de categorias (Humberto, 28/12): elemental explode,
// físico pressiona. Híbridas usam o maior ATK com tipo fixo,
// Propulsão velocidade meia parte, amplificação humana 25/20.

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

function nexian(name = "Ignis"): Nexian {
  const n = new Nexian(clone(Nexians.find((x) => x.name === name)!));
  n.stats.critical = 0;
  n.stats.accuracy = 100;
  n.stats.hp = n.stats.hpMax;
  return n;
}

const equipped = (partial: Partial<EquippedSkill>): EquippedSkill => ({
  element: "fire",
  category: "projection",
  rarity: "common",
  grade: 1,
  ...partial,
});

const actor = () => new BattleActor(new EffectManager(), new PassiveManager());

afterEach(() => jest.restoreAllMocks());

describe("perfis de uso das categorias (28/12)", () => {
  test("dano por categoria e recarga da Projeção", () => {
    const damage = (category: EquippedSkill["category"], grade: 1 | 4 = 4) =>
      resolveEquippedSkill(
        "drakony",
        equipped({ category, grade, rarity: "legendary", stat: "def" }),
        0
      );
    // Grau IV base 34: 115/90/100/95/85%.
    expect(damage("projection").damage).toBe(39);
    expect(damage("coating").damage).toBe(31);
    expect(damage("construction").damage).toBe(34);
    expect(damage("propulsion").damage).toBe(32);
    expect(damage("manipulation").damage).toBe(29);
    expect(damage("field").damage).toBe(0);
    expect(damage("projection").turnCooldown).toBe(
      SKILLS.cooldownByGrade[4] + 1
    );
    expect(damage("coating").turnCooldown).toBe(SKILLS.cooldownByGrade[4]);
    // Golpe físico básico não muda: 100%, sem desgaste.
    const physical = nexian().skills[0];
    expect(physical.category).toBe("physical");
    expect(physical.damage).toBeGreaterThan(0);
  });

  test("amplificação humana 25 elemental / 20 físico", () => {
    expect(amplificationForManaCap(1)).toEqual({
      elementalPercent: 2.5,
      physicalPercent: 2,
    });
    expect(amplificationForManaCap(10)).toEqual({
      elementalPercent: 25,
      physicalPercent: 20,
    });
  });

  test("Construção/Propulsão usam maior ATK, tipo fixo", () => {
    const attacker = nexian();
    attacker.stats.physicalAtk = 40;
    attacker.stats.elementalAtk = 25;
    const construction = resolveEquippedSkill(
      "drakony",
      equipped({ category: "construction", grade: 3, rarity: "rare" }),
      0
    );
    const propulsion = resolveEquippedSkill(
      "drakony",
      equipped({ category: "propulsion", grade: 3, rarity: "rare" }),
      0
    );
    // Número: maior ATK (40) nas duas híbridas.
    expect(BattleActor.attackValueFor(attacker, construction)).toBeGreaterThanOrEqual(40);
    expect(BattleActor.attackValueFor(attacker, propulsion)).toBeGreaterThanOrEqual(40);
    // Tipo: Construção elemental, Propulsão físico/contato.
    expect(BattleActor.attackTypeFor(construction)).toBe("elementalAtk");
    expect(BattleActor.attackTypeFor(propulsion)).toBe("physicalAtk");
    // Categorias focadas seguem o próprio ATK.
    const projection = resolveEquippedSkill("drakony", equipped({}), 0);
    expect(BattleActor.attackValueFor(attacker, projection)).toBeLessThan(40);
  });

  test("Propulsão ignora metade da esquiva de velocidade", () => {
    const attacker = nexian();
    const target = nexian("Varkoth");
    target.stats.vel = 40;
    const a = actor();
    const normal = a.missChance(attacker, target);
    const propulsion = resolveEquippedSkill(
      "drakony",
      equipped({ category: "propulsion" }),
      0
    );
    expect(a.missChance(attacker, target, propulsion)).toBeCloseTo(normal / 2);
  });
});

describe("pressão física: desgaste e interrupção (28/12)", () => {
  function targetWithPiece(remainingTurns = 3, shield = 0): Nexian {
    const target = nexian("Varkoth");
    target.stats.vel = 0;
    target.stats.def = 0;
    target.setEffects([
      {
        name: "Elmo de Ferro",
        cardName: "Elmo de Ferro",
        target: "self",
        statsChanges: [],
        duration: 4,
        remainingTurns,
        chance: 100,
        description: "peça de teste",
        slot: "head",
        armorSubclass: "helmet",
      },
      ...(shield > 0
        ? [
            {
              name: "Escudo de Ferro",
              cardName: "Escudo de Ferro",
              target: "self" as const,
              statsChanges: [],
              duration: 4,
              remainingTurns: 4,
              chance: 100,
              description: "escudo de teste",
              slot: "leftHand" as const,
              resistance: shield,
              resistanceMax: shield,
            },
          ]
        : []),
    ]);
    return target;
  }

  test("Revestimento desgasta peça aleatória em contato limpo", () => {
    // Crítico/esquiva falham (0.99); pressão acerta (0).
    jest
      .spyOn(Math, "random")
      .mockReturnValueOnce(0.99)
      .mockReturnValueOnce(0.99)
      .mockReturnValue(0);
    const attacker = nexian();
    const target = targetWithPiece(3);
    const skill = resolveEquippedSkill(
      "drakony",
      equipped({ category: "coating", grade: 4, rarity: "legendary" }),
      0
    );
    const result = actor().attack(attacker, target, skill);
    expect(result.finalDamage).toBeGreaterThan(0);
    expect(result.defenseWear).toBe(1);
    expect(target.activeEffects[0].remainingTurns).toBe(2);
    expect(result.messages.join(" ")).toContain("Desgaste");
    expect(result.effectAnimations).toContainEqual({
      kind: "desgaste",
      bearer: "defender",
    });
  });

  test("escudo absorvendo tudo bloqueia o desgaste", () => {
    // Crítico/esquiva falham (0.99); pressão acerta (0).
    jest
      .spyOn(Math, "random")
      .mockReturnValueOnce(0.99)
      .mockReturnValueOnce(0.99)
      .mockReturnValue(0);
    const attacker = nexian();
    const target = targetWithPiece(3, 999);
    const skill = resolveEquippedSkill(
      "drakony",
      equipped({ category: "coating", grade: 4, rarity: "legendary" }),
      0
    );
    const result = actor().attack(attacker, target, skill);
    expect(result.finalDamage).toBe(0);
    expect(result.defenseBlockedAll).toBe(true);
    expect(target.activeEffects[0].remainingTurns).toBe(3);
    expect(result.messages.join(" ")).not.toContain("Desgaste");
  });

  test("Propulsão interrompe o Campo do alvo", () => {
    // Crítico/esquiva falham (0.99); pressão acerta (0).
    jest
      .spyOn(Math, "random")
      .mockReturnValueOnce(0.99)
      .mockReturnValueOnce(0.99)
      .mockReturnValue(0);
    const attacker = nexian();
    const target = nexian("Varkoth");
    target.stats.vel = 0;
    target.stats.def = 0;
    target.setEffects([
      {
        name: "Campo ativo",
        target: "self",
        statsChanges: [{ stat: "critical", value: 2, type: "fixed" }],
        duration: 3,
        remainingTurns: 3,
        chance: 100,
        description: "campo de teste",
        kind: "status",
        refreshable: true,
      },
    ]);
    const skill = resolveEquippedSkill(
      "drakony",
      equipped({ category: "propulsion", grade: 4, rarity: "legendary" }),
      0
    );
    const result = actor().attack(attacker, target, skill);
    expect(result.finalDamage).toBeGreaterThan(0);
    expect(target.activeEffects[0].remainingTurns).toBe(2);
    expect(result.messages.join(" ")).toContain("Interrupção");
    expect(result.effectAnimations).toContainEqual({
      kind: "interrupcao",
      bearer: "defender",
    });
  });

  test("chance de pressão por grau 20/25/30/35", () => {
    expect(SKILLS.pressureChanceByGrade).toEqual({
      1: 20,
      2: 25,
      3: 30,
      4: 35,
    });
  });
});
