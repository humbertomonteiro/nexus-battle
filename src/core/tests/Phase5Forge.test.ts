import { Player } from "../entities/Player";
import { Nexian } from "../entities/Nexian";
import { Nexians } from "../../data/NexiansData";
import { ALL_CARDS, cardByName, starterCards } from "../../data/NexianCards";
import { emptyEconomy } from "../services/Economy";
import {
  applyForge,
  forgeAffixOptions,
  forgeCapacityPercent,
  forgeCost,
  forgeGainRange,
  forgeProfile,
  normalizeCardForge,
  rollForgeGain,
} from "../services/Forge";
import { cardSynergyGain } from "../services/CardManager";
import { migrateSavedPlayer } from "../services/SaveMigration";

/**
 * Fase 5 refinada (Humberto, 25/12): forja em % de capacidade
 * com sorte em faixa garantida, inteiros por raridade/custo,
 * empurrão percentual só em lendária/biológica, portão
 * 30/70/100, afixo ao cruzar 50/100%. Bloco 2: três decks,
 * biblioteca e chave de desenvolvimento.
 */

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

function makePlayer(cards = starterCards, extra = {}) {
  return new Player({
    id: "1", name: "Humberto",
    nexianSquad: [new Nexian(Nexians[0])],
    deckBattle: cards, mana: 0, bag: [], nexiansAcquired: [],
    cardsAcquired: cards, humanGender: "male",
    economy: richEconomy(),
    ...extra,
  });
}

describe("capacidade e faixa garantida", () => {
  test("portão: 30% até nível 10, 70% até 30, 100% depois", () => {
    expect(forgeCapacityPercent(1)).toBe(30);
    expect(forgeCapacityPercent(10)).toBe(30);
    expect(forgeCapacityPercent(11)).toBe(70);
    expect(forgeCapacityPercent(30)).toBe(70);
    expect(forgeCapacityPercent(31)).toBe(100);
  });

  test("faixa por raridade, clampada pelo portão", () => {
    const common = cardByName("Espada Curta")!;
    expect(forgeGainRange(common, 0, 1)).toEqual({ min: 8, max: 16, cap: 30 });
    expect(forgeGainRange(common, 25, 1)).toEqual({ min: 5, max: 5, cap: 30 });
    expect(forgeGainRange(cardByName("Espada Sombria")!, 0, 40).max).toBe(12);
    expect(forgeGainRange(cardByName("Lâmina de Forja")!, 0, 40).max).toBe(10);
  });

  test("sorte nunca abaixo do mínimo; qualidade cresce com o ganho", () => {
    const common = cardByName("Espada Curta")!;
    expect(rollForgeGain(common, 0, 40, () => 0)).toMatchObject({ gain: 8, quality: 1 });
    expect(rollForgeGain(common, 0, 40, () => 0.999).gain).toBe(16);
    expect(rollForgeGain(common, 0, 40, () => 0.999).quality).toBe(4);
    for (let i = 0; i < 50; i++) {
      const roll = rollForgeGain(common, 0, 1);
      expect(roll.gain).toBeGreaterThanOrEqual(8);
      expect(roll.percentAfter).toBeLessThanOrEqual(30);
    }
  });
});

