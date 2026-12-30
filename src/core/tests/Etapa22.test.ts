import { Battle, manaCapForRound } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import { BattleAI } from "../services/BattleAI";
import { BattleActor } from "../services/BattleActor";
import { CardManager } from "../services/CardManager";
import { EffectManager } from "../services/EffectManager";
import { PassiveManager } from "../services/PassiveManager";
import { opponentDeckForLevel } from "../services/OpponentScaling";
import type { NexianProps, Skill } from "../types/NexianTypes";
import type { Stats } from "../types/Types";
import { cardByName } from "../../data/NexianCards";

// Etapa 2.2: equipamento, slots do corpo, duração/contador, mana
// crescente, escudo e IA dentro das mesmas regras (design v3, seção 5).

const baseStats: Stats = {
  hp: 150,
  hpMax: 150,
  physicalAtk: 20, elementalAtk: 20,
  def: 10,
  vel: 15,
  critical: 0,
  resistance: 0,
  accuracy: 100,
};

const skill: Skill = {
  name: "Golpe de Teste",
  animation: "projectile",
  damage: 10,
  element: "fire",
  effect: {
    name: "Damage",
    statsChanges: [{ stat: "hp", type: "fixed", value: -1 }],
    duration: 1,
    chance: 100,
    description: "dano de teste",
    target: "enemy",
  },
  turnCooldown: 0,
  grade: 1,
  category: "projection",
};

function makeNexianProps(
  name: string,
  vel: number,
  hpMax = 150
): NexianProps {
  const stats = { ...baseStats, vel, hp: hpMax, hpMax };
  return {
    name,
    people: "drakony",
    element: "fire",
    stats,
    evolutionRequirements: [2, 3, 4].map((stage) => ({
      stage,
      level: stage * 10,
      drop: "Cristal",
      newStats: stats,
      synergy: stage * 30,
    })),
    skills: [skill, skill, skill, skill, skill],
    level: 1,
    exp: 0,
    stage: 1,
    synergy: 0,
    activeEffects: [],
  };
}

function makePlayerProps(
  name: string,
  vel: number,
  deckNames: string[] = [],
  hpMax = 150
): PlayerProps {
  const nexian = new Nexian(makeNexianProps(name, vel, hpMax));
  const deck = deckNames.map((n) => cardByName(n)!);
  return {
    id: name,
    name,
    mana: 0,
    nexianSquad: [nexian],
    nexiansAcquired: [nexian],
    cardsAcquired: deck,
    deckBattle: deck,
    bag: [],
  };
}

function passBoth(battle: Battle) {
  battle.executePassAction(battle.getCurrentTurnPlayer());
  battle.executePassAction(battle.getCurrentTurnPlayer());
}

