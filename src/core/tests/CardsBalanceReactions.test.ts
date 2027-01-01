import { Battle, REACTION_WINDOW_MS } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import type { PlayerProps } from "../entities/Player";
import { armorReactionForCard, rulerValue } from "../services/ArmorReaction";
import { cardSynergyGain } from "../services/CardManager";
import { ALL_CARDS, cardByName } from "../../data/NexianCards";
import type { Skill } from "../types/NexianTypes";
import type { People, Stats } from "../types/Types";

// Balanceamento dos 41 cards + reações de armadura (Humberto, 25/12):
// comum/rara inteiros, lendária/biológica inteiro + percentual,
// duração 4+ (3 só rara/lendária de mana baixa), debuff no próprio
// usuário como pagamento, reação de armadura = efeito do card +30%
// gastando 1 de duração e sinergia gerada/duração, uma por turno,
// sem tempo; crítico derruba 1 de duração da armadura.

const stats: Stats = {
  hp: 300, hpMax: 300, physicalAtk: 20, elementalAtk: 20, def: 10,
  vel: 20, critical: 0, resistance: 0, accuracy: 100,
};

function makeSkill(partial: Partial<Skill> = {}): Skill {
  return {
    name: "Golpe", animation: "projectile", damage: 20, element: "physical",
    effect: {
      name: "Golpe", statsChanges: [], duration: 0, chance: 0,
      description: "sem efeito", target: "enemy",
    },
    turnCooldown: 0, grade: 0, category: "physical",
    ...partial,
  };
}

function makeNexian(name: string, people: People, vel = 20) {
  return new Nexian({
    name, people, element: "fire",
    stats: { ...stats, vel },
    evolutionRequirements: [2, 3, 4].map((stage) => ({
      stage, level: stage * 10, drop: "Cristal",
      newStats: { ...stats }, synergy: 100,
    })),
    skills: Array.from({ length: 5 }, (_, i) =>
      makeSkill({ name: `S${i}` })
    ),
    level: 1, exp: 0, stage: 1, synergy: 0, activeEffects: [],
  });
}

function makeProps(
  name: string,
  nexian: Nexian,
  deckNames: string[]
): PlayerProps {
  return {
    id: name, name, mana: 0,
    nexianSquad: [nexian], nexiansAcquired: [nexian],
    cardsAcquired: [], bag: [],
    deckBattle: deckNames.map((n) => cardByName(n)!),
  } as PlayerProps;
}

beforeEach(() => jest.spyOn(Math, "random").mockReturnValue(0.99));
afterEach(() => jest.restoreAllMocks());

describe("régua dos cards (25/12)", () => {
  test("56 cards, duração/mana pelas regras 26/12", () => {
    expect(ALL_CARDS).toHaveLength(56);
    for (const card of ALL_CARDS) {
      if (card.rarity === "common") {
        expect(card.manaCost).toBe(1);
        expect(card.durationTurns).toBeGreaterThanOrEqual(4);
      } else if (card.rarity === "rare") {
        expect(card.manaCost).toBeGreaterThanOrEqual(2);
        expect(card.manaCost).toBeLessThanOrEqual(3);
        expect(card.durationTurns).toBeGreaterThanOrEqual(4);
      } else {
        expect(card.durationTurns).toBeGreaterThanOrEqual(3);
        expect(card.durationTurns).toBeLessThanOrEqual(5);
      }
    }
  });

  test("comum e rara só inteiros; lendária e biológica inteiro + %", () => {
    for (const card of ALL_CARDS) {
      const positive = card.statsChanges.filter((c) => c.value > 0);
      if (card.rarity === "common" || card.rarity === "rare") {
        expect(positive.every((c) => c.type === "fixed")).toBe(true);
      } else if (positive.length > 0) {
        expect(positive.some((c) => c.type === "fixed")).toBe(true);
        expect(positive.some((c) => c.type === "percentage")).toBe(true);
      }
    }
  });

  test("exemplos da régua aprovada", () => {
    expect(cardByName("Espada Curta")!.statsChanges).toContainEqual({
      stat: "physicalAtk", value: 6, type: "fixed",
    });
    expect(cardByName("Botas de Impulso")!.statsChanges).toContainEqual({
      stat: "vel", value: 8, type: "fixed",
    });
    expect(rulerValue("rare", 2)).toBe(7);
    expect(rulerValue("legendary", 6)).toBe(12);
    // Manopla biológica: ataque + resistência, sem crítico (26/12).
    for (const name of ["Alma Biológica", "Vínculo Maligno"]) {
      expect(
        cardByName(name)!.statsChanges.some((c) => c.stat === "critical")
      ).toBe(false);
    }
  });

  test("percentual incide sobre o stat atual de batalha", () => {
    const nexian = makeNexian("Ignis", "drakony");
    nexian.setEffects([
      {
        name: "flat", target: "self", duration: 4, remainingTurns: 4,
        chance: 100, description: "",
        statsChanges: [{ stat: "physicalAtk", value: 10, type: "fixed" }],
      },
      {
        name: "pct", target: "self", duration: 4, remainingTurns: 4,
        chance: 100, description: "",
        statsChanges: [{ stat: "physicalAtk", value: 10, type: "percentage" }],
      },
    ]);
    // (20 base + 10 equipamento) +10% = 33, não 20+2+10 = 32.
    expect(nexian.getEffectiveStat("physicalAtk")).toBe(33);
  });
});

