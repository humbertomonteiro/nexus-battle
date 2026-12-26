import { Player } from "../entities/Player";
import { Nexian } from "../entities/Nexian";
import { Nexians } from "../../data/NexiansData";
import { starterCards, ALL_CARDS } from "../../data/NexianCards";
import {
  creationBand,
  creationCost,
  forgeCreatedCard,
  parseBiologicalScrollId,
  scrollMaterialId,
} from "../services/CardCreation";
import { rollVictoryEconomy, materialById } from "../services/Economy";
import { migrateSavedPlayer } from "../services/SaveMigration";
import { normalizeCardForge, forgedCard } from "../services/Forge";

function makePlayer(level = 30, materials: Record<string, number> = {}) {
  const template = JSON.parse(JSON.stringify(Nexians[0]));
  template.level = level;
  return new Player({
    id: "p1",
    name: "Teste",
    nexianSquad: [new Nexian(template)],
    deckBattle: starterCards,
    mana: 0,
    bag: [],
    nexiansAcquired: [template],
    cardsAcquired: [...starterCards],
    decks: [{ id: "starter", name: "Deck Iniciante", cards: starterCards.map((c) => c.name) }],
    devAllCards: false,
    economy: {
      coins: 5000, jewels: 0, energy: 30, energyUpdatedAt: Date.now(),
      materials, seenMaterialIds: Object.keys(materials), artifacts: [],
    },
  } as never);
}

describe("Fase 6 criar card (26/12)", () => {
  it("raridade escolhida: custo e portões", () => {
    expect(creationCost("weaponPhysical", "common").coins).toBe(60);
    expect(creationCost("weaponPhysical", "rare").coins).toBe(180);
    expect(creationCost("weaponPhysical", "legendary").coins).toBe(600);
    expect(creationCost("weaponPhysical", "corrupted", "chestplate", "drakony", "fire").coins).toBe(700);
    const player = makePlayer(5, { "metal-rare": 9, "scroll-rare": 1 });
    const refused = player.createCard(
      { path: "weaponPhysical", rarity: "rare", name: "Espada do Teste" }, 5
    );
    expect(refused.ok).toBe(false);
  });

  it("comum/rara inteiros, lendária/biológica inteiro + %", () => {
    for (const rarity of ["common", "rare"] as const) {
      const card = forgeCreatedCard(
        { path: "weaponPhysical", rarity, name: "X" }, () => 0.5
      );
      expect(card.statsChanges.every((c) => c.type === "fixed")).toBe(true);
    }
    for (const rarity of ["legendary", "corrupted"] as const) {
      const card = forgeCreatedCard(
        { path: "weaponPhysical", rarity, people: "drakony", element: "fire", name: "X" },
        () => 0.5
      );
      expect(card.statsChanges.some((c) => c.type === "percentage")).toBe(true);
    }
    const band = creationBand("weaponPhysical", "corrupted");
    const legendary = creationBand("weaponPhysical", "legendary");
    expect(band.mainMin).toBeGreaterThan(legendary.mainMin);
  });

  it("cria, gasta pergaminho/material/moeda e entra na coleção", () => {
    const player = makePlayer(1, { "metal-common": 5, "scroll-common": 1 });
    const result = player.createCard(
      { path: "weaponPhysical", rarity: "common", name: "Espada do Humberto" },
      1, () => 0.99
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.card.statsChanges[0].value).toBe(6); // topo da faixa 4-6
    expect(player.cardsAcquired.some((c) => c.name === "Espada do Humberto")).toBe(true);
    expect(player.realEconomy.coins).toBe(5000 - 60);
    expect(player.realEconomy.materials["metal-common"]).toBe(2);
    expect(player.realEconomy.materials["scroll-common"]).toBeUndefined();
  });

  it("biológica: pergaminho povo+elemento, paga HP, passiva + reação", () => {
    const scrollId = scrollMaterialId("corrupted", "kheprid", "forest");
    expect(parseBiologicalScrollId(scrollId)).toEqual({
      people: "kheprid", element: "forest",
    });
    expect(materialById(scrollId)?.name).toContain("Kheprid");
    const player = makePlayer(30, { "corrupted-fragment": 3, [scrollId]: 1 });
    const result = player.createCard(
      {
        path: "weaponPhysical", rarity: "corrupted",
        people: "kheprid", element: "forest", name: "Ferrão Vivo",
      },
      30, () => 0.5
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.card.hpCostPercent).toBe(25);
    expect(result.card.manaCost).toBe(0);
    expect(result.card.modifiers?.passiveBoost).toEqual({ people: "kheprid", percent: 50 });
    expect(result.card.modifiers?.elementBoost?.elements).toEqual(["forest"]);
  });

  it("cards não biológicos sem poder elemental/de povo", () => {
    for (const card of ALL_CARDS) {
      if (card.rarity === "corrupted") continue;
      expect(card.modifiers?.passiveBoost).toBeUndefined();
      expect(card.modifiers?.elementBoost).toBeUndefined();
      expect(card.modifiers?.healPowerPercent).toBeUndefined();
      expect(card.modifiers?.elementalPowerPercent).toBeUndefined();
      expect(card.modifiers?.onHit).toBeUndefined();
    }
  });

  it("todo biológico mostra povo/elemento e o que altera", () => {
    for (const card of ALL_CARDS.filter((c) => c.rarity === "corrupted")) {
      expect(card.modifiers?.passiveBoost).toBeDefined();
      expect(card.modifiers?.elementBoost).toBeDefined();
      expect(card.description).toMatch(/Biológica/);
    }
  });

  it("pergaminho dropa no treino (provisório)", () => {
    const seq = (values: number[]) => {
      let i = 0;
      return () => values[Math.min(i++, values.length - 1)];
    };
    const easy = rollVictoryEconomy("easy", ["fire"], seq([0.5, 0.99, 0.99, 0.99, 0.99, 0.99, 0.01]));
    expect(easy.materials["scroll-common"]).toBe(1);
    const elite = rollVictoryEconomy(
      "elite", ["fire"], seq([0.5, 0.99, 0.99, 0.99, 0.99, 0.99, 0.01, 0.01, 0]),
      "drakony"
    );
    expect(elite.materials["scroll-biological-drakony-fire"]).toBe(1);
  });

  it("save: criada sobrevive migração, deck e forja de melhoria", () => {
    const player = makePlayer(1, { "metal-common": 5, "scroll-common": 1 });
    const result = player.createCard(
      { path: "shieldResistance", rarity: "common", name: "Escudo Meu" },
      1, () => 0.5
    );
    expect(result.ok).toBe(true);
    const dto = JSON.parse(JSON.stringify(player.toDTO()));
    dto.cardForge = { "Escudo Meu": { percent: 40, affixes: [], pendingAffixes: 0 } };
    dto.decks[0].cards = [...dto.decks[0].cards, "Escudo Meu"];
    const migrated = migrateSavedPlayer(dto);
    const created = migrated.cardsAcquired.find((c) => c.name === "Escudo Meu");
    expect(created).toBeDefined();
    expect(migrated.decks[0].cards).toContain("Escudo Meu");
    const record = normalizeCardForge(dto.cardForge);
    expect(record["Escudo Meu"]?.percent).toBe(40);
    const forged = forgedCard(created!, record);
    expect(forged.resistancePool).toBeGreaterThan(created!.resistancePool!);
  });
});