describe("mana crescente (curva do round)", () => {
  test("teto do round = número do round, teto 10", () => {
    expect(manaCapForRound(1)).toBe(1);
    expect(manaCapForRound(2)).toBe(2);
    expect(manaCapForRound(5)).toBe(5);
    expect(manaCapForRound(10)).toBe(10);
    expect(manaCapForRound(14)).toBe(10);
  });

  test("round 1 com 1 de mana equipa peitoral; round 2 com 2 equipa outra peça", () => {
    const battle = new Battle(
      makePlayerProps("A", 18, ["Peitoral Leve", "Manoplas de Ferro"]),
      makePlayerProps("B", 10)
    );
    const state1 = battle.getBattleState();
    expect(state1.round).toBe(1);
    expect(state1.manaCap).toBe(1);
    expect(state1.player1.mana).toBe(1);

    const peitoral = cardByName("Peitoral Leve")!;
    expect(battle.executeCardAction("player1", peitoral).success).toBe(true);
    expect(battle.getBattleState().player1.mana).toBe(0);
    expect(
      battle.getBattleState().equipment.player1.map((e) => e.cardName)
    ).toEqual(["Peitoral Leve"]);

    // Sem mana, a próxima carta bloqueia (não há limite por round).
    const garras = cardByName("Manoplas de Ferro")!;
    expect(battle.executeCardAction("player1", garras).success).toBe(false);

    passBoth(battle);
    const state2 = battle.getBattleState();
    expect(state2.round).toBe(2);
    expect(state2.manaCap).toBe(2);
    expect(state2.player1.mana).toBe(2);
    expect(battle.executeCardAction("player1", garras).success).toBe(true);
    // Armadura montada peça a peça: peitoral + manoplas coexistem.
    expect(
      battle
        .getBattleState()
        .equipment.player1.map((e) => e.slot)
        .sort()
    ).toEqual(["arms", "chest"]);
  });

  test("materializa várias cartas no mesmo turno enquanto houver mana (23/12)", () => {
    const battle = new Battle(
      makePlayerProps("A", 15, ["Peitoral Leve", "Elmo de Ferro", "Manoplas de Guerra"]),
      makePlayerProps("B", 15)
    );
    // Avança até o round 3 (mana 3) sem gastar.
    while (
      battle.getBattleState().round < 3 ||
      battle.getCurrentTurnPlayer() !== "player1"
    ) {
      battle.executePassAction(battle.getCurrentTurnPlayer());
    }
    expect(battle.getBattleState().round).toBe(3);
    expect(battle.getBattleState().player1.mana).toBe(3);
    const peitoral = cardByName("Peitoral Leve")!; // custo 1
    const elmo = cardByName("Elmo de Ferro")!; // custo 1
    const garras = cardByName("Manoplas de Guerra")!; // custo 3
    expect(battle.executeCardAction("player1", peitoral).success).toBe(true);
    // Segunda carta no MESMO turno: permitido.
    expect(battle.executeCardAction("player1", elmo).success).toBe(true);
    expect(battle.getBattleState().player1.mana).toBe(1);
    // Sem mana suficiente (1 < 3): bloqueia.
    expect(battle.executeCardAction("player1", garras).success).toBe(false);
    expect(
      battle.getBattleState().equipment.player1.map((e) => e.slot).sort()
    ).toEqual(["chest", "head"]);
  });

  test("mana não passa do teto 10 em rounds altos", () => {
    const battle = new Battle(
      makePlayerProps("A", 18),
      makePlayerProps("B", 10)
    );
    while (battle.getBattleState().round < 12) passBoth(battle);
    const state = battle.getBattleState();
    expect(state.manaCap).toBe(10);
    expect(state.player1.mana).toBeLessThanOrEqual(10);
    expect(state.player2.mana).toBeLessThanOrEqual(10);
  });

  test("escudo reativo usa mana sobrando e não come o próximo turno", () => {
    const battle = new Battle(
      makePlayerProps("A", 18, ["Escudo Leve", "Escudo de Basalto"]),
      makePlayerProps("B", 10)
    );
    passBoth(battle); // round 2, A com 2 de mana
    expect(battle.getBattleState().player1.mana).toBe(2);
    battle.executePassAction("player1"); // guarda a mana; turno de B

    const escudoLeve = cardByName("Escudo Leve")!;
    const reactive = battle.executeReactiveCardAction("player1", escudoLeve);
    expect(reactive.success).toBe(true);
    expect(battle.getBattleState().player1.mana).toBe(1);
    // Escudo Leve: resistência fixa 21, sem escalar com sinergia.
    expect(
      battle.getBattleState().equipment.player1[0].resistance
    ).toBe(21);

    // Um reativo por round; só escudo reage.
    const basalto = cardByName("Escudo de Basalto")!;
    expect(battle.executeReactiveCardAction("player1", basalto).success).toBe(
      false
    );

    battle.executePassAction("player2"); // round 3
    const state = battle.getBattleState();
    expect(state.round).toBe(3);
    // Humberto 30/12: reação pagou só a mana sobrando (2 -> 1);
    // o refill seguinte enche até o teto 3, sem desconto.
    expect(state.player1.mana).toBe(3);
  });

  test("reativo fora do turno do oponente ou sem ser escudo é recusado", () => {
    const battle = new Battle(
      makePlayerProps("A", 18, ["Escudo Leve", "Peitoral Leve"]),
      makePlayerProps("B", 10)
    );
    const escudoLeve = cardByName("Escudo Leve")!;
    expect(battle.executeReactiveCardAction("player1", escudoLeve).success).toBe(
      false
    );
    battle.executePassAction("player1");
    const peitoral = cardByName("Peitoral Leve")!;
    expect(battle.executeReactiveCardAction("player1", peitoral).success).toBe(
      false
    );
  });
});

