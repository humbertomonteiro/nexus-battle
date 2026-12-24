import { Battle, HUMAN_ATTACK_SPEED_THRESHOLD } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import { type PlayerProps } from "../entities/Player";
import { BattleAI } from "../services/BattleAI";
import type { NexianCard } from "../types/CardsTypes";
import type { NexianProps, Skill } from "../types/NexianTypes";
import type { People, Stats } from "../types/Types";
import { cardByName } from "../../data/NexianCards";

// Etapa 2.3: humano em campo, conta simples de velocidade com botão
// de oportunidade, defesa do parceiro x1,5 +15 sinergia, janela de
// reação, IA caçando/defendendo e fim imediato quando humano ou
// nexian cai (correção do playtest: sem alvo comum pós-vitória)
// (design v3, seções 2, 3 e 7).

// Deterministic rolls for the whole file: no dodge, no critical,
// no illusion — exact HP/turn assertions were flaky (~50%) because
// passives raise critical/agility above the zeroed base stats.
beforeEach(() => {
  jest.spyOn(Math, "random").mockReturnValue(0.99);
});
afterEach(() => {
  jest.restoreAllMocks();
});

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

function makeSkill(damage = 10): Skill {
  return {
    name: "Golpe de Teste",
    animation: "projectile",
    damage,
    element: "fire",
    effect: {
      name: "SemEfeito",
      statsChanges: [],
      duration: 1,
      chance: 100,
      description: "dano de teste",
      target: "enemy",
    },
    turnCooldown: 0,
    grade: 1,
    category: "projection",
  };
}

interface Options {
  people?: People;
  deck?: NexianCard[];
  humanLevel?: number;
  damage?: number;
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
    skills: Array.from({ length: 5 }, () => makeSkill(options.damage)),
    level: 1,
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
    humanLevel: options.humanLevel ?? 0,
  };
}

function passBoth(battle: Battle) {
  battle.executePassAction(battle.getCurrentTurnPlayer());
  battle.executePassAction(battle.getCurrentTurnPlayer());
}

