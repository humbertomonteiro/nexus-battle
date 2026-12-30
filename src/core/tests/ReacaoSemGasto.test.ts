import { Battle } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import type { PlayerProps } from "../entities/Player";
import { migrateCard } from "../services/SaveMigration";
import { ALL_CARDS, cardByName } from "../../data/NexianCards";
import type { Skill } from "../types/NexianTypes";
import type { People, Stats } from "../types/Types";

// Solicitações úteis de reação (Humberto, 30/12): crítico e
// desvio natural (cálculo/Instinto/Ilusão) são verificados ANTES
// de pedir reação. Se o golpe já desviaria, nenhuma reação é
// solicitada; peitoral só em crítico que acertaria; perneira,
// manopla e escudo só em golpe que acertaria. Escudo equipado
// usa o pool; reação é só de escudo não equipado, com mana
// sobrando, sem comer o próximo turno -- ativa com espaço ou
// arma para descartar, inativa com escudo nos dois slots.
// Perneira nunca tem debuff de velocidade.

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

/**
 * Defensor mais rápido equipa no round `equipRound` (mana = round)
 * e ataca; depois é o atacante quem declara. `equipNames` é o que
 * ele materializa; o resto do deck fica na mão (escudo reativo).
 */
function battleWithDefenderSetup(
  defenderDeck: string[],
  equipNames: string[] = defenderDeck,
  defenderPeople: People = "kheprid",
  attackerCritical = 0,
  equipRound = 2
) {
  const p1 = makeNexian("Atacante", "drakony", 10, attackerCritical);
  const p2 = makeNexian("Defensor", defenderPeople, 19);
  const battle = new Battle(
    makeProps("P1", p1, []),
    makeProps("P2", p2, defenderDeck)
  );
  while (battle.getBattleState().round < equipRound) {
    battle.executePassAction("player2");
    battle.executePassAction("player1");
  }
  for (const name of equipNames) {
    battle.executeCardAction("player2", cardByName(name)!);
  }
  battle.executeSkillAction("player2", p2.skills[0]);
  return { battle, p1, p2 };
}

function defenderEffects(battle: Battle) {
  return battle.getBattleState().player2.activeNexian.activeEffects;
}

