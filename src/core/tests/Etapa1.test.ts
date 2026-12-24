import {
  CARD_DROP_CHANCES,
  isCorruptedCard,
  rollVictoryCardDrop,
} from "../services/CardReward";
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

describe("recompensa — drop ocasional por raridade (22/12)", () => {
  test("maioria das vitórias não dropa carta", () => {
    let drops = 0;
    const trials = 2000;
    for (let seed = 1; seed <= trials; seed++) {
      if (rollVictoryCardDrop([], seededRng(seed))) drops++;
    }
    const rate = drops / trials;
    expect(rate).toBeGreaterThan(0.15);
    expect(rate).toBeLessThan(0.4); // ~26% esperado
  });

  test("comum dropa muito mais que lendária e corrompida", () => {
    const counts = { common: 0, rare: 0, legendary: 0, corrupted: 0 };
    for (let seed = 1; seed <= 4000; seed++) {
      const card = rollVictoryCardDrop([], seededRng(seed * 3));
      if (card) counts[card.rarity]++;
    }
    expect(counts.common).toBeGreaterThan(counts.rare * 2);
    expect(counts.rare).toBeGreaterThan(counts.legendary * 2);
    expect(counts.legendary).toBeGreaterThan(counts.corrupted);
    expect(CARD_DROP_CHANCES.common).toBeGreaterThan(CARD_DROP_CHANCES.rare);
  });

  test("prefere carta que o jogador ainda não tem", () => {
    const allButOne = ["Espada Curta"];
    // rng fixo caindo na faixa comum várias vezes: nunca repete a possuída
    // enquanto houver comum nova.
    for (let seed = 1; seed <= 200; seed++) {
      const card = rollVictoryCardDrop(allButOne, seededRng(seed));
      if (card?.rarity === "common") expect(card.name).not.toBe("Espada Curta");
    }
    expect(isCorruptedCard({ corrupted: true } as never)).toBe(true);
    expect(isCorruptedCard({ rarity: "corrupted" } as never)).toBe(true);
  });
});

describe("Etapa 1 — oponente que escala", () => {
  test("mesmo nível do jogador, no máximo +1 (rebalanceado 23/12)", () => {
    // Antes: +1 a cada 2 vitórias, teto +5 — no nível 3 o oponente
    // vinha nível 6 e estava muito difícil vencer.
    expect(calcOpponentLevel(0, 0)).toBe(1);
    expect(calcOpponentLevel(3, 6)).toBe(3);
    expect(calcOpponentLevel(3, 9)).toBe(3);
    expect(calcOpponentLevel(3, 10)).toBe(4); // +1 só após 10 vitórias
    expect(calcOpponentLevel(5, 100)).toBe(6); // teto: jogador + 1
    expect(calcOpponentLevel(20, 100)).toBe(21);
  });

  test("dificuldade relativa ao jogador", () => {
    expect(difficultyFor(1, 3)).toBe("easy");
    expect(difficultyFor(5, 5)).toBe("medium");
    expect(difficultyFor(6, 5)).toBe("hard");
  });

  test("stats escalam na curva do gainExp sem mutar o original", () => {
    const base = Nexians[0];
    const scaled = scaleNexianToLevel(base, 5);
    expect(scaled.level).toBe(5);
    expect(scaled.stats.hpMax).toBe(base.stats.hpMax + 10);
    expect(scaled.stats.hp).toBe(scaled.stats.hpMax);
    expect(scaled.stats.physicalAtk).toBe(base.stats.physicalAtk + 5);
    expect(base.level).toBe(0);
  });

  test("deck do oponente melhora por faixa de nível", () => {
    // Treino começa com 10 cartas, equivalente ao inicial do jogador.
    expect(opponentDeckForLevel(1)).toHaveLength(10);
    expect(opponentDeckForLevel(5)).toHaveLength(10);
    expect(opponentDeckForLevel(12).length).toBeGreaterThan(
      opponentDeckForLevel(5).length
    );
  });
});

describe("Etapa 1 — duração de equipamento e HP de efeito", () => {
  function makePlayerAndNexian() {
    const nexian = new Nexian(JSON.parse(JSON.stringify(Nexians[0])));
    const card = cardByName("Manoplas de Ferro")!; // 5 turnos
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
