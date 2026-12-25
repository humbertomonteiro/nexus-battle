import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  ALL_CARDS,
  cardByName,
  starterCards,
  CARD_TYPE_ORDER,
} from "../../data/NexianCards";
import { Nexians } from "../../data/NexiansData";
import { Battle, synergyGlowTier, REACTION_WINDOW_MS } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import type { PlayerProps } from "../entities/Player";
import { migrateCard, migrateSavedPlayer } from "../services/SaveMigration";
import { opponentDeckForLevel } from "../services/OpponentScaling";
import ReactionCountdown from "../../ui/ReactionCountdown";

// Rodada 23/12 (decisões do Humberto): fim do tipo proteção com as 3
// cartas transformadas, sinergia com brilho por patamar e evolução
// automática a 100, rara/lendária barata de pouca duração, deck
// inicial de 10 para os dois lados e reação com tempo (~5s).

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function makeProps(
  name: string,
  vel: number,
  deckNames: string[] = []
): PlayerProps {
  const props = JSON.parse(JSON.stringify(Nexians[0]));
  props.name = `${name}Nex`;
  props.stats.vel = vel;
  props.stats.hp = 999;
  props.stats.hpMax = 999;
  const nexian = new Nexian(props);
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
    humanLevel: 0,
  };
}

describe("fim do tipo proteção: 3 tipos, 6 slots, 3 cartas transformadas", () => {
  test("nenhuma carta de proteção/barreira; reação só com escudo", () => {
    expect(CARD_TYPE_ORDER).toEqual(["weapon", "shield", "armor"]);
    const slots = new Set(ALL_CARDS.map((c) => c.slot));
    expect([...slots].sort()).toEqual(
      ["arms", "chest", "head", "leftHand", "legs", "rightHand"].sort()
    );
    const names = ALL_CARDS.map((c) => c.name);
    for (const gone of ["Sincronia Vital", "Barreira de Pedra", "Casulo de Emergência"]) {
      expect(names).not.toContain(gone);
    }
    for (const card of ALL_CARDS) {
      if (card.reactive) expect(card.cardType).toBe("shield");
    }
    expect(ALL_CARDS).toHaveLength(41);
  });

  test("as 3 transformadas têm nome, tipo e efeito próprios", () => {
    const passos = cardByName("Passos Sincronizados")!;
    // Fase 1: movimento virou perneiras; guarda do humano virou crítico.
    expect(passos.cardType).toBe("armor");
    expect(passos.armorSubclass).toBe("greaves");
    expect(passos.slot).toBe("legs");
    expect(passos.statsChanges.some((c) => c.stat === "critical" && c.value > 0)).toBe(true);
    expect(passos.statsChanges.some((c) => c.stat === "vel" && c.value > 0)).toBe(true);

    const basalto = cardByName("Escudo de Basalto")!;
    expect(basalto.cardType).toBe("shield");
    expect(basalto.slot).toBe("leftHand");
    expect(basalto.reactive).toBe(true);
    expect(basalto.resistancePool).toBe(40);
    // Peso real: o custo de mão/velocidade que a barreira não tinha.
    expect(basalto.statsChanges.some((c) => c.stat === "vel" && c.value < 0)).toBe(true);

    const casulo = cardByName("Armadura Casulo")!;
    expect(casulo.cardType).toBe("armor");
    expect(casulo.armorSubclass).toBe("chestplate");
    expect(casulo.slot).toBe("chest");
    expect(casulo.reactive).toBeFalsy();
    expect(casulo.statsChanges.some((c) => c.stat === "def" && c.value >= 10)).toBe(true);
  });

  test("migração: quem tinha as antigas recebe as transformadas (coleção e deck)", () => {
    expect(migrateCard({ name: "Sincronia Vital" })?.name).toBe("Passos Sincronizados");
    expect(migrateCard({ name: "Barreira de Pedra" })?.name).toBe("Escudo de Basalto");
    expect(migrateCard({ name: "Casulo de Emergência" })?.name).toBe("Armadura Casulo");
    // Cadeias antigas também pousam nas transformadas.
    expect(migrateCard({ name: "Cura Sinérgica" })?.name).toBe("Passos Sincronizados");
    expect(migrateCard({ name: "Barreira Pessoal" })?.name).toBe("Escudo de Basalto");
    expect(migrateCard({ name: "Elixir da Vida Eterna" })?.name).toBe("Armadura Casulo");

    const old = ["Sincronia Vital", "Barreira de Pedra", "Casulo de Emergência"];
    const migrated = migrateSavedPlayer({
      id: "old",
      name: "Humberto",
      mana: 0,
      bag: [],
      nexianSquad: [JSON.parse(JSON.stringify(Nexians[0]))],
      nexiansAcquired: [],
      cardsAcquired: old.map((name) => ({ name })),
      deckBattle: old.map((name) => ({ name })),
    });
    const collection = migrated.cardsAcquired.map((c) => c.name);
    const deck = migrated.deckBattle.map((c) => c.name);
    for (const transformed of ["Passos Sincronizados", "Escudo de Basalto", "Armadura Casulo"]) {
      expect(collection).toContain(transformed);
      expect(deck).toContain(transformed);
    }
  });
});

