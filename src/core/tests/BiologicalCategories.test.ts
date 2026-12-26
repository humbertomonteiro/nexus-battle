import { Battle } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import { Nexians } from "../../data/NexiansData";
import { ALL_CARDS, cardByName, starterCards } from "../../data/NexianCards";
import {
  creationBand,
  creationCost,
  forgeCreatedCard,
  parseScrollId,
  scrollMaterialId,
} from "../services/CardCreation";
import { materialById, rollVictoryEconomy } from "../services/Economy";
import { migrateCard } from "../services/SaveMigration";
import type { Skill } from "../types/NexianTypes";
import type { People, Stats } from "../types/Types";

// Biológicas em três categorias (Humberto, 26/12, cânone): raça =
// efeito do povo (mais fraco, 15% HP), elemento = habilidade
// elemental própria que o humano ativa pagando sinergia (25% HP),
// híbrido = os dois (muito poderoso, 35% HP, recarga longa,
// pergaminho raríssimo). Os 4 biológicos antigos viraram os
// híbridos, editados, sem duplicar.

const biological = ALL_CARDS.filter((c) => c.rarity === "corrupted");

describe("catálogo biológico 9/6/4", () => {
  test("9 elementos, 6 povos, 4 híbridos; antigos editados, sem duplicar", () => {
    const byKind = (k: string) =>
      biological.filter((c) => c.biological?.kind === k);
    expect(byKind("people")).toHaveLength(6);
    expect(byKind("element")).toHaveLength(9);
    expect(byKind("hybrid")).toHaveLength(4);
    expect(
      new Set(byKind("people").map((c) => c.biological!.people)).size
    ).toBe(6);
    expect(
      new Set(byKind("element").map((c) => c.biological!.element)).size
    ).toBe(9);
    for (const name of [
      "Alma Biológica",
      "Sacrifício Eterno",
      "Pacto das Sombras",
      "Vínculo Maligno",
    ]) {
      expect(ALL_CARDS.filter((c) => c.name === name)).toHaveLength(1);
      expect(cardByName(name)!.biological?.kind).toBe("hybrid");
    }
  });

  test("HP e identidade por categoria; teto de empilhamento da passiva", () => {
    for (const card of biological) {
      const kind = card.biological!.kind;
      expect(card.hpCostPercent).toBe(
        kind === "people" ? 15 : kind === "element" ? 25 : 35
      );
      if (kind === "people") {
        expect(card.modifiers?.passiveBoost?.percent).toBe(50);
        expect(card.modifiers?.elementalSkill).toBeUndefined();
        expect(card.description).toContain("Biológica de raça");
      } else if (kind === "element") {
        expect(card.modifiers?.passiveBoost).toBeUndefined();
        expect(card.modifiers?.elementalSkill).toMatchObject({
          synergyCost: 25,
          cooldownRounds: 3,
        });
        expect(card.description).toContain("Biológica de elemento");
      } else {
        expect(card.modifiers?.passiveBoost?.percent).toBe(50);
        expect(card.modifiers?.elementalSkill).toMatchObject({
          synergyCost: 25,
          cooldownRounds: 4,
        });
        expect(card.description).toContain("Biológica híbrida");
      }
    }
  });
});

describe("pergaminhos e criação por categoria", () => {
  test("pergaminho raça/elemento/híbrido com tipo da peça", () => {
    expect(scrollMaterialId("armor", "corrupted", "kheprid", "ice")).toBe(
      "scroll-biological-armor-hybrid-kheprid-ice"
    );
    expect(
      parseScrollId("scroll-biological-armor-hybrid-kheprid-ice")
    ).toMatchObject({ kind: "hybrid", people: "kheprid", element: "ice" });
    expect(
      materialById("scroll-biological-armor-hybrid-kheprid-ice")?.name
    ).toContain("Híbrido");
    expect(creationCost("weaponPhysical", "corrupted", "chestplate", "", "people").coins).toBe(600);
    expect(creationCost("weaponPhysical", "corrupted", "chestplate", "", "element").coins).toBe(700);
    const hybrid = creationCost("weaponPhysical", "corrupted", "chestplate", "", "hybrid");
    expect(hybrid.coins).toBe(1000);
    expect(hybrid.materialQuantity).toBe(5);
    // Escada de força da faixa: raça < elemento < híbrido.
    const band = (k: "people" | "element" | "hybrid") =>
      creationBand("weaponPhysical", "corrupted", "chestplate", k);
    expect(band("people").mainMax).toBeLessThan(band("element").mainMax);
    expect(band("hybrid").mainMin).toBeGreaterThan(band("element").mainMin);
    expect(band("people").label).toContain("paga 15% do HP");
    expect(band("hybrid").label).toContain("paga 35% do HP");
  });

  test("cria híbrida com os dois; pergaminho de outra categoria recusa", () => {
    const template = JSON.parse(JSON.stringify(Nexians[0]));
    template.level = 30;
    const scroll = scrollMaterialId("weapon", "corrupted", "thalassai", "water");
    const player = new Player({
      id: "p1", name: "Teste",
      nexianSquad: [new Nexian(template)],
      deckBattle: starterCards, mana: 0, bag: [],
      nexiansAcquired: [template], cardsAcquired: [...starterCards],
      devAllCards: false,
      economy: {
        coins: 5000, jewels: 0, energy: 30, energyUpdatedAt: Date.now(),
        materials: { "corrupted-fragment": 9, [scroll]: 1 },
        seenMaterialIds: [scroll], artifacts: [],
      },
    } as never);
    const wrong = player.createCard(
      {
        path: "weaponPhysical", rarity: "corrupted", kind: "people",
        scrollId: scroll, people: "thalassai", name: "Errada",
      },
      30
    );
    expect(wrong.ok).toBe(false);
    const result = player.createCard(
      {
        path: "weaponPhysical", rarity: "corrupted", kind: "hybrid",
        scrollId: scroll, people: "thalassai", element: "water",
        name: "Lâmina da Maré",
      },
      30, () => 0.5
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.card.hpCostPercent).toBe(35);
    expect(result.card.biological).toMatchObject({
      kind: "hybrid", people: "thalassai", element: "water",
    });
    expect(result.card.modifiers?.passiveBoost?.people).toBe("thalassai");
    expect(result.card.modifiers?.elementalSkill?.element).toBe("water");
    expect(result.card.description).toContain("Biológica híbrida Thalassai de Água");
    expect(player.realEconomy.coins).toBe(5000 - 1000);
    expect(player.realEconomy.materials["corrupted-fragment"]).toBe(4);
  });

  test("pergaminho híbrido é raríssimo no drop Elite", () => {
    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    let hybrid = 0;
    let biologicalScrolls = 0;
    for (let i = 0; i < 20000; i++) {
      const reward = rollVictoryEconomy("elite", ["fire"], rng, "drakony");
      for (const id of Object.keys(reward.materials)) {
        if (id.startsWith("scroll-biological-")) biologicalScrolls++;
        if (id.includes("-hybrid-")) hybrid++;
      }
    }
    expect(biologicalScrolls).toBeGreaterThan(0);
    expect(hybrid).toBeGreaterThan(0);
    expect(hybrid / biologicalScrolls).toBeLessThan(0.2);
  });
});