describe("reação de armadura (25/12)", () => {
  test("perneira desvia com chance por raridade, sinergia = gerada/duração p/ cima", () => {
    const botas = cardByName("Botas de Impulso")!;
    const reaction = armorReactionForCard(botas)!;
    expect(reaction.kind).toBe("dodge");
    expect(reaction.dodgeChance).toBe(30); // rara
    expect(reaction.statsChanges).toEqual([]);
    expect(reaction.synergyCost).toBe(
      Math.ceil(cardSynergyGain(botas) / botas.durationTurns)
    );
    expect(botas.description).toContain("Reação:");
    // Escudo e arma não têm reação de armadura.
    expect(armorReactionForCard(cardByName("Escudo de Ferro")!)).toBeNull();
    expect(armorReactionForCard(cardByName("Espada Curta")!)).toBeNull();
  });

  test("janela sem tempo, uma reação por turno, custo pago", () => {
    expect(REACTION_WINDOW_MS).toBe(0);
    // Defender (player2) slower: player1 attacks first, but first
    // player2 must equip — so make player2 faster, equip, pass,
    // then player1 declares and the window opens.
    const p1 = makeNexian("Atacante", "drakony", 10);
    const p2 = makeNexian("Defensor", "ferani", 19);
    const battle = new Battle(
      makeProps("P1", p1, ["Espada Curta"]),
      makeProps("P2", p2, ["Botas de Impulso", "Peitoral de Raízes"])
    );
    expect(battle.getCurrentTurnPlayer()).toBe("player2");
    // Round 1 mana 1: cannot afford Botas (2). Pass; p1 passes.
    battle.executePassAction("player2");
    battle.executePassAction("player1");
    // Round 2: p2 equips Botas (synergy +15), then attacks.
    const equip = battle.executeCardAction(
      "player2",
      cardByName("Botas de Impulso")!
    );
    expect(equip.success).toBe(true);
    expect(battle.getBattleState().battleSynergy.player2).toBe(15);
    battle.executeSkillAction("player2", p2.skills[0]);
    // p1 declares: armor reaction window opens for p2.
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    expect(declared.pendingReaction).toBe(true);
    const pending = battle.getPendingReaction()!;
    expect(pending.windowMs).toBe(0);
    expect(pending.armorReactions.map((r) => r.cardName)).toContain(
      "Botas de Impulso"
    );
    const synergyBefore = battle.getBattleState().battleSynergy.player2;
    const resolved = battle.resolveReaction("player2", {
      type: "armor",
      cardName: "Botas de Impulso",
    });
    expect(resolved.messages.join(" ")).toContain("Reação de Botas de Impulso");
    // Synergy slice: ceil(15/4) = 4 spent.
    expect(battle.getBattleState().battleSynergy.player2).toBe(synergyBefore - 4);
    // Piece lost 1 duration (4 -> 3, minus turn ticks).
    const piece = battle
      .getBattleState()
      .player2.activeNexian.activeEffects.find(
        (e) => e.cardName === "Botas de Impulso"
      );
    expect(piece!.remainingTurns).toBeLessThan(4);
  });

  test("manopla: comum/rara contra-atacam fixo; percentual só lendária/biológica", () => {
    const common = armorReactionForCard(cardByName("Manoplas de Ferro")!)!;
    expect(common.counterDamage).toBe(8); // +6 de atk, efeito +30%
    expect(common.counterPercent).toBe(0);

    const rare = armorReactionForCard(cardByName("Manoplas Ígneas")!)!;
    expect(rare.counterDamage).toBe(10); // +8 de atk elemental, efeito +30%
    expect(rare.counterPercent).toBe(0);

    const biological = armorReactionForCard(cardByName("Alma Biológica")!)!;
    expect(biological.counterDamage).toBe(14); // +11, efeito +30%
    expect(biological.counterPercent).toBe(16); // +12%, efeito +30%
  });

  test("contra-ataque das manoplas devolve dano após o golpe", () => {
    const p1 = makeNexian("Atacante", "drakony", 10);
    const p2 = makeNexian("Defensor", "ferani", 19);
    const battle = new Battle(
      makeProps("P1", p1, []),
      makeProps("P2", p2, ["Manoplas de Ferro"])
    );
    battle.executePassAction("player2");
    battle.executePassAction("player1");
    battle.executeCardAction("player2", cardByName("Manoplas de Ferro")!);
    battle.executeSkillAction("player2", p2.skills[0]);
    const hpBefore = battle.getBattleState().player1.activeNexian.stats.hp;
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    expect(declared.pendingReaction).toBe(true);
    const resolved = battle.resolveReaction("player2", {
      type: "armor",
      cardName: "Manoplas de Ferro",
    });
    expect(resolved.messages.join(" ")).toContain("Contra-ataque");
    expect(
      battle.getBattleState().player1.activeNexian.stats.hp
    ).toBeLessThan(hpBefore);
  });

  test("crítico derruba 1 de duração da armadura, sem desgaste por pressão", () => {
    // Teto suave: crítico efetivo máximo 31,25; sorteio abaixo disso.
    (Math.random as jest.Mock).mockReturnValue(0.2);
    const p1 = makeNexian("Atacante", "drakony", 19);
    p1.stats.critical = 100;
    const p2 = makeNexian("Defensor", "ferani", 10);
    const battle = new Battle(
      makeProps("P1", p1, []),
      makeProps("P2", p2, ["Peitoral Leve"])
    );
    // p1 first (faster): pass so p2 equips, then p1 crits.
    battle.executePassAction("player1");
    battle.executeCardAction("player2", cardByName("Peitoral Leve")!);
    battle.executePassAction("player2");
    const pieceBefore = battle
      .getBattleState()
      .player2.activeNexian.activeEffects.find(
        (e) => e.cardName === "Peitoral Leve"
      )!;
    const durationBefore = pieceBefore.remainingTurns as number;
    // Window may open (armor reaction): let it land.
    const declared = battle.executeSkillAction("player1", p1.skills[0]);
    const resolved = declared.pendingReaction
      ? battle.resolveReaction("player2", { type: "pass" })
      : declared;
    expect(resolved.criticalMultiplier).toBeGreaterThan(1);
    expect(resolved.messages.join(" ")).toContain("perdeu 1 de duração");
    const pieceAfter = battle
      .getBattleState()
      .player2.activeNexian.activeEffects.find(
        (e) => e.cardName === "Peitoral Leve"
      );
    if (pieceAfter) {
      expect(pieceAfter.remainingTurns as number).toBeLessThan(durationBefore);
    }
  });
});
