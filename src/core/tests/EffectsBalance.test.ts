import { Battle } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import type { PlayerProps } from "../entities/Player";
import { BattleActor } from "../services/BattleActor";
import { EffectManager } from "../services/EffectManager";
import { PassiveManager } from "../services/PassiveManager";
import {
  ELEMENTAL_EFFECTS,
  applyElementalEffect,
  elementalEffectShortText,
} from "../services/ElementalEffects";
import { peoplePassives } from "../../data/PeoplePassives";
import { Nexians } from "../../data/NexiansData";
import type { Skill } from "../types/NexianTypes";
import type { Element, People, Stats } from "../types/Types";

// Balanceamento de efeitos (Humberto, 25/12): passivas biológicas só
// com dano real no HP, efeito elemental leve com chance e garantido
// mais forte na elite, teto de redução de stat, Luz sem cegueira.

const stats: Stats = {
  hp: 200, hpMax: 200, physicalAtk: 20, elementalAtk: 20, def: 10,
  vel: 20, critical: 0, resistance: 0, accuracy: 100,
};

function makeNexian(name: string, people: People, element: Nexian["element"] = "fire") {
  return new Nexian({
    name, people, element, stats: { ...stats },
    evolutionRequirements: [2, 3, 4].map((stage) => ({
      stage, level: stage * 10, drop: "Cristal",
      newStats: { ...stats }, synergy: 100,
    })),
    skills: Array.from({ length: 5 }, (_, i) => makeSkill({ name: `S${i}`, element })),
    level: 1, exp: 0, stage: 1, synergy: 0, activeEffects: [],
  });
}

function makeSkill(partial: Partial<Skill> = {}): Skill {
  return {
    name: "Golpe", animation: "projectile", damage: 20, element: "fire",
    effect: {
      name: "Golpe", statsChanges: [], duration: 0, chance: 0,
      description: "sem efeito", target: "enemy",
    },
    turnCooldown: 0, grade: 1, category: "projection",
    ...partial,
  };
}

function actor() {
  const effects = new EffectManager();
  return { effects, battleActor: new BattleActor(effects, new PassiveManager()) };
}

beforeEach(() => jest.spyOn(Math, "random").mockReturnValue(0.99));
afterEach(() => jest.restoreAllMocks());

