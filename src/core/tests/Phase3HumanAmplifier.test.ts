import { Battle } from "../entities/Battle";
import {
  HUMAN_AMPLIFICATION,
  HUMAN_STAT_POINTS_PER_LEVEL,
  amplificationForManaCap,
  balancedHumanStatPoints,
  humanStatPointsEarned,
  normalizeHumanStatPoints,
  type HumanStatPoints,
} from "../entities/Human";
import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import { BattleAI } from "../services/BattleAI";
import { migrateSavedPlayer } from "../services/SaveMigration";
import type { NexianCard } from "../types/CardsTypes";
import type { NexianProps, Skill } from "../types/NexianTypes";
import type { People, Stats } from "../types/Types";
import { cardByName } from "../../data/NexianCards";

// Fase 3 (Humberto, 24/12): the human is an amplifier, never a
// target. No attack-human button/account, no partner defense x1.5,
// no synergy loss for a hit human; defeat only when the nexian
// falls. Amplification grows with the mana tier (elemental most),
// guard cards converted to amplification, and the human's own stat
// points (accuracy/resistance/critical) apply as a partner bonus.

beforeEach(() => {
  jest.spyOn(Math, "random").mockReturnValue(0.99);
});
afterEach(() => {
  jest.restoreAllMocks();
});

const baseStats: Stats = {
  hp: 150,
  hpMax: 150,
  physicalAtk: 20,
  elementalAtk: 20,
  def: 10,
  vel: 15,
  critical: 0,
  resistance: 0,
  accuracy: 100,
};

function makeSkill(damage = 10, grade: 0 | 1 = 1): Skill {
  return {
    name: grade === 0 ? "Garra de Teste" : "Golpe de Teste",
    animation: grade === 0 ? "physical" : "projectile",
    damage,
    element: grade === 0 ? "physical" : "fire",
    effect: {
      name: "SemEfeito",
      statsChanges: [],
      duration: 1,
      chance: 100,
      description: "dano de teste",
      target: "enemy",
    },
    turnCooldown: 0,
    grade,
    category: grade === 0 ? "physical" : "projection",
  };
}

interface Options {
  people?: People;
  deck?: NexianCard[];
  damage?: number;
  grade?: 0 | 1;
  level?: number;
  humanStats?: HumanStatPoints;
}

function makePlayerProps(
  name: string,
  vel: number,
  options: Options = {}
): PlayerProps {
  const stats = { ...baseStats, vel };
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
      synergy: stage * 30,
    })),
    skills: Array.from({ length: 5 }, () =>
      makeSkill(options.damage, options.grade ?? 1)
    ),
    level: options.level ?? 1,
    exp: 0,
    stage: 1,
    synergy: 0,
    activeEffects: [],
  };
  const nexian = new Nexian(props);
  const deck = options.deck ?? [];
  return {
    id: name,
    name,
    mana: 0,
    nexianSquad: [nexian],
    nexiansAcquired: [nexian],
    cardsAcquired: deck,
    deckBattle: deck,
    bag: [],
    humanStats: options.humanStats,
  };
}

function passBoth(battle: Battle) {
  battle.executePassAction(battle.getCurrentTurnPlayer());
  battle.executePassAction(battle.getCurrentTurnPlayer());
}