describe("sinergia: brilho por patamar e evolução automática", () => {
  // Deterministic rolls: no dodge/critical — synergy gains from
  // landed hits were flaky when the strike missed.
  beforeEach(() => {
    jest.spyOn(Math, "random").mockReturnValue(0.99);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });
  test("patamares: até 30 nada, >30 leve, >60 forte", () => {
    expect(synergyGlowTier(0)).toBe(0);
    expect(synergyGlowTier(30)).toBe(0);
    expect(synergyGlowTier(31)).toBe(1);
    expect(synergyGlowTier(60)).toBe(1);
    expect(synergyGlowTier(61)).toBe(2);
    expect(synergyGlowTier(100)).toBe(2);
  });

  test("estado da batalha expõe o patamar conforme a sinergia sobe", () => {
    const battle = new Battle(
      makeProps("A", 18, ["Peitoral Leve", "Elmo de Ferro", "Lente de Mira", "Espada Curta", "Manoplas de Ferro"]),
      makeProps("B", 10)
    );
    const deck = battle.getBattleState().player1.deckBattle;
    expect(battle.getBattleState().synergyGlow.player1).toBe(0);
    // Round 1: 1 carta comum de 1 (+11). Round 2: +11 = 22... joga
    // também acertando (+5) para cruzar os patamares.
    battle.executeCardAction("player1", deck[0]); // +11
    battle.executeSkillAction("player1", battle.getAvailableSkills("player1")[0]); // +5 = 16
    battle.executePassAction("player2");
    battle.executeCardAction("player1", deck[1]); // +11 = 27
    battle.executeSkillAction("player1", battle.getAvailableSkills("player1")[0]); // +5 = 32
    expect(battle.getBattleState().battleSynergy.player1).toBeGreaterThan(30);
    expect(battle.getBattleState().synergyGlow.player1).toBe(1);
    battle.executePassAction("player2");
    battle.executeCardAction("player1", deck[2]); // +11
    battle.executeCardAction("player1", deck[3]); // +11 (mana do round 3)
    battle.executeSkillAction("player1", battle.getAvailableSkills("player1")[0]); // +5
    battle.executePassAction("player2");
    battle.executeCardAction("player1", deck[4]); // +13: cruza os 60
    expect(battle.getBattleState().battleSynergy.player1).toBeGreaterThan(60);
    expect(battle.getBattleState().synergyGlow.player1).toBe(2);
  });

  test("chegar a 100 evolui na hora, sem mana e sem pergunta; uma vez só", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.99);
    const battle = new Battle(
      makeProps("A", 18, [
        "Peitoral Leve", "Escudo de Ferro", "Lente de Mira",
        "Espada Curta", "Manoplas de Ferro", "Passos Sincronizados",
      ]),
      makeProps("B", 10)
    );
    const deck = battle.getBattleState().player1.deckBattle;
    let evolvedAtRound = 0;
    for (let round = 1; round <= 6; round++) {
      battle.executeCardAction("player1", deck[round - 1]);
      const manaBeforeHit = battle.getBattleState().player1.mana;
      const hit = battle.executeSkillAction(
        "player1",
        battle.getAvailableSkills("player1")[0]
      );
      if (hit.messages.join(" ").includes("NEX EVOLUTION")) {
        evolvedAtRound = round;
        // Evoluir não cobrou mana nenhuma.
        expect(battle.getBattleState().player1.mana).toBe(manaBeforeHit);
      }
      battle.executePassAction("player2");
    }
    expect(evolvedAtRound).toBe(6);
    const state = battle.getBattleState();
    expect(state.player1.activeNexian.stage).toBe(2);
    expect(state.evolvedThisBattle.player1).toBe(true);
    expect(battle.canEvolve("player1")).toBe(false);
    jest.restoreAllMocks();
  });
});