describe("passivas biológicas (25/12)", () => {
  test("Ímpeto: só com dano no HP, +15% na próxima habilidade, recarga 3", () => {
    const { battleActor } = actor();
    const ignis = makeNexian("Ignis", "drakony");
    const foe = makeNexian("Foe", "ferani", "forest");
    // Shield absorbs everything: no charge.
    ignis.setEffects([{
      name: "Escudo", target: "self", statsChanges: [], duration: 4,
      chance: 100, description: "", remainingTurns: 4, slot: "leftHand",
      resistance: 999, resistanceMax: 999,
    }]);
    battleActor.attack(foe, ignis, makeSkill({ element: "physical", grade: 0, category: "physical" }));
    expect(ignis.hasEffect("Ímpeto")).toBe(false);
    // Real HP damage: charge + cooldown marker.
    ignis.setEffects([]);
    battleActor.attack(foe, ignis, makeSkill({ element: "physical", grade: 0, category: "physical" }));
    const charge = ignis.activeEffects.find((e) => e.name === "Ímpeto");
    expect(charge?.nextSkillBoostPercent).toBe(15);
    expect(ignis.hasEffect("Ímpeto: recarga")).toBe(true);
    // Next skill consumes it and hits harder than the same skill plain.
    const plain = makeNexian("Plain", "drakony");
    const targetA = makeNexian("TA", "ferani", "forest");
    const targetB = makeNexian("TB", "ferani", "forest");
    const boostedHit = battleActor.attack(ignis, targetA, makeSkill({ element: "physical", grade: 0, category: "physical" }));
    const plainHit = battleActor.attack(plain, targetB, makeSkill({ element: "physical", grade: 0, category: "physical" }));
    expect(boostedHit.finalDamage).toBeGreaterThan(plainHit.finalDamage);
    expect(ignis.hasEffect("Ímpeto")).toBe(false);
  });

  test("Dreno: só contato físico com dano no HP, recarga 2", () => {
    const { battleActor } = actor();
    const varkoth = makeNexian("Varkoth", "nharuk", "darkness");
    const foe = makeNexian("Foe", "ferani", "forest");
    const projection = battleActor.attack(varkoth, foe, makeSkill({ element: "darkness", category: "projection" }));
    expect(projection.drainMana).toBe(false);
    const contact = battleActor.attack(varkoth, foe, makeSkill({ element: "darkness", category: "coating" }));
    expect(contact.drainMana).toBe(true);
    expect(varkoth.hasEffect("Dreno: recarga")).toBe(true);
    const again = battleActor.attack(varkoth, foe, makeSkill({ element: "darkness", category: "coating" }));
    expect(again.drainMana).toBe(false); // recarga
  });

  test("Veneno: -2% HP/round por 2 rounds, -15% vel, recarga 3, só com dano no HP", () => {
    const { battleActor, effects } = actor();
    const mentis = makeNexian("Mentis", "kheprid", "wind");
    const foe = makeNexian("Foe", "ferani", "forest");
    const velBefore = foe.getEffectiveStat("vel");
    battleActor.attack(mentis, foe, makeSkill({ element: "physical", grade: 0, category: "physical" }));
    const veneno = foe.activeEffects.find((e) => e.name === "Veneno");
    expect(veneno?.duration).toBe(2);
    expect(foe.getEffectiveStat("vel")).toBe(Math.round(velBefore * 0.85));
    expect(mentis.hasEffect("Veneno: recarga")).toBe(true);
    const hpBefore = foe.stats.hp;
    effects.processActiveEffects(foe);
    expect(hpBefore - foe.stats.hp).toBeCloseTo(foe.stats.hpMax * 0.02, 0);
  });

  test("Instinto: 15% desvia e devolve 30% do dano", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.01);
    const { battleActor } = actor();
    const lykara = makeNexian("Lykara", "ferani", "forest");
    const foe = makeNexian("Foe", "drakony");
    const hpBefore = lykara.stats.hp;
    const foeHpBefore = foe.stats.hp;
    const result = battleActor.attack(foe, lykara, makeSkill({ element: "physical", grade: 0, category: "physical", damage: 40 }));
    expect(result.missed).toBe(true);
    expect(lykara.stats.hp).toBe(hpBefore);
    expect(foe.stats.hp).toBeLessThan(foeHpBefore);
    expect(result.messages.join(" ")).toContain("Instinto");
  });

  test("Ilusão: 18% nega o golpe e entra em recarga de 2", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.01);
    const { battleActor } = actor();
    const sylphira = makeNexian("Sylphira", "etheren", "light");
    const foe = makeNexian("Foe", "drakony");
    const hpBefore = sylphira.stats.hp;
    const result = battleActor.attack(foe, sylphira, makeSkill({ element: "physical", grade: 0, category: "physical" }));
    expect(result.missed).toBe(true);
    expect(sylphira.stats.hp).toBe(hpBefore);
    expect(sylphira.hasEffect("Ilusão: recarga")).toBe(true);
    // On cooldown it does not roll again (0.5: no evasion either).
    jest.spyOn(Math, "random").mockReturnValue(0.5);
    const second = battleActor.attack(foe, sylphira, makeSkill({ element: "physical", grade: 0, category: "physical" }));
    expect(second.finalDamage).toBeGreaterThan(0);
  });

  test("Cura: +2%/turno se ferido, mensagem uma vez só", () => {
    const nerys = makeNexian("Nerys", "thalassai", "water");
    nerys.stats.hp = 100;
    const result = new PassiveManager().applyPeoplePassive("turnStart", nerys);
    expect(result.effectApplied).toBe(true);
    expect(nerys.stats.hp).toBeCloseTo(104);
    const full = makeNexian("Full", "thalassai", "water");
    expect(new PassiveManager().applyPeoplePassive("turnStart", full).effectApplied).toBe(false);
  });

  test("descrições das passivas citam os valores decididos", () => {
    expect(peoplePassives.drakony.description).toContain("15%");
    expect(peoplePassives.nharuk.description).toContain("contato físico");
    expect(peoplePassives.kheprid.description).toContain("-2%");
    expect(peoplePassives.ferani.description).toContain("15%");
    expect(peoplePassives.ferani.description).toContain("30%");
    expect(peoplePassives.thalassai.description).toContain("2%");
    expect(peoplePassives.etheren.description).toContain("18%");
  });
});