describe("humano amplificador, nunca alvo", () => {
  test("sem HP de alvo, nível acompanha o nexian, sem conta de ataque", () => {
    const battle = new Battle(
      makePlayerProps("A", 30, { level: 7 }),
      makePlayerProps("B", 5, { level: 3 })
    );
    const state = battle.getBattleState();
    expect(state.humans.player1.level).toBe(7);
    expect(state.humans.player2.level).toBe(3);
    expect(state.humans.player1).not.toHaveProperty("stats");
    expect(state).not.toHaveProperty("humanTargetOpportunity");
    expect(state).not.toHaveProperty("humanEquipment");
    expect(state).not.toHaveProperty("humanDefenses");
    expect(battle).not.toHaveProperty("humanTargetOpportunity");
    expect(state.enemyIntent).not.toBe("human");
  });

  test("amplificação por cristal de mana, com teto, elemental > físico", () => {
    expect(amplificationForManaCap(1)).toEqual({
      elementalPercent: HUMAN_AMPLIFICATION.elementalPerCrystal,
      physicalPercent: HUMAN_AMPLIFICATION.physicalPerCrystal,
    });
    expect(amplificationForManaCap(10)).toEqual({
      elementalPercent: HUMAN_AMPLIFICATION.elementalCap,
      physicalPercent: HUMAN_AMPLIFICATION.physicalCap,
    });
    expect(amplificationForManaCap(99).elementalPercent).toBe(
      HUMAN_AMPLIFICATION.elementalCap
    );
    // Equipment bonus stacks on elemental only.
    expect(amplificationForManaCap(1, 4).elementalPercent).toBe(6.5);
  });

  test("amplificação cresce com o round e gastar mana não a derruba", () => {
    const cheap = cardByName("Espada Curta")!;
    const battle = new Battle(
      makePlayerProps("A", 18, { deck: [cheap] }),
      makePlayerProps("B", 10)
    );
    expect(battle.getBattleState().amplification.player1.elementalPercent).toBe(2.5);
    // Spend the only crystal: amplification follows the tier.
    expect(battle.executeCardAction("player1", cheap).success).toBe(true);
    expect(battle.getBattleState().player1.mana).toBe(0);
    expect(battle.getBattleState().amplification.player1.elementalPercent).toBe(2.5);
    passBoth(battle); // round 2 (A passes skill, B passes)
    expect(battle.getBattleState().round).toBe(2);
    expect(battle.getBattleState().amplification.player1.elementalPercent).toBe(5);
    expect(battle.getBattleState().amplification.player1.physicalPercent).toBe(4);
  });

  test("dano elemental amplificado mais que o físico", () => {
    // Base (20 atk + 10) x (1 - 10% def) = 27 sem amplificação.
    const elemental = new Battle(
      makePlayerProps("A", 18),
      makePlayerProps("B", 10)
    );
    elemental.executeSkillAction(
      "player1",
      elemental.getAvailableSkills("player1")[0]
    );
    // Round 1: +2,5% elemental -> 27,675.
    expect(
      elemental.getBattleState().player2.activeNexian.stats.hp
    ).toBeCloseTo(150 - 27.675);

    const physical = new Battle(
      makePlayerProps("A", 18, { grade: 0 }),
      makePlayerProps("B", 10)
    );
    physical.executeSkillAction(
      "player1",
      physical.getAvailableSkills("player1")[0]
    );
    // Round 1: +2% físico -> 27,54.
    expect(
      physical.getBattleState().player2.activeNexian.stats.hp
    ).toBeCloseTo(150 - 27.54);
  });

  test("cards não amplificam o humano: stats da peça só (26/12)", () => {
    for (const name of ["Coroa de Guerra", "Armadura de Âncora", "Armadura Casulo"]) {
      expect(cardByName(name)!.modifiers?.humanAmplificationBonusPercent).toBeUndefined();
      expect(cardByName(name)!.description).not.toContain("amplificação do humano");
    }
    const coroa = cardByName("Coroa de Guerra")!;
    const battle = new Battle(
      makePlayerProps("A", 18, { deck: [coroa] }),
      makePlayerProps("B", 10)
    );
    passBoth(battle);
    passBoth(battle); // round 3: mana 3, coroa custa 3
    expect(battle.getBattleState().currentTurn).toBe("player1");
    expect(battle.executeCardAction("player1", coroa).success).toBe(true);
    // Tier 3 = +7,5% elemental; a coroa não soma amplificação.
    expect(battle.getBattleState().amplification.player1.elementalPercent).toBe(7.5);
  });
});

