import { Battle } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import { starterCards } from "../../data/NexianCards";
import { Nexians } from "../../data/NexiansData";
import { emptyEconomy } from "../services/Economy";
import {
  breaksReached,
  isCelebrating,
  emptyAttributeTraining,
  lockCapacity,
  nextBreak,
  normalizeAttributeTraining,
  rollAttributeTraining,
  toggleTrainingLock,
  trainingBreaks,
  trainingCost,
  TRAINING,
  type AttributeTrainingState,
} from "../services/AttributeTraining";
import { migrateSavedPlayer } from "../services/SaveMigration";

/**
 * Attribute training (Humberto, 25/12): piles with a life bar
 * toward the breaks, locks that open/close on click, luck that
 * raises or lowers unlocked attributes, Cristal de Vigor cost
 * growing only with closed locks. Starts with 1
 * lock; closing a break opens the next.
 */

function makePlayer(extra: Partial<PlayerProps> = {}): Player {
  return new Player({
    id: "1",
    name: "Humberto",
    nexianSquad: [new Nexian(Nexians[0])],
    deckBattle: starterCards,
    mana: 0,
    bag: [],
    nexiansAcquired: [],
    cardsAcquired: starterCards,
    humanGender: "male",
    economy: {
      ...emptyEconomy(0),
      materials: { [TRAINING.materialId]: 50 },
    },
    ...extra,
  });
}

const trained = (
  bonus: Partial<AttributeTrainingState["bonus"]>,
  locked: AttributeTrainingState["locked"] = [],
  peakLocked = locked.length
): AttributeTrainingState => ({
  ...emptyAttributeTraining(),
  bonus: { ...emptyAttributeTraining().bonus, ...bonus },
  locked,
  peakLocked,
});

describe("breaks e cadeados", () => {
  test("um único break garantido, em 30% do teto", () => {
    expect(TRAINING.breakPercents).toEqual([30]);
    expect(trainingBreaks("physicalAtk")).toEqual([3]);
    expect(trainingBreaks("hpMax")).toEqual([9]);
    expect(breaksReached(trained({ vel: 2 }), "vel")).toBe(1);
    expect(breaksReached(trained({ vel: 1 }), "vel")).toBe(0);
    // Depois dos 30% não há outro break: no teto continua 1,
    // e seguir treinando é por conta e risco.
    expect(breaksReached(trained({ vel: TRAINING.cap.vel }), "vel")).toBe(1);
    expect(nextBreak(trained({ vel: 1 }), "vel")).toBe(2);
    expect(nextBreak(trained({ vel: 2 }), "vel")).toBeNull();
    expect(nextBreak(trained({ vel: 4 }), "vel")).toBeNull();
  });

  test("celebração aos 80% brilha sem proteger", () => {
    // Velocidade teto 6: 80% = 4,8, então +5 celebra, +4 não.
    expect(isCelebrating(trained({ vel: 5 }), "vel")).toBe(true);
    expect(isCelebrating(trained({ vel: 4 }), "vel")).toBe(false);
    // Trancado também celebra: o brilho é festa, quem protege é o cadeado.
    expect(isCelebrating(trained({ vel: 5 }, ["vel"]), "vel")).toBe(true);
    // E celebrar não protege: destrancado aos 80% desce no random.
    const down = rollAttributeTraining(trained({ vel: 5 }), () => 0.99);
    expect(down.state.bonus.vel).toBe(4);
  });

  test("save travado no antigo break de 60% mantém a proteção", () => {
    // Velocidade travada em +4 (antigo break de 60% do teto 6):
    // a migração preserva o cadeado e o treino não a move.
    const migrated = normalizeAttributeTraining({
      bonus: { ...emptyAttributeTraining().bonus, vel: 4 },
      locked: ["vel"],
      peakLocked: 1,
      attempts: 9,
    });
    expect(migrated.locked).toEqual(["vel"]);
    expect(migrated.bonus.vel).toBe(4);
    const down = rollAttributeTraining(migrated, () => 0.99);
    expect(down.state.bonus.vel).toBe(4);
    expect(down.deltas.vel).toBe(0);
  });

  test("começa com 1 cadeado; trancar um break abre o próximo", () => {
    let state = trained({ vel: 2, def: 2 });
    expect(lockCapacity(state)).toBe(1);
    const first = toggleTrainingLock(state, "vel");
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    state = first.state;
    expect(state.locked).toEqual(["vel"]);
    expect(lockCapacity(state)).toBe(2);
    const second = toggleTrainingLock(state, "def");
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.state.locked).toEqual(["vel", "def"]);
    expect(lockCapacity(second.state)).toBe(3);
  });

  test("sem break não tranca; destrancar é sempre livre", () => {
    const state = trained({ vel: 1 });
    const refused = toggleTrainingLock(state, "vel");
    expect(refused.ok).toBe(false);
    const locked = trained({ vel: 2 }, ["vel"]);
    const opened = toggleTrainingLock(locked, "vel");
    expect(opened.ok).toBe(true);
    if (opened.ok) expect(opened.state.locked).toEqual([]);
  });
});

