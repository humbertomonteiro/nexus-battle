import { Battle } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import type { PlayerProps } from "../entities/Player";
import { armorReactionForCard, GREAVES_DODGE_CHANCE } from "../services/ArmorReaction";
import { forgeCreatedCard, type CreationPath } from "../services/CardCreation";
import { migrateCard } from "../services/SaveMigration";
import { ALL_CARDS, cardByName } from "../../data/NexianCards";
import type { ArmorSubclass, CardRarity, NexianCard } from "../types/CardsTypes";
import type { Skill } from "../types/NexianTypes";
import type { People, Stats } from "../types/Types";

// Regras dos cards (Humberto, 26/12): stats por peça, raridade,
// duração/mana, debuff só velocidade, régua, duas mãos 120%,
// reações novas e migração de peça criada antiga.

const ALLOWED: Record<string, string[]> = {
  weapon: ["physicalAtk", "elementalAtk", "critical"],
  helmet: ["accuracy", "resistance", "critical"],
  chestplate: ["def", "resistance"],
  gauntlets: ["physicalAtk", "elementalAtk", "resistance"],
  greaves: ["vel", "accuracy", "resistance"],
};

function weighted(card: NexianCard): number {
  const weight: Record<string, number> = {
    physicalAtk: 1, elementalAtk: 1, def: 1, vel: 1,
    critical: 2, resistance: 2, accuracy: 0.5,
  };
  return card.statsChanges
    .filter((c) => c.value > 0 && c.type === "fixed")
    .reduce((sum, c) => sum + c.value * (weight[c.stat] ?? 1), 0);
}

function expectCardRules(card: NexianCard) {
  const positives = card.statsChanges.filter((c) => c.value > 0);
  const flat = positives.filter((c) => c.type === "fixed");
  const percent = positives.filter((c) => c.type === "percentage");
  // Debuff só velocidade, no próprio usuário.
  for (const change of card.statsChanges) {
    if (change.value < 0) expect(change.stat).toBe("vel");
  }
  if (card.cardType === "shield") {
    expect(positives).toHaveLength(0);
    expect(card.resistancePool).toBeGreaterThan(0);
  } else {
    const key = card.cardType === "armor" ? card.armorSubclass! : "weapon";
    for (const change of positives) {
      expect(ALLOWED[key]).toContain(change.stat);
    }
    if (card.armorSubclass === "gauntlets") {
      const stats = positives.map((c) => c.stat);
      expect(
        stats.includes("physicalAtk") && stats.includes("elementalAtk")
      ).toBe(false);
    }
  }
  if (card.rarity === "common") {
    // Híbrida comum: físico + elemental são um efeito dividido.
    expect(flat.length).toBeLessThanOrEqual(
      card.created?.path === "weaponHybrid" ? 2 : 1
    );
    expect(percent).toHaveLength(0);
    expect(card.manaCost).toBe(1);
    expect(card.durationTurns).toBeGreaterThanOrEqual(4);
  } else if (card.rarity === "rare") {
    expect(flat.length).toBeLessThanOrEqual(2);
    expect(percent).toHaveLength(0);
    expect(card.manaCost).toBeGreaterThanOrEqual(2);
    expect(card.manaCost).toBeLessThanOrEqual(3);
    expect(card.durationTurns).toBeGreaterThanOrEqual(4);
  } else {
    if (card.cardType !== "shield") {
      expect(flat.length).toBeGreaterThanOrEqual(2);
      expect(percent.length).toBeGreaterThanOrEqual(1);
    }
    expect(card.durationTurns).toBeGreaterThanOrEqual(3);
    expect(card.durationTurns).toBeLessThanOrEqual(5);
  }
  // Elemento/povo só biológica.
  if (card.rarity !== "corrupted") {
    expect((card.modifiers as { passiveBoost?: unknown })?.passiveBoost).toBeUndefined();
    expect(card.modifiers?.elementBoost).toBeUndefined();
  } else {
    expect(
      card.modifiers?.biologicalSkill
    ).toBeTruthy();
    expect(card.description).toMatch(/Biológica/);
  }
}