describe("efeitos elementais inerentes (25/12)", () => {
  const cases: [Element, string][] = [
    ["fire", "Queimadura"], ["ice", "Lentidão"], ["lightning", "Eletrocutado"],
    ["darkness", "Dreno de Sinergia"], ["water", "Purificação"],
    ["light", "Luz Veloz"], ["wind", "Vento nos Olhos"],
    ["earth", "Pele de Terra"], ["forest", "Seiva Viva"],
  ];

  test("os 9 elementos têm efeito nomeado e descrito", () => {
    for (const [element, name] of cases) {
      const info = ELEMENTAL_EFFECTS[element as keyof typeof ELEMENTAL_EFFECTS];
      expect(info.name).toBe(name);
      expect(info.description.length).toBeGreaterThan(20);
    }
  });

  test("leve não proca sem sorteio; elite é garantido e mais forte", () => {
    const effects = new EffectManager();
    const attacker = makeNexian("A", "drakony");
    const defender = makeNexian("D", "ferani", "forest");
    // random 0.99: light proc fails
    const light = applyElementalEffect(effects, attacker, defender, makeSkill({ element: "fire", grade: 1 }), 10);
    expect(light.procced).toBe(false);
    const elite = applyElementalEffect(effects, attacker, defender, makeSkill({ element: "fire", grade: 4 }), 10);
    expect(elite.procced).toBe(true);
    const burn = defender.activeEffects.find((e) => e.name === "Queimadura");
    expect(burn?.duration).toBe(3);
    expect(burn?.statsChanges[0].value).toBe(-2.5);
  });

  test("efeito no inimigo exige dano no HP; buff próprio não", () => {
    const effects = new EffectManager();
    const attacker = makeNexian("A", "etheren", "light");
    const defender = makeNexian("D", "ferani", "forest");
    const enemyBlocked = applyElementalEffect(effects, attacker, defender, makeSkill({ element: "ice", grade: 4 }), 0);
    expect(enemyBlocked.procced).toBe(false);
    const selfBuff = applyElementalEffect(effects, attacker, defender, makeSkill({ element: "light", grade: 4 }), 0);
    expect(selfBuff.procced).toBe(true);
    expect(attacker.getEffectiveStat("vel")).toBeGreaterThan(stats.vel);
    // Refresh, never stack with itself.
    applyElementalEffect(effects, attacker, defender, makeSkill({ element: "light", grade: 4 }), 0);
    expect(attacker.activeEffects.filter((e) => e.name === "Luz Veloz")).toHaveLength(1);
  });

  test("eletrocutado: não ataca, mas materializa card e pode curar", () => {
    const effects = new EffectManager();
    const attacker = makeNexian("A", "drakony", "lightning");
    const defender = makeNexian("D", "ferani", "forest");
    applyElementalEffect(effects, attacker, defender, makeSkill({ element: "lightning", grade: 4 }), 10);
    expect(defender.activeEffects.find((e) => e.name === "Eletrocutado")?.blocksAttack).toBe(true);
  });

  test("purificação remove negativo, elite remove todos; equipamento fica", () => {
    const effects = new EffectManager();
    const nerys = makeNexian("Nerys", "thalassai", "water");
    const foe = makeNexian("Foe", "kheprid", "wind");
    nerys.setEffects([
      { name: "Veneno", target: "enemy", kind: "status", negative: true, hpPerTurn: true,
        statsChanges: [{ stat: "hp", value: -2, type: "percentage" }],
        duration: 2, chance: 100, description: "", remainingTurns: 2 },
      { name: "Eletrocutado", target: "enemy", kind: "status", negative: true, blocksAttack: true,
        statsChanges: [], duration: 2, chance: 100, description: "", remainingTurns: 2 },
      { name: "Peitoral", target: "self", slot: "chest",
        statsChanges: [{ stat: "def", value: 10, type: "percentage" }],
        duration: 4, chance: 100, description: "", remainingTurns: 4 },
    ]);
    const light = applyElementalEffect(effects, nerys, foe, makeSkill({ element: "water", grade: 4 }), 0);
    expect(light.procced).toBe(true);
    expect(nerys.hasEffect("Veneno")).toBe(false);
    expect(nerys.hasEffect("Eletrocutado")).toBe(false);
    expect(nerys.activeEffects.some((e) => e.slot === "chest")).toBe(true);
  });

  test("trevas rouba sinergia: 4 leve, 8 elite", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.01);
    const effects = new EffectManager();
    const varkoth = makeNexian("Varkoth", "nharuk", "darkness");
    const foe = makeNexian("Foe", "ferani", "forest");
    expect(applyElementalEffect(effects, varkoth, foe, makeSkill({ element: "darkness", grade: 1 }), 10).synergySteal).toBe(4);
    expect(applyElementalEffect(effects, varkoth, foe, makeSkill({ element: "darkness", grade: 4 }), 10).synergySteal).toBe(8);
  });

  test("Luz não cega mais: elite da Sylphira acelera, sem blind no jogo", () => {
    const sylphira = Nexians.find((n) => n.name === "Sylphira")!;
    const elite = sylphira.skills[4];
    expect(elite.effect.name).not.toBe("blind");
    // Habilidades (25/12): sem efeito próprio de chance; a Luz
    // acelera pelo efeito elemental, descrito no elemento.
    expect(elite.effect.statsChanges).toEqual([]);
    expect(ELEMENTAL_EFFECTS.light.description).toContain("não cega");
    expect(ELEMENTAL_EFFECTS.light.description).toContain("acelera");
    for (const nexian of Nexians) {
      for (const skill of nexian.skills) {
        expect(skill.effect.name).not.toBe("blind");
        expect(skill.effect.description.toLowerCase()).not.toContain("cegar");
      }
    }
  });
});