describe("valores inteiros revisados por raridade/custo", () => {
  test("perfil: comum fácil, rara maior, lendária/biológica com %", () => {
    expect(forgeProfile(cardByName("Espada Curta")!)).toMatchObject({
      mainPoints: 4, percentPush: 0,
    });
    expect(forgeProfile(cardByName("Garra Dilaceradora")!).mainPoints).toBe(4);
    expect(forgeProfile(cardByName("Espada Sombria")!)).toMatchObject({
      mainPoints: 8, percentPush: 0,
    });
    expect(forgeProfile(cardByName("Lâmina de Forja")!)).toMatchObject({
      mainPoints: 18, percentPush: 10,
    });
    expect(forgeProfile(cardByName("Alma Biológica")!)).toMatchObject({
      mainPoints: 15, percentPush: 10,
    });
    // Todos os cards têm perfil válido.
    for (const card of ALL_CARDS) {
      const profile = forgeProfile(card);
      expect(profile.mainPoints).toBeGreaterThan(0);
      expect(profile.gainRange.min).toBeGreaterThan(0);
    }
  });

  test("100%: inteiro cheio; lendária soma empurrão percentual", () => {
    const common = applyForge(cardByName("Espada Curta")!, {
      percent: 100, affixes: [], pendingAffixes: 0,
    });
    expect(common.statsChanges[0].value).toBe(10); // 6 + 4
    expect(common.statsChanges).toHaveLength(1); // comum: 1 stat
    const legendary = applyForge(cardByName("Lâmina de Forja")!, {
      percent: 100, affixes: [], pendingAffixes: 0,
    });
    expect(legendary.statsChanges[0].value).toBe(10 + 18); // inteiro + pontos de forja
    const shield = applyForge(cardByName("Escudo de Ferro")!, {
      percent: 100, affixes: [], pendingAffixes: 0,
    });
    expect(shield.resistancePool).toBe(25 + 10);
    const corrupted = applyForge(cardByName("Alma Biológica")!, {
      percent: 100, affixes: [], pendingAffixes: 0,
    });
    expect(corrupted.statsChanges[0].value).toBe(11 + 15);
    expect(corrupted.statsChanges[2].value).toBeGreaterThan(12);
  });

  test("afixos: duradouro, leve, sinérgico; biológica paga menos HP", () => {
    const at = (affix: "durable" | "light" | "synergic") =>
      applyForge(cardByName("Espada Sombria")!, {
        percent: 50, affixes: [affix], pendingAffixes: 0,
      });
    expect(at("durable").durationTurns).toBe(5);
    expect(at("light").manaCost).toBe(1);
    expect(cardSynergyGain(at("synergic"))).toBe(
      cardSynergyGain(cardByName("Espada Sombria")!) + 5
    );
    const corruptedLight = applyForge(cardByName("Alma Biológica")!, {
      percent: 50, affixes: ["light"], pendingAffixes: 0,
    });
    expect(corruptedLight.hpCostPercent).toBe(32); // 34 híbrida, Leve -5%
  });
});

describe("afixo Leve em card de custo 1 (Humberto, 26/12)", () => {
  test("não oferece Leve quando já custa 1; biológica mantém", () => {
    // Espada Curta custa 1: Leve não faria nada.
    expect(forgeAffixOptions(cardByName("Espada Curta")!)).toEqual([
      "durable", "synergic",
    ]);
    // Espada Sombria custa 2: Leve vale uma vez; depois dela, sai.
    expect(forgeAffixOptions(cardByName("Espada Sombria")!)).toContain("light");
    expect(
      forgeAffixOptions(cardByName("Espada Sombria")!, ["light"])
    ).toEqual(["durable", "synergic"]);
    // Biológica paga HP: Leve continua útil.
    expect(forgeAffixOptions(cardByName("Alma Biológica")!)).toContain("light");
  });

  test("escolher Leve em custo 1 é recusado e a escolha fica pendente", () => {
    const player = makePlayer();
    for (let i = 0; i < 4; i++) player.forgeCard("Espada Curta", 40, () => 0.999);
    expect(player.cardForge["Espada Curta"].pendingAffixes).toBe(1);
    expect(player.chooseForgeAffix("Espada Curta", "light")).toBe(false);
    expect(player.cardForge["Espada Curta"].pendingAffixes).toBe(1);
    expect(player.chooseForgeAffix("Espada Curta", "synergic")).toBe(true);
  });

  test("save com Leve inútil: afixo sai e a escolha volta pendente", () => {
    expect(normalizeCardForge({
      "Espada Curta": { percent: 50, affixes: ["light"], pendingAffixes: 0 },
      "Espada Sombria": {
        percent: 100, affixes: ["light", "light"], pendingAffixes: 0,
      },
    })).toEqual({
      "Espada Curta": { percent: 50, affixes: [], pendingAffixes: 1 },
      "Espada Sombria": {
        percent: 100, affixes: ["light"], pendingAffixes: 1,
      },
    });
    // E aplicar direto também não finge efeito nem grava o nome.
    const forged = applyForge(cardByName("Espada Curta")!, {
      percent: 50, affixes: ["light"], pendingAffixes: 0,
    });
    expect(forged.manaCost).toBe(1);
    expect(forged.forge?.affixes).toEqual([]);
    expect(forged.description).not.toContain("Leve");
  });
});