describe("regras dos cards 26/12 — catálogo", () => {
  test("os 56 cards obedecem stats/raridade/duração/debuff", () => {
    expect(ALL_CARDS).toHaveLength(56);
    for (const card of ALL_CARDS) expectCardRules(card);
  });

  test("teto encosta no piso da raridade acima", () => {
    // Main stat only: rare adds a second stat on top of the floor.
    const byRarity = (rarity: CardRarity) =>
      ALL_CARDS.filter(
        (c) => c.rarity === rarity && c.cardType !== "shield" && !c.twoHanded
      ).map((c) =>
        Math.max(
          ...c.statsChanges
            .filter((x) => x.value > 0 && x.type === "fixed")
            .map((x) => weighted({ ...c, statsChanges: [x] }))
        )
      );
    const common = byRarity("common");
    const rare = byRarity("rare");
    const legendary = byRarity("legendary");
    expect(Math.max(...common)).toBeGreaterThanOrEqual(Math.min(...rare) - 2);
    expect(Math.max(...rare)).toBeGreaterThanOrEqual(
      Math.min(...legendary) - 4
    );
    expect(Math.max(...common)).toBeLessThan(Math.max(...rare));
  });

  test("duas mãos valem 120% de duas armas de uma mão", () => {
    const oneHand = (rarity: CardRarity) =>
      ALL_CARDS.filter(
        (c) => c.cardType === "weapon" && !c.twoHanded && c.rarity === rarity
      ).map(weighted);
    for (const rarity of ["rare", "legendary"] as const) {
      const reference =
        oneHand(rarity).reduce((a, b) => a + b, 0) / oneHand(rarity).length;
      const twoHanded = ALL_CARDS.filter(
        (c) => c.twoHanded && c.rarity === rarity
      );
      expect(twoHanded.length).toBeGreaterThan(0);
      for (const card of twoHanded) {
        const ratio = weighted(card) / (2 * reference);
        expect(ratio).toBeGreaterThanOrEqual(1.1);
        expect(ratio).toBeLessThanOrEqual(1.3);
      }
    }
  });

  test("reação escrita em cada armadura, pelo tipo da peça", () => {
    const kindBySubclass: Record<ArmorSubclass, string> = {
      greaves: "dodge",
      chestplate: "breakCritical",
      gauntlets: "counter",
      helmet: "annulDodge",
    };
    for (const card of ALL_CARDS.filter((c) => c.cardType === "armor")) {
      const reaction = armorReactionForCard(card)!;
      expect(reaction.kind).toBe(kindBySubclass[card.armorSubclass!]);
      expect(card.description).toContain("Reação:");
      if (reaction.kind === "dodge") {
        expect(reaction.dodgeChance).toBe(GREAVES_DODGE_CHANCE[card.rarity]);
      }
    }
  });
});

describe("regras dos cards 26/12 — criação", () => {
  test("toda receita nasce dentro das regras, com stats da peça", () => {
    const paths: CreationPath[] = [
      "weaponPhysical", "weaponElemental", "weaponHybrid",
      "shieldResistance", "armorDefense", "armorDuration",
    ];
    const subclasses: ArmorSubclass[] = [
      "helmet", "chestplate", "gauntlets", "greaves",
    ];
    for (const rarity of ["common", "rare", "legendary", "corrupted"] as const) {
      for (const path of paths) {
        for (const armorSubclass of subclasses) {
          const card = forgeCreatedCard(
            {
              path,
              rarity,
              armorSubclass,
              people: rarity === "corrupted" ? "kheprid" : undefined,
              name: `Peça ${path} ${armorSubclass} ${rarity}`,
            },
            () => 0.5
          );
          expectCardRules(card);
          if (path.startsWith("weapon")) {
            const twoHanded = forgeCreatedCard(
              {
                path,
                rarity,
                armorSubclass,
                twoHanded: true,
                people: rarity === "corrupted" ? "kheprid" : undefined,
                name: `Colossal ${path} ${rarity}`,
              },
              () => 0.5
            );
            expect(twoHanded.twoHanded).toBe(true);
            expectCardRules(twoHanded);
          }
        }
      }
    }
    const elementalGauntlets = forgeCreatedCard(
      {
        path: "armorDefense", rarity: "legendary",
        armorSubclass: "gauntlets", gauntletAttackKind: "elemental",
        name: "Manoplas Elementais",
      },
      () => 0.5
    );
    expect(elementalGauntlets.statsChanges[0].stat).toBe("elementalAtk");
    expectCardRules(elementalGauntlets);
    // Elmo criado não nasce só com defesa: precisão é o stat dele.
    const helmet = forgeCreatedCard(
      { path: "armorDefense", rarity: "rare", armorSubclass: "helmet", name: "Elmo Meu" },
      () => 0.5
    );
    expect(helmet.statsChanges.map((c) => c.stat)).toEqual([
      "accuracy", "resistance",
    ]);
  });

  test("peça criada antiga fora das regras migra mantendo nome e identidade", () => {
    const oldBase = {
      name: "Elmo Antigo",
      cardType: "armor",
      armorSubclass: "helmet",
      manaCost: 2,
      rarity: "common",
      durationTurns: 4,
      statsChanges: [{ stat: "def", value: 4, type: "fixed" }],
      type: "equipment",
      description: "+4 de def por 4 rounds.",
      slot: "head",
      art: "armor",
      created: { path: "armorDefense" },
    };
    const migrated = migrateCard({
      ...oldBase,
      baseCard: JSON.parse(JSON.stringify(oldBase)),
    })!;
    expect(migrated.name).toBe("Elmo Antigo");
    expect(migrated.manaCost).toBe(1);
    expect(migrated.statsChanges[0].stat).toBe("accuracy");
    expectCardRules(migrated);
  });
});

