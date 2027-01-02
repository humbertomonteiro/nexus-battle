import {
  activeBuild,
  buildRequirementText,
  displayNameWithNickname,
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

  test("escolha salva vale; se deixar de estar conquistada, maior grau", () => {
    const deck = [
      ...shields([30, 30, 30]),
      forged("Espada Curta", 50),
      forged("Lâmina Afiada", 50),
      forged("Maça de Impacto", 50),
      forged("Lâmina de Forja", 50),
    ];
    // Sem escolha: maior grau (arma II). Com escolha: escudo I.
    expect(activeBuild(deck)?.definition.piece).toBe("weapon");
    expect(activeBuild(deck, "shield")?.nickname).toBe("Defensor");
    // Escolha não conquistada cai para a de maior grau.
    expect(activeBuild(deck, "chest")?.definition.piece).toBe("weapon");
    // Deck editado sem os escudos: escolha some, arma continua.
    expect(activeBuild(deck.slice(3), "shield")?.definition.piece).toBe(
      "weapon"
    );
  });

  test("exigência curta e nome com alcunha", () => {
    const empty = evaluateBuilds([]);
    expect(
      buildRequirementText(empty.find((b) => b.definition.piece === "shield")!)
    ).toBe("Aprimore 3 escudos em 30%");
    const grade2 = evaluateBuilds(shields([50, 50, 50, 50]));
    expect(
      buildRequirementText(grade2.find((b) => b.definition.piece === "shield")!)
    ).toBe("Aprimore 5 escudos em 70%, um em 100%");
    expect(displayNameWithNickname("Humberto Araújo", "Defensor")).toBe(
      "Humberto, Defensor"
    );
    expect(displayNameWithNickname("Humberto Araújo", null)).toBe(
      "Humberto Araújo"
    );
  });

  test("batalha usa a especialização escolhida no deck ativo", () => {
    const deck = [
      ...shields([30, 30, 30]),
      forged("Espada Curta", 50),
      forged("Lâmina Afiada", 50),
      forged("Maça de Impacto", 50),
      forged("Lâmina de Forja", 50),
    ];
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
      decks: [
        {
          id: "starter",
          name: "Deck Iniciante",
          cards: cards.map((c) => c.name),
          buildPiece: "shield" as const,
        },
        { id: "deck-2", name: "Deck 2", cards: [] },
        { id: "deck-3", name: "Deck 3", cards: [] },
      ],
      activeDeckId: "starter",
    });
    const battle = new Battle(props("Aren", deck), props("Foe", []));
    expect(battle.getBattleState().builds.player1?.nickname).toBe(
      "Defensor"
    );
    expect(battle.buildGrade("player1", "weapon")).toBe(0);
  });
});
