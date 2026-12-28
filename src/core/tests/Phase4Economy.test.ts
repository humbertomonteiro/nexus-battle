import {
  applyEconomyReward,
  ECONOMY,
  dismantleYield,
  emptyEconomy,
  normalizeEconomy,
  regenEnergy,
  rollVictoryEconomy,
} from "../services/Economy";
import { buildSaveFile, parseSaveFile } from "../services/SaveFile";
import { migrateSavedPlayer } from "../services/SaveMigration";
import { Player } from "../entities/Player";
import { Nexian } from "../entities/Nexian";
import { Nexians } from "../../data/NexiansData";
import { cardByName, starterCards } from "../../data/NexianCards";

/** Fase 4 — base economy (Humberto's decisions, 24/12). */

const seq = (values: number[]) => {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
};

describe("migração do save antigo", () => {
  test("bag genérica vira materiais nomeados, vitórias viram moedas", () => {
    const economy = normalizeEconomy(
      undefined,
      [
        { name: "Escama de Drakony", quantity: 2 },
        { name: "Essência Silvestre", quantity: 3 },
        { name: "material", quantity: 4 },
        { name: "desconhecido", quantity: 1 },
      ],
      7,
      1000
    );
    expect(economy.materials["drakony-scale"]).toBe(2); // Fase 8: item de evolução
    expect(economy.materials["elemental-essence"]).toBe(3);
    expect(economy.materials["metal-common"]).toBe(5);
    expect(economy.coins).toBe(70);
    expect(economy.energy).toBe(ECONOMY.energyMax);
  });

  test("migrateSavedPlayer esvazia a bag e cria economia", () => {
    const migrated = migrateSavedPlayer({
      name: "Humberto",
      nexianSquad: [{ name: "Ignis", level: 3 }],
      cardsAcquired: [],
      deckBattle: [],
      bag: [{ name: "Raiz Selvagem", quantity: 2 }],
      battleWins: 5,
    });
    expect(migrated.bag).toEqual([]);
    expect(migrated.economy.materials["fiber-common"]).toBe(2);
    expect(migrated.economy.coins).toBe(50);
  });

  test("economia existente é saneada sem inventar saldo", () => {
    const economy = normalizeEconomy(
      {
        coins: -5,
        jewels: 2.9,
        energy: 999,
        energyUpdatedAt: 0,
        materials: { "metal-common": 3, "nao-existe": 9, "fiber-rare": -1 },
      },
      [{ name: "material", quantity: 10 }],
      99,
      1000
    );
    expect(economy.coins).toBe(0);
    expect(economy.jewels).toBe(2);
    expect(economy.energy).toBe(ECONOMY.energyMax);
    expect(economy.materials).toEqual({ "metal-common": 3 });
  });

  test("o que ele tem hoje conta como visto; conhecido zerado fica", () => {
    const migrated = normalizeEconomy(
      {
        materials: { "metal-common": 3 },
        seenMaterialIds: ["fiber-rare", "nao-existe", "fiber-rare"],
      },
      undefined,
      0,
      1000
    );
    expect(migrated.seenMaterialIds).toEqual(["metal-common", "fiber-rare"]);
    expect(migrated.materials["fiber-rare"]).toBeUndefined();

    const legacy = normalizeEconomy(
      undefined,
      [{ name: "Raiz Selvagem", quantity: 2 }],
      0,
      1000
    );
    expect(legacy.seenMaterialIds).toEqual(["fiber-common"]);
  });

  test("ganhar material descobre o item no save", () => {
    const economy = applyEconomyReward(emptyEconomy(0), {
      coins: 0,
      materials: { "crystal-fire": 1, "nao-existe": 1 },
    });
    expect(economy.seenMaterialIds).toEqual(["crystal-fire"]);
  });
});

describe("drop por dificuldade", () => {
  test("moeda sempre cai e escala com a dificuldade", () => {
    for (const [id, base] of [
      ["easy", 15],
      ["normal", 30],
      ["hard", 50],
      ["elite", 90],
    ] as const) {
      const reward = rollVictoryEconomy(id, ["fire"], seq([0.5, 0.99]));
      expect(reward.coins).toBe(base);
    }
  });

  test("Fácil rende comum; Elite rende lendária e fragmento", () => {
    // coins roll, material chance, family, rarity, essence, crystal, fragment
    const easy = rollVictoryEconomy("easy", ["fire"], seq([0.5, 0.1, 0, 0.1, 0.99, 0.99, 0.99]));
    expect(easy.materials).toEqual({ "metal-common": 1 });

    const elite = rollVictoryEconomy(
      "elite",
      ["darkness"],
      seq([0.5, 0.1, 0, 0.99, 0.1, 0.1, 0, 0.01])
    );
    expect(elite.materials["metal-legendary"]).toBe(2);
    expect(elite.materials["elemental-essence"]).toBe(1);
    expect(elite.materials["crystal-darkness"]).toBe(1);
    expect(elite.materials["corrupted-fragment"]).toBe(1);
  });

  test("Cristal de Vigor cai em quantidade, escalando com a dificuldade", () => {
    // coins, material, essence, vigor rolls: vigor succeeds.
    const normal = rollVictoryEconomy("normal", ["fire"], seq([0.5, 0.99, 0.99, 0.1, 0.99, 0.99]));
    expect(normal.materials["vigor-crystal"]).toBe(2);
    const elite = rollVictoryEconomy("elite", ["fire"], seq([0.5, 0.99, 0.99, 0.1, 0.99, 0.99]));
    expect(elite.materials["vigor-crystal"]).toBe(5);
    const easyMiss = rollVictoryEconomy("easy", ["fire"], seq([0.5, 0.99, 0.99, 0.5, 0.99, 0.99]));
    expect(easyMiss.materials["vigor-crystal"]).toBeUndefined();
  });

  test("sem drop de material quando o roll falha", () => {
    const reward = rollVictoryEconomy("easy", ["fire"], seq([0.5, 0.99, 0.99, 0.99, 0.99]));
    expect(reward.materials).toEqual({});
    expect(reward.coins).toBeGreaterThan(0);
  });
});