describe("custos por raridade", () => {
  test("comum barato; lendária só gasta joia perto do teto", () => {
    expect(forgeCost(cardByName("Espada Curta")!, 0)).toMatchObject({
      materialId: "metal-common", material: 2, coins: 15, jewels: 0,
    });
    const legendary = cardByName("Lâmina de Forja")!;
    expect(forgeCost(legendary, 65)?.jewels).toBe(0);
    expect(forgeCost(legendary, 70)?.jewels).toBe(1);
    expect(forgeCost(legendary, 95)?.jewels).toBe(3);
    expect(forgeCost(legendary, 100)).toBeNull();
  });

  test("biológica melhora com material da categoria", () => {
    // Híbrida divide entre fragmento e núcleo; elemento só núcleo;
    // raça só fragmento.
    expect(
      forgeCost(cardByName("Alma Biológica")!, 0)?.materials.map(
        (m) => m.materialId
      )
    ).toEqual(["corrupted-fragment", "elemental-core"]);
    expect(forgeCost(cardByName("Lâmina Ígnea Viva")!, 0)?.materialId)
      .toBe("elemental-core");
    expect(forgeCost(cardByName("Manto da Maré Viva")!, 0)?.materialId)
      .toBe("corrupted-fragment");
  });
});

describe("forjar pelo jogador", () => {
  test("nível 1 já forja dentro da faixa e paga; portão trava nos 30%", () => {
    const player = makePlayer();
    const first = player.forgeCard("Espada Curta", 1, () => 0);
    expect(first).toMatchObject({ ok: true, gain: 8, percent: 8 });
    expect(player.economy.coins).toBe(100000 - 15);
    player.forgeCard("Espada Curta", 1, () => 0.999); // +16 -> 24%
    const clamped = player.forgeCard("Espada Curta", 1, () => 0.999);
    expect(clamped).toMatchObject({ ok: true, percent: 30 });
    const gated = player.forgeCard("Espada Curta", 1);
    expect(gated.ok).toBe(false);
    if (!gated.ok) expect(gated.reason).toContain("alcança 30%");
    const inDeck = player.deckBattle.find((c) => c.name === "Espada Curta")!;
    expect(inDeck.forge?.percent).toBe(30);
  });

  test("cruzar 50% ganha afixo pendente; escolher grava e libera", () => {
    const player = makePlayer();
    for (let i = 0; i < 4; i++) player.forgeCard("Espada Curta", 40, () => 0.999);
    // 16+16+16+16 = 64%: cruzou 50 no caminho.
    expect(player.cardForge["Espada Curta"].pendingAffixes).toBe(1);
    expect(player.forgeCard("Espada Curta", 40).ok).toBe(false);
    expect(player.chooseForgeAffix("Espada Curta", "durable")).toBe(true);
    expect(player.cardForge["Espada Curta"].affixes).toEqual(["durable"]);
    expect(player.deckBattle.find((c) => c.name === "Espada Curta")!.durationTurns).toBe(5);
  });

  test("sem recurso não forja nem cobra", () => {
    const player = makePlayer(starterCards, { economy: emptyEconomy(0) });
    expect(player.forgeCard("Espada Curta", 40).ok).toBe(false);
    expect(player.cardForge).toEqual({});
  });
});