describe("correções e teto (25/12)", () => {
  test("skill sem efeito não anuncia falha ao aplicar", () => {
    const { battleActor } = actor();
    const a = makeNexian("A", "drakony");
    const d = makeNexian("D", "ferani", "forest");
    const result = battleActor.attack(a, d, makeSkill({ element: "physical", grade: 0, category: "physical" }));
    expect(result.messages.join(" ")).not.toContain("Falha ao aplicar");
    const heal = battleActor.attack(a, d, makeSkill({ element: "forest", grade: 2, category: "support", damage: 0, healPercent: 15 }));
    expect(heal.messages.join(" ")).not.toContain("Falha ao aplicar");
  });

  test("teto de redução: velocidade nunca abaixo de 50% do build", () => {
    const nexian = makeNexian("A", "ferani", "forest");
    nexian.setEffects([
      { name: "Veneno", target: "enemy", kind: "status", negative: true,
        statsChanges: [{ stat: "vel", value: -15, type: "percentage" }],
        duration: 2, chance: 100, description: "", remainingTurns: 2 },
      { name: "Lentidão", target: "enemy", kind: "status", negative: true,
        statsChanges: [{ stat: "vel", value: -20, type: "percentage" }],
        duration: 2, chance: 100, description: "", remainingTurns: 2 },
      { name: "Peso", target: "self", slot: "chest",
        statsChanges: [{ stat: "vel", value: -32, type: "percentage" }],
        duration: 4, chance: 100, description: "", remainingTurns: 4 },
    ]);
    expect(nexian.getEffectiveStat("vel")).toBe(Math.ceil(stats.vel / 2));
  });

  test("eletrocutado em batalha: ataque recusado, card permitido", () => {
    function props(name: string, people: People, vel: number): PlayerProps {
      const nexian = makeNexian(name, people);
      nexian.stats.vel = vel;
      return {
        id: name, name, mana: 0, nexianSquad: [nexian],
        nexiansAcquired: [nexian], cardsAcquired: [], deckBattle: [], bag: [],
      } as PlayerProps;
    }
    const battle = new Battle(props("A", "drakony", 30), props("B", "ferani", 10));
    const defender = battle.getBattleState().player2.activeNexian;
    defender.setEffects([{
      name: "Eletrocutado", target: "enemy", kind: "status", negative: true,
      blocksAttack: true, statsChanges: [], duration: 2, chance: 100,
      description: "", remainingTurns: 2,
    }]);
    battle.executePassAction("player1");
    const result = battle.executeSkillAction(
      "player2",
      battle.getAvailableSkills("player2")[0]
    );
    expect(result.success).toBe(false);
    expect(result.messages.join(" ")).toContain("eletrocutado");
  });
});

describe("teto de crítico (25/12)", () => {
  test("corrompido forjado empilhado cai no teto suave de crítico (28/12)", () => {
    const nexian = makeNexian("Harold", "etheren", "light");
    nexian.stats.critical = 16;
    nexian.setHumanStatBonus({ accuracy: 0, resistance: 0, critical: 10 });
    nexian.setEffects([
      { name: "[Card] Vínculo Maligno", cardName: "Vínculo Maligno", slot: "arms",
        target: "self", duration: 4, chance: 100, description: "",
        remainingTurns: 4,
        statsChanges: [{ stat: "critical", value: 48, type: "percentage" }] },
      { name: "[Card] Lança Etérea", cardName: "Lança Etérea", slot: "rightHand",
        target: "self", duration: 4, chance: 100, description: "",
        remainingTurns: 4,
        statsChanges: [{ stat: "critical", value: 22, type: "percentage" }] },
    ]);
    // 16 base + 10 humano + 48 + 22 = 96 bruto; teto suave -> 31,25.
    expect(nexian.getRawStat("critical")).toBe(96);
    expect(nexian.getEffectiveStat("critical")).toBe(31.25);
  });
});

describe("texto curto da habilidade (25/12)", () => {
  test("só nome do efeito e chance real, raridade incluída", () => {
    expect(elementalEffectShortText("lightning")).toBe(
      "20% de chance de eletrocutar"
    );
    expect(elementalEffectShortText("lightning", 10)).toBe(
      "30% de chance de eletrocutar"
    );
    expect(elementalEffectShortText("fire", 20)).toBe(
      "45% de chance de queimar"
    );
    expect(elementalEffectShortText("fire", 0, true)).toBe(
      "Queimadura garantido e mais forte"
    );
    expect(elementalEffectShortText("physical")).toBeNull();
  });
});