// ── Reações em batalha ────────────────────────────────────────────

const stats: Stats = {
  hp: 300, hpMax: 300, physicalAtk: 20, elementalAtk: 20, def: 10,
  vel: 20, critical: 0, resistance: 0, accuracy: 100,
};

function makeSkill(): Skill {
  return {
    name: "Golpe", animation: "projectile", damage: 20, element: "physical",
    effect: {
      name: "Golpe", statsChanges: [], duration: 0, chance: 0,
      description: "sem efeito", target: "enemy",
    },
    turnCooldown: 0, grade: 0, category: "physical",
  };
}

function makeNexian(name: string, people: People, vel: number, critical = 0) {
  return new Nexian({
    name, people, element: "fire",
    stats: { ...stats, vel, critical },
    evolutionRequirements: [2, 3, 4].map((stage) => ({
      stage, level: stage * 10, drop: "Cristal",
      newStats: { ...stats }, synergy: 100,
    })),
    skills: Array.from({ length: 5 }, () => makeSkill()),
    level: 1, exp: 0, stage: 1, synergy: 0, activeEffects: [],
  });
}

function makeProps(name: string, nexian: Nexian, deckNames: string[]): PlayerProps {
  return {
    id: name, name, mana: 0,
    nexianSquad: [nexian], nexiansAcquired: [nexian],
    cardsAcquired: [], bag: [],
    deckBattle: deckNames.map((n) => cardByName(n)!),
  } as PlayerProps;
}

/** Defender faster: equips in round 2, attacker declares after. */
function battleWithDefenderGear(
  defenderDeck: string[],
  attackerDeck: string[] = [],
  attackerCritical = 0
) {
  const p1 = makeNexian("Atacante", "drakony", 10, attackerCritical);
  const p2 = makeNexian("Defensor", "kheprid", 19);
  const battle = new Battle(
    makeProps("P1", p1, attackerDeck),
    makeProps("P2", p2, defenderDeck)
  );
  battle.executePassAction("player2");
  battle.executePassAction("player1");
  for (const name of defenderDeck) {
    battle.executeCardAction("player2", cardByName(name)!);
  }
  battle.executeSkillAction("player2", p2.skills[0]);
  return { battle, p1, p2 };
}