// ── Batalha ───────────────────────────────────────────────────────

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

function makeNexian(name: string, people: People, vel: number) {
  return new Nexian({
    name, people, element: "fire",
    stats: { ...stats, vel },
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

describe("habilidade biológica em batalha", () => {
  afterEach(() => jest.restoreAllMocks());

  test("humano ativa pagando sinergia, efeito garantido, recarga e 1/turno", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.5);
    const p1 = makeNexian("Atacante", "drakony", 30);
    const p2 = makeNexian("Defensor", "kheprid", 10);
    const battle = new Battle(
      makeProps("P1", p1, ["Alma Biológica"]),
      makeProps("P2", p2, [])
    );
    expect(battle.getCurrentTurnPlayer()).toBe("player1");
    const equipped = battle.executeCardAction("player1", cardByName("Alma Biológica")!);
    expect(equipped.success).toBe(true);
    const options = battle.biologicalSkillOptions("player1");
    expect(options).toHaveLength(1);
    expect(options[0]).toMatchObject({
      cardName: "Alma Biológica", element: "fire",
      synergyCost: 25, cooldownRounds: 4, cooldownLeft: 0,
    });
    // Sem sinergia suficiente, recusa sem gastar.
    const refused = battle.executeBiologicalSkillAction("player1", "Alma Biológica");
    expect(refused.success).toBe(false);
    (battle as unknown as { battleSynergy: { player1: number } }).battleSynergy.player1 = 50;
    const hpBefore = battle.getBattleState().player2.activeNexian.stats.hp;
    const used = battle.executeBiologicalSkillAction("player1", "Alma Biológica");
    expect(used.success).toBe(true);
    expect(battle.getBattleState().battleSynergy.player1).toBe(25);
    const defender = battle.getBattleState().player2.activeNexian;
    expect(defender.stats.hp).toBeLessThan(hpBefore);
    // Queimadura garantida (efeito inerente do Fogo).
    expect(defender.activeEffects.some((e) => e.name === "Queimadura")).toBe(true);
    // Não consome o ataque do nexian: turno continua do player1.
    expect(battle.getCurrentTurnPlayer()).toBe("player1");
    // Segunda no mesmo turno recusa; recarga aparece nas opções.
    (battle as unknown as { battleSynergy: { player1: number } }).battleSynergy.player1 = 90;
    expect(
      battle.executeBiologicalSkillAction("player1", "Alma Biológica").success
    ).toBe(false);
    expect(battle.biologicalSkillOptions("player1")[0].cooldownLeft).toBe(4);
  });

  test("migração: biológica antiga de elemento ganha categoria e habilidade", () => {
    const old = forgeCreatedCard(
      {
        path: "weaponElemental", rarity: "corrupted", kind: "element",
        element: "ice", name: "Lâmina Antiga",
      },
      () => 0.5
    );
    // Forma antiga: boost elemental, sem categoria nem habilidade.
    const legacy = JSON.parse(JSON.stringify(old));
    delete legacy.biological;
    legacy.hpCostPercent = 20;
    legacy.modifiers = { elementBoost: { elements: ["ice"], percent: 10 } };
    legacy.baseCard = JSON.parse(JSON.stringify(legacy));
    delete legacy.created.kind;
    delete legacy.baseCard.created.kind;
    const migrated = migrateCard(legacy)!;
    expect(migrated.name).toBe("Lâmina Antiga");
    expect(migrated.biological).toMatchObject({ kind: "element", element: "ice" });
    expect(migrated.modifiers?.elementalSkill?.element).toBe("ice");
    expect(migrated.hpCostPercent).toBe(25);
  });
});