describe("save e migração", () => {
  test("forja antiga em degraus converte para % sem perder progresso", () => {
    expect(normalizeCardForge({
      "Espada Curta": { level: 3, affixes: ["durable"] },
      "Lâmina de Forja": { level: 10, affixes: ["light", "synergic"] },
      "Card Inexistente": { level: 3, affixes: [] },
    })).toEqual({
      "Espada Curta": { percent: 60, affixes: ["durable"], pendingAffixes: 0 },
      "Lâmina de Forja": { percent: 100, affixes: ["light", "synergic"], pendingAffixes: 0 },
    });
  });

  test("save antigo: deck vira Deck Iniciante, chave DEV ligada", () => {
    const migrated = migrateSavedPlayer({
      name: "Humberto",
      nexianSquad: [{ name: "Ignis", level: 3 }],
      cardsAcquired: [{ name: "Espada Curta" }],
      deckBattle: [{ name: "Espada Curta" }],
    });
    expect(migrated.cardForge).toEqual({});
    expect(migrated.devAllCards).toBe(true);
    expect(migrated.decks).toHaveLength(3);
    expect(migrated.decks[0]).toMatchObject({
      id: "starter", name: "Deck Iniciante",
    });
    expect(migrated.decks[0].cards).toContain("Espada Curta");
    expect(migrated.decks[1].cards).toEqual([]);
    expect(migrated.decks[2].cards).toEqual([]);
  });

  test("forja sobrevive ao DTO e reaplica sobre o card base", () => {
    const player = makePlayer();
    player.forgeCard("Espada Curta", 40, () => 0);
    const restored = new Player(player.toProps());
    const card = restored.deckBattle.find((c) => c.name === "Espada Curta")!;
    expect(card.forge?.percent).toBe(8);
    expect(card.statsChanges[0].value).toBe(7); // 6 + ceil(4*8%)
  });
});

describe("três decks e chave de desenvolvimento", () => {
  test("editar um deck não desfaz o outro; trocar ativo muda a batalha", () => {
    const player = makePlayer();
    const deck2 = [cardByName("Garra Dilaceradora")!, cardByName("Escudo Leve")!];
    player.updateDeck("deck-2", deck2);
    expect(player.decks[0].cards).toHaveLength(starterCards.length);
    expect(player.decks[1].cards).toEqual(["Garra Dilaceradora", "Escudo Leve"]);
    expect(player.setActiveDeck("deck-2")).toBe(true);
    expect(player.deckBattle.map((c) => c.name)).toEqual([
      "Garra Dilaceradora", "Escudo Leve",
    ]);
    const restored = new Player(player.toProps());
    expect(restored.activeDeckId).toBe("deck-2");
    expect(restored.decks).toHaveLength(3);
  });

  test("chave DEV libera todos os cards; desligada, deck montado não some", () => {
    const player = makePlayer(starterCards, { devAllCards: true });
    expect(player.effectiveCards).toHaveLength(ALL_CARDS.length);
    const legendary = player.effectiveCards.find((c) => c.name === "Lâmina de Forja")!;
    expect(legendary.devOnly).toBe(true);
    player.updateDeck("deck-3", [legendary]);
    player.setActiveDeck("deck-3");
    expect(player.deckBattle[0].name).toBe("Lâmina de Forja");
    // Forjar card DEV funciona para teste.
    expect(player.forgeCard("Lâmina de Forja", 40, () => 0).ok).toBe(true);
    player.setDevAllCards(false);
    expect(player.effectiveCards).toHaveLength(starterCards.length);
    expect(player.decks[2].cards).toEqual(["Lâmina de Forja"]);
    expect(player.deckBattle[0].name).toBe("Lâmina de Forja");
    const restored = new Player(player.toProps());
    expect(restored.decks[2].cards).toEqual(["Lâmina de Forja"]);
  });

  test("desmontar respeita cópia usada em qualquer deck", () => {
    const cards = [...starterCards, cardByName("Espada Curta")!];
    const player = makePlayer(cards, { deckBattle: starterCards });
    // Segunda cópia entra no Deck 2: não sobra para desmontar.
    player.updateDeck("deck-2", [
      cardByName("Espada Curta")!,
      cardByName("Espada Curta")!,
    ]);
    expect(player.dismantleDuplicate("Espada Curta")).toBeNull();
    player.updateDeck("deck-2", [cardByName("Espada Curta")!]);
    expect(player.dismantleDuplicate("Espada Curta")).not.toBeNull();
  });
});
