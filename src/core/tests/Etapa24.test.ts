import { Battle } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import { type PlayerProps } from "../entities/Player";
import { BattleAI } from "../services/BattleAI";
import type { NexianCard } from "../types/CardsTypes";
import type { NexianProps, Skill } from "../types/NexianTypes";
import type { People, Stats } from "../types/Types";
import { Nexians } from "../../data/NexiansData";
import { cardByName } from "../../data/NexianCards";

// Etapa 2.4: ordem por velocidade efetiva com desempates, ação extra
// no dobro (teto 1, segunda passagem, sinergia metade), sinergia
// virando poder (+1% atk/def a cada 10), cura elemental da dupla e
// Carta gera sinergia, nunca consome (design v3, seções 4, 6 e 7).

const baseStats: Stats = {
  hp: 150,
  hpMax: 150,
  physicalAtk: 20, elementalAtk: 20,
  def: 10,
  vel: 15,
  agility: 0,
  critical: 0,
  resistanceElemental: 0,
  accuracy: 100,
};

function makeSkill(damage = 10, healPercent?: number): Skill {
  return {
    name: healPercent ? "Cura de Teste" : "Golpe de Teste",
    animation: healPercent ? "support" : "projectile",
    damage,
    element: "fire",
    healPercent,
    effect: {
      name: "SemEfeito",
      statsChanges: [],
      duration: 1,
      chance: 100,
      description: "teste",
      target: "enemy",
    },
    turnCooldown: healPercent ? 3 : 0,
    grade: healPercent ? 2 : 1,
    category: healPercent ? "support" : "projection",
  };
}

interface Options {
  people?: People;
  agility?: number;
  deck?: NexianCard[];
  heal?: boolean;
}

function makePlayerProps(
  name: string,
  vel: number,
  options: Options = {}
): PlayerProps {
  const stats = { ...baseStats, vel, agility: options.agility ?? 0 };
  const skills = Array.from({ length: 5 }, (_, i) =>
    options.heal && i === 2 ? makeSkill(0, 15) : makeSkill()
  );
  const props: NexianProps = {
    name: `${name}Nex`,
    people: options.people ?? "drakony",
    element: "fire",
    stats,
    evolutionRequirements: [2, 3, 4].map((stage) => ({
      stage,
      level: stage * 10,
      drop: "Cristal",
      newStats: stats,
      synergy: 100,
    })),
    skills,
    level: 1,
    exp: 0,
    stage: 1,
    synergy: 0,
    activeEffects: [],
  };
  return {
    id: name,
    name,
    mana: 0,
    bag: [],
    cardsAcquired: options.deck ?? [],
    nexiansAcquired: [],
    deckBattle: options.deck ?? [],
    nexianSquad: [new Nexian(props)],
    battleWins: 0,
    humanLevel: 0,
  };
}

function passCurrent(battle: Battle): void {
  battle.executePassAction(battle.getBattleState().currentTurn);
}

describe("ordem de turno por velocidade (seção 4)", () => {
  test("mais rápido primeiro; fila visível no estado", () => {
    const battle = new Battle(makePlayerProps("A", 12), makePlayerProps("B", 18));
    const state = battle.getBattleState();
    expect(state.currentTurn).toBe("player2");
    expect(state.turnQueue.map((e) => e.side)).toEqual(["player2", "player1"]);
    expect(state.turnQueue[0].current).toBe(true);
  });

  test("empate de vel: agilidade, depois sinergia", () => {
    const agility = new Battle(
      makePlayerProps("A", 15, { agility: 5 }),
      makePlayerProps("B", 15, { agility: 9 })
    );
    expect(agility.getBattleState().currentTurn).toBe("player2");

    // Sinergia desempata no round seguinte: A equipa (+11) e passa na frente.
    const peitoral = cardByName("Peitoral Leve")!;
    const battle = new Battle(
      makePlayerProps("A", 15, { deck: [peitoral] }),
      makePlayerProps("B", 15)
    );
    // Round 1: empate total pode ir para qualquer lado (sorteio);
    // joga o round inteiro equipando quando for a vez de A.
    for (let i = 0; i < 2; i++) {
      if (battle.getBattleState().currentTurn === "player1") {
        battle.executeCardAction("player1", peitoral);
      }
      passCurrent(battle);
    }
    const state = battle.getBattleState();
    expect(state.round).toBe(2);
    expect(state.battleSynergy.player1).toBe(11);
    expect(state.currentTurn).toBe("player1");
  });

  test("ordem recalculada a cada round com buff de velocidade", () => {
    const battle = new Battle(makePlayerProps("A", 14), makePlayerProps("B", 16));
    expect(battle.getBattleState().currentTurn).toBe("player2");
    passCurrent(battle);
    // Buff de vel em A durante o round: só vale na ordem do próximo.
    battle.getBattleState().player1.activeNexian.setEffects([
      {
        name: "Impulso",
        target: "self",
        duration: 3,
        remainingTurns: 3,
        chance: 100,
        description: "+50% vel",
        statsChanges: [{ stat: "vel", value: 50, type: "percentage" }],
      },
    ]);
    passCurrent(battle);
    const state = battle.getBattleState();
    expect(state.round).toBe(2);
    expect(state.currentTurn).toBe("player1"); // 14 x1,5 = 21 > 16
  });
});

