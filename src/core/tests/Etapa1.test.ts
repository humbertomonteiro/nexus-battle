import { isCorruptedCard, rollCardRewards } from "../services/CardReward";
import {
  calcOpponentLevel,
  difficultyFor,
  opponentDeckForLevel,
  scaleNexianToLevel,
} from "../services/OpponentScaling";
import { EffectManager } from "../services/EffectManager";
import { CardManager } from "../services/CardManager";
import { Nexian } from "../entities/Nexian";
import { Player } from "../entities/Player";
import { Nexians } from "../../data/NexiansData";
import { cardByName } from "../../data/NexianCards";

/** RNG determinístico para testes. */
function seededRng(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

describe("Etapa 1 — recompensa de cartas", () => {
  test("sorteia 3 cartas distintas", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const rewards = rollCardRewards(3, seededRng(seed));
      expect(rewards).toHaveLength(3);
      expect(new Set(rewards.map((c) => c.name)).size).toBe(3);
    }
  });

  test("corrompida é prêmio raro (aparece, mas pouco)", () => {
    let corruptedSeen = 0;
    let total = 0;
    for (let seed = 1; seed <= 400; seed++) {
      for (const card of rollCardRewards(3, seededRng(seed * 7))) {
        total++;
        if (isCorruptedCard(card)) corruptedSeen++;
      }
    }
    expect(corruptedSeen).toBeGreaterThan(0);
    expect(corruptedSeen / total).toBeLessThan(0.12);
  });
});

describe("Etapa 1 — oponente que escala", () => {
  test("nível sobe com nível e vitórias do jogador, com teto justo", () => {
    expect(calcOpponentLevel(0, 0)).toBe(1);
    expect(calcOpponentLevel(0, 4)).toBe(2);
    expect(calcOpponentLevel(5, 0)).toBe(5);
    expect(calcOpponentLevel(5, 10)).toBe(10);
    expect(calcOpponentLevel(5, 100)).toBe(10); // teto: jogador + 5
  });

  test("dificuldade relativa ao jogador", () => {
    expect(difficultyFor(1, 3)).toBe("easy");
    expect(difficultyFor(5, 5)).toBe("easy");
    expect(difficultyFor(7, 5)).toBe("medium");
    expect(difficultyFor(10, 5)).toBe("hard");
  });

  test("stats escalam na curva do gainExp sem mutar o original", () => {
    const base = Nexians[0];
    const scaled = scaleNexianToLevel(base, 5);
    expect(scaled.level).toBe(5);
    expect(scaled.stats.hpMax).toBe(base.stats.hpMax + 10);
    expect(scaled.stats.hp).toBe(scaled.stats.hpMax);
    expect(scaled.stats.atk).toBe(base.stats.atk + 5);
    expect(base.level).toBe(0);
  });

  test("deck do oponente melhora por faixa de nível", () => {
    expect(opponentDeckForLevel(1)).toHaveLength(3);
    expect(opponentDeckForLevel(5).length).toBeGreaterThan(3);
    expect(opponentDeckForLevel(12).length).toBeGreaterThan(
      opponentDeckForLevel(5).length
    );
  });
});

describe("Etapa 1 — duração de equipamento e HP de efeito", () => {
  function makePlayerAndNexian() {
    const nexian = new Nexian(JSON.parse(JSON.stringify(Nexians[0])));
    const card = cardByName("Manoplas de Ataque")!; // 5 turnos
    const player = new Player({
      id: "p1",
      name: "Teste",
      nexianSquad: [nexian],
      deckBattle: [card],
      cardsAcquired: [card],
      nexiansAcquired: [],
      bag: [],
      mana: 10,
    });
    return { nexian, card, player };
  }

  test("equipamento nasce com a duração da carta (não 1)", () => {
    const { nexian, card, player } = makePlayerAndNexian();
    const manager = new CardManager(player, nexian, new EffectManager());
    const result = manager.useCard(card, nexian);
    expect(result.success).toBe(true);
    const effect = nexian.activeEffects.find((e) => e.name.includes(card.name));
    expect(effect?.remainingTurns).toBe(card.durationTurns);
  });

  test("HP de efeito aplica uma vez só (sem repetir a cada turno)", () => {
    const nexian = new Nexian(JSON.parse(JSON.stringify(Nexians[0])));
    nexian.stats.hp = nexian.stats.hpMax / 2;
    const manager = new EffectManager();
    manager.applyEffect(
      {
        name: "Cura teste",
        target: "self",
        duration: 3,
        chance: 100,
        description: "",
        statsChanges: [{ stat: "hp", value: 10, type: "percentage" }],
      },
      nexian
    );
    const hpAfterApply = nexian.stats.hp;
    expect(hpAfterApply).toBeGreaterThan(nexian.stats.hpMax / 2);
    manager.processActiveEffects(nexian);
    manager.processActiveEffects(nexian);
    expect(nexian.stats.hp).toBe(hpAfterApply);
  });

  test("DoT com hpPerTurn aplica a cada turno", () => {
    const nexian = new Nexian(JSON.parse(JSON.stringify(Nexians[0])));
    const manager = new EffectManager();
    manager.applyEffect(
      {
        name: "burn",
        target: "enemy",
        duration: 3,
        chance: 100,
        description: "",
        hpPerTurn: true,
        statsChanges: [{ stat: "hp", value: -6, type: "percentage" }],
      },
      nexian
    );
    const hp0 = nexian.stats.hp;
    manager.processActiveEffects(nexian);
    expect(nexian.stats.hp).toBeLessThan(hp0);
  });
});

describe("Evolução difícil (correção do Humberto, 22/12)", () => {
  test("evolução exige sinergia 100 em todos os estágios do roster", () => {
    for (const nexian of Nexians) {
      const thresholds = nexian.evolutionRequirements.map((r) => r.synergy);
      expect(thresholds).toEqual([100, 100, 100]);
    }
  });

  test("vitórias acumulam no jogador (progresso do oponente)", () => {
    const nexian = new Nexian(JSON.parse(JSON.stringify(Nexians[0])));
    const player = new Player({
      id: "p1",
      name: "Teste",
      nexianSquad: [nexian],
      deckBattle: [],
      cardsAcquired: [],
      nexiansAcquired: [],
      bag: [],
      mana: 0,
    });
    expect(player.battleWins).toBe(0);
    player.registerWin();
    player.registerWin();
    expect(player.battleWins).toBe(2);
    expect(player.toDTO().battleWins).toBe(2);
  });
});
