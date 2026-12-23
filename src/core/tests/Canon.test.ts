import { Nexians } from "../../data/NexiansData";
import { ALL_CARDS, starterCards } from "../../data/NexianCards";
import { peoplePassives } from "../../data/PeoplePassives";
import { ADVANTAGES, getElementMultiplier } from "../utils/elementChart";
import { migrateSavedPlayer } from "../services/SaveMigration";
import { Nexian } from "../entities/Nexian";
import { Player } from "../entities/Player";
import { PassiveManager } from "../services/PassiveManager";
import type { NexianElement, People } from "../types/Types";

const PEOPLES: People[] = [
  "drakony", "nharuk", "kheprid", "thalassai", "ferani", "etheren",
];
const ELEMENTS: NexianElement[] = [
  "fire", "water", "earth", "wind", "ice",
  "lightning", "forest", "light", "darkness",
];

describe("Canon data (Etapa 2.1)", () => {
  test("roster has 9 nexians, no Kryon, only the 6 peoples", () => {
    expect(Nexians).toHaveLength(9);
    expect(Nexians.map((n) => n.name)).not.toContain("Kryon");
    for (const n of Nexians) expect(PEOPLES).toContain(n.people);
    expect(new Set(Nexians.map((n) => n.people)).size).toBe(6);
  });

  test("every kit uses at most two elements plus physical", () => {
    for (const n of Nexians) {
      const used = new Set(
        n.skills.map((s) => s.element).filter((e) => e !== "physical")
      );
      expect(used.size).toBeLessThanOrEqual(2);
      expect(used.has(n.element)).toBe(true);
      if (n.secondaryElement) expect(used.has(n.secondaryElement)).toBe(true);
      expect(n.skills.map((s) => s.grade)).toEqual([0, 1, 2, 3, 4]);
      expect(() => new Nexian(n)).not.toThrow();
    }
  });

  test("only the 9 guide elements exist; each beats 2 (table as designed)", () => {
    expect(Object.keys(ADVANTAGES).sort()).toEqual([...ELEMENTS].sort());
    for (const el of ELEMENTS) {
      expect(ADVANTAGES[el]).toHaveLength(2);
    }
    expect(getElementMultiplier("fire", "forest").multiplier).toBeGreaterThan(1);
    expect(getElementMultiplier("fire", "water").multiplier).toBeLessThan(1);
    expect(getElementMultiplier("physical", "water").multiplier).toBe(1);
  });

  test("cards are equipment only, with slot and curve costs", () => {
    for (const card of ALL_CARDS) {
      expect(card.type).toBe("equipment");
      expect(card.slot).toBeTruthy();
      expect(card.manaCost).toBeGreaterThanOrEqual(0);
      expect(card.manaCost).toBeLessThanOrEqual(9);
      expect(card.description.toLowerCase()).not.toMatch(/cura \d+ de hp/);
      expect(card.statsChanges.some((c) => c.stat === "hp" && c.value > 0))
        .toBe(false);
    }
    const names = ALL_CARDS.map((c) => c.name);
    expect(names).toContain("Armadura Casulo");
    expect(names).not.toContain("Casulo de Emergência");
    expect(names).toContain("Lâmina de Forja");
    expect(names).not.toContain("Elixir da Vida Eterna");
    expect(names).not.toContain("Raio Laser");
  });

  test("starter deck: 10 cards, five cost 1 and five cost 2", () => {
    expect(starterCards).toHaveLength(10);
    expect(starterCards.map((c) => c.manaCost)).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 2, 2]);
  });

  test("the 6 biological passives exist with guide names", () => {
    expect(Object.keys(peoplePassives).sort()).toEqual([...PEOPLES].sort());
    expect(peoplePassives.drakony.name).toBe("Ímpeto");
    expect(peoplePassives.nharuk.name).toBe("Dreno");
    expect(peoplePassives.kheprid.name).toBe("Veneno");
    expect(peoplePassives.thalassai.name).toBe("Cura");
    expect(peoplePassives.ferani.name).toBe("Instinto");
    expect(peoplePassives.etheren.name).toBe("Ilusão");
  });

  test("kheprid poison slows the target (debuff reaches effective stats)", () => {
    const mentis = new Nexian(Nexians.find((n) => n.name === "Mentis")!);
    const ignis = new Nexian(Nexians.find((n) => n.name === "Ignis")!);
    const velBefore = ignis.getEffectiveStat("vel");
    const result = new PassiveManager().applyPeoplePassive(
      "onHit", mentis, ignis, 10
    );
    expect(result.effectApplied).toBe(true);
    expect(ignis.getEffectiveStat("vel")).toBeLessThan(velBefore);
  });

  test("thalassai passive heals 2% at turn start", () => {
    const nerys = new Nexian(Nexians.find((n) => n.name === "Nerys")!);
    nerys.stats.hp = nerys.stats.hpMax - 50;
    const result = new PassiveManager().applyPeoplePassive("turnStart", nerys);
    expect(result.effectApplied).toBe(true);
    expect(nerys.stats.hp).toBeCloseTo(nerys.stats.hpMax - 50 + nerys.stats.hpMax * 0.02);
  });

  test("old save with Kryon, damage/heal cards and unique fields migrates", () => {
    const oldSave = {
      id: "old",
      name: "Humberto",
      mana: 3,
      bag: [],
      battleWins: 4,
      nexianSquad: [
        {
          name: "Kryon", race: "meca", element: "metal",
          level: 7, exp: 120, stage: 2, synergy: 10,
          stats: { hp: 100, hpMax: 180, physicalAtk: 25, elementalAtk: 25, def: 30, vel: 14,
            critical: 5, resistanceElemental: 8, agility: 8 },
          skills: [], uniqueSkill: { name: "Titanium Overload" },
          energyUniqueSkill: 3, energyUniqueSkillMax: 4,
          evolutionRequirements: [], activeEffects: [],
        },
      ],
      nexiansAcquired: [],
      cardsAcquired: [
        { name: "Elixir da Vida Eterna", type: "heal" },
        { name: "Raio Laser", type: "damage" },
        { name: "Escudo de ferro", type: "equipment" },
        { name: "Carta Desconhecida", type: "damage" },
      ],
      deckBattle: [
        { name: "Elixir da Vida Eterna", type: "heal" },
        { name: "Escudo de ferro", type: "equipment" },
      ],
    };
    const migrated = migrateSavedPlayer(oldSave);
    expect(migrated.nexianSquad[0].name).toBe("Ignis");
    expect(migrated.nexianSquad[0].level).toBe(7);
    // Elixir -> Casulo -> Armadura Casulo (transformada); coleção
    // antiga é completada com o inicial de 10.
    expect(migrated.cardsAcquired.map((c) => c.name)).toContain("Armadura Casulo");
    expect(migrated.cardsAcquired.map((c) => c.name)).toContain("Lente de Mira");
    expect(migrated.cardsAcquired.map((c) => c.name)).toContain("Escudo de Ferro");
    expect(migrated.cardsAcquired.length).toBeGreaterThanOrEqual(10);
    expect(migrated.deckBattle).toHaveLength(10);
    const player = new Player({
      ...(migrated as unknown as ConstructorParameters<typeof Player>[0]),
      nexianSquad: migrated.nexianSquad.map((n) => new Nexian(n)),
    });
    expect(player.activeNexian.people).toBe("drakony");
    expect(player.battleWins).toBe(4);
  });
});