describe("ação extra no dobro da velocidade (seção 4)", () => {
  test("vel >= 2x do oponente: segunda passagem depois que todos agiram", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.99);
    const battle = new Battle(makePlayerProps("A", 24), makePlayerProps("B", 12));
    let state = battle.getBattleState();
    expect(state.extraAction).toEqual({ player1: true, player2: false });
    expect(state.turnQueue.map((e) => [e.side, e.extra])).toEqual([
      ["player1", false],
      ["player2", false],
      ["player1", true],
    ]);

    const skill = battle.getAvailableSkills("player1")[0];
    battle.executeSkillAction("player1", skill);
    expect(battle.getBattleState().currentTurn).toBe("player2");
    expect(battle.getBattleState().isExtraActionTurn).toBe(false);

    battle.executePassAction("player2");
    state = battle.getBattleState();
    expect(state.currentTurn).toBe("player1");
    expect(state.isExtraActionTurn).toBe(true);
    expect(state.round).toBe(1);

    battle.executePassAction("player1");
    expect(battle.getBattleState().round).toBe(2);
  });

  test("teto de 1 ação extra mesmo a 3x; sem dobro, sem extra", () => {
    const triple = new Battle(makePlayerProps("A", 36), makePlayerProps("B", 12));
    expect(
      triple.getBattleState().turnQueue.filter((e) => e.extra)
    ).toHaveLength(1);

    const noDouble = new Battle(makePlayerProps("A", 23), makePlayerProps("B", 12));
    expect(noDouble.getBattleState().extraAction.player1).toBe(false);
    expect(noDouble.getBattleState().turnQueue).toHaveLength(2);
  });

  test("sinergia gerada na ação extra é metade; carta bloqueada nela", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.99);
    const peitoral = cardByName("Peitoral Leve")!;
    const battle = new Battle(
      makePlayerProps("A", 24, { deck: [peitoral] }),
      makePlayerProps("B", 12)
    );
    const skill = battle.getAvailableSkills("player1")[0];
    battle.executeSkillAction("player1", skill); // acerto +5
    expect(battle.getBattleState().battleSynergy.player1).toBe(5);
    battle.executePassAction("player2");

    // Ação extra: humano não materializa de novo.
    expect(battle.executeCardAction("player1", peitoral).success).toBe(false);
    battle.executeSkillAction("player1", skill); // acerto +5 -> metade = +2
    expect(battle.getBattleState().battleSynergy.player1).toBe(7);
  });

  test("IA usa a ação extra com técnica, sem carta e sem passar", () => {
    const battle = new Battle(makePlayerProps("A", 12), makePlayerProps("B", 24));
    battle.executePassAction("player2"); // ação normal da IA
    battle.executePassAction("player1");
    const state = battle.getBattleState();
    expect(state.currentTurn).toBe("player2");
    expect(state.isExtraActionTurn).toBe(true);
    const actions = BattleAI.chooseActions(battle, "player2");
    expect(actions.some((a) => a.type === "card")).toBe(false);
    expect(actions.some((a) => a.type === "skill")).toBe(true);
  });
});