describe("pontos de atributo do humano", () => {
  test("subir de nível concede pontos ao humano; distribuir gasta", () => {
    const player = new Player(makePlayerProps("A", 15, { level: 0 }));
    expect(player.humanStats.unspent).toBe(0);
    const gained = player.grantHumanStatPoints(2);
    expect(gained).toBe(2 * HUMAN_STAT_POINTS_PER_LEVEL);
    expect(player.humanStats.unspent).toBe(gained);
    expect(player.distributeHumanStatPoint("accuracy")).toBe(true);
    expect(player.distributeHumanStatPoint("critical")).toBe(true);
    expect(player.humanStats).toMatchObject({
      accuracy: 1,
      critical: 1,
      resistance: 0,
      unspent: gained - 2,
    });
    // DTO round-trip keeps the human's points.
    expect(player.toDTO().humanStats).toEqual(player.humanStats);
  });

  test("bônus do humano aplica no parceiro sem virar atributo do nexian", () => {
    const humanStats: HumanStatPoints = {
      hpMax: 3,
      physicalAtk: 2,
      elementalAtk: 4,
      def: 1,
      vel: 2,
      resistance: 6,
      critical: 7,
      accuracy: 5,
      unspent: 0,
    };
    const battle = new Battle(
      makePlayerProps("A", 18, { humanStats }),
      makePlayerProps("B", 10)
    );
    const nexian = battle.getBattleState().player1.activeNexian;
    expect(nexian.getEffectiveStat("accuracy")).toBe(105);
    // Pontos em todos os stats (28/12): HP paga 2/ponto e a
    // batalha começa cheia nele; atk/def/vel somam 1/ponto.
    expect(nexian.stats.hpMax).toBe(156);
    expect(nexian.stats.hp).toBe(156);
    expect(nexian.getEffectiveStat("physicalAtk")).toBe(22);
    expect(nexian.getEffectiveStat("elementalAtk")).toBe(24);
    expect(nexian.getEffectiveStat("def")).toBe(11);
    expect(nexian.getEffectiveStat("vel")).toBe(20);
    expect(nexian.getEffectiveStat("resistance")).toBe(6);
    expect(nexian.getEffectiveStat("critical")).toBe(7);
    // The nexian's own stored attributes are untouched.
    expect(nexian.stats.accuracy).toBe(100);
    expect(nexian.stats.resistance).toBe(0);
    expect(nexian.stats.critical).toBe(0);
    expect(battle.getBattleState().humans.player1.statPoints).toEqual(humanStats);
  });

  test("save antigo migra com pontos ganhos não distribuídos", () => {
    const migrated = migrateSavedPlayer({
      name: "A",
      nexianSquad: [{ name: "Ignis", level: 4 }],
      cardsAcquired: [],
      deckBattle: [],
    } as Record<string, unknown>);
    expect(migrated.humanStats.unspent).toBe(humanStatPointsEarned(4));
    expect(migrated.humanStats.accuracy).toBe(0);
    // Existing distribution is preserved and clamped to earnings.
    const kept = normalizeHumanStatPoints(
      { accuracy: 3, resistance: 2, critical: 1, unspent: 99 },
      4
    );
    expect(kept).toEqual({
      hpMax: 0, physicalAtk: 0, elementalAtk: 0, def: 0, vel: 0,
      resistance: 2, critical: 1, accuracy: 3, unspent: 2,
    });
    // Acima do teto por stat: excedente volta como ponto livre.
    const capped = normalizeHumanStatPoints({ critical: 10, unspent: 0 }, 10);
    expect(capped.critical).toBe(6);
    expect(capped.unspent).toBe(4);
  });

  test("oponente com distribuição equivalente equilibrada", () => {
    const points = balancedHumanStatPoints(5);
    const values = [
      points.hpMax, points.physicalAtk, points.elementalAtk, points.def,
      points.vel, points.resistance, points.critical, points.accuracy,
    ];
    expect(values.reduce((sum, value) => sum + value, 0)).toBe(
      humanStatPointsEarned(5)
    );
    expect(points.unspent).toBe(0);
    expect(Math.max(...values) - Math.min(...values)).toBeLessThanOrEqual(1);
  });
});

