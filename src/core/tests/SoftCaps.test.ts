import { Nexian } from "../entities/Nexian";
import {
  extraActionSpeed,
  softAccuracy,
  softAtkPercent,
  softCritical,
  softDefense,
  softResistance,
} from "../services/SoftCaps";
import { Nexians } from "../../data/NexiansData";
import type { NexianProps } from "../types/NexianTypes";

// Tetos suaves (Humberto, 28/12): faixa cheia, depois metade/um
// quarto; evolução temporária/Sobrecarga fura um pouco.
describe("tetos suaves — fórmulas", () => {
  test("defesa: 30 cheio, 45 metade, 50 -> 38,75, teto 50", () => {
    expect(softDefense(18)).toBe(18);
    expect(softDefense(30)).toBe(30);
    expect(softDefense(45)).toBe(37.5);
    expect(softDefense(50)).toBe(38.75);
    expect(softDefense(60)).toBe(41.25);
    expect(softDefense(200)).toBe(50);
  });

  test("crítico: 20 cheio, 35 metade, 50 -> 31,25", () => {
    expect(softCritical(8)).toBe(8);
    expect(softCritical(20)).toBe(20);
    expect(softCritical(35)).toBe(27.5);
    expect(softCritical(50)).toBe(31.25);
    expect(softCritical(90)).toBe(31.25);
  });

  test("resistência: redução 30% -> 17,5% (pontos 60 -> 35)", () => {
    expect(softResistance(10)).toBe(10); // redução 5% cheia
    expect(softResistance(20)).toBe(20); // redução 10% cheia
    expect(softResistance(40)).toBe(30); // redução 20% -> 15%
    expect(softResistance(60)).toBe(35); // redução 30% -> 17,5%
    expect(softResistance(120)).toBe(35);
  });

  test("ATK %: +20 cheio, +40 -> +30 efetivo, acima não sobe", () => {
    expect(softAtkPercent(10)).toBe(10);
    expect(softAtkPercent(20)).toBe(20);
    expect(softAtkPercent(30)).toBe(25);
    expect(softAtkPercent(40)).toBe(30);
    expect(softAtkPercent(80)).toBe(30);
    expect(softAtkPercent(-20)).toBe(-20); // debuff vale cheio
  });

  test("precisão: teto efetivo 120", () => {
    expect(softAccuracy(90)).toBe(90);
    expect(softAccuracy(120)).toBe(120);
    expect(softAccuracy(150)).toBe(120);
  });

  test("velocidade da ação extra: bônus acima de +30% da base vale metade", () => {
    expect(extraActionSpeed(25, 25)).toBe(25);
    expect(extraActionSpeed(32.5, 25)).toBe(32.5);
    expect(extraActionSpeed(50, 25)).toBe(41.25);
    expect(extraActionSpeed(20, 25)).toBe(20); // debuff vale cheio
  });

  test("evolução/Sobrecarga fura um pouco o teto", () => {
    expect(softDefense(50, true)).toBeGreaterThan(38.75);
    expect(softDefense(50, true)).toBeLessThan(50);
    expect(softCritical(50, true)).toBeGreaterThan(31.25);
    expect(softCritical(50, true)).toBeLessThan(50);
    expect(softResistance(60, true)).toBeGreaterThan(35);
    expect(softAtkPercent(40, true)).toBeGreaterThan(30);
    expect(softAtkPercent(40, true)).toBeLessThan(40);
    // Dentro da faixa cheia, furar não muda nada.
    expect(softDefense(20, true)).toBe(20);
    expect(softCritical(10, true)).toBe(10);
  });
});

describe("tetos suaves — no nexian", () => {
  const fresh = (patch: Partial<NexianProps["stats"]>) => {
    const props = JSON.parse(JSON.stringify(Nexians[0])) as NexianProps;
    Object.assign(props.stats, patch);
    props.skillKit = undefined; // isola o stat do bônus de categoria
    return new Nexian(props);
  };

  test("bruto e efetivo lado a lado", () => {
    const nexian = fresh({ def: 50, critical: 50, resistance: 60, accuracy: 150 });
    expect(nexian.getRawStat("def")).toBe(50);
    expect(nexian.getEffectiveStat("def")).toBe(38.75);
    expect(nexian.getRawStat("critical")).toBe(50);
    expect(nexian.getEffectiveStat("critical")).toBe(31.25);
    expect(nexian.getEffectiveStat("resistance")).toBe(35);
    expect(nexian.getRawStat("accuracy")).toBe(150);
    expect(nexian.getEffectiveStat("accuracy")).toBe(120);
  });

  test("Sobrecarga Nex ativa fura o teto; sem ela, não", () => {
    const nexian = fresh({ def: 50, critical: 50 });
    expect(nexian.softCapPierceActive).toBe(false);
    nexian.setEffects([
      {
        name: "Sobrecarga Nex",
        target: "self",
        duration: 2,
        remainingTurns: 2,
        chance: 100,
        description: "teste",
        statsChanges: [],
      },
    ]);
    expect(nexian.softCapPierceActive).toBe(true);
    expect(nexian.getEffectiveStat("def")).toBeGreaterThan(38.75);
    expect(nexian.getEffectiveStat("critical")).toBeGreaterThan(31.25);
  });

  test("HP e velocidade de ordem sem teto suave", () => {
    const nexian = fresh({ vel: 80 });
    expect(nexian.getEffectiveStat("vel")).toBe(80);
    expect(nexian.getRawStat("vel")).toBe(80);
  });
});