describe("rara/lendária barata de pouca duração", () => {
  test("existe a faixa: rara 2 de mana e lendária 3-4, durando 3-4 rounds (25/12)", () => {
    const cheapRare = ALL_CARDS.filter(
      (c) => c.rarity === "rare" && c.manaCost === 2
    );
    const cheapLegendary = ALL_CARDS.filter(
      (c) => c.rarity === "legendary" && c.manaCost <= 4
    );
    expect(cheapRare.map((c) => c.name).sort()).toEqual([
      "Botas de Impulso",
      "Escudo de Basalto",
      "Espada Sombria",
      "Lâminas Gêmeas",
    ]);
    expect(cheapLegendary.map((c) => c.name).sort()).toEqual([
      "Armadura Casulo",
      "Espada Colossal",
      "Lâmina de Forja",
      "Égide do Castelo",
    ]);
    for (const card of [...cheapRare, ...cheapLegendary]) {
      expect(card.durationTurns).toBeGreaterThanOrEqual(3);
      expect(card.durationTurns).toBeLessThanOrEqual(4);
      if (card.manaCost <= 3) expect(card.durationTurns).toBe(3);
    }
    // E continua existindo lendária cara e longa para o fim de jogo.
    expect(
      ALL_CARDS.some(
        (c) => c.rarity === "legendary" && c.manaCost >= 6 && c.durationTurns >= 4
      )
    ).toBe(true);
  });
});

describe("deck inicial de 10 para cada um", () => {
  test("inicial: 10 cartas, todos os slots, escudo de reação, perneiras e uma rara", () => {
    expect(starterCards).toHaveLength(10);
    const slots = new Set(starterCards.map((c) => c.slot));
    expect(slots.size).toBe(6);
    expect(starterCards.some((c) => c.cardType === "shield" && c.reactive)).toBe(true);
    expect(starterCards.some((c) => c.armorSubclass === "greaves")).toBe(true);
    expect(starterCards.some((c) => c.cardType === "weapon" && !c.twoHanded)).toBe(true);
    expect(starterCards.some((c) => c.cardType === "armor")).toBe(true);
    expect(starterCards.filter((c) => c.rarity === "rare")).toHaveLength(1);
    expect(starterCards.map((c) => c.manaCost).sort()).toEqual([
      1, 1, 1, 1, 1, 2, 2, 2, 2, 2,
    ]);
  });

  test("oponente de treino começa com 10 equivalentes em força", () => {
    const opponent = opponentDeckForLevel(1);
    expect(opponent).toHaveLength(10);
    const curve = (cards: typeof opponent) =>
      cards.map((c) => c.manaCost).sort((a, b) => a - b);
    expect(curve(opponent)).toEqual(curve(starterCards));
    expect(opponent.filter((c) => c.rarity === "rare")).toHaveLength(1);
    expect(opponent.some((c) => c.cardType === "shield" && c.reactive)).toBe(true);
  });

  test("save da era das 5 cartas é completado para 10 na coleção e no deck", () => {
    const oldStarter = ["Peitoral Leve", "Escudo de Ferro", "Lente de Mira", "Garra Dilaceradora", "Sincronia Vital"];
    const migrated = migrateSavedPlayer({
      id: "old",
      name: "Humberto",
      mana: 0,
      bag: [],
      nexianSquad: [JSON.parse(JSON.stringify(Nexians[0]))],
      nexiansAcquired: [],
      cardsAcquired: oldStarter.map((name) => ({ name })),
      deckBattle: oldStarter.map((name) => ({ name })),
    });
    expect(migrated.cardsAcquired.length).toBeGreaterThanOrEqual(10);
    expect(migrated.deckBattle).toHaveLength(10);
    // A Sincronia antiga virou Passos e continua no deck.
    expect(migrated.deckBattle.map((c) => c.name)).toContain("Passos Sincronizados");
  });
});

