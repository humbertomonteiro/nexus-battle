import { Player } from "../entities/Player";
import { Nexian } from "../entities/Nexian";
import { Nexians } from "../../data/NexiansData";
import { cardByName, starterCards } from "../../data/NexianCards";
import { emptyEconomy } from "../services/Economy";
import {
  affixSteps,
  applyForge,
  forgeCapacity,
  forgeCost,
  normalizeCardForge,
} from "../services/Forge";
import { cardSynergyGain } from "../services/CardManager";
import { migrateSavedPlayer } from "../services/SaveMigration";

/** Fase 5 — Forja I (decisões do Humberto, 25/12). */

const richEconomy = () => ({
  ...emptyEconomy(0),
  coins: 100000,
  jewels: 50,
  materials: {
    "metal-common": 99, "metal-rare": 99, "metal-legendary": 99,
    "fiber-common": 99, "fiber-rare": 99, "fiber-legendary": 99,
    "leather-common": 99, "leather-rare": 99, "leather-legendary": 99,
    "corrupted-fragment": 99,
  },
});

function makePlayer(cards = starterCards) {
  return new Player({
    id: "1", name: "Humberto",
    nexianSquad: [new Nexian(Nexians[0])],
    deckBattle: cards, mana: 0, bag: [], nexiansAcquired: [],
    cardsAcquired: cards, humanGender: "male",
    economy: richEconomy(),
  });
}

describe("degraus e portão por capacidade", () => {
  test("comum 5, rara 7, lendária/corrompida 10; afixo no meio e no teto", () => {
    expect(affixSteps(cardByName("Espada Curta")!)).toEqual([3, 5]);
    expect(affixSteps(cardByName("Espada Sombria")!)).toEqual([4, 7]);
    expect(affixSteps(cardByName("Lâmina de Forja")!)).toEqual([5, 10]);
    expect(affixSteps(cardByName("Alma Corrompida")!)).toEqual([5, 10]);
  });

  test("até nível 10 alcança 30%, até 30 alcança 70%, depois o máximo", () => {
    const common = cardByName("Espada Curta")!;
    expect(forgeCapacity(common, 1)).toBe(1);
    expect(forgeCapacity(common, 10)).toBe(1);
    expect(forgeCapacity(common, 11)).toBe(3);
    expect(forgeCapacity(common, 30)).toBe(3);
    expect(forgeCapacity(common, 31)).toBe(5);
    const legendary = cardByName("Lâmina de Forja")!;
    expect(forgeCapacity(legendary, 5)).toBe(3);
    expect(forgeCapacity(legendary, 20)).toBe(7);
    expect(forgeCapacity(legendary, 40)).toBe(10);
  });
});

describe("inteiros no efeito principal", () => {
  test("Espada Curta +1: +12% vira +13%, sem porcentagem sobre porcentagem", () => {
    const forged = applyForge(cardByName("Espada Curta")!, { level: 1, affixes: [] });
    expect(forged.statsChanges[0].value).toBe(13);
    expect(forged.statsChanges[1].value).toBe(4);
    expect(forged.forge).toEqual({ level: 1, steps: 5, affixes: [] });
  });

  test("escudo ganha resistência inteira; corrompida melhora todos os positivos", () => {
    const shield = applyForge(cardByName("Escudo de Ferro")!, { level: 2, affixes: [] });
    expect(shield.resistancePool).toBe(28);
    const corrupted = applyForge(cardByName("Alma Corrompida")!, { level: 2, affixes: [] });
    expect(corrupted.statsChanges[0].value).toBe(41);
    expect(corrupted.statsChanges[1].value).toBe(26);
  });

  test("afixos: duradouro +1 rodada, leve −1 mana, sinérgico +5 sinergia", () => {
    const durable = applyForge(cardByName("Garra Dilaceradora")!, { level: 3, affixes: ["durable"] });
    expect(durable.durationTurns).toBe(5);
    const light = applyForge(cardByName("Garra Dilaceradora")!, { level: 3, affixes: ["light"] });
    expect(light.manaCost).toBe(1);
    const synergic = applyForge(cardByName("Garra Dilaceradora")!, { level: 3, affixes: ["synergic"] });
    expect(cardSynergyGain(synergic)).toBe(cardSynergyGain(cardByName("Garra Dilaceradora")!) + 5);
    const corruptedLight = applyForge(cardByName("Alma Corrompida")!, { level: 5, affixes: ["light"] });
    expect(corruptedLight.hpCostPercent).toBe(24);
  });
});