describe("slots do corpo e substituição com descarte", () => {
  function managerWith(deckNames: string[]) {
    const props = makePlayerProps("A", 15, deckNames);
    props.mana = 10;
    const player = new Player(props);
    const manager = new CardManager(
      player,
      player.activeNexian,
      new EffectManager()
    );
    return { player, manager, nexian: player.activeNexian };
  }

  test("um item por slot: substituir descarta o anterior", () => {
    const { manager, nexian } = managerWith([
      "Peitoral Leve",
      "Peitoral de Raízes",
    ]);
    expect(manager.useCard(cardByName("Peitoral Leve")!, nexian).success).toBe(
      true
    );
    const result = manager.useCard(cardByName("Peitoral de Raízes")!, nexian);
    expect(result.success).toBe(true);
    expect(result.message).toContain("descartado");
    const equipped = manager.getEquipped();
    expect(equipped).toHaveLength(1);
    expect(equipped[0].cardName).toBe("Peitoral de Raízes");
    expect(equipped[0].slot).toBe("chest");
    // Buff do descartado não soma: só +8 de def das Raízes.
    expect(nexian.getEffectiveStat("def")).toBe(18);
  });

  test("duas armas de uma mão ocupam as duas mãos", () => {
    const { manager, nexian } = managerWith([
      "Garra Dilaceradora",
      "Lâmina Afiada",
    ]);
    manager.useCard(cardByName("Garra Dilaceradora")!, nexian);
    manager.useCard(cardByName("Lâmina Afiada")!, nexian);
    const slots = manager
      .getEquipped()
      .map((e) => e.slot)
      .sort();
    expect(slots).toEqual(["leftHand", "rightHand"]);
  });

  test("arma de duas mãos descarta as duas mãos, e vice-versa", () => {
    const { manager, nexian } = managerWith([
      "Escudo de Ferro",
      "Garra Dilaceradora",
      "Espada Colossal",
    ]);
    manager.useCard(cardByName("Escudo de Ferro")!, nexian);
    manager.useCard(cardByName("Garra Dilaceradora")!, nexian);
    expect(manager.getEquipped()).toHaveLength(2);

    const result = manager.useCard(cardByName("Espada Colossal")!, nexian);
    expect(result.success).toBe(true);
    const equipped = manager.getEquipped();
    expect(equipped).toHaveLength(1);
    expect(equipped[0].cardName).toBe("Espada Colossal");
    expect(equipped[0].twoHanded).toBe(true);
    expect(manager.equipmentInSlot("rightHand")?.cardName).toBe(
      "Espada Colossal"
    );
    expect(manager.equipmentInSlot("leftHand")?.cardName).toBe(
      "Espada Colossal"
    );
  });

  test("item de uma mão descarta a arma de duas mãos", () => {
    const { manager, nexian } = managerWith([
      "Lâminas Gêmeas",
      "Escudo de Ferro",
    ]);
    manager.useCard(cardByName("Lâminas Gêmeas")!, nexian);
    manager.useCard(cardByName("Escudo de Ferro")!, nexian);
    const equipped = manager.getEquipped();
    expect(equipped).toHaveLength(1);
    expect(equipped[0].cardName).toBe("Escudo de Ferro");
    expect(manager.equipmentInSlot("rightHand")).toBeUndefined();
  });
});