describe("reação com tempo (~5s)", () => {
  // Deterministic rolls: no dodge/critical — synergy gains from
  // landed hits were flaky when the strike missed.
  beforeEach(() => {
    jest.spyOn(Math, "random").mockReturnValue(0.99);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });
  test("janela anuncia 5s; expirar (pass) resolve o golpe; usar fecha na hora", () => {
    const shield = cardByName("Escudo de Ferro")!;
    const battle = new Battle(
      makeProps("A", 18),
      makeProps("B", 10, ["Escudo de Ferro"])
    );
    battle.executePassAction("player1");
    battle.executePassAction("player2"); // round 2: B guardou mana
    battle.executePassAction("player1");
    battle.executePassAction("player2"); // round 3
    const declared = battle.executeSkillAction(
      "player1",
      battle.getAvailableSkills("player1")[0]
    );
    expect(declared.pendingReaction).toBe(true);
    const pending = battle.getPendingReaction()!;
    expect(pending.windowMs).toBe(REACTION_WINDOW_MS);
    expect(pending.windowMs).toBe(0); // sem tempo (25/12)
    expect(pending.reactiveCards.map((c) => c.name)).toEqual(["Escudo de Ferro"]);

    // Timer expirou = pass: o golpe acerta e a janela fecha.
    const hpBefore = battle.getBattleState().player2.activeNexian.stats.hp;
    const expired = battle.resolveReaction("player2", { type: "pass" });
    expect(battle.getPendingReaction()).toBeNull();
    expect(expired.defenseAbsorbed ?? 0).toBe(0);
    expect(battle.getBattleState().player2.activeNexian.stats.hp).toBeLessThan(hpBefore);
    // Resolver de novo não resolve duas vezes.
    const again = battle.resolveReaction("player2", { type: "pass" });
    expect(again.success).toBe(false);
    expect(again.messages.join(" ")).toContain("Não há ataque aguardando");

    // Usar o escudo fecha a janela na hora e absorve.
    battle.executePassAction("player2");
    battle.executePassAction("player1");
    battle.executePassAction("player2");
    const declared2 = battle.executeSkillAction(
      "player1",
      battle.getAvailableSkills("player1")[0]
    );
    expect(declared2.pendingReaction).toBe(true);
    expect(battle.getPendingReaction()!.id).toBeGreaterThan(pending.id);
    const used = battle.resolveReaction("player2", {
      type: "reactive",
      card: shield,
    });
    expect(battle.getPendingReaction()).toBeNull();
    expect(used.defenseAbsorbed).toBeGreaterThan(0);
  });

  describe("componente de contagem", () => {
    let container: HTMLDivElement;
    let root: Root;
    beforeEach(() => {
      jest.useFakeTimers();
      container = document.createElement("div");
      document.body.appendChild(container);
      root = createRoot(container);
    });
    afterEach(async () => {
      await act(async () => root.unmount());
      container.remove();
      jest.useRealTimers();
    });

    test("conta para baixo, expira uma vez só e limpa ao desmontar", async () => {
      const onExpire = jest.fn();
      await act(async () => {
        root.render(<ReactionCountdown windowMs={5000} onExpire={onExpire} />);
      });
      expect(container.textContent).toContain("5.0s");
      await act(async () => {
        jest.advanceTimersByTime(2000);
      });
      expect(container.textContent).toContain("3.0s");
      expect(onExpire).not.toHaveBeenCalled();
      await act(async () => {
        jest.advanceTimersByTime(3000);
      });
      expect(onExpire).toHaveBeenCalledTimes(1);
      await act(async () => {
        jest.advanceTimersByTime(5000);
      });
      expect(onExpire).toHaveBeenCalledTimes(1);
    });

    test("usar a tempo desmonta e o timer não vaza para o próximo golpe", async () => {
      const onExpire = jest.fn();
      await act(async () => {
        root.render(<ReactionCountdown windowMs={5000} onExpire={onExpire} />);
      });
      await act(async () => {
        jest.advanceTimersByTime(4000);
      });
      await act(async () => root.unmount());
      await act(async () => {
        jest.advanceTimersByTime(10000);
      });
      expect(onExpire).not.toHaveBeenCalled();
      // Nova janela (novo golpe) começa cheia de novo.
      root = createRoot(container);
      await act(async () => {
        root.render(<ReactionCountdown windowMs={5000} onExpire={onExpire} />);
      });
      expect(container.textContent).toContain("5.0s");
    });
  });
});