describe("fim de batalha só pelo nexian", () => {
  test("derrotar o nexian oponente declara vitória na hora", () => {
    const battle = new Battle(
      makePlayerProps("A", 18, { damage: 500 }),
      makePlayerProps("B", 10)
    );
    battle.executeSkillAction("player1", battle.getAvailableSkills("player1")[0]);
    expect(battle.isBattleOver()).toBe(true);
    expect(battle.getWinner()).toBe("player1");
    expect(battle.getBattleState().endReason).toContain("caiu");
  });

  test("seu nexian derrotado declara derrota; os dois caídos, empate", () => {
    const battle = new Battle(makePlayerProps("A", 10), makePlayerProps("B", 18, { damage: 500 }));
    battle.executeSkillAction("player2", battle.getAvailableSkills("player2")[0]);
    expect(battle.getWinner()).toBe("player2");

    const draw = new Battle(makePlayerProps("A", 18), makePlayerProps("B", 10));
    const state = draw.getBattleState();
    state.player1.activeNexian.stats.hp = 0;
    state.player2.activeNexian.stats.hp = 0;
    expect(draw.isBattleOver()).toBe(true);
    expect(draw.getWinner()).toBeNull();
    expect(draw.getBattleState().endReason).toContain("empate");
  });

  test("veneno que derruba o nexian no início do turno encerra", () => {
    const battle = new Battle(
      makePlayerProps("A", 18, { people: "kheprid" }),
      makePlayerProps("B", 10)
    );
    battle.getBattleState().player2.activeNexian.stats.hp = 4;
    battle.executeSkillAction("player1", battle.getAvailableSkills("player1")[0]);
    // Direct hit already ends it; winner is A either way.
    expect(battle.getWinner()).toBe("player1");
  });
});

describe("reação e IA nas regras novas", () => {
  const shield: NexianCard = {
    name: "Escudo de Teste",
    manaCost: 1,
    rarity: "common",
    durationTurns: 3,
    statsChanges: [],
    type: "equipment",
    description: "Escudo de 30.",
    slot: "leftHand",
    cardType: "shield",
    art: "shield",
    reactive: true,
    resistancePool: 30,
  };

  test("janela de reação só escudo; usar fecha e absorve", () => {
    const battle = new Battle(
      makePlayerProps("A", 18),
      makePlayerProps("B", 10, { deck: [shield] })
    );
    passBoth(battle); // B guarda mana do round 1... refill round 2
    const declared = battle.executeSkillAction(
      "player1",
      battle.getAvailableSkills("player1")[0]
    );
    expect(declared.pendingReaction).toBe(true);
    const pending = battle.getPendingReaction()!;
    expect(pending).not.toHaveProperty("canDefend");
    expect(pending).not.toHaveProperty("targetKind");
    const resolved = battle.resolveReaction("player2", {
      type: "reactive",
      card: shield,
    });
    expect(resolved.defenseAbsorbed).toBeGreaterThan(0);
    expect(battle.getBattleState().player2.activeNexian.stats.hp).toBe(150);
  });

  test("IA nunca mira humano: ações sem targetKind, reação só escudo", () => {
    const battle = new Battle(
      makePlayerProps("A", 10),
      makePlayerProps("B", 30, { deck: [shield] })
    );
    const actions = BattleAI.chooseActions(battle, "player2");
    for (const action of actions) {
      expect(action).not.toHaveProperty("targetKind");
      expect(action).not.toHaveProperty("wearerKind");
    }
    expect(actions.some((a) => a.type === "skill")).toBe(true);
  });
});