const reactiveCard: NexianCard = {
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

describe("humano em campo", () => {
  test("HP 60, treinável +5/nível, sem arma nem velocidade", () => {
    const battle = new Battle(
      makePlayerProps("A", 15),
      makePlayerProps("B", 15, { humanLevel: 4 })
    );
    const state = battle.getBattleState();
    expect(state.humans.player1.stats).toMatchObject({ hp: 60, hpMax: 60 });
    expect(state.humans.player2.stats).toMatchObject({ hp: 80, hpMax: 80 });
    expect(state.humans.player1).not.toHaveProperty("vel");
  });

  test("conta simples: botão só com diferença >= +6, refeita com buff/debuff", () => {
    const battle = new Battle(makePlayerProps("A", 20), makePlayerProps("B", 15));
    // 20 - 15 = +5 < +6: sem botão, e tentar não gasta a ação.
    let opportunity = battle.humanTargetOpportunity("player1");
    expect(opportunity).toMatchObject({ available: false, difference: 5 });
    expect(opportunity.threshold).toBe(HUMAN_ATTACK_SPEED_THRESHOLD);
    const attempt = battle.executeSkillAction(
      "player1",
      battle.getAvailableSkills("player1")[0],
      "human"
    );
    expect(attempt.success).toBe(false);
    expect(battle.getCurrentTurnPlayer()).toBe("player1");

    // Buff de velocidade abre a conta: 20 x1,5 = 30 - 15 = +15.
    const attacker = battle.getBattleState().player1.activeNexian;
    attacker.setEffects([
      ...attacker.activeEffects,
      {
        name: "Botas de Teste",
        target: "self",
        duration: 3,
        remainingTurns: 3,
        chance: 100,
        description: "",
        statsChanges: [{ stat: "vel", value: 50, type: "percentage" }],
      },
    ]);
    opportunity = battle.humanTargetOpportunity("player1");
    expect(opportunity).toMatchObject({ available: true, difference: 15 });

    // Debuff no atacante fecha de novo.
    attacker.setEffects([
      {
        name: "Veneno",
        target: "enemy",
        duration: 3,
        remainingTurns: 3,
        chance: 100,
        description: "",
        statsChanges: [{ stat: "vel", value: -50, type: "percentage" }],
      },
    ]);
    expect(battle.humanTargetOpportunity("player1").available).toBe(false);
  });

  test("Instinto Ferani: +2 de guarda só nesta conta", () => {
    const battle = new Battle(
      makePlayerProps("A", 21),
      makePlayerProps("B", 15, { people: "ferani" })
    );
    // 21 - (15 + 2) = +4: o reflexo de guarda fecha a janela.
    expect(battle.humanTargetOpportunity("player1")).toMatchObject({
      available: false,
      defenderVel: 17,
      difference: 4,
    });
  });
});

describe("atacar o humano e defender com o parceiro", () => {
  test("janela abre, parceiro defende: x1,5 no parceiro, +15 sinergia, humano intacto", () => {
    const battle = new Battle(makePlayerProps("A", 18), makePlayerProps("B", 10));
    const declared = battle.executeSkillAction(
      "player1",
      battle.getAvailableSkills("player1")[0],
      "human"
    );
    expect(declared.pendingReaction).toBe(true);
    const pending = battle.getPendingReaction()!;
    expect(pending).toMatchObject({ defender: "player2", targetKind: "human", canDefend: true });
    expect(declared.messages.join(" ")).toContain("vel 18 − 10 = +8 ≥ +6");

    const resolved = battle.resolveReaction("player2", { type: "defend" });
    const state = battle.getBattleState();
    // (20 atk + 10) x 0,9 def = 27; defendendo: 27 x 1,5 = 40,5.
    expect(state.player2.activeNexian.stats.hp).toBeCloseTo(150 - 40.5);
    expect(state.humans.player2.stats.hp).toBe(60);
    expect(state.battleSynergy.player2).toBe(15);
    expect(resolved.messages.join(" ")).toContain("×1,5");
    expect(resolved.messages.join(" ")).toContain("+15 de sinergia");
    // Só 1 defesa por round.
    expect(battle.canDefendHuman("player2")).toBe(false);
  });

  test("não defender: golpe cheio no humano, -10 de sinergia da dupla", () => {
    const battle = new Battle(
      makePlayerProps("A", 18),
      makePlayerProps("B", 10, { deck: [cardByName("Peitoral Leve")!] })
    );
    // B equipa no parceiro (comum de 1 de mana: +11 sinergia).
    battle.executePassAction("player1");
    battle.executeCardAction("player2", cardByName("Peitoral Leve")!);
    battle.executePassAction("player2");
    expect(battle.getBattleState().battleSynergy.player2).toBe(11);

    battle.executeSkillAction(
      "player1",
      battle.getAvailableSkills("player1")[0],
      "human"
    );
    battle.resolveReaction("player2", { type: "pass" });
    const state = battle.getBattleState();
    expect(state.humans.player2.stats.hp).toBeCloseTo(60 - 27);
    expect(state.battleSynergy.player2).toBe(1);
  });

  test("humano a 0 perde mesmo com o nexian de pé", () => {
    const battle = new Battle(makePlayerProps("A", 18), makePlayerProps("B", 10));
    battle.getBattleState().humans.player2.stats.hp = 20;
    battle.executeSkillAction(
      "player1",
      battle.getAvailableSkills("player1")[0],
      "human"
    );
    battle.resolveReaction("player2", { type: "pass" });
    expect(battle.isBattleOver()).toBe(true);
    expect(battle.getWinner()).toBe("player1");
    expect(battle.getBattleState().player2.activeNexian.stats.hp).toBeGreaterThan(0);
    expect(battle.getBattleState().endReason).toContain("vínculo rompido");
  });

  test("parceiro caído encerra a partida: sem prompt para atacar o humano", () => {
    const battle = new Battle(makePlayerProps("A", 18), makePlayerProps("B", 10));
    battle.getBattleState().player2.activeNexian.stats.hp = 0;

    expect(battle.isBattleOver()).toBe(true);
    expect(battle.getWinner()).toBe("player1");
    expect(battle.humanTargetOpportunity("player1")).toMatchObject({
      available: false,
      exposed: true,
    });
    expect(battle.getBattleState().pendingReaction).toBeNull();
    expect(battle.getBattleState().endReason).toContain(
      "não tem mais como lutar"
    );

    // Nenhuma ação posterior reabre a partida nem oferece o humano.
    expect(
      battle.executeSkillAction(
        "player1",
        battle.getAvailableSkills("player1")[0],
        "human"
      ).success
    ).toBe(false);
    expect(battle.executePassAction("player1").success).toBe(false);
    expect(battle.getBattleState().humans.player2.stats.hp).toBe(60);
  });

  test("derrotar o nexian oponente declara vitória na hora", () => {
    const battle = new Battle(makePlayerProps("A", 18), makePlayerProps("B", 10));
    battle.getBattleState().player2.activeNexian.stats.hp = 20;

    const result = battle.executeSkillAction(
      "player1",
      battle.getAvailableSkills("player1")[0],
      "nexian"
    );

    expect(result.success).toBe(true);
    expect(result.pendingReaction).toBeUndefined();
    expect(battle.isBattleOver()).toBe(true);
    expect(battle.getWinner()).toBe("player1");
    expect(battle.humanTargetOpportunity("player1").available).toBe(false);
    expect(battle.getBattleState().endReason).toContain("BNex caiu");
    expect(result.messages.join(" ")).toContain("não tem mais como lutar");
  });

  test("seu nexian derrotado declara derrota na hora", () => {
    const battle = new Battle(makePlayerProps("A", 18), makePlayerProps("B", 10));
    battle.getBattleState().player1.activeNexian.stats.hp = 20;
    battle.executePassAction("player1");

    battle.executeSkillAction(
      "player2",
      battle.getAvailableSkills("player2")[0],
      "nexian"
    );

    expect(battle.isBattleOver()).toBe(true);
    expect(battle.getWinner()).toBe("player2");
    expect(battle.humanTargetOpportunity("player2").available).toBe(false);
  });

  test("parceiro que morre defendendo o humano também encerra a partida", () => {
    const battle = new Battle(makePlayerProps("A", 18), makePlayerProps("B", 10));
    battle.getBattleState().player2.activeNexian.stats.hp = 30;
    battle.getBattleState().humans.player2.stats.hp = 20;

    battle.executeSkillAction(
      "player1",
      battle.getAvailableSkills("player1")[0],
      "human"
    );
    battle.resolveReaction("player2", { type: "defend" });

    expect(battle.getBattleState().humans.player2.stats.hp).toBe(20);
    expect(battle.isBattleOver()).toBe(true);
    expect(battle.getWinner()).toBe("player1");
    expect(battle.getBattleState().pendingReaction).toBeNull();
  });

  test("veneno que derruba o nexian no início do turno encerra com vencedor", () => {
    const battle = new Battle(makePlayerProps("A", 18), makePlayerProps("B", 10));
    const opponent = battle.getBattleState().player2.activeNexian;
    opponent.stats.hp = 4;
    opponent.setEffects([
      {
        name: "Veneno",
        target: "enemy",
        duration: 3,
        remainingTurns: 3,
        chance: 100,
        description: "",
        hpPerTurn: true,
        statsChanges: [{ stat: "hp", value: -3, type: "percentage" }],
      },
    ]);

    battle.executePassAction("player1");

    expect(battle.isBattleOver()).toBe(true);
    expect(battle.getWinner()).toBe("player1");
    expect(battle.getBattleState().endReason).toContain("BNex caiu");
  });

  test("parceiro congelado não defende; só o parceiro de vínculo defende", () => {
    const battle = new Battle(
      makePlayerProps("A", 18),
      makePlayerProps("B", 10, { deck: [reactiveCard] })
    );
    passBoth(battle); // B com 1 de mana p/ reativo: janela abre
    const partner = battle.getBattleState().player2.activeNexian;
    partner.setEffects([
      {
        name: "freeze",
        target: "enemy",
        duration: 1,
        remainingTurns: 1,
        chance: 100,
        description: "",
        statsChanges: [],
      },
    ]);
    expect(battle.canDefendHuman("player2")).toBe(false);
    battle.executeSkillAction(
      "player1",
      battle.getAvailableSkills("player1")[0],
      "human"
    );
    const rejected = battle.resolveReaction("player2", { type: "defend" });
    expect(rejected.success).toBe(false);
    expect(rejected.pendingReaction).toBe(true);
    battle.resolveReaction("player2", { type: "pass" });
    expect(battle.getBattleState().humans.player2.stats.hp).toBeCloseTo(33);
  });
});

describe("janela de reação (sem cartas de humano)", () => {
  test("usar reativo fecha a janela, parceiro interpõe e escudo absorve; desconta a mana seguinte", () => {
    const battle = new Battle(
      makePlayerProps("A", 18),
      makePlayerProps("B", 10, { deck: [reactiveCard] })
    );
    passBoth(battle); // round 2; B encheu 1 de mana no turno dele
    expect(battle.getBattleState().player2.mana).toBe(1);

    battle.executeSkillAction(
      "player1",
      battle.getAvailableSkills("player1")[0],
      "human"
    );
    const reactive = battle.resolveReaction("player2", {
      type: "reactive",
      card: reactiveCard,
      wearer: "nexian",
    });
    expect(reactive.success).toBe(true);
    expect(reactive.pendingReaction).toBeUndefined(); // usar fecha a janela
    expect(battle.getPendingReaction()).toBeNull();

    const state = battle.getBattleState();
    expect(state.humans.player2.stats.hp).toBe(60); // escudo absorveu os 27
    // Turno de B começou: teto do round 2 é 2, menos 1 do reativo = 1.
    expect(state.currentTurn).toBe("player2");
    expect(state.player2.mana).toBe(1);
  });

  test("qualquer golpe abre a janela se há reativo pagável; sem mana, não", () => {
    const strong = new Battle(
      makePlayerProps("A", 18, { damage: 40 }),
      makePlayerProps("B", 10, { deck: [reactiveCard] })
    );
    passBoth(strong);
    const declared = strong.executeSkillAction(
      "player1",
      strong.getAvailableSkills("player1")[0],
      "nexian"
    );
    expect(declared.pendingReaction).toBe(true);
    strong.resolveReaction("player2", { type: "pass" });

    const weak = new Battle(
      makePlayerProps("A", 18),
      makePlayerProps("B", 10, { deck: [reactiveCard] })
    );
    passBoth(weak);
    const weakDeclared = weak.executeSkillAction(
      "player1",
      weak.getAvailableSkills("player1")[0],
      "nexian"
    );
    expect(weakDeclared.pendingReaction).toBe(true);
  });

  test("nenhuma carta equipa o humano; tudo vai no parceiro", () => {
    const peitoral = cardByName("Peitoral Leve")!;
    const battle = new Battle(
      makePlayerProps("A", 18, { deck: [peitoral] }),
      makePlayerProps("B", 10)
    );
    passBoth(battle); // round 2: 2 de mana
    expect(battle.executeCardAction("player1", peitoral, "human").success).toBe(false);
    const equipped = battle.executeCardAction("player1", peitoral, "nexian");
    expect(equipped.success).toBe(true);
    const state = battle.getBattleState();
    expect(state.humanEquipment.player1).toEqual([]);
    expect(state.equipment.player1.map((e) => e.cardName)).toEqual([
      "Peitoral Leve",
    ]);
    expect(state.battleSynergy.player1).toBe(11);
  });

  test("Cura do Thalassai trata o mais ferido da dupla, humano incluído", () => {
    const battle = new Battle(
      makePlayerProps("A", 18),
      makePlayerProps("B", 10, { people: "thalassai" })
    );
    battle.getBattleState().humans.player2.stats.hp = 30;
    battle.executePassAction("player1"); // começa o turno de B
    expect(battle.getBattleState().humans.player2.stats.hp).toBeCloseTo(31.2);
  });
});

describe("IA na Etapa 2.3", () => {
  test("caça o humano quando a conta abre e vale; nunca no round 1", () => {
    const battle = new Battle(makePlayerProps("A", 10), makePlayerProps("B", 18));
    battle.getBattleState().humans.player1.stats.hp = 35;
    // Round 1: IA não caça (jogador aprende a regra antes).
    let actions = BattleAI.chooseActions(battle, "player2");
    expect(actions.find((a) => a.type === "skill")?.targetKind).toBe("nexian");
    passBoth(battle);
    actions = BattleAI.chooseActions(battle, "player2");
    expect(actions.find((a) => a.type === "skill")?.targetKind).toBe("human");
  });

  test("não caça sem conta aberta nem sem valer a pena", () => {
    const closed = new Battle(makePlayerProps("A", 16), makePlayerProps("B", 18));
    closed.getBattleState().humans.player1.stats.hp = 35;
    passBoth(closed);
    expect(
      BattleAI.chooseActions(closed, "player2").find((a) => a.type === "skill")
        ?.targetKind
    ).toBe("nexian");

    const healthy = new Battle(makePlayerProps("A", 10), makePlayerProps("B", 18));
    passBoth(healthy); // humano cheio, sinergia baixa: bater no parceiro
    expect(
      BattleAI.chooseActions(healthy, "player2").find((a) => a.type === "skill")
        ?.targetKind
    ).toBe("nexian");
  });

  test("IA defende o próprio humano quando o golpe mata", () => {
    const battle = new Battle(makePlayerProps("A", 18), makePlayerProps("B", 10));
    battle.getBattleState().humans.player2.stats.hp = 20;
    battle.executeSkillAction(
      "player1",
      battle.getAvailableSkills("player1")[0],
      "human"
    );
    expect(BattleAI.decideReaction(battle, "player2").defend).toBe(true);
  });

  test("IA reage com escudo a golpe forte no nexian", () => {
    const battle = new Battle(
      makePlayerProps("A", 18, { damage: 40 }),
      makePlayerProps("B", 10, { deck: [reactiveCard] })
    );
    passBoth(battle);
    battle.executeSkillAction(
      "player1",
      battle.getAvailableSkills("player1")[0],
      "nexian"
    );
    const decision = BattleAI.decideReaction(battle, "player2");
    expect(decision.reactiveCard?.name).toBe("Escudo de Teste");
    expect(decision.wearerKind).toBe("nexian");
  });

  test("guarda aberta contra a IA: ela equipa velocidade/escudo no parceiro", () => {
    const botas = cardByName("Botas de Impulso")!;
    const battle = new Battle(
      makePlayerProps("A", 18),
      makePlayerProps("B", 10, { deck: [botas, reactiveCard] })
    );
    // Turno da IA começa (mana 1): escudo no parceiro cabe, botas não.
    battle.executePassAction("player1");
    const actions = BattleAI.chooseActions(battle, "player2");
    const cardAction = actions.find((a) => a.type === "card");
    expect(cardAction?.wearerKind).toBe("nexian");
  });
});
