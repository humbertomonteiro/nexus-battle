import { Nexian } from "../entities/Nexian";
import { getElementMultiplier } from "../utils/elementChart";
import { migrateNexian } from "../services/SaveMigration";
import { Nexians } from "../../data/NexiansData";
import type { NexianProps } from "../types/NexianTypes";

// Fase 5.5: 8 attributes -- agility merged into speed, resistance
// always counts, defense cap 50, fixed 1.5x critical.
describe("Fase 5.5 atributos", () => {
  test("conjunto final de 8, sem agilidade", () => {
    for (const nexian of Nexians) {
      expect(Object.keys(nexian.stats).sort()).toEqual(
        ["accuracy", "critical", "def", "elementalAtk", "hp", "hpMax",
         "physicalAtk", "resistance", "vel"].sort()
      );
    }
    const ignis = Nexians.find((n) => n.name === "Ignis")!;
    expect(ignis.stats.vel).toBe(23); // Fase 8 estágio 1 (o antigo 25 é o estágio 2)
  });

  test("resistência vale sempre no dano elemental, físico ignora", () => {
    const neutral = getElementMultiplier("fire", "wind", 10);
    expect(neutral.multiplier).toBeCloseTo(0.95); // -5% sempre
    const advantage = getElementMultiplier("fire", "forest", 10);
    expect(advantage.multiplier).toBeLessThan(1.25);
    expect(advantage.multiplier).toBeGreaterThan(1);
    expect(getElementMultiplier("physical", "forest", 50).multiplier).toBe(1);
    // Teto do corte sempre: resistência 100 corta no máximo 30%.
    expect(getElementMultiplier("fire", "wind", 100).multiplier).toBeCloseTo(0.7);
  });

  test("defesa tem teto suave (28/12): bruta 90 -> 48,75 efetiva", () => {
    const props = JSON.parse(JSON.stringify(Nexians[0])) as NexianProps;
    props.stats.def = 90;
    props.skillKit = undefined;
    const nexian = new Nexian(props);
    expect(nexian.getRawStat("def")).toBe(90);
    expect(nexian.getEffectiveStat("def")).toBe(48.75);
  });

  test("save antigo migra: agilidade vira metade em velocidade", () => {
    const migrated = migrateNexian({
      name: "Ignis",
      stats: {
        hp: 155, hpMax: 155, physicalAtk: 29, elementalAtk: 25, def: 18,
        vel: 20, agility: 10, critical: 8, resistanceElemental: 7, accuracy: 100,
      },
      level: 1, exp: 0, stage: 1, synergy: 0,
    });
    expect(migrated.stats.vel).toBe(25);
    expect(migrated.stats.resistance).toBe(7);
    expect("agility" in migrated.stats).toBe(false);
    expect("resistanceElemental" in migrated.stats).toBe(false);
  });
});
