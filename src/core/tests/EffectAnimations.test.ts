import { Battle } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import type { PlayerProps } from "../entities/Player";
import { BattleActor } from "../services/BattleActor";
import { EffectManager } from "../services/EffectManager";
import { PassiveManager } from "../services/PassiveManager";
import { applyElementalEffect } from "../services/ElementalEffects";
import { peoplePassives } from "../../data/PeoplePassives";
import type { Skill } from "../types/NexianTypes";
import type { People, Stats } from "../types/Types";

// Animações dos efeitos (Humberto, 25/12): o núcleo emite eventos
// estruturados por proc — a arena anima sem ler texto do log.

const stats: Stats = {
  hp: 200, hpMax: 200, physicalAtk: 20, elementalAtk: 20, def: 10,
  vel: 20, critical: 0, resistance: 0, accuracy: 100,
};

function makeNexian(name: string, people: People, element: Nexian["element"] = "fire") {
  return new Nexian({
    name, people, element, stats: { ...stats },
    evolutionRequirements: [2, 3, 4].map((stage) => ({
      stage, level: stage * 10, drop: "Cristal",
      newStats: { ...stats }, synergy: 100,
    })),
    skills: Array.from({ length: 5 }, (_, i) => makeSkill({ name: `S${i}`, element })),
    level: 1, exp: 0, stage: 1, synergy: 0, activeEffects: [],
  });
}

function makeSkill(partial: Partial<Skill> = {}): Skill {
  return {
    name: "Golpe", animation: "projectile", damage: 20, element: "fire",
    effect: {
      name: "Golpe", statsChanges: [], duration: 0, chance: 0,
      description: "sem efeito", target: "enemy",
    },
    turnCooldown: 0, grade: 1, category: "projection",
    ...partial,
  };
}

const physical = () =>
  makeSkill({ element: "physical", grade: 0, category: "physical" });

function actor() {
  const effects = new EffectManager();
  return { effects, battleActor: new BattleActor(effects, new PassiveManager()) };
}

beforeEach(() => jest.spyOn(Math, "random").mockReturnValue(0.99));
afterEach(() => jest.restoreAllMocks());

