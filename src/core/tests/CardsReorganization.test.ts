import {
  ALL_CARDS,
  cardByName,
  CARD_TYPE_ORDER,
} from "../../data/NexianCards";
import { isCorruptedCard } from "../types/CardsTypes";
import { Nexians } from "../../data/NexiansData";
import { Nexian } from "../entities/Nexian";
import { Player, MAX_DECK_CARDS } from "../entities/Player";
import { forgeCreatedCard } from "../services/CardCreation";
import { CardManager } from "../services/CardManager";
import { EffectManager } from "../services/EffectManager";
import { PassiveManager } from "../services/PassiveManager";
import { BattleActor } from "../services/BattleActor";
import { migrateSavedPlayer } from "../services/SaveMigration";
import { opponentDeckForLevel } from "../services/OpponentScaling";
import type { NexianCard } from "../types/CardsTypes";

function freshNexian(index = 0): Nexian {
  return new Nexian(JSON.parse(JSON.stringify(Nexians[index])));
}

function playerWith(cards: NexianCard[], deck: NexianCard[], nexian = freshNexian()): Player {
  return new Player({
    id: "p1",
    name: "Teste",
    nexianSquad: [nexian],
    deckBattle: deck,
    cardsAcquired: cards,
    nexiansAcquired: [],
    bag: [],
    mana: 10,
  });
}

describe("conjunto reorganizado (decisões de 22/12)", () => {
  test("três tipos, todos presentes; raridade amarrada ao custo (com faixa barata curta)", () => {
    expect(CARD_TYPE_ORDER).toEqual(["weapon", "shield", "armor"]);
    for (const cardType of CARD_TYPE_ORDER) {
      expect(ALL_CARDS.some((c) => c.cardType === cardType)).toBe(true);
    }
    for (const card of ALL_CARDS) {
      // Regras 26/12: comum mana 1 duração 4+; rara mana 2-3
      // duração 4+; lendária duração 3-5, mais mana = mais duração.
      if (card.rarity === "common") {
        expect(card.manaCost).toBe(1);
        expect(card.durationTurns).toBeGreaterThanOrEqual(4);
      }
      if (card.rarity === "rare") {
        expect(card.manaCost).toBeGreaterThanOrEqual(2);
        expect(card.manaCost).toBeLessThanOrEqual(3);
        expect(card.durationTurns).toBeGreaterThanOrEqual(4);
      }
      if (card.rarity === "legendary") {
        expect(card.durationTurns).toBeGreaterThanOrEqual(3);
        expect(card.durationTurns).toBeLessThanOrEqual(5);
      }
      if (isCorruptedCard(card)) {
        expect(card.rarity).toBe("corrupted");
        expect(card.manaCost).toBe(0);
        expect(card.hpCostPercent).toBeGreaterThanOrEqual(15);
      }
      expect(card.durationTurns).toBeGreaterThanOrEqual(3);
      // Arte do tipo ou ilustração de equipamento específica (assets 23/12)
      expect(
        ["weapon", "oneHandWeapon", "twoHandWeapon", "shield", "armor", "corrupted"].includes(card.art) ||
          card.art.startsWith("equipment/")
      ).toBe(true);
    }
  });

  test("mínimo de 3 opções por slot do corpo", () => {
    const slots = ["head", "chest", "arms", "legs", "rightHand", "leftHand"] as const;
    for (const slot of slots) {
      expect(ALL_CARDS.filter((c) => c.slot === slot).length).toBeGreaterThanOrEqual(3);
    }
  });

  test("sem cartas de humano; só escudo é reação", () => {
    for (const card of ALL_CARDS) {
      expect((card as unknown as Record<string, unknown>).target).toBeUndefined();
      if (card.cardType === "shield") expect(card.reactive).toBe(true);
      else expect(card.reactive).toBeFalsy();
      if (card.twoHanded) expect(card.cardType).toBe("weapon");
    }
  });

  test("nome promete o efeito: âncora ancora; poder de povo/elemento só biológica", () => {
    expect(cardByName("Armadura de Âncora")!.statsChanges).toContainEqual({ stat: "def", value: 13, type: "fixed" });
    for (const card of ALL_CARDS) {
      if (card.rarity === "corrupted") continue;
      expect((card.modifiers as { passiveBoost?: unknown })?.passiveBoost).toBeUndefined();
      expect(card.modifiers?.elementBoost).toBeUndefined();
      expect(card.modifiers?.onHit).toBeUndefined();
    }
  });

  test("builds: sem amplificador de passiva; povo/elemento só nas biológicas", () => {
    // Nada de "passiva 50% mais forte" (26/12 noite): nenhum card
    // carrega amplificador; identidade de povo/elemento vive na
    // habilidade biológica.
    expect(
      ALL_CARDS.some(
        (c) => (c.modifiers as { passiveBoost?: unknown })?.passiveBoost
      )
    ).toBe(false);
    const ordinary = ALL_CARDS.filter((c) => c.rarity !== "corrupted");
    expect(ordinary.some((c) => c.modifiers?.elementBoost)).toBe(false);
    const peoples = new Set(
      ALL_CARDS.map((c) => c.modifiers?.biologicalSkill?.people).filter(Boolean)
    );
    expect(peoples.size).toBe(6); // os 6 povos nas biológicas
  });

  test("escudo é defesa absorvente, sem buff de atributo (23/12)", () => {
    const shield = cardByName("Escudo de Metal Pesado")!;
    expect(shield.resistancePool).toBe(48);
    expect(shield.statsChanges.some((c) => c.value > 0)).toBe(false);
    expect(shield.statsChanges.some((c) => c.stat === "vel" && c.value < 0)).toBe(true);
    expect(shield.statsChanges.every((c) => c.value >= 0 || c.stat === "vel")).toBe(true); // debuff só velocidade
  });

  test("decks do oponente só usam cartas válidas do novo conjunto", () => {
    for (const level of [1, 3, 5, 7, 10]) {
      for (const card of opponentDeckForLevel(level)) {
        expect(cardByName(card.name)).toBeDefined();
      }
      expect(opponentDeckForLevel(level).length).toBeLessThanOrEqual(MAX_DECK_CARDS);
    }
  });
});