describe("só solicitações úteis de reação (30/12)", () => {
  afterEach(() => jest.restoreAllMocks());

  test("crítico que já desviaria pelo cálculo não solicita peitoral", () => {
    const { battle, p1 } = battleWithDefenderSetup(
      ["Peitoral Leve"], ["Peitoral Leve"], "kheprid", 100
    );
    const synergyBefore = battle.getBattleState().battleSynergy.player2;
    // Crítico sim; evasão natural também (vel 19).
    jest
      .spyOn(Math, "random")
      .mockReturnValueOnce(0.01)
      .mockReturnValue(0.01);
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    expect(declared.pendingReaction).toBeUndefined();
    expect(battle.getPendingReaction()).toBeNull();
    expect(declared.missed).toBe(true);
    expect(declared.messages.join(" ")).not.toContain("pode quebrar");
    expect(defenderEffects(battle).some((e) => e.cardName === "Peitoral Leve")).toBe(true);
    expect(battle.getBattleState().battleSynergy.player2).toBe(synergyBefore);
  });

  test("desvio natural não solicita perneira nem gasta duração/sinergia", () => {
    const { battle, p1 } = battleWithDefenderSetup(["Botas de Impulso"]);
    const effectBefore = defenderEffects(battle).find(
      (e) => e.cardName === "Botas de Impulso"
    )!;
    const turnsBefore = effectBefore.remainingTurns;
    const synergyBefore = battle.getBattleState().battleSynergy.player2;
    // Crítico não; evasão natural sim.
    jest
      .spyOn(Math, "random")
      .mockReturnValueOnce(0.99)
      .mockReturnValue(0.01);
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    expect(declared.pendingReaction).toBeUndefined();
    expect(declared.missed).toBe(true);
    const effectAfter = defenderEffects(battle).find(
      (e) => e.cardName === "Botas de Impulso"
    )!;
    // -1 é o tick da virada de round; reação nem foi solicitada.
    expect(effectAfter.remainingTurns).toBe(Number(turnsBefore) - 1);
    expect(battle.getBattleState().battleSynergy.player2).toBe(synergyBefore);
  });

  test("Instinto desvia e devolve sem solicitar perneira", () => {
    const { battle, p1 } = battleWithDefenderSetup(
      ["Botas de Impulso"], ["Botas de Impulso"], "ferani"
    );
    const synergyBefore = battle.getBattleState().battleSynergy.player2;
    const attackerHp = battle.getBattleState().player1.activeNexian.stats.hp;
    // Crítico não; Instinto sim (15%).
    jest
      .spyOn(Math, "random")
      .mockReturnValueOnce(0.99)
      .mockReturnValue(0.01);
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    expect(declared.pendingReaction).toBeUndefined();
    expect(declared.missed).toBe(true);
    expect(declared.messages.join(" ")).toContain("Instinto");
    expect(battle.getBattleState().battleSynergy.player2).toBe(synergyBefore);
    expect(battle.getBattleState().player1.activeNexian.stats.hp).toBeLessThan(attackerHp);
  });

  test("Ilusão desvia sem solicitar peitoral do crítico", () => {
    const { battle, p1 } = battleWithDefenderSetup(
      ["Peitoral Leve"], ["Peitoral Leve"], "etheren", 100
    );
    // Crítico sim; Ilusão sim (18%).
    jest
      .spyOn(Math, "random")
      .mockReturnValueOnce(0.01)
      .mockReturnValue(0.01);
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    expect(declared.pendingReaction).toBeUndefined();
    expect(declared.missed).toBe(true);
    expect(declared.messages.join(" ")).toContain("Ilusão");
    expect(defenderEffects(battle).some((e) => e.cardName === "Peitoral Leve")).toBe(true);
  });

  test("desvio natural não solicita manopla nem escudo", () => {
    const { battle, p1 } = battleWithDefenderSetup(
      ["Manoplas de Ferro", "Escudo de Ferro"],
      ["Manoplas de Ferro"]
    );
    jest
      .spyOn(Math, "random")
      .mockReturnValueOnce(0.99)
      .mockReturnValue(0.01);
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    expect(declared.pendingReaction).toBeUndefined();
    expect(declared.missed).toBe(true);
    expect(
      battle.getAvailableCards("player2").some((c) => c.name === "Escudo de Ferro")
    ).toBe(true);
  });

  test("golpe que acerta solicita perneira/manopla/escudo; peitoral só com crítico", () => {
    const { battle, p1 } = battleWithDefenderSetup(
      ["Botas de Impulso", "Manoplas de Ferro", "Peitoral Leve", "Escudo de Ferro"],
      ["Botas de Impulso", "Manoplas de Ferro", "Peitoral Leve"],
      "kheprid",
      0,
      5
    );
    // Nada desvia e não é crítico: peitoral fora, o resto dentro.
    jest.spyOn(Math, "random").mockReturnValue(0.99);
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    expect(declared.pendingReaction).toBe(true);
    const pending = battle.getPendingReaction()!;
    expect(pending.criticalIncoming).toBe(false);
    expect(pending.armorReactions.map((r) => r.kind).sort()).toEqual([
      "counter",
      "dodge",
    ]);
    expect(pending.reactiveCards.map((c) => c.name)).toEqual(["Escudo de Ferro"]);
  });

  test("crítico que acerta solicita peitoral", () => {
    const { battle, p1 } = battleWithDefenderSetup(
      ["Peitoral Leve"], ["Peitoral Leve"], "kheprid", 100
    );
    // Crítico sim; evasão natural não.
    jest
      .spyOn(Math, "random")
      .mockReturnValueOnce(0.01)
      .mockReturnValue(0.99);
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    expect(declared.pendingReaction).toBe(true);
    const pending = battle.getPendingReaction()!;
    expect(pending.criticalIncoming).toBe(true);
    expect(pending.armorReactions.map((r) => r.kind)).toEqual(["breakCritical"]);
  });

  test("sem desvio natural, reação solicitada gasta normal", () => {
    const { battle, p1 } = battleWithDefenderSetup(["Botas de Impulso"]);
    const synergyBefore = battle.getBattleState().battleSynergy.player2;
    jest.spyOn(Math, "random").mockReturnValue(0.99);
    battle.executeSkillAction("player1", p1.skills[0]);
    const resolved = battle.resolveReaction("player2", {
      type: "armor", cardName: "Botas de Impulso",
    });
    expect(resolved.missed).toBeFalsy();
    expect(battle.getBattleState().battleSynergy.player2).toBeLessThan(
      synergyBefore + 5
    );
  });
});

