import { Player } from "../entities/Player";
import { Nexian } from "../entities/Nexian";
import { Nexians } from "../../data/NexiansData";
import { starterCards, ALL_CARDS } from "../../data/NexianCards";
import {
  creationBand,
  creationCost,
  forgeCreatedCard,
  parseScrollId,
  scrollMaterialId,
} from "../services/CardCreation";
import {
  normalizeEconomy,
  rollVictoryEconomy,
  materialById,
} from "../services/Economy";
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
  it("receita setada no pergaminho: custo e portões", () => {
    expect(creationCost("weaponPhysical", "common").coins).toBe(60);
    expect(creationCost("weaponPhysical", "rare").coins).toBe(180);
    expect(creationCost("weaponPhysical", "legendary").coins).toBe(600);
    expect(creationCost("weaponPhysical", "corrupted").coins).toBe(700);
    // Tipo + raridade setados; biológico só tipo + receita
    // (fragmento escolhe raça, núcleo elemento, os dois híbrida).
    expect(parseScrollId("scroll-armor-legendary")).toEqual({
      scrollId: "scroll-armor-legendary", pieceType: "armor", rarity: "legendary",
    });
    expect(parseScrollId("scroll-biological-armor-element")).toEqual({
      scrollId: "scroll-biological-armor-element",
      pieceType: "armor", rarity: "corrupted", kind: "element",
    });
    expect(parseScrollId("scroll-biological-armor-people")).toEqual({
      scrollId: "scroll-biological-armor-people",
      pieceType: "armor", rarity: "corrupted", kind: "people",
    });
    // Id antigo com identidade gravada lê como receita simplificada.
    expect(parseScrollId("scroll-biological-armor-element-fire")).toEqual({
      scrollId: "scroll-biological-armor-element",
      pieceType: "armor", rarity: "corrupted", kind: "element",
    });
    expect(materialById("scroll-armor-legendary")?.name)
      .toBe("Pergaminho de Armadura Lendária");
    expect(materialById("scroll-biological-armor-element")?.name)
      .toBe("Pergaminho Biológico de Armadura · Elemento");
    // Duas mãos é tipo próprio da receita, comum a lendária e
    // biológica de arma/escudo/armadura nas três categorias.
    expect(parseScrollId("scroll-two-handed-weapon-rare")).toEqual({
      scrollId: "scroll-two-handed-weapon-rare",
      pieceType: "two-handed-weapon", rarity: "rare",
    });
    expect(
      parseScrollId("scroll-biological-two-handed-weapon-hybrid")
    ).toMatchObject({ pieceType: "two-handed-weapon", kind: "hybrid" });
    expect(
      parseScrollId("scroll-biological-shield-people")
    ).toMatchObject({ pieceType: "shield", kind: "people" });
    expect(materialById("scroll-two-handed-weapon-rare")?.name)
      .toBe("Pergaminho de Arma de Duas Mãos Rara");
    // Material normal sempre; fragmento/núcleo só biológica.
    expect(creationCost("weaponHybrid", "rare").materials).toEqual([
      { materialId: "metal-rare", quantity: 3, role: "normal" },
    ]);
    expect(
      creationCost("weaponPhysical", "corrupted", "chestplate", "", "people")
        .materials
    ).toEqual([
      { materialId: "metal-legendary", quantity: 3, role: "normal" },
      {
        materialId: "corrupted-fragment", quantity: 3,
        role: "biologicalFragment",
      },
    ]);
    expect(
      creationCost("shieldResistance", "corrupted", "chestplate", "", "element")
        .materials.map((m) => m.materialId)
    ).toEqual(["metal-legendary", "elemental-core"]);
    expect(
      creationCost("armorDefense", "corrupted", "gauntlets", "", "hybrid")
        .materials.map((m) => m.materialId)
    ).toEqual(["fiber-legendary", "corrupted-fragment", "elemental-core"]);
    const player = makePlayer(5, { "metal-rare": 9, "scroll-weapon-rare": 1 });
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
        { path: "weaponPhysical", rarity, people: "drakony", name: "X" },
        () => 0.5
      );
      expect(card.statsChanges.some((c) => c.type === "percentage")).toBe(true);
    }
    const band = creationBand("weaponPhysical", "corrupted");
    const legendary = creationBand("weaponPhysical", "legendary");
    expect(band.mainMin).toBeGreaterThan(legendary.mainMin);
  });

  it("cria, gasta pergaminho/material/moeda e entra na coleção", () => {
    const player = makePlayer(1, { "metal-common": 5, "scroll-weapon-common": 1 });
    const result = player.createCard(
      {
        path: "weaponPhysical", rarity: "common",
        scrollId: "scroll-weapon-common", name: "Espada do Humberto",
      },
      1, () => 0.99
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.card.statsChanges[0].value).toBe(7); // topo da faixa comum 5-7
    expect(player.cardsAcquired.some((c) => c.name === "Espada do Humberto")).toBe(true);
    expect(player.realEconomy.coins).toBe(5000 - 60);
    expect(player.realEconomy.materials["metal-common"]).toBe(2);
    expect(player.realEconomy.materials["scroll-weapon-common"]).toBeUndefined();
  });

  it("biológica: pergaminho raça, elemento ou híbrido, paga HP por categoria", () => {
    const peopleScroll = scrollMaterialId("weapon", "corrupted", "people");
    expect(peopleScroll).toBe("scroll-biological-weapon-people");
    expect(materialById(peopleScroll)?.name).toContain("Raça");
    const player = makePlayer(30, {
      "metal-legendary": 3, "corrupted-fragment": 6, [peopleScroll]: 1,
    });
    const result = player.createCard(
      {
        path: "weaponPhysical", rarity: "corrupted",
        scrollId: peopleScroll, people: "kheprid", name: "Ferrão Vivo",
      },
      30, () => 0.5
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.card.hpCostPercent).toBe(30); // raça
    expect(result.card.manaCost).toBe(0);
    expect((result.card.modifiers as { passiveBoost?: unknown })?.passiveBoost).toBeUndefined();
    expect(result.card.modifiers?.biologicalSkill).toMatchObject({
      kind: "people", people: "kheprid", damage: 21, cooldownRounds: 2, effectChance: 30,
    });
    expect(result.card.description).toContain("Biológica de raça Kheprid");
    expect(result.card.description).toContain(
      "Veneno, 21 de dano, cooldown 2, 30% de chance de ativar a passiva"
    );
    expect(result.card.description).not.toContain("mais forte");

    const elementScroll = scrollMaterialId("armor", "corrupted", "element");
    const player2 = makePlayer(30, {
      "fiber-legendary": 3, "elemental-core": 3, [elementScroll]: 1,
    });
    const result2 = player2.createCard(
      {
        path: "armorDefense", rarity: "corrupted", armorSubclass: "gauntlets",
        scrollId: elementScroll, element: "fire", name: "Manoplas Vivas",
      },
      30, () => 0.5
    );
    expect(result2.ok).toBe(true);
    if (!result2.ok) return;
    expect(result2.card.armorSubclass).toBe("gauntlets");
    expect(result2.card.hpCostPercent).toBe(28); // elemento
    expect(result2.card.modifiers?.biologicalSkill).toMatchObject({
      kind: "element", element: "fire", damage: 25, effectChance: 30,
    });
    expect((result2.card.modifiers as { passiveBoost?: unknown })?.passiveBoost).toBeUndefined();
    expect(result2.card.description).toContain("Biológica de elemento Fogo");
  });

  it("pergaminho de outro tipo/raridade não cria a peça", () => {
    const player = makePlayer(30, {
      "metal-common": 9, "scroll-armor-common": 1, "scroll-weapon-rare": 1,
    });
    const wrongType = player.createCard(
      {
        path: "weaponPhysical", rarity: "common",
        scrollId: "scroll-armor-common", name: "Não Nasce",
      },
      30
    );
    expect(wrongType.ok).toBe(false);
    const wrongRarity = player.createCard(
      {
        path: "weaponPhysical", rarity: "common",
        scrollId: "scroll-weapon-rare", name: "Não Nasce 2",
      },
      30
    );
    expect(wrongRarity.ok).toBe(false);
    expect(player.realEconomy.materials["scroll-armor-common"]).toBe(1);
  });

  it("arma híbrida, duas mãos e manopla elemental nascem na régua", () => {
    const hybrid = forgeCreatedCard(
      { path: "weaponHybrid", rarity: "rare", name: "Híbrida Minha" },
      () => 0.5
    );
    expect(hybrid.attackKind).toBe("hybrid");
    expect(hybrid.statsChanges.map((c) => c.stat)).toEqual([
      "physicalAtk", "elementalAtk",
    ]);
    expect(hybrid.statsChanges.every((c) => c.value >= 6 && c.value <= 7))
      .toBe(true);

    const scroll = "scroll-two-handed-weapon-rare";
    const player = makePlayer(10, { "metal-rare": 3, [scroll]: 1 });
    const twoHanded = player.createCard(
      {
        path: "weaponHybrid", rarity: "rare", twoHanded: true,
        scrollId: scroll, name: "Colossal Híbrida",
      },
      10, () => 0.5
    );
    expect(twoHanded.ok).toBe(true);
    if (!twoHanded.ok) return;
    expect(twoHanded.card.twoHanded).toBe(true);
    expect(twoHanded.card.manaCost).toBe(3);
    expect(twoHanded.card.durationTurns).toBe(4);
    expect(
      twoHanded.card.statsChanges
        .filter((c) => c.value > 0)
        .reduce((sum, c) => sum + c.value, 0)
    ).toBeGreaterThanOrEqual(30); // 120% de duas raras híbridas
    expect(
      twoHanded.card.statsChanges.find((c) => c.stat === "vel")?.value
    ).toBe(-5);

    // Pergaminho de uma mão não cria duas mãos, e vice-versa.
    const wrong = makePlayer(10, {
      "metal-rare": 9, "scroll-weapon-rare": 1,
    }).createCard(
      {
        path: "weaponPhysical", rarity: "rare", twoHanded: true,
        scrollId: "scroll-weapon-rare", name: "Não Nasce Colossal",
      },
      10
    );
    expect(wrong.ok).toBe(false);

    const gauntlets = forgeCreatedCard(
      {
        path: "armorDefense", rarity: "rare", armorSubclass: "gauntlets",
        gauntletAttackKind: "elemental", name: "Manoplas do Núcleo",
      },
      () => 0.5
    );
    expect(gauntlets.statsChanges.map((c) => c.stat)).toEqual([
      "elementalAtk", "resistance",
    ]);
  });

  it("migração: pergaminhos antigos viram receita de arma", () => {
    const economy = normalizeEconomy(
      {
        coins: 0, jewels: 0, energy: 30, energyUpdatedAt: Date.now(),
        materials: {
          "scroll-common": 2,
          "scroll-legendary": 1,
          "scroll-biological-kheprid-forest": 1,
          "scroll-biological-armor-element-fire": 2,
          "scroll-biological-armor-element-ice": 3,
          "scroll-biological-shield-hybrid-thalassai-water": 1,
        },
        seenMaterialIds: ["scroll-rare"],
        artifacts: [],
      },
      []
    );
    expect(economy.materials["scroll-weapon-common"]).toBe(2);
    expect(economy.materials["scroll-weapon-legendary"]).toBe(1);
    expect(economy.materials["scroll-biological-weapon-people"]).toBe(1);
    // Identidade gravada some, quantidade soma no item simplificado.
    expect(economy.materials["scroll-biological-armor-element"]).toBe(5);
    expect(economy.materials["scroll-biological-shield-hybrid"]).toBe(1);
    expect(economy.materials["scroll-common"]).toBeUndefined();
    expect(economy.seenMaterialIds).toContain("scroll-weapon-rare");
  });

  it("cards não biológicos sem poder elemental/de povo", () => {
    for (const card of ALL_CARDS) {
      if (card.rarity === "corrupted") continue;
      expect((card.modifiers as { passiveBoost?: unknown })?.passiveBoost).toBeUndefined();
      expect(card.modifiers?.elementBoost).toBeUndefined();
      expect(card.modifiers?.healPowerPercent).toBeUndefined();
      expect(card.modifiers?.elementalPowerPercent).toBeUndefined();
      expect(card.modifiers?.onHit).toBeUndefined();
    }
  });

  it("todo biológico mostra categoria, povo/elemento e o que altera", () => {
    for (const card of ALL_CARDS.filter((c) => c.rarity === "corrupted")) {
      expect(card.biological).toBeDefined();
      expect((card.modifiers as { passiveBoost?: unknown })?.passiveBoost).toBeUndefined();
      expect(card.modifiers?.biologicalSkill).toBeDefined();
      expect(card.description).not.toContain("mais forte");
      expect(card.description).toContain("habilidade nova em batalha");
      expect(card.description).toMatch(/Biológica (de raça|de elemento|híbrida)/);
    }
  });

  it("pergaminho dropa no treino (provisório)", () => {
    const seq = (values: number[]) => {
      let i = 0;
      return () => values[Math.min(i++, values.length - 1)];
    };
    const easy = rollVictoryEconomy("easy", ["fire"], seq([0.5, 0.99, 0.99, 0.99, 0.99, 0.99, 0.01, 0]));
    expect(easy.materials["scroll-weapon-common"]).toBe(1);
    const elite = rollVictoryEconomy(
      "elite", ["fire"], seq([0.5, 0.99, 0.99, 0.99, 0.99, 0.99, 0.01, 0, 0.01, 0.5, 0.01])
    );
    expect(elite.materials["scroll-biological-weapon-people"]).toBe(1);
    // Híbrido raríssimo: 10% do pergaminho biológico do Elite.
    const eliteHybrid = rollVictoryEconomy(
      "elite", ["fire"], seq([0.5, 0.99, 0.99, 0.99, 0.99, 0.99, 0.01, 0, 0.01, 0.01])
    );
    expect(eliteHybrid.materials["scroll-biological-weapon-hybrid"]).toBe(1);
    const eliteElement = rollVictoryEconomy(
      "elite", ["fire"], seq([0.5, 0.99, 0.99, 0.99, 0.99, 0.99, 0.01, 0.99, 0.01, 0.5, 0.99, 0])
    );
    expect(eliteElement.materials["scroll-biological-armor-element"]).toBe(1);
  });

  it("save: criada sobrevive migração, deck e forja de melhoria", () => {
    const player = makePlayer(1, { "metal-common": 5, "scroll-shield-common": 1 });
    const result = player.createCard(
      {
        path: "shieldResistance", rarity: "common",
        scrollId: "scroll-shield-common", name: "Escudo Meu",
      },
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