describe("sorte do treino", () => {
  test("destrancado sobe, fica ou desce; trancado nunca move", () => {
    const state = trained({ vel: 2 }, ["vel"]);
    const up = rollAttributeTraining(state, () => 0);
    expect(up.deltas.physicalAtk).toBe(1);
    expect(up.deltas.hpMax).toBe(3);
    expect(up.deltas.accuracy).toBe(2);
    expect(up.deltas.vel).toBe(0);
    expect(up.state.bonus.vel).toBe(2);

    const stay = rollAttributeTraining(state, () => 0.6);
    expect(stay.deltas.physicalAtk).toBe(0);

    const down = rollAttributeTraining(state, () => 0.99);
    expect(down.deltas.physicalAtk).toBe(-1);
    expect(down.state.bonus.vel).toBe(2);
  });

  test("nada ganho até travar: destrancado no break desce no random", () => {
    // Velocidade já num break, mas sem cadeado: não está ganha.
    const state = trained({ vel: 4, def: 2 }, ["def"]);
    const down = rollAttributeTraining(state, () => 0.99);
    expect(down.state.bonus.vel).toBe(3);
    // Todos os destrancados passam pelo random; só o trancado fica.
    expect(down.deltas.hpMax).toBe(-3);
    expect(down.deltas.physicalAtk).toBe(-1);
    expect(down.deltas.elementalAtk).toBe(-1);
    expect(down.deltas.resistance).toBe(-1);
    expect(down.deltas.critical).toBe(-1);
    expect(down.deltas.accuracy).toBe(-2);
    expect(down.deltas.def).toBe(0);
    expect(down.state.bonus.def).toBe(2);
  });

  test("bônus respeita piso e teto", () => {
    const low = rollAttributeTraining(
      trained({ def: -2 }),
      () => 0.99
    );
    expect(low.state.bonus.def).toBe(-2);
    const high = rollAttributeTraining(
      trained({ def: TRAINING.cap.def }),
      () => 0
    );
    expect(high.state.bonus.def).toBe(TRAINING.cap.def);
    expect(high.deltas.def).toBe(0);
  });

  test("custo só sobe com cadeado fechado, nunca antes de travar", () => {
    expect(trainingCost(emptyAttributeTraining())).toBe(TRAINING.baseCost);
    // Bônus bankado sem cadeado: custo continua o base.
    const banked = trained({
      physicalAtk: 8,
      elementalAtk: 8,
      hpMax: 24,
      vel: 6,
      def: 6,
    });
    expect(trainingCost(banked)).toBe(TRAINING.baseCost);
    expect(trainingCost(trained({ vel: 2 }, ["vel"]))).toBe(
      TRAINING.baseCost + TRAINING.costPerLock
    );
    expect(
      trainingCost(trained({ vel: 2, def: 2 }, ["vel", "def"]))
    ).toBe(TRAINING.baseCost + 2 * TRAINING.costPerLock);
  });
});

describe("player: gastar vigor e DEV", () => {
  test("treino gasta Cristal de Vigor real e grava o bônus", () => {
    const player = makePlayer();
    const result = player.trainAttributes(() => 0);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.cost).toBe(TRAINING.baseCost);
    expect(player.realEconomy.materials[TRAINING.materialId]).toBe(
      50 - TRAINING.baseCost
    );
    expect(player.attributeTraining.bonus.physicalAtk).toBe(1);
    expect(player.attributeTraining.attempts).toBe(1);
  });

  test("sem vigor recusa com motivo honesto", () => {
    const player = makePlayer({ economy: emptyEconomy(0) });
    const result = player.trainAttributes(() => 0);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain("Cristal de Vigor");
  });

  test("DEV treina sem contaminar o save real", () => {
    const player = makePlayer({
      devAllCards: true,
      economy: emptyEconomy(0),
    });
    const result = player.trainAttributes(() => 0);
    expect(result.ok).toBe(true);
    expect(player.realEconomy.materials[TRAINING.materialId]).toBeUndefined();
    expect(player.attributeTraining.bonus.vel).toBe(1);
  });

  test("cadeado pelo player exige break", () => {
    const player = makePlayer();
    expect(player.toggleAttributeLock("vel").ok).toBe(false);
    player.activeNexian.setTraining(trained({ vel: 2 }));
    expect(player.toggleAttributeLock("vel").ok).toBe(true);
    expect(player.attributeTraining.locked).toEqual(["vel"]);
  });
});

describe("efeito em batalha e migração", () => {
  test("bônus gravado entra no stat efetivo e no HP de batalha", () => {
    const player = makePlayer();
    player.activeNexian.setTraining(
      trained({ physicalAtk: 4, hpMax: 15, vel: 3 })
    );
    const base = Nexians[0].stats;
    // Treino +4 e Revestimento II do kit (ATK físico x2 = +4).
    expect(player.activeNexian.getEffectiveStat("physicalAtk")).toBe(
      base.physicalAtk + 8
    );
    const opponent = makePlayer();
    const battle = new Battle(player.toProps(), opponent.toProps());
    const inBattle = (battle as unknown as { player1: Player }).player1
      .activeNexian;
    expect(inBattle.stats.hpMax).toBe(base.hpMax + 15);
    expect(inBattle.stats.hp).toBe(base.hpMax + 15);
    expect(inBattle.getEffectiveStat("vel")).toBe(base.vel + 3);
  });

  test("save antigo começa sem treino; save treinado preserva", () => {
    expect(normalizeAttributeTraining(undefined)).toEqual(
      emptyAttributeTraining()
    );
    expect(normalizeAttributeTraining({ bonus: { vel: 99 } }).bonus.vel).toBe(
      TRAINING.cap.vel
    );
    const migrated = migrateSavedPlayer({
      name: "Humberto",
      nexianSquad: [
        {
          name: "Ignis",
          level: 3,
          training: trained({ vel: 2 }, ["vel"]),
        },
      ],
      cardsAcquired: [],
      deckBattle: [],
    } as Record<string, unknown>);
    expect(migrated.nexianSquad[0].training?.bonus.vel).toBe(2);
    expect(migrated.nexianSquad[0].training?.locked).toEqual(["vel"]);
  });
});