describe("eventos de animação dos efeitos (25/12)", () => {
  test("Ímpeto anima no defensor ao proc e no atacante ao gastar", () => {
    const { battleActor } = actor();
    const ignis = makeNexian("Ignis", "drakony");
    const foe = makeNexian("Foe", "ferani", "forest");
    const hit = battleActor.attack(foe, ignis, physical());
    expect(hit.effectAnimations).toContainEqual({ kind: "impeto", bearer: "defender" });
    const spend = battleActor.attack(ignis, foe, physical());
    expect(spend.effectAnimations).toContainEqual({ kind: "impeto", bearer: "attacker" });
  });

  test("Dreno anima no atacante; Veneno anima no defensor", () => {
    const { battleActor } = actor();
    const varkoth = makeNexian("Varkoth", "nharuk", "darkness");
    const mentis = makeNexian("Mentis", "kheprid", "wind");
    const foe = makeNexian("Foe", "ferani", "forest");
    const drain = battleActor.attack(
      varkoth, foe, makeSkill({ element: "darkness", category: "coating" })
    );
    expect(drain.effectAnimations).toContainEqual({ kind: "dreno", bearer: "attacker" });
    const poison = battleActor.attack(mentis, foe, physical());
    expect(poison.effectAnimations).toContainEqual({ kind: "veneno", bearer: "defender" });
  });

  test("Instinto e Ilusão animam no defensor que desviou", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.01);
    const { battleActor } = actor();
    const foe = makeNexian("Foe", "drakony");
    const lykara = makeNexian("Lykara", "ferani", "forest");
    const reflex = battleActor.attack(foe, lykara, physical());
    expect(reflex.missed).toBe(true);
    expect(reflex.effectAnimations).toContainEqual({ kind: "instinto", bearer: "defender" });
    const harold = makeNexian("Harold", "etheren", "light");
    const illusion = battleActor.attack(foe, harold, physical());
    expect(illusion.missed).toBe(true);
    expect(illusion.effectAnimations).toContainEqual({ kind: "ilusao", bearer: "defender" });
  });

  test("elemental elite garante o evento no corpo certo", () => {
    const { effects } = actor();
    const attacker = makeNexian("Storm", "drakony", "lightning");
    const defender = makeNexian("Foe", "ferani", "forest");
    const zap = applyElementalEffect(
      effects, attacker, defender,
      makeSkill({ element: "lightning", grade: 4 }), 30
    );
    expect(zap.animation).toBe("eletrocutado");
    expect(zap.animationBearer).toBe("defender");
    const self = applyElementalEffect(
      effects, attacker, defender,
      makeSkill({ element: "earth", grade: 4 }), 30
    );
    expect(self.animation).toBe("peleTerra");
    expect(self.animationBearer).toBe("attacker");
  });

  test("Cura carrega seu tipo de animação", () => {
    expect(Object.values(peoplePassives).map((p) => p.name)).toEqual(
      expect.arrayContaining(["Ímpeto", "Dreno", "Veneno", "Instinto", "Cura", "Ilusão"])
    );
    const thalassai = makeNexian("Nerys", "thalassai", "water");
    thalassai.stats.hp = 100;
    expect(peoplePassives.thalassai.apply(thalassai).animation).toBe("cura");
  });

  test("Battle mapeia lados, filtra dreno sem mana e enfileira Cura", () => {
    const props = (name: string, nexian: Nexian): PlayerProps => ({
      id: name, name, mana: 0, nexianSquad: [nexian],
      nexiansAcquired: [], cardsAcquired: [], deckBattle: [], bag: [],
      battleWins: 0,
    });
    const varkoth = makeNexian("Varkoth", "nharuk", "darkness");
    const nerys = makeNexian("Nerys", "thalassai", "water");
    varkoth.skills[0].category = "coating";
    varkoth.stats.vel = 30; // acts first, deterministically
    const battle = new Battle(props("A", varkoth), props("B", nerys));
    const state = battle.getBattleState();
    // Battle clones the nexians: wound Nerys and empty her mana on
    // the fielded copies, so Dreno finds nothing to steal.
    state.player2.activeNexian.stats.hp = 120;
    state.player2.setMana(0);
    const turn = battle.getCurrentTurnPlayer();
    const attacker = turn === "player1" ? state.player1 : state.player2;
    const result = battle.executeSkillAction(turn, attacker.activeNexian.skills[0]);
    if (turn === "player1")
      expect(result.effectAnimations?.some((e) => e.kind === "dreno")).toBe(false);
    const queued = [
      ...(result.effectAnimations ?? []),
      ...battle.drainEffectAnimations(),
    ];
    expect(queued.some((e) => e.kind === "cura")).toBe(true);
  });

  test("tick de qualquer efeito contínuo emite evento com nome (30/12)", () => {
    const props = (name: string, nexian: Nexian): PlayerProps => ({
      id: name, name, mana: 0, nexianSquad: [nexian],
      nexiansAcquired: [], cardsAcquired: [], deckBattle: [], bag: [],
      battleWins: 0,
    });
    const a = makeNexian("A", "drakony");
    const b = makeNexian("B", "ferani", "forest");
    a.stats.vel = 30;
    const battle = new Battle(props("A", a), props("B", b));
    const state = battle.getBattleState();
    // DoT genérico (não é veneno/queimadura) no nexian da vez.
    state.player1.activeNexian.activeEffects.push({
      name: "Espinhos da Floresta", target: "self", kind: "status",
      negative: true, hpPerTurn: true, duration: 3, remainingTurns: 3,
      chance: 100, description: "dano por turno",
      statsChanges: [{ stat: "hp", value: -5, type: "fixed" }],
    });
    battle.drainEffectAnimations();
    // Passa o round inteiro: no próximo turno do A o tick dispara.
    let guard = 0;
    let queued = battle.drainEffectAnimations();
    while (
      !queued.some((e) => e.kind === "tick") &&
      guard++ < 8 &&
      !battle.isBattleOver()
    ) {
      const turn = battle.getCurrentTurnPlayer();
      const result = battle.executeSkillAction(
        turn,
        (turn === "player1" ? state.player1 : state.player2).activeNexian
          .skills[0]
      );
      queued = [
        ...queued,
        ...(result.effectAnimations ?? []),
        ...battle.drainEffectAnimations(),
      ];
    }
    expect(queued).toContainEqual({
      kind: "tick",
      side: "player1",
      name: "Espinhos da Floresta",
    });
  });
});