describe("energia", () => {
  test("recarrega 1 a cada 10 min até o teto", () => {
    const base = { ...emptyEconomy(0), energy: 10, energyUpdatedAt: 0 };
    expect(regenEnergy(base, 9 * 60 * 1000).energy).toBe(10);
    expect(regenEnergy(base, 35 * 60 * 1000).energy).toBe(13);
    const full = regenEnergy(base, 100 * 60 * 60 * 1000);
    expect(full.energy).toBe(ECONOMY.energyMax);
  });
});

describe("desmontar duplicado", () => {
  const makePlayer = (extra: string[]) =>
    new Player({
      id: "1",
      name: "Humberto",
      nexianSquad: [new Nexian(Nexians[0])],
      deckBattle: starterCards,
      mana: 0,
      bag: [],
      nexiansAcquired: [],
      cardsAcquired: [...starterCards, ...extra.map((n) => cardByName(n)!)],
    });

  test("yield segue família e raridade do card", () => {
    expect(dismantleYield(cardByName("Espada Curta")!)).toEqual({
      materialId: "metal-common",
      quantity: 2,
      materials: [{ materialId: "metal-common", quantity: 2 }],
    });
    expect(dismantleYield(cardByName("Peitoral Leve")!)).toEqual({
      materialId: "leather-common",
      quantity: 2,
      materials: [{ materialId: "leather-common", quantity: 2 }],
    });
    // Biológica devolve o material da categoria: híbrida os dois,
    // elemento só núcleo, raça só fragmento.
    expect(dismantleYield(cardByName("Alma Biológica")!).materials).toEqual([
      { materialId: "corrupted-fragment", quantity: 1 },
      { materialId: "elemental-core", quantity: 1 },
    ]);
    expect(
      dismantleYield(cardByName("Lâmina Ígnea Viva")!).materials
    ).toEqual([{ materialId: "elemental-core", quantity: 1 }]);
    expect(
      dismantleYield(cardByName("Manto da Maré Viva")!).materials
    ).toEqual([{ materialId: "corrupted-fragment", quantity: 1 }]);
  });

  test("desmonta só a cópia sobrando, nunca a do deck/última", () => {
    const player = makePlayer(["Espada Curta"]);
    const gained = player.dismantleDuplicate("Espada Curta");
    expect(gained).toMatchObject({ materialId: "metal-common", quantity: 2 });
    expect(player.economy.materials["metal-common"]).toBe(2);
    expect(player.cardsAcquired.filter((c) => c.name === "Espada Curta")).toHaveLength(1);
    expect(player.dismantleDuplicate("Espada Curta")).toBeNull();
  });
});

describe("exportar/importar save", () => {
  const playerDto = {
    name: "Humberto",
    nexianSquad: [{ name: "Ignis" }],
    cardsAcquired: [],
    economy: { coins: 42 },
  };

  test("roundtrip do arquivo exportado", () => {
    const file = buildSaveFile(playerDto, new Date("2026-12-24T12:00:00Z"));
    const result = parseSaveFile(JSON.stringify(file));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.player.name).toBe("Humberto");
  });

  test("rejeita lixo, outro jogo e versão futura", () => {
    expect(parseSaveFile("não é json").ok).toBe(false);
    expect(parseSaveFile(JSON.stringify({ game: "outro", version: 1, player: playerDto })).ok).toBe(false);
    expect(
      parseSaveFile(
        JSON.stringify({ game: "nexus-battle", version: 99, player: playerDto })
      ).ok
    ).toBe(false);
    expect(parseSaveFile(JSON.stringify({ name: "x" })).ok).toBe(false);
  });

  test("aceita objeto de jogador cru de export antigo", () => {
    expect(parseSaveFile(JSON.stringify(playerDto)).ok).toBe(true);
  });
});
