import { Battle } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import type { PlayerProps } from "../entities/Player";
import { migrateCard } from "../services/SaveMigration";
import { ALL_CARDS, cardByName } from "../../data/NexianCards";
import type { Skill } from "../types/NexianTypes";
import type { People, Stats } from "../types/Types";

// Reação sem gasto inútil (Humberto, 30/12): se o golpe já
// desviaria por cálculo de velocidade/precisão, Instinto ou
// Ilusão, a reação de armadura não gasta duração, sinergia, a
// peça nem o slot. Perneira nunca tem debuff de velocidade.
// Escudo equipado usa o pool sem reação (comportamento atual,
// mantido por decisão do Humberto).

const stats: Stats = {
  hp: 300, hpMax: 300, physicalAtk: 20, elementalAtk: 20, def: 10,
  vel: 20, critical: 0, resistance: 0, accuracy: 100,
};

function makeSkill(): Skill {
  return {
    name: "Golpe", animation: "projectile", damage: 20, element: "physical",
    effect: {
      name: "Golpe", statsChanges: [], duration: 0, chance: 0,
      description: "sem efeito", target: "enemy",
    },
    turnCooldown: 0, grade: 0, category: "physical",
  };
}

function makeNexian(name: string, people: People, vel: number, critical = 0) {
  return new Nexian({
    name, people, element: "fire",
    stats: { ...stats, vel, critical },
    evolutionRequirements: [2, 3, 4].map((stage) => ({
      stage, level: stage * 10, drop: "Cristal",
      newStats: { ...stats }, synergy: 100,
    })),
    skills: Array.from({ length: 5 }, () => makeSkill()),
    level: 1, exp: 0, stage: 1, synergy: 0, activeEffects: [],
  });
}

function makeProps(name: string, nexian: Nexian, deckNames: string[]): PlayerProps {
  return {
    id: name, name, mana: 0,
    nexianSquad: [nexian], nexiansAcquired: [nexian],
    cardsAcquired: [], bag: [],
    deckBattle: deckNames.map((n) => cardByName(n)!),
  } as PlayerProps;
}

function battleWithDefenderGear(
  defenderDeck: string[],
  defenderPeople: People = "kheprid",
  attackerCritical = 0
) {
  const p1 = makeNexian("Atacante", "drakony", 10, attackerCritical);
  const p2 = makeNexian("Defensor", defenderPeople, 19);
  const battle = new Battle(
    makeProps("P1", p1, []),
    makeProps("P2", p2, defenderDeck)
  );
  battle.executePassAction("player2");
  battle.executePassAction("player1");
  for (const name of defenderDeck) {
    battle.executeCardAction("player2", cardByName(name)!);
  }
  battle.executeSkillAction("player2", p2.skills[0]);
  return { battle, p1, p2 };
}