describe("reações 26/12 em batalha", () => {
  afterEach(() => jest.restoreAllMocks());

  test("perneira desvia com chance e o golpe não acerta", () => {
    const { battle, p1 } = battleWithDefenderGear(["Botas de Impulso"]);
    // Solicitação útil (30/12): sem crítico e sem desvio natural,
    // a janela abre; aí a perneira desvia no dado dela.
    jest
      .spyOn(Math, "random")
      .mockReturnValueOnce(0.99)
      .mockReturnValueOnce(0.99)
      .mockReturnValue(0.01);
    const hpBefore = battle.getBattleState().player2.activeNexian.stats.hp;
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    expect(declared.pendingReaction).toBe(true);
    const resolved = battle.resolveReaction("player2", {
      type: "armor", cardName: "Botas de Impulso",
    });
    expect(resolved.missed).toBe(true);
    expect(battle.getBattleState().player2.activeNexian.stats.hp).toBe(hpBefore);
    expect(battle.getPendingReaction()).toBeNull();
  });

  test("elmo do atacante anula o desvio pagando duração e sinergia", () => {
    // 0,29: perneira rara desvia (30%) e a evasão por velocidade
    // não salva depois, mesmo com a Lente cancelando vel no
    // desvio natural (01/01); a reação das perneiras não muda.
    jest.spyOn(Math, "random").mockReturnValue(0.29);
    const p1 = makeNexian("Atacante", "drakony", 19);
    // Drakony, não Kheprid: o Veneno derrubaria a vel do atacante
    // e trocaria a ordem do round 3.
    const p2 = makeNexian("Defensor", "drakony", 10);
    const battle = new Battle(
      makeProps("P1", p1, ["Lente de Mira"]),
      makeProps("P2", p2, ["Botas de Impulso"])
    );
    // Round 1: p1 equips helmet and passes the attack; p2 passes.
    battle.executeCardAction("player1", cardByName("Lente de Mira")!);
    battle.executePassAction("player1");
    battle.executePassAction("player2");
    // Round 2: p1 passes, p2 equips greaves and attacks.
    battle.executePassAction("player1");
    battle.executeCardAction("player2", cardByName("Botas de Impulso")!);
    battle.executeSkillAction("player2", p2.skills[0]);
    // Round 3: p1 declares; p2 dodges; decision goes to attacker.
    const hpBefore = battle.getBattleState().player2.activeNexian.stats.hp;
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    expect(declared.pendingReaction).toBe(true);
    const dodged = battle.resolveReaction("player2", {
      type: "armor", cardName: "Botas de Impulso",
    });
    expect(dodged.pendingReaction).toBe(true);
    const pending = battle.getPendingReaction()!;
    expect(pending.stage).toBe("annulDodge");
    expect(pending.decisionSide).toBe("player1");
    expect(pending.armorReactions.map((r) => r.cardName)).toContain("Lente de Mira");
    const synergyBefore = battle.getBattleState().battleSynergy.player1;
    const resolved = battle.resolveReaction("player1", {
      type: "armor", cardName: "Lente de Mira",
    });
    expect(resolved.messages.join(" ")).toContain("anulou o desvio");
    expect(battle.getBattleState().player2.activeNexian.stats.hp).toBeLessThan(hpBefore);
    // Cost 3 synergy, hit gains 5: net +2.
    expect(battle.getBattleState().battleSynergy.player1).toBe(synergyBefore + 2);
  });

  test("peitoral quebra no aviso de crítico e o golpe vira normal", () => {
    const { battle, p1 } = battleWithDefenderGear(["Peitoral Leve"], [], 100);
    // First roll is the critical pre-roll; the rest miss nothing.
    jest
      .spyOn(Math, "random")
      .mockReturnValueOnce(0.01)
      .mockReturnValue(0.99);
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    expect(declared.pendingReaction).toBe(true);
    const pending = battle.getPendingReaction()!;
    expect(pending.criticalIncoming).toBe(true);
    expect(pending.armorReactions.map((r) => r.kind)).toContain("breakCritical");
    const resolved = battle.resolveReaction("player2", {
      type: "armor", cardName: "Peitoral Leve",
    });
    expect(resolved.criticalMultiplier).toBe(1);
    expect(resolved.messages.join(" ")).toContain("quebrou para evitar o crítico");
    expect(
      battle.getBattleState().player2.activeNexian.activeEffects.some(
        (e) => e.cardName === "Peitoral Leve"
      )
    ).toBe(false);
  });

  test("sem crítico vindo, peitoral não abre janela sozinho", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.99);
    const { battle, p1 } = battleWithDefenderGear(["Peitoral Leve"]);
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    expect(declared.pendingReaction).toBeUndefined();
    expect(battle.getPendingReaction()).toBeNull();
  });
});