describe("custos por raridade", () => {
  test("comum fácil; lendária só gasta joia nos últimos degraus", () => {
    expect(forgeCost(cardByName("Espada Curta")!, 0)).toMatchObject({
      materialId: "metal-common", material: 2, coins: 20, jewels: 0,
    });
    const legendary = cardByName("Lâmina de Forja")!;
    expect(forgeCost(legendary, 6)?.jewels).toBe(0);
    expect(forgeCost(legendary, 7)?.jewels).toBe(1);
    expect(forgeCost(legendary, 9)?.jewels).toBe(3);
    expect(forgeCost(legendary, 10)).toBeNull();
  });

  test("corrompida forja com fragmento, não material da família", () => {
    expect(forgeCost(cardByName("Alma Corrompida")!, 0)?.materialId)
      .toBe("corrupted-fragment");
  });
});

describe("forjar pelo jogador", () => {
  test("nível 1 já forja +1 e paga o custo; portão trava o +2", () => {
    const player = makePlayer();
    expect(player.forgeCard("Espada Curta", 1)).toEqual({ ok: true, level: 1 });
    expect(player.economy.coins).toBe(100000 - 20);
    expect(player.economy.materials["metal-common"]).toBe(97);
    const gated = player.forgeCard("Espada Curta", 1);
    expect(gated.ok).toBe(false);
    if (!gated.ok) expect(gated.reason).toContain("alcança 1/5");
    const inDeck = player.deckBattle.find((c) => c.name === "Espada Curta")!;
    expect(inDeck.forge?.level).toBe(1);
    expect(inDeck.statsChanges[0].value).toBe(13);
  });

  test("degrau de afixo exige escolha e grava o afixo", () => {
    const player = makePlayer();
    player.forgeCard("Espada Curta", 40);
    player.forgeCard("Espada Curta", 40);
    expect(player.forgeCard("Espada Curta", 40).ok).toBe(false);
    expect(player.forgeCard("Espada Curta", 40, "durable"))
      .toEqual({ ok: true, level: 3 });
    expect(player.cardForge["Espada Curta"].affixes).toEqual(["durable"]);
  });

  test("sem recurso não forja nem cobra", () => {
    const player = makePlayer();
    const poor = new Player({
      ...player.toProps(),
      economy: emptyEconomy(0),
      cardForge: {},
    });
    expect(poor.forgeCard("Espada Curta", 40).ok).toBe(false);
    expect(poor.cardForge).toEqual({});
  });
});

describe("save e migração", () => {
  test("save antigo entra com forja 0; registro inválido é saneado", () => {
    const migrated = migrateSavedPlayer({
      name: "Humberto",
      nexianSquad: [{ name: "Ignis", level: 3 }],
      cardsAcquired: [{ name: "Espada Curta" }],
      deckBattle: [{ name: "Espada Curta" }],
    });
    expect(migrated.cardForge).toEqual({});
    expect(normalizeCardForge({
      "Espada Curta": { level: 99, affixes: ["durable", "bogus", "light", "synergic"] },
      "Card Inexistente": { level: 3, affixes: [] },
    })).toEqual({ "Espada Curta": { level: 5, affixes: ["durable", "light"] } });
  });

  test("forja sobrevive ao DTO e reaplica sobre o card base", () => {
    const player = makePlayer();
    player.forgeCard("Espada Curta", 40);
    const restored = new Player(player.toProps());
    const card = restored.deckBattle.find((c) => c.name === "Espada Curta")!;
    expect(card.forge?.level).toBe(1);
    expect(card.statsChanges[0].value).toBe(13);
  });
});