describe("reação não gasta se já desviaria (30/12)", () => {
  afterEach(() => jest.restoreAllMocks());

  test("peitoral não quebra se o crítico já desviaria pelo cálculo", () => {
    const { battle, p1 } = battleWithDefenderGear(["Peitoral Leve"], "kheprid", 100);
    // Crítico pré-rolado acerta; evasão natural também (vel 19).
    jest.spyOn(Math, "random").mockReturnValue(0.01);
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    expect(declared.pendingReaction).toBe(true);
    expect(battle.getPendingReaction()!.criticalIncoming).toBe(true);
    const resolved = battle.resolveReaction("player2", {
      type: "armor", cardName: "Peitoral Leve",
    });
    expect(resolved.missed).toBe(true);
    expect(resolved.messages.join(" ")).toContain("não gastou nada");
    expect(
      battle.getBattleState().player2.activeNexian.activeEffects.some(
        (e) => e.cardName === "Peitoral Leve"
      )
    ).toBe(true);
  });

  test("perneira que falha não gasta duração nem sinergia se já desviaria", () => {
    const { battle, p1 } = battleWithDefenderGear(["Botas de Impulso"]);
    const effectBefore = battle
      .getBattleState()
      .player2.activeNexian.activeEffects.find(
        (e) => e.cardName === "Botas de Impulso"
      )!;
    const turnsBefore = effectBefore.remainingTurns;
    const synergyBefore = battle.getBattleState().battleSynergy.player2;
    // Crítico não; evasão natural sim; perneira falha no próprio dado.
    jest
      .spyOn(Math, "random")
      .mockReturnValueOnce(0.99)
      .mockReturnValueOnce(0.01)
      .mockReturnValue(0.99);
    battle.executeSkillAction("player1", p1.skills[0]);
    const resolved = battle.resolveReaction("player2", {
      type: "armor", cardName: "Botas de Impulso",
    });
    expect(resolved.missed).toBe(true);
    expect(resolved.messages.join(" ")).toContain("não gastou nada");
    const effectAfter = battle
      .getBattleState()
      .player2.activeNexian.activeEffects.find(
        (e) => e.cardName === "Botas de Impulso"
      )!;
    // -1 é o tick da virada de round; a reação em si não gastou.
    expect(effectAfter.remainingTurns).toBe(Number(turnsBefore) - 1);
    expect(battle.getBattleState().battleSynergy.player2).toBe(synergyBefore);
  });

  test("Instinto desvia e devolve; perneira não gasta", () => {
    const { battle, p1 } = battleWithDefenderGear(["Botas de Impulso"], "ferani");
    const synergyBefore = battle.getBattleState().battleSynergy.player2;
    const attackerHp = battle.getBattleState().player1.activeNexian.stats.hp;
    // Crítico não; Instinto sim (15%); perneira também desviaria.
    jest
      .spyOn(Math, "random")
      .mockReturnValueOnce(0.99)
      .mockReturnValueOnce(0.01)
      .mockReturnValue(0.01);
    battle.executeSkillAction("player1", p1.skills[0]);
    const resolved = battle.resolveReaction("player2", {
      type: "armor", cardName: "Botas de Impulso",
    });
    expect(resolved.missed).toBe(true);
    expect(resolved.messages.join(" ")).toContain("Instinto");
    expect(resolved.messages.join(" ")).toContain("não gastou nada");
    expect(battle.getBattleState().battleSynergy.player2).toBe(synergyBefore);
    expect(
      battle.getBattleState().player1.activeNexian.stats.hp
    ).toBeLessThan(attackerHp);
  });

  test("Ilusão desvia; peitoral do crítico não quebra", () => {
    const { battle, p1 } = battleWithDefenderGear(["Peitoral Leve"], "etheren", 100);
    // Crítico sim; Ilusão sim (18%).
    jest
      .spyOn(Math, "random")
      .mockReturnValueOnce(0.01)
      .mockReturnValueOnce(0.01)
      .mockReturnValue(0.99);
    battle.executeSkillAction("player1", p1.skills[0]);
    const resolved = battle.resolveReaction("player2", {
      type: "armor", cardName: "Peitoral Leve",
    });
    expect(resolved.missed).toBe(true);
    expect(resolved.messages.join(" ")).toContain("Ilusão");
    expect(
      battle.getBattleState().player2.activeNexian.activeEffects.some(
        (e) => e.cardName === "Peitoral Leve"
      )
    ).toBe(true);
  });

  test("sem desvio natural, reação gasta normal", () => {
    const { battle, p1 } = battleWithDefenderGear(["Botas de Impulso"]);
    const synergyBefore = battle.getBattleState().battleSynergy.player2;
    // Nada desvia: crítico não, evasão não, perneira falha.
    jest.spyOn(Math, "random").mockReturnValue(0.99);
    battle.executeSkillAction("player1", p1.skills[0]);
    const resolved = battle.resolveReaction("player2", {
      type: "armor", cardName: "Botas de Impulso",
    });
    expect(resolved.missed).toBeFalsy();
    expect(resolved.messages.join(" ")).not.toContain("não gastou nada");
    expect(battle.getBattleState().battleSynergy.player2).toBeLessThan(
      synergyBefore + 5
    );
  });
});

describe("perneira sem debuff de velocidade (30/12)", () => {
  test("nenhuma perneira do catálogo tira velocidade", () => {
    for (const card of ALL_CARDS.filter((c) => c.armorSubclass === "greaves")) {
      expect(
        card.statsChanges.some((c) => c.stat === "vel" && c.value < 0)
      ).toBe(false);
    }
  });

  test("perneira criada antiga com debuff migra sem ele", () => {
    const oldBase = {
      name: "Perneira Antiga",
      cardType: "armor",
      armorSubclass: "greaves",
      manaCost: 1,
      rarity: "common",
      durationTurns: 4,
      statsChanges: [
        { stat: "resistance", value: 3, type: "fixed" },
        { stat: "vel", value: -2, type: "fixed" },
      ],
      type: "equipment",
      description: "",
      slot: "legs",
      art: "equipment/greaves",
      created: { path: "armorDefense", armorSubclass: "greaves" },
    };
    const migrated = migrateCard({
      ...oldBase,
      baseCard: JSON.parse(JSON.stringify(oldBase)),
    })!;
    expect(migrated.name).toBe("Perneira Antiga");
    expect(
      migrated.statsChanges.some((c) => c.stat === "vel" && c.value < 0)
    ).toBe(false);
  });
});

describe("escudo equipado usa pool sem reação (atual, mantido)", () => {
  afterEach(() => jest.restoreAllMocks());

  test("materializar no próprio turno absorve o golpe seguinte", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.99);
    const { battle, p1 } = battleWithDefenderGear(["Escudo de Ferro"]);
    const hpBefore = battle.getBattleState().player2.activeNexian.stats.hp;
    // Sem janela: escudo já equipado, nenhuma reação escolhida.
    const hit = battle.executeSkillAction("player1", p1.skills[0]);
    expect(hit.pendingReaction).toBeUndefined();
    expect(hit.defenseAbsorbed).toBe(25);
    // Pool de 25 absorve antes do HP; o resto do golpe entra.
    expect(battle.getBattleState().player2.activeNexian.stats.hp).toBeLessThan(hpBefore);
    expect(battle.getBattleState().player2.activeNexian.stats.hp).toBeGreaterThan(hpBefore - 20);
  });
});