describe("duração e contador", () => {
  test("peitoral de 4 rounds conta 4-3-2-1 e expira no round 5", () => {
    const battle = new Battle(
      makePlayerProps("A", 18, ["Peitoral Leve"]),
      makePlayerProps("B", 10)
    );
    battle.executeCardAction("player1", cardByName("Peitoral Leve")!);
    const counter = () =>
      battle.getBattleState().equipment.player1[0]?.remainingTurns;
    expect(counter()).toBe(4);

    passBoth(battle); // round 2
    expect(counter()).toBe(3);
    passBoth(battle); // round 3
    expect(counter()).toBe(2);
    passBoth(battle); // round 4
    expect(counter()).toBe(1);
    passBoth(battle); // round 5: expirou e saiu do slot
    expect(battle.getBattleState().equipment.player1).toHaveLength(0);
  });
});

describe("escudo (mão esquerda, reação)", () => {
  test("absorve antes do HP, quebra ao zerar e bloqueia golpe inteiro", () => {
    const props = makePlayerProps("A", 15, ["Escudo de Ferro"]);
    props.mana = 10;
    const player = new Player(props);
    const effects = new EffectManager();
    const manager = new CardManager(player, player.activeNexian, effects);
    manager.useCard(cardByName("Escudo de Ferro")!, player.activeNexian);

    const partial = effects.absorbDefense(player.activeNexian, 20);
    expect(partial.absorbed).toBe(20);
    expect(partial.remaining).toBe(0);
    expect(partial.blockedAll).toBe(true);
    expect(manager.getEquipped()[0].resistance).toBe(5);

    const breaking = effects.absorbDefense(player.activeNexian, 25);
    expect(breaking.absorbed).toBe(5);
    expect(breaking.remaining).toBe(20);
    expect(breaking.blockedAll).toBe(false);
    expect(manager.getEquipped()).toHaveLength(0);
  });

  test("BattleActor aplica escudo antes do HP", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.99);
    const attacker = new Nexian(makeNexianProps("Atacante", 15));
    const target = new Nexian(makeNexianProps("Alvo", 15));
    const effects = new EffectManager();
    effects.applyEffect(
      {
        name: "[Card] Escudo de Ferro",
        target: "self",
        duration: 3,
        statsChanges: [],
        description: "",
        chance: 100,
        slot: "leftHand",
        cardName: "Escudo de Ferro",
        resistance: 30,
      },
      target
    );
    const actor = new BattleActor(effects, new PassiveManager());
    const hpBefore = target.stats.hp;
    const plainSkill: Skill = {
      ...skill,
      effect: { ...skill.effect, name: "Sem efeito", statsChanges: [] },
    };
    const result = actor.attack(attacker, target, plainSkill);
    // (atk 20 + dano 10) * (1 - def 10/100) = 27, todo absorvido.
    expect(result.defenseAbsorbed).toBeCloseTo(27);
    expect(result.defenseBlockedAll).toBe(true);
    expect(result.finalDamage).toBe(0);
    expect(target.stats.hp).toBe(hpBefore);
    jest.restoreAllMocks();
  });
});

describe("IA dentro das mesmas regras", () => {
  test("IA materializa quantas cartas a mana permitir, nunca acima da mana", () => {
    const opponentProps = makePlayerProps("IA", 10, [], 999);
    opponentProps.deckBattle = opponentDeckForLevel(10);
    opponentProps.cardsAcquired = opponentProps.deckBattle;
    const battle = new Battle(
      makePlayerProps("A", 18, [], 999),
      opponentProps
    );

    for (let round = 0; round < 6; round++) {
      battle.executePassAction("player1");
      const manaBefore = battle.getBattleState().player2.mana;
      const decisions = BattleAI.chooseActions(battle, "player2");
      const cardDecisions = decisions.filter((d) => d.type === "card");
      const plannedCost = cardDecisions.reduce(
        (sum, d) => sum + (d.data as { manaCost: number }).manaCost,
        0
      );
      expect(plannedCost).toBeLessThanOrEqual(manaBefore);
      for (const decision of decisions) {
        if (decision.type === "card") {
          battle.executeCardAction(
            "player2",
            decision.data as never
          );
        } else if (decision.type === "skill") {
          battle.executeSkillAction("player2", decision.data as never);
        } else {
          battle.executePassAction("player2");
        }
      }
      if (battle.getCurrentTurnPlayer() === "player2") {
        battle.executePassAction("player2");
      }
    }
    // A IA montou equipamento peça a peça ao longo dos rounds.
    expect(
      battle.getBattleState().equipment.player2.length
    ).toBeGreaterThan(0);
  });
});

