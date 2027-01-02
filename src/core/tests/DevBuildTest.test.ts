import { readFileSync } from "node:fs";
import { Battle } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import { Nexians } from "../../data/NexiansData";
import { starterCards } from "../../data/NexianCards";
import {
  BUILD_DEFINITIONS,
  activeBuild,
  buildPieceOf,
  evaluateBuilds,
} from "../services/AlchemistBuilds";
import {
  makeDevBuildTestDeck,
  type DevBuildGrade,
} from "../services/DevBuildTest";
import { emptyEconomy } from "../services/Economy";

function makePlayer(devAllCards = true): Player {
  return new Player({
    id: "1",
    name: "Humberto Araújo",
    nexianSquad: [new Nexian(Nexians[0])],
    deckBattle: starterCards,
    mana: 0,
    bag: [],
    nexiansAcquired: [],
    cardsAcquired: starterCards,
    humanGender: "male",
    economy: { ...emptyEconomy(0), coins: 40 },
    cardForge: {
      "Espada Curta": { percent: 10, affixes: [], pendingAffixes: 0 },
    },
    decks: [
      {
        id: "starter",
        name: "Deck Iniciante",
        cards: starterCards.map((card) => card.name),
      },
      { id: "deck-2", name: "Deck 2", cards: [] },
      { id: "deck-3", name: "Deck 3", cards: [] },
    ],
    activeDeckId: "starter",
    devAllCards,
  });
}

describe("painel DEV de builds", () => {
  test.each(
    BUILD_DEFINITIONS.flatMap((definition) =>
      ([1, 2, 3] as DevBuildGrade[]).map((grade) => ({
        definition,
        grade,
      }))
    )
  )("$definition.label grau $grade monta requisito exato", ({ definition, grade }) => {
    const deck = makeDevBuildTestDeck(definition.piece, grade);
    const percents = deck
      .filter((card) => buildPieceOf(card) === definition.piece)
      .map((card) => card.forge?.percent ?? 0)
      .sort((a, b) => b - a);

    expect(deck).toHaveLength(14);
    expect(new Set(deck.map((card) => card.name)).size).toBe(14);
    expect(percents).toEqual(
      grade === 1
        ? [30, 30, 30]
        : grade === 2
          ? [50, 50, 50, 50]
          : [100, 70, 70, 70, 70]
    );
    expect(activeBuild(deck, definition.piece)).toMatchObject({
      grade,
      nickname: definition.nicknames[grade - 1],
    });
    expect(
      evaluateBuilds(deck).filter((build) => build.grade > 0)
    ).toHaveLength(1);
    expect(deck.every((card) => card.devOnly)).toBe(true);
  });

  test("aplicar ativa alcunha e batalha sem contaminar o save", () => {
    const player = makePlayer();
    const realDeckNames = starterCards.map((card) => card.name);
    const beforeProps = player.toProps();
    const beforeDTO = player.toDTO();

    expect(player.setDevBuildTest("weapon", 3)).toBe(true);
    expect(player.activeBuild).toMatchObject({
      grade: 3,
      nickname: "O Aniquilador",
    });
    expect(player.displayName).toBe("Humberto, O Aniquilador");
    expect(player.deckBattle).toHaveLength(14);
    expect(player.decks[0].resolved).toEqual(player.deckBattle);

    const foe: PlayerProps = {
      id: "2",
      name: "Foe",
      nexianSquad: [new Nexian(Nexians[1])],
      deckBattle: [],
      mana: 0,
      bag: [],
      nexiansAcquired: [],
      cardsAcquired: [],
      humanGender: "male",
      economy: emptyEconomy(0),
    };
    const battle = new Battle(player, foe);
    expect(battle.getBattleState().builds.player1).toMatchObject({
      grade: 3,
      nickname: "O Aniquilador",
    });
    expect(battle.buildGrade("player1", "weapon")).toBe(3);

    expect(player.toProps().deckBattle.map((card) => card.name)).toEqual(
      realDeckNames
    );
    expect(player.toDTO().deckBattle.map((card) => card.name)).toEqual(
      realDeckNames
    );
    expect(player.toProps().decks).toEqual(beforeProps.decks);
    expect(player.toDTO().decks).toEqual(beforeDTO.decks);
    expect(player.toProps().cardForge).toEqual(beforeProps.cardForge);
    expect(player.toDTO().cardForge).toEqual(beforeDTO.cardForge);
    expect(player.toProps().cardsAcquired).toEqual(beforeProps.cardsAcquired);
    expect(player.toDTO().economy?.coins).toBe(40);
    expect(JSON.stringify(player.toDTO())).not.toContain("devBuildTest");
  });

  test("limpar, trocar deck e desligar DEV voltam ao estado real", () => {
    const player = makePlayer();
    player.setDevBuildTest("shield", 2);
    player.clearDevBuildTest();
    expect(player.devBuildTest).toBeNull();
    expect(player.deckBattle.map((card) => card.name)).toEqual(
      starterCards.map((card) => card.name)
    );

    player.setDevBuildTest("helmet", 1);
    expect(player.setActiveDeck("deck-2")).toBe(true);
    expect(player.devBuildTest).toBeNull();

    player.setDevBuildTest("greaves", 1);
    player.setDevAllCards(false);
    expect(player.devBuildTest).toBeNull();
    expect(player.setDevBuildTest("greaves", 1)).toBe(false);
  });

  test("recompensas de treino e história são bloqueadas no teste", () => {
    const arena = readFileSync(
      "src/pages/BattleArena/index.tsx",
      "utf8"
    );
    expect(arena).toContain("if (player.devBuildTest) return;");
    expect(arena).toContain("coins: 0");
    expect(arena).toContain("firstCompletion: false");
  });
});
