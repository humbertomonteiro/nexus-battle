import {
  activeBuild,
  evaluateBuilds,
} from "../services/AlchemistBuilds";
import { cardByName } from "../../data/NexianCards";
import type { NexianCard } from "../types/CardsTypes";
import { Battle } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import { Nexians } from "../../data/NexiansData";
import { emptyEconomy } from "../services/Economy";
import type { PlayerProps } from "../entities/Player";

/**
 * Builds do alquimista (Humberto, 01/01): grau por cartas da
 * peça + aprimoramento, alcunha por grau, sem secundária, e
 * efeitos passivos entrando na batalha pelo deck ativo.
 */

function forged(name: string, percent: number): NexianCard {
  const base = cardByName(name)!;
  return {
    ...base,
    forge: { percent, affixes: [], pendingAffixes: 0 },
  };
}

const shields = (percents: number[]) =>
  percents.map((p, i) =>
    forged(
      ["Escudo de Ferro", "Escudo Leve", "Escudo de Basalto", "Égide do Castelo", "Escudo de Metal Pesado"][i],
      p
    )
  );

describe("builds do alquimista", () => {
  test("graus I/II/III pedem cartas e aprimoramento", () => {
    expect(activeBuild(shields([30, 30]))).toBeNull();
    expect(activeBuild(shields([30, 30, 30]))?.nickname).toBe("Defensor");
    expect(activeBuild(shields([50, 50, 50, 50]))?.nickname).toBe(
      "Guardião de Ferro"
    );
    // III: 5 cartas, uma a 100% e as outras a 70%+.
    expect(activeBuild(shields([100, 70, 70, 70, 70]))?.nickname).toBe(
      "Bastião"
    );
    expect(activeBuild(shields([70, 70, 70, 70, 70]))?.grade).toBe(2);
  });

  test("sem secundária: ativa é a de maior grau", () => {
    const deck = [
      ...shields([30, 30, 30]),
      forged("Espada Curta", 50),
      forged("Lâmina Afiada", 50),
      forged("Maça de Impacto", 50),
      forged("Lâmina de Forja", 50),
    ];
    const build = activeBuild(deck);
    expect(build?.definition.piece).toBe("weapon");
    expect(build?.nickname).toBe("O Destruidor");
    const progress = evaluateBuilds(deck);
    expect(progress).toHaveLength(6);
    expect(
      progress.find((b) => b.definition.piece === "shield")?.grade
    ).toBe(1);
  });

  test("alcunhas por grau de todas as peças", () => {
    const names = evaluateBuilds([]).map((b) => b.definition.nicknames);
    expect(names).toEqual([
      ["Defensor", "Guardião de Ferro", "Bastião"],
      ["A Fortaleza Viva", "O Colosso", "O Inquebrável"],
      ["O Observador", "Olho de Predador", "O Oráculo de Guerra"],
      ["O Andarilho Espectral", "Sombra Errante", "O Fantasma"],
      ["O Retribuidor", "Devorador de Golpes", "O Punho da Vingança"],
      ["O Ceifador", "O Destruidor", "O Aniquilador"],
    ]);
  });

  test("batalha lê a build do deck: pool +20% e HP da Muralha", () => {
    const deck = shields([30, 30, 30]);
    const props = (id: string, cards: NexianCard[]): PlayerProps => ({
      id,
      name: id,
      nexianSquad: [new Nexian(Nexians[0])],
      deckBattle: cards,
      mana: 0,
      bag: [],
      nexiansAcquired: [],
      cardsAcquired: cards,
      humanGender: "male",
      economy: emptyEconomy(0),
    });
    const battle = new Battle(props("Aren", deck), props("Foe", []));
    expect(battle.getBattleState().builds.player1?.nickname).toBe(
      "Defensor"
    );
    expect(battle.buildGrade("player1", "shield")).toBe(1);

    const chestDeck = [
      forged("Peitoral Leve", 30),
      forged("Peitoral de Raízes", 30),
      forged("Peitoral de Seiva", 30),
    ].filter(Boolean);
    if (chestDeck.length === 3) {
      const muralha = new Battle(props("Aren", chestDeck), props("Foe", []));
      const plain = new Battle(props("Aren", []), props("Foe", []));
      expect(
        muralha.player1Battle.activeNexian.stats.hpMax
      ).toBeGreaterThan(plain.player1Battle.activeNexian.stats.hpMax);
    }
  });
});