describe("evolução automática e única (correção do Humberto)", () => {
  test("sinergia 100 evolui na hora, sem mana nem pergunta; 2 rounds, sobrecarga, uma vez só", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.99);
    const battle = new Battle(
      makePlayerProps(
        "A",
        18,
        [
          "Peitoral Leve",
          "Escudo de Ferro",
          "Lente de Mira",
          "Espada Curta",
          "Manoplas de Ferro",
          "Espada Sombria",
        ],
        999
      ),
      makePlayerProps("B", 10, [], 999)
    );
    const deck = battle.getBattleState().player1.deckBattle;

    // Jogo perfeito: equipar (comuns +11, rara +15) e acertar (+5) todo
    // round: 70 das cartas + 30 dos acertos = 100 no golpe do round 6,
    // e a evolução acontece NA HORA, sem custar mana nem perguntar.
    let lastMessages: string[] = [];
    for (let round = 1; round <= 6; round++) {
      const card = deck[round - 1];
      expect(battle.executeCardAction("player1", card).success).toBe(true);
      const hit = battle.executeSkillAction("player1", skill);
      lastMessages = hit.messages;
      if (round < 6) {
        expect(battle.getBattleState().player1.activeNexian.stage).toBe(1);
      }
      battle.executePassAction("player2");
    }
    expect(lastMessages.join(" ")).toContain("NEX EVOLUTION");
    let state = battle.getBattleState();
    expect(state.battleSynergy.player1).toBe(100);
    expect(state.player1.activeNexian.stage).toBe(2);
    expect(state.evolvedThisBattle.player1).toBe(true);
    expect(state.evolutionActive.player1).toBe(true);
    // Não evolui de novo, mesmo com sinergia em 100.
    expect(battle.canEvolve("player1")).toBe(false);
    expect(battle.executeEvolution("player1").messages).toEqual([]);

    // Dura 2 rounds (ativou no round 6): round 7 ainda evoluído...
    expect(state.round).toBe(7);
    expect(state.player1.activeNexian.stage).toBe(2);

    // ...no round 8, reverte com sobrecarga e sinergia cai para 30.
    // (A pode ter ação extra por velocidade dobrada: passa quem for.)
    while (battle.getBattleState().round < 8) {
      battle.executePassAction(battle.getCurrentTurnPlayer());
    }
    state = battle.getBattleState();
    expect(state.player1.activeNexian.stage).toBe(1);
    expect(state.evolutionActive.player1).toBe(false);
    expect(state.battleSynergy.player1).toBe(30);
    const overload = state.player1.activeNexian.activeEffects.find(
      (e) => e.name === "Sobrecarga"
    );
    expect(overload).toBeDefined();
    // Sobrecarga -20% morde mesmo com equipamento ainda ativo.
    expect(overload!.statsChanges).toContainEqual({
      stat: "physicalAtk",
      value: -20,
      type: "percentage",
    });

    // Sobrecarga dura 1 round.
    while (battle.getBattleState().round < 10) {
      battle.executePassAction(battle.getCurrentTurnPlayer());
    }
    state = battle.getBattleState();
    expect(
      state.player1.activeNexian.activeEffects.find(
        (e) => e.name === "Sobrecarga"
      )
    ).toBeUndefined();

    // Mesmo voltando a 100 de sinergia, não evolui de novo na batalha.
    for (let i = 0; i < 40 && battle.getBattleState().battleSynergy.player1 < 100; i++) {
      if (battle.getCurrentTurnPlayer() === "player1") {
        battle.executeSkillAction("player1", skill);
      } else {
        battle.executePassAction("player2");
      }
    }
    expect(battle.getBattleState().battleSynergy.player1).toBe(100);
    expect(battle.canEvolve("player1")).toBe(false);
    expect(battle.executeEvolution("player1").messages).toEqual([]);
    expect(battle.getBattleState().player1.activeNexian.stage).toBe(1);
    jest.restoreAllMocks();
  });
});
