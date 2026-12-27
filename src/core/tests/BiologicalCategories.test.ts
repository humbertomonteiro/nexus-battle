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

// Biológicas em três categorias (Humberto, 26/12, cânone): toda
// peça biológica equipada abre uma habilidade nova em batalha
// além dos stats -- raça = habilidade do povo sem elemento
// (Ímpeto, 21 de dano, cooldown 2, 30% de chance de ativar a
// passiva, 30% HP equipar, 12% usar), elemento = habilidade do
// elemento (dano 25, cooldown 2, 30% efeito, 28%/8% HP),
// híbrida = uma habilidade com os dois efeitos (dano 25,
// cooldown 2, 40% efeito, 34%/10% HP, pergaminho
// raríssimo). Usar paga parcela menor de HP, nunca sinergia.
// Mesma raça/elemento do parceiro paga HP extra, os dois mais
// ainda, sem amplificar passiva nenhuma (26/12 noite: nada de
// "passiva 50% mais forte" -- o card descreve a habilidade que
// ganha). Outro povo usa o poder da arma no valor base. Os 4
// biológicos antigos viraram os híbridos, editados, sem duplicar.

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

  test("HP e identidade por categoria; sem amplificador de passiva", () => {
    for (const card of biological) {
      const kind = card.biological!.kind;
      expect(card.hpCostPercent).toBe(
        kind === "people" ? 30 : kind === "element" ? 28 : 34
      );
      // Toda biológica tem habilidade nova, com os valores dele.
      expect(card.modifiers?.biologicalSkill).toMatchObject(
        kind === "people"
          ? { kind, damage: 21, cooldownRounds: 2, hpCostPercent: 12, effectChance: 30 }
          : kind === "element"
            ? { kind, damage: 25, cooldownRounds: 2, hpCostPercent: 8, effectChance: 30 }
            : { kind, damage: 25, cooldownRounds: 2, hpCostPercent: 10, effectChance: 40 }
      );
      expect(card.description).toContain("habilidade nova em batalha");
      expect(card.description).not.toContain("mais forte");
      expect(
        (card.modifiers as { passiveBoost?: unknown })?.passiveBoost
      ).toBeUndefined();
      if (kind === "people") {
        expect(card.modifiers?.biologicalSkill?.element).toBeUndefined();
        expect(card.description).toContain("Biológica de raça");
        expect(card.description).toContain(
          "21 de dano, cooldown 2, 30% de chance de ativar a passiva"
        );
      } else if (kind === "element") {
        expect(card.description).toContain("Biológica de elemento");
        expect(card.description).toContain("25 de dano, cooldown 2, 30% de chance de ativar o efeito de");
      } else {
        expect(card.description).toContain("Biológica híbrida");
        expect(card.description).toContain("25 de dano, cooldown 2, 40% de chance de ativar a passiva e o efeito de");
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
    expect(hybrid.materialQuantity).toBe(3);
    expect(hybrid.materials.map((m) => m.materialId)).toEqual([
      "metal-legendary", "corrupted-fragment", "elemental-core",
    ]);
    // Escada de força da faixa: raça < elemento < híbrido.
    const band = (k: "people" | "element" | "hybrid") =>
      creationBand("weaponPhysical", "corrupted", "chestplate", k);
    expect(band("people").mainMax).toBeLessThan(band("element").mainMax);
    expect(band("hybrid").mainMin).toBeGreaterThan(band("element").mainMin);
    expect(band("people").label).toContain("paga 30% do HP");
    expect(band("hybrid").label).toContain("paga 34% do HP");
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
        materials: {
          "metal-legendary": 3, "corrupted-fragment": 9,
          "elemental-core": 9, [scroll]: 1,
        },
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
    expect(result.card.hpCostPercent).toBe(34);
    expect(result.card.biological).toMatchObject({
      kind: "hybrid", people: "thalassai", element: "water",
    });
    expect((result.card.modifiers as { passiveBoost?: unknown })?.passiveBoost).toBeUndefined();
    expect(result.card.modifiers?.biologicalSkill).toMatchObject({
      kind: "hybrid", people: "thalassai", element: "water", effectChance: 40,
    });
    expect(result.card.description).toContain("Biológica híbrida Thalassai de Água");
    expect(player.realEconomy.coins).toBe(5000 - 1000);
    expect(player.realEconomy.materials["metal-legendary"]).toBeUndefined();
    expect(player.realEconomy.materials["corrupted-fragment"]).toBe(6);
    expect(player.realEconomy.materials["elemental-core"]).toBe(6);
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

  test("híbrida: habilidade nova paga HP menor, sem sinergia, recarga e 1/turno", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.1);
    // Alma Biológica é Drakony/Fogo; parceiro Drakony/Fogo repete
    // raça e elemento: equipar 34+4=38% HP, usar 10+1=11% HP,
    // sem amplificar passiva nenhuma.
    const p1 = makeNexian("Atacante", "drakony", 30);
    const p2 = makeNexian("Defensor", "kheprid", 10);
    const battle = new Battle(
      makeProps("P1", p1, ["Alma Biológica"]),
      makeProps("P2", p2, [])
    );
    expect(battle.getCurrentTurnPlayer()).toBe("player1");
    const equipped = battle.executeCardAction("player1", cardByName("Alma Biológica")!);
    expect(equipped.success).toBe(true);
    expect(equipped.messages.join(" ")).toContain("cobrou 114 de HP");
    const options = battle.biologicalSkillOptions("player1");
    expect(options).toHaveLength(1);
    expect(options[0]).toMatchObject({
      cardName: "Alma Biológica", kind: "hybrid",
      skillName: "Ímpeto de Fogo", damage: 25,
      cooldownRounds: 2, cooldownLeft: 0, effectChance: 40,
      hpCostPercent: 11, hpCost: 33,
      samePeople: true, sameElement: true, affordable: true,
    });
    const synergyBefore = battle.getBattleState().battleSynergy.player1;
    const hpBefore = battle.getBattleState().player1.activeNexian.stats.hp;
    const foeBefore = battle.getBattleState().player2.activeNexian.stats.hp;
    const used = battle.executeBiologicalSkillAction("player1", "Alma Biológica");
    expect(used.success).toBe(true);
    // Pagou HP, não sinergia; não consome o ataque do nexian.
    expect(battle.getBattleState().player1.activeNexian.stats.hp).toBe(hpBefore - 33);
    expect(battle.getBattleState().battleSynergy.player1).toBe(synergyBefore);
    expect(battle.getBattleState().player2.activeNexian.stats.hp).toBeLessThan(foeBefore);
    expect(battle.getCurrentTurnPlayer()).toBe("player1");
    // Segunda no mesmo turno recusa; recarga aparece nas opções.
    expect(
      battle.executeBiologicalSkillAction("player1", "Alma Biológica").success
    ).toBe(false);
    expect(battle.biologicalSkillOptions("player1")[0].cooldownLeft).toBe(2);
  });

  test("raça: habilidade do povo sem elemento, outro povo usa e cura", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.1);
    // Drakony com Manto da Maré Viva (Thalassai): usa a Cura da
    // arma mesmo sendo de outro povo; sem extra de raça/elemento.
    const p1 = makeNexian("Atacante", "drakony", 30);
    const p2 = makeNexian("Defensor", "kheprid", 10);
    const battle = new Battle(
      makeProps("P1", p1, ["Manto da Maré Viva"]),
      makeProps("P2", p2, [])
    );
    expect(
      battle.executeCardAction("player1", cardByName("Manto da Maré Viva")!).success
    ).toBe(true);
    // Equipar raça sem repetir: 30% de 300 = 90.
    expect(battle.getBattleState().player1.activeNexian.stats.hp).toBe(210);
    battle.getBattleState().player1.activeNexian.stats.hp = 200;
    const option = battle.biologicalSkillOptions("player1")[0];
    expect(option).toMatchObject({
      kind: "people", skillName: "Cura", damage: 21,
      hpCostPercent: 12, hpCost: 36, samePeople: false, sameElement: false,
    });
    expect(option.element).toBeUndefined();
    const used = battle.executeBiologicalSkillAction("player1", "Manto da Maré Viva");
    expect(used.success).toBe(true);
    // 200 - 36 (uso) + 18 (Cura 6% de 300) = 182.
    expect(battle.getBattleState().player1.activeNexian.stats.hp).toBe(182);
    expect(used.messages.join(" ")).toContain("[Cura]");
  });

  test("elemento: 30% de chance do efeito, extra só de elemento", () => {
    // random 0.5: efeito elemental (30%) não proca; golpe acerta.
    jest.spyOn(Math, "random").mockReturnValue(0.5);
    const p1 = makeNexian("Atacante", "drakony", 30); // Fogo
    const p2 = makeNexian("Defensor", "kheprid", 10);
    const battle = new Battle(
      makeProps("P1", p1, ["Lâmina Ígnea Viva"]),
      makeProps("P2", p2, [])
    );
    const equipped = battle.executeCardAction("player1", cardByName("Lâmina Ígnea Viva")!);
    expect(equipped.success).toBe(true);
    // Equipar elemento repetido: 28+3=31% de 300 = 93.
    expect(equipped.messages.join(" ")).toContain("cobrou 93 de HP");
    const option = battle.biologicalSkillOptions("player1")[0];
    expect(option).toMatchObject({
      kind: "element", skillName: "Fogo", damage: 25, effectChance: 30,
      hpCostPercent: 9, samePeople: false, sameElement: true,
    });
    const used = battle.executeBiologicalSkillAction("player1", "Lâmina Ígnea Viva");
    expect(used.success).toBe(true);
    const defender = battle.getBattleState().player2.activeNexian;
    expect(defender.activeEffects.some((e) => e.name === "Queimadura")).toBe(false);
  });

  test("HP insuficiente recusa sem gastar nem entrar em recarga", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.1);
    const p1 = makeNexian("Atacante", "ferani", 30);
    const p2 = makeNexian("Defensor", "kheprid", 10);
    const battle = new Battle(
      makeProps("P1", p1, ["Garra do Ímpeto"]),
      makeProps("P2", p2, [])
    );
    expect(
      battle.executeCardAction("player1", cardByName("Garra do Ímpeto")!).success
    ).toBe(true);
    const nexian = battle.getBattleState().player1.activeNexian;
    nexian.stats.hp = 5; // uso pede 36
    const refused = battle.executeBiologicalSkillAction("player1", "Garra do Ímpeto");
    expect(refused.success).toBe(false);
    expect(nexian.stats.hp).toBe(5);
    expect(battle.biologicalSkillOptions("player1")[0].cooldownLeft).toBe(0);
  });

  test("passiva de outro povo pela peça: Drakony com card Thalassai cura no turno", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.5);
    const p1 = makeNexian("Atacante", "drakony", 30);
    const p2 = makeNexian("Defensor", "kheprid", 20);
    const battle = new Battle(
      makeProps("P1", p1, ["Manto da Maré Viva"]),
      makeProps("P2", p2, [])
    );
    battle.executeCardAction("player1", cardByName("Manto da Maré Viva")!);
    battle.getBattleState().player1.activeNexian.stats.hp = 200;
    const afterEquip = 200;
    // Passa os dois turnos: no início do próximo turno do P1 a
    // Cura Thalassai da peça dispara no valor base (2% de 300 =
    // 6), sem amplificação nenhuma.
    battle.executePassAction("player1");
    battle.executePassAction("player2");
    const hp = battle.getBattleState().player1.activeNexian.stats.hp;
    expect(hp).toBe(afterEquip + 6);
  });

  test("migração: biológica antiga ganha habilidade nova da categoria", () => {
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
    expect(migrated.modifiers?.biologicalSkill).toMatchObject({
      kind: "element", element: "ice", damage: 25,
    });
    expect(migrated.hpCostPercent).toBe(28);

    // Forma intermediária (habilidade elemental por sinergia)
    // também reforja para a habilidade nova paga em HP.
    const synergyEra = JSON.parse(JSON.stringify(old));
    synergyEra.modifiers = {
      elementalSkill: { element: "ice", damage: 6, synergyCost: 25, cooldownRounds: 3 },
    };
    synergyEra.baseCard = JSON.parse(JSON.stringify(synergyEra));
    const reforged = migrateCard(synergyEra)!;
    expect(reforged.modifiers?.biologicalSkill?.damage).toBe(25);
    expect(reforged.modifiers?.elementalSkill).toBeUndefined();

    // Forma com amplificador de passiva (antes de 26/12 noite):
    // reforja sem ele, com a habilidade descrita no card.
    const amplified = forgeCreatedCard(
      {
        path: "weaponPhysical", rarity: "corrupted", kind: "people",
        people: "drakony", name: "Garra Amplificada",
      },
      () => 0.5
    );
    const amplifiedLegacy = JSON.parse(JSON.stringify(amplified));
    amplifiedLegacy.modifiers.passiveBoost = { people: "drakony", percent: 50 };
    amplifiedLegacy.modifiers.biologicalSkill.cooldownRounds = 3;
    amplifiedLegacy.modifiers.biologicalSkill.effectChance = 20;
    amplifiedLegacy.description =
      "passiva Ímpeto 50% mais forte";
    amplifiedLegacy.baseCard = JSON.parse(JSON.stringify(amplifiedLegacy));
    const cleaned = migrateCard(amplifiedLegacy)!;
    expect(cleaned.name).toBe("Garra Amplificada");
    expect(
      (cleaned.modifiers as { passiveBoost?: unknown })?.passiveBoost
    ).toBeUndefined();
    expect(cleaned.modifiers?.biologicalSkill).toMatchObject({
      kind: "people", people: "drakony", damage: 21,
      cooldownRounds: 2, effectChance: 30,
    });
    expect(cleaned.description).toContain(
      "Ímpeto, 21 de dano, cooldown 2, 30% de chance de ativar a passiva"
    );
    expect(cleaned.description).not.toContain("mais forte");
  });
});