describe("biológica: HP em vez de mana, sem se destruir", () => {
  test("paga HP alto, não gasta mana e continua no deck", () => {
    const card = cardByName("Alma Biológica")!;
    const nexian = freshNexian();
    const player = playerWith([card], [card], nexian);
    const manager = new CardManager(player, nexian, new EffectManager());
    const hpBefore = nexian.stats.hp;
    const manaBefore = player.mana;

    const result = manager.useCard(card, nexian);

    expect(result.success).toBe(true);
    expect(result.hpConsumed).toBe(manager.hpCostFor(card));
    expect(nexian.stats.hp).toBe(hpBefore - manager.hpCostFor(card));
    expect(player.mana).toBe(manaBefore);
    // Não se destrói: continua no deck para a próxima batalha.
    expect(player.deckBattle.map((c) => c.name)).toContain("Alma Biológica");
    expect(
      nexian.activeEffects.some((e) => e.cardName === "Alma Biológica")
    ).toBe(true);
  });

  test("pacto não mata o próprio parceiro", () => {
    const card = cardByName("Vínculo Maligno")!;
    const nexian = freshNexian();
    nexian.stats.hp = Math.ceil((nexian.stats.hpMax * (card.hpCostPercent ?? 0)) / 100); // HP == custo
    const player = playerWith([card], [card], nexian);
    const manager = new CardManager(player, nexian, new EffectManager());
    expect(manager.canUseCard(card).canUse).toBe(false);
    expect(manager.useCard(card, nexian).success).toBe(false);
  });
});

describe("deck de no máximo 14", () => {
  test("Player recusa deck acima de 14 e cópias além da coleção", () => {
    const fifteen = ALL_CARDS.slice(0, 15);
    expect(() => playerWith(fifteen, fifteen)).toThrow(/14/);
    const one = [ALL_CARDS[0]];
    expect(() => playerWith(one, [ALL_CARDS[0], ALL_CARDS[0]])).toThrow();
    const fourteen = ALL_CARDS.slice(0, 14);
    expect(playerWith(fourteen, fourteen).deckBattle).toHaveLength(14);
  });

  test("save antigo: deck grande é aparado, coleção não perde cartas", () => {
    const names = ALL_CARDS.slice(0, 18).map((c) => ({ name: c.name }));
    const migrated = migrateSavedPlayer({
      id: "old",
      name: "Humberto",
      mana: 1,
      bag: [],
      nexianSquad: [JSON.parse(JSON.stringify(Nexians[0]))],
      nexiansAcquired: [],
      cardsAcquired: [...names, { name: "Peitoral de Emergência" }],
      deckBattle: names,
    });
    expect(migrated.cardsAcquired).toHaveLength(19);
    expect(migrated.deckBattle).toHaveLength(MAX_DECK_CARDS);
    // Carta de humano virou equipamento do parceiro.
    expect(migrated.cardsAcquired.map((c) => c.name)).toContain("Peitoral Leve");
  });
});

