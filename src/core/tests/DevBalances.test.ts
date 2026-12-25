import { Player } from "../entities/Player";
import { Nexian } from "../entities/Nexian";
import { Nexians } from "../../data/NexiansData";
import { starterCards } from "../../data/NexianCards";
import { DEV_ECONOMY, MATERIALS, emptyEconomy } from "../services/Economy";

/**
 * Saldos DEV (Humberto, 25/12): chave DEV ligada mostra saldos
 * generosos de moeda/joia/energia/materiais como camada sobre o
 * save real. Forjar não debita o real, recompensa cai no real,
 * desligar volta aos saldos reais exatamente como estavam.
 */

function makePlayer(devAllCards: boolean) {
  return new Player({
    id: "1",
    name: "Humberto",
    nexianSquad: [new Nexian(Nexians[0])],
    deckBattle: starterCards,
    mana: 0,
    bag: [],
    nexiansAcquired: [],
    cardsAcquired: starterCards,
    humanGender: "male",
    economy: {
      ...emptyEconomy(0),
      coins: 40,
      jewels: 1,
      energy: 5,
      materials: { "metal-common": 3 },
      seenMaterialIds: ["metal-common"],
    },
    devAllCards,
  });
}

describe("saldos DEV", () => {
  test("ligado: overlay generoso, todos os materiais conhecidos", () => {
    const player = makePlayer(true);
    expect(player.economy.coins).toBe(DEV_ECONOMY.coins);
    expect(player.economy.jewels).toBe(DEV_ECONOMY.jewels);
    expect(player.economy.energy).toBe(DEV_ECONOMY.energy);
    for (const material of MATERIALS) {
      expect(player.economy.materials[material.id]).toBeGreaterThanOrEqual(
        DEV_ECONOMY.materialQuantity
      );
    }
    expect(player.economy.seenMaterialIds).toHaveLength(MATERIALS.length);
    // Real intacto por baixo da camada.
    expect(player.realEconomy.coins).toBe(40);
    expect(player.realEconomy.materials).toEqual({ "metal-common": 3 });
    expect(player.realEconomy.seenMaterialIds).toEqual(["metal-common"]);
  });

  test("forjar com DEV não debita o save real", () => {
    const player = makePlayer(true);
    const result = player.forgeCard("Espada Curta", 40, () => 0);
    expect(result.ok).toBe(true);
    expect(player.realEconomy.coins).toBe(40);
    expect(player.realEconomy.materials["metal-common"]).toBe(3);
    expect(player.economy.coins).toBe(DEV_ECONOMY.coins);
  });

  test("recompensa cai no real mesmo com DEV ligado", () => {
    const player = makePlayer(true);
    player.applyEconomyReward({
      coins: 30,
      materials: { "fiber-common": 2 },
    });
    expect(player.realEconomy.coins).toBe(70);
    expect(player.realEconomy.materials["fiber-common"]).toBe(2);
    expect(player.realEconomy.seenMaterialIds).toContain("fiber-common");
  });

  test("desligar volta aos saldos reais; DTO/props nunca levam overlay", () => {
    const player = makePlayer(true);
    player.forgeCard("Espada Curta", 40, () => 0);
    expect(player.toDTO().economy?.coins).toBe(40);
    expect(player.toProps().economy?.coins).toBe(40);
    player.setDevAllCards(false);
    expect(player.economy.coins).toBe(40);
    expect(player.economy.jewels).toBe(1);
    expect(player.economy.materials).toEqual({ "metal-common": 3 });
    const restored = new Player(player.toProps());
    expect(restored.economy.coins).toBe(40);
  });

  test("desligado: sem recurso não forja, como antes", () => {
    const player = makePlayer(false);
    player.applyEconomyReward({ coins: 0, materials: {} });
    const poor = new Player({
      ...player.toProps(),
      economy: emptyEconomy(0),
      devAllCards: false,
    });
    expect(poor.forgeCard("Espada Curta", 40).ok).toBe(false);
  });
});