describe("escudo: pool equipado, reação só não equipado (30/12)", () => {
  afterEach(() => jest.restoreAllMocks());

  test("materializar no próprio turno absorve o golpe seguinte sem janela", () => {
    const { battle, p1 } = battleWithDefenderSetup(["Escudo de Ferro"]);
    const hpBefore = battle.getBattleState().player2.activeNexian.stats.hp;
    jest.spyOn(Math, "random").mockReturnValue(0.99);
    const hit = battle.executeSkillAction("player1", p1.skills[0]);
    expect(hit.pendingReaction).toBeUndefined();
    expect(hit.defenseAbsorbed).toBe(25);
    expect(battle.getBattleState().player2.activeNexian.stats.hp).toBeLessThan(hpBefore);
    expect(battle.getBattleState().player2.activeNexian.stats.hp).toBeGreaterThan(hpBefore - 20);
  });

  test("mão livre: escudo reativo entra com mana sobrando", () => {
    const { battle, p1 } = battleWithDefenderSetup(
      ["Espada Curta", "Égide do Castelo"],
      ["Espada Curta"],
      "kheprid",
      0,
      6
    );
    jest.spyOn(Math, "random").mockReturnValue(0.99);
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    expect(declared.pendingReaction).toBe(true);
    expect(battle.shieldReactionActive("player2")).toBe(true);
    const resolved = battle.resolveReaction("player2", {
      type: "reactive",
      card: cardByName("Égide do Castelo")!,
      slot: "leftHand",
    });
    expect(resolved.success).toBe(true);
    expect(resolved.defenseAbsorbed).toBeGreaterThan(0);
    const hands = defenderEffects(battle).filter(
      (e) => e.slot === "leftHand" || e.slot === "rightHand"
    );
    expect(hands.map((e) => e.cardName).sort()).toEqual([
      "Espada Curta",
      "Égide do Castelo",
    ]);
  });

  test("duas armas: reação descarta a arma do slot escolhido", () => {
    const { battle, p1 } = battleWithDefenderSetup(
      ["Espada Curta", "Garra Dilaceradora", "Égide do Castelo"],
      ["Espada Curta", "Garra Dilaceradora"],
      "kheprid",
      0,
      7
    );
    jest.spyOn(Math, "random").mockReturnValue(0.99);
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    expect(declared.pendingReaction).toBe(true);
    expect(battle.shieldReactionActive("player2")).toBe(true);
    const resolved = battle.resolveReaction("player2", {
      type: "reactive",
      card: cardByName("Égide do Castelo")!,
      slot: "rightHand",
    });
    expect(resolved.success).toBe(true);
    expect(resolved.messages.join(" ")).toContain("descartado");
    const bySlot = Object.fromEntries(
      defenderEffects(battle)
        .filter((e) => e.slot === "leftHand" || e.slot === "rightHand")
        .map((e) => [e.slot, e.cardName])
    );
    // Espada Curta e Garra são rightHand: a segunda foi para a
    // esquerda; reagir na direita descarta a Espada Curta.
    expect(bySlot.rightHand).toBe("Égide do Castelo");
    expect(bySlot.leftHand).toBe("Garra Dilaceradora");
  });

  test("arma de duas mãos: reação descarta a arma", () => {
    const { battle, p1 } = battleWithDefenderSetup(
      ["Lâminas Gêmeas", "Égide do Castelo"],
      ["Lâminas Gêmeas"],
      "kheprid",
      0,
      8
    );
    jest.spyOn(Math, "random").mockReturnValue(0.99);
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    expect(declared.pendingReaction).toBe(true);
    const resolved = battle.resolveReaction("player2", {
      type: "reactive",
      card: cardByName("Égide do Castelo")!,
      slot: "leftHand",
    });
    expect(resolved.success).toBe(true);
    expect(
      defenderEffects(battle).some((e) => e.cardName === "Lâminas Gêmeas")
    ).toBe(false);
    expect(
      defenderEffects(battle).some((e) => e.cardName === "Égide do Castelo")
    ).toBe(true);
  });

  test("escudo + arma: reação entra na arma e vira dois escudos", () => {
    const { battle, p1 } = battleWithDefenderSetup(
      ["Égide do Castelo", "Espada Curta", "Escudo Leve"],
      ["Égide do Castelo", "Espada Curta"],
      "kheprid",
      0,
      7
    );
    jest.spyOn(Math, "random").mockReturnValue(0.99);
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    expect(declared.pendingReaction).toBe(true);
    expect(battle.shieldReactionActive("player2")).toBe(true);
    const resolved = battle.resolveReaction("player2", {
      type: "reactive",
      card: cardByName("Escudo Leve")!,
      slot: "rightHand",
    });
    expect(resolved.success).toBe(true);
    const shields = defenderEffects(battle).filter(
      (e) => e.cardType === "shield"
    );
    expect(shields.map((e) => e.cardName).sort()).toEqual([
      "Escudo Leve",
      "Égide do Castelo",
    ]);
    expect(
      defenderEffects(battle).some((e) => e.cardName === "Espada Curta")
    ).toBe(false);
    // Agora com dois escudos, a reação de escudo fica inativa.
    expect(battle.shieldReactionActive("player2")).toBe(false);
  });

  test("dois escudos equipados: reação inativa e não solicitada", () => {
    const { battle, p1 } = battleWithDefenderSetup(
      ["Escudo de Ferro", "Escudo Leve", "Escudo de Basalto"],
      ["Escudo de Ferro", "Escudo Leve"],
      "kheprid",
      0,
      4
    );
    expect(battle.shieldReactionActive("player2")).toBe(false);
    const direct = battle.executeReactiveCardAction(
      "player2",
      cardByName("Escudo de Basalto")!
    );
    expect(direct.success).toBe(false);
    expect(direct.messages.join(" ")).toContain("inativa");
    jest.spyOn(Math, "random").mockReturnValue(0.99);
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    // Sem outra reação útil, nem janela abre: o pool equipado absorve.
    expect(declared.pendingReaction).toBeUndefined();
    expect(declared.defenseAbsorbed).toBeGreaterThan(0);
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