describe("precisão (accuracy)", () => {
  test("base 100; lente sobe, debuff só velocidade", () => {
    const nexian = freshNexian();
    expect(nexian.getEffectiveStat("accuracy")).toBe(100);
    const deck = [cardByName("Lente de Mira")!, cardByName("Espada Colossal")!];
    const player = playerWith(deck, deck, nexian);
    const manager = new CardManager(player, nexian, new EffectManager());
    manager.useCard(deck[0], nexian);
    expect(nexian.getEffectiveStat("accuracy")).toBe(112);
    const velBefore = nexian.getEffectiveStat("vel");
    manager.useCard(deck[1], nexian);
    expect(nexian.getEffectiveStat("accuracy")).toBe(112);
    expect(nexian.getEffectiveStat("vel")).toBeLessThan(velBefore);
  });

  test("precisão baixa aumenta o erro; acima de 100 cancela vel do desvio natural até metade", () => {
    const attacker = freshNexian(0);
    const defender = freshNexian(1);
    const actor = new BattleActor(new EffectManager(), new PassiveManager());
    const base = actor.missChance(attacker, defender);
    attacker.stats.accuracy = 70;
    expect(actor.missChance(attacker, defender)).toBeGreaterThan(base);
    // Lente de Mira: 112 cancela 12 de vel só nesta parcela.
    attacker.stats.accuracy = 112;
    const defenderVel = defender.getEffectiveStat("vel");
    expect(actor.missChance(attacker, defender)).toBeCloseTo(
      0.34 * Math.max(defenderVel / 2, defenderVel - 12) * (1 + defender.level / 100)
    );
    expect(actor.missChance(attacker, defender)).toBeLessThan(base);
    // Teto efetivo 120: excesso 20, mas a parcela natural nunca
    // cai abaixo da metade -- passiva/perneiras rolam por fora.
    attacker.stats.accuracy = 130;
    expect(attacker.getEffectiveStat("accuracy")).toBe(120);
    expect(actor.missChance(attacker, defender)).toBeCloseTo(base / 2);
    attacker.stats.accuracy = 10;
    expect(actor.missChance(attacker, defender)).toBeLessThanOrEqual(50);
  });

  test("ataque que erra marca missed para a arena animar o desvio", () => {
    const attacker = freshNexian(0);
    const defender = freshNexian(1);
    const actor = new BattleActor(new EffectManager(), new PassiveManager());
    const hpBefore = defender.stats.hp;
    const random = jest.spyOn(Math, "random").mockReturnValue(0);
    try {
      const result = actor.attack(attacker, defender, attacker.skills[0]);
      expect(result.missed).toBe(true);
      expect(result.finalDamage).toBe(0);
      expect(defender.stats.hp).toBe(hpBefore);
      expect(result.messages.join(" ")).toMatch(/desviou/);
    } finally {
      random.mockRestore();
    }
  });
});

describe("biológica em batalha sem amplificador", () => {
  test("mesma raça/elemento não fortalece passiva; só a habilidade da peça", () => {
    const nexian = freshNexian(0); // Ignis, Drakony
    const bio = forgeCreatedCard(
      { path: "weaponPhysical", rarity: "corrupted", people: "drakony", element: "fire", name: "Espada Viva" },
      () => 0.5
    );
    const deck = [bio, { ...bio, name: "Espada Viva 2" }];
    const player = playerWith(deck, deck, nexian);
    const manager = new CardManager(player, nexian, new EffectManager());
    manager.useCard(deck[0], nexian);
    expect(
      (deck[0].modifiers as { passiveBoost?: unknown })?.passiveBoost
    ).toBeUndefined();
    expect(deck[0].description).not.toContain("mais forte");
    expect(deck[0].modifiers?.biologicalSkill?.element).toBe("fire");
  });

  test("card comum não fortalece elemento", () => {
    const nexian = freshNexian(0);
    const deck = [cardByName("Manoplas Ígneas")!];
    const player = playerWith(deck, deck, nexian);
    const manager = new CardManager(player, nexian, new EffectManager());
    manager.useCard(deck[0], nexian);
    expect(nexian.elementBoostPercent("fire")).toBe(0);
    expect(nexian.getEffectiveStat("elementalAtk")).toBeGreaterThan(nexian.stats.elementalAtk);
  });
});