describe("sinergia virando poder (seção 6)", () => {
  test("+1% atk/def a cada 10 de sinergia, teto +10%", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.99);
    const deck = ["Peitoral Leve", "Escudo de Ferro", "Lente de Mira"]
      .map((name) => cardByName(name)!);
    const battle = new Battle(
      makePlayerProps("A", 18, { deck }),
      makePlayerProps("B", 12)
    );
    const nexian = () => battle.getBattleState().player1.activeNexian;
    expect(battle.getBattleState().synergyPower.player1).toBe(0);
    expect(nexian().getEffectiveStat("physicalAtk")).toBe(20);

    // Equipar comum de 1 de mana (+11) e acertar (+5): 16, 32, 48...
    for (let round = 0; round < 3; round++) {
      battle.executeCardAction("player1", deck[round]);
      battle.executeSkillAction(
        "player1",
        battle.getAvailableSkills("player1")[0]
      );
      battle.executePassAction("player2");
    }
    const state = battle.getBattleState();
    expect(state.battleSynergy.player1).toBe(48);
    expect(state.synergyPower.player1).toBe(4);
    // atk 20 +4% = 21 (sem gear de atk nesses três itens).
    expect(nexian().getEffectiveStat("physicalAtk")).toBe(21);
  });
});

describe("cura elemental da dupla (seção 6)", () => {
  test("trata o mais ferido, humano incluído, com cooldown", () => {
    const battle = new Battle(
      makePlayerProps("A", 18, { heal: true }),
      makePlayerProps("B", 12)
    );
    const state = battle.getBattleState();
    state.player1.activeNexian.stats.hp = 100; // 67%
    state.humans.player1.stats.hp = 20; // 33% -> paciente é o humano
    const heal = battle
      .getAvailableSkills("player1")
      .find((s) => s.healPercent)!;
    const result = battle.executeSkillAction("player1", heal);
    expect(result.messages.join(" ")).toContain("HP de A");
    expect(battle.getBattleState().humans.player1.stats.hp).toBe(29); // +15% de 60
    expect(battle.getBattleState().player1.activeNexian.stats.hp).toBe(100);
    // Cooldown 3: some das disponíveis.
    battle.executePassAction("player2");
    expect(
      battle.getAvailableSkills("player1").some((s) => s.healPercent)
    ).toBe(false);
  });

  test("kits de Água/Floresta/Luz têm cura; máximo dois elementos", () => {
    for (const name of ["Nerys", "Lykara", "Sylphira", "Harold"]) {
      const props = Nexians.find((n) => n.name === name)!;
      const heal = props.skills.find((s) => s.healPercent);
      expect(heal).toBeDefined();
      expect(heal!.healPercent).toBe(15);
      expect(heal!.turnCooldown).toBe(3);
      expect(["water", "forest", "light"]).toContain(heal!.element);
    }
  });
});

describe("pendências baratas do design", () => {
  test("Passos Sincronizados gera sinergia, sem usar sinergia", () => {
    const passos = cardByName("Passos Sincronizados")!;
    const battle = new Battle(
      makePlayerProps("A", 18, { deck: [passos] }),
      makePlayerProps("B", 12)
    );
    passCurrent(battle);
    passCurrent(battle); // round 2: 2 de mana
    battle.executeCardAction("player1", passos);
    // Carta não usa sinergia; ela gera: comum de 2 de mana = +13.
    expect(battle.getBattleState().equipment.player1[0].cardName).toBe(
      "Passos Sincronizados"
    );
    expect(battle.getBattleState().battleSynergy.player1).toBe(13);
  });

  test("intenção do inimigo: provável, exata com Ferani", () => {
    const battle = new Battle(makePlayerProps("A", 12), makePlayerProps("B", 18));
    let state = battle.getBattleState();
    expect(state.enemyIntent).toBe("nexian");
    expect(state.enemyIntentExact).toBe(false);

    const ferani = new Battle(
      makePlayerProps("A", 12, { people: "ferani" }),
      makePlayerProps("B", 18, { heal: true })
    );
    ferani.getBattleState().player2.activeNexian.stats.hp = 40; // 27%
    state = ferani.getBattleState();
    expect(state.enemyIntentExact).toBe(true);
    expect(state.enemyIntent).toBe("heal");
  });
});
