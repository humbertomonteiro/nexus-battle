import { Nexians } from "../../data/NexiansData";
import { starterCards } from "../../data/NexianCards";
import { Battle } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import type { PlayerProps } from "../entities/Player";
import { BattleAI } from "../services/BattleAI";
import { EffectManager } from "../services/EffectManager";
import {
  makeSupportConfig,
  supportBattlePower,
  trainingOpponentSupportSquad,
} from "../services/SupportSquad";
import type {
  SkillCategory,
  SupportFieldAction,
  SupportSlotState,
} from "../types/NexianTypes";

/**
 * Fase 10 (Humberto, 29/12): suporte em batalha. Um por turno,
 * antes da habilidade principal, sem custo, cooldown 3 (Ajuste
 * 4); Muralha é vida extra ao lado do HP, separada do escudo de
 * card e sem acumular outra Muralha; IA usa depois dos cards e
 * antes da habilidade; inimigo de treinamento espelha a esquadra.
 */

const byName = (name: string) => Nexians.find((entry) => entry.name === name)!;

function support(
  nexianName: string,
  category: SkillCategory,
  options: {
    fieldAction?: SupportFieldAction;
    rarity?: SupportSlotState["skill"]["rarity"];
    grade?: SupportSlotState["skill"]["grade"];
    stat?: SupportSlotState["stat"];
  } = {}
): SupportSlotState {
  const nexian = byName(nexianName);
  const index = (nexian.skillKit?.slots ?? []).findIndex(
    (skill) => skill.category === category
  );
  const config = makeSupportConfig(nexian, Math.max(0, index), {
    fieldAction: options.fieldAction,
    stat: options.stat,
  })!;
  return {
    ...config,
    skill: {
      ...config.skill,
      category,
      rarity: options.rarity ?? config.skill.rarity,
      grade: options.grade ?? config.skill.grade,
      stat: options.stat ?? config.skill.stat,
    },
    fieldAction: options.fieldAction ?? config.fieldAction,
    stat: options.stat ?? config.stat,
  };
}

function props(
  mainName: string,
  vel: number,
  squad: (SupportSlotState | null)[] = [null, null]
): PlayerProps {
  const template = byName(mainName);
  const nexian = new Nexian({
    ...template,
    stage: 3,
    stats: { ...template.stats, vel, hp: template.stats.hpMax },
  });
  return {
    id: mainName,
    name: mainName,
    mana: 0,
    nexianSquad: [nexian],
    nexiansAcquired: [template],
    cardsAcquired: starterCards,
    deckBattle: starterCards,
    bag: [],
    supportSquad: squad,
  };
}

function battleWith(
  squad: (SupportSlotState | null)[],
  foeSquad: (SupportSlotState | null)[] = [null, null]
) {
  return new Battle(props("Ignis", 99, squad), props("Storm", 1, foeSquad));
}

describe("fase 10: suporte em batalha", () => {
  test("um por turno, antes da principal, sem passar o turno; cooldown 3", () => {
    const battle = battleWith([
      support("Jeneryn", "field", { fieldAction: "rhythm" }),
      support("Lykara", "propulsion"),
    ]);
    const before = battle.getBattleState();
    expect(before.currentTurn).toBe("player1");
    expect(before.supports.player1.map((s) => s.ready)).toEqual([true, true]);

    const used = battle.executeSupportAction("player1", 0);
    expect(used.success).toBe(true);
    expect(battle.getCurrentTurnPlayer()).toBe("player1");
    expect(battle.executeSupportAction("player1", 1).success).toBe(false);
    expect(battle.getBattleState().supports.player1[0].cooldownLeft).toBe(3);
    expect(
      battle
        .getBattleState()
        .player1.activeNexian.activeEffects.some((e) => e.name === "Ritmo")
    ).toBe(true);

    const skill = battle.getAvailableSkills("player1")[0];
    battle.executeSkillAction("player1", skill);
    expect(battle.getCurrentTurnPlayer()).toBe("player2");
    battle.executePassAction("player2");
    // Velocidade dobrada: ação extra fecha o round 1.
    if (battle.getBattleState().isExtraActionTurn)
      battle.executePassAction(battle.getCurrentTurnPlayer());
    expect(battle.getBattleState().round).toBe(2);
    expect(battle.getBattleState().supports.player1[0].cooldownLeft).toBe(2);
  });

  test("Muralha fica ao lado do HP, separada do card e renova no teto", () => {
    const muralha = support("Nerys", "construction", {
      rarity: "legendary",
      grade: 4,
    });
    const battle = battleWith([muralha, null]);
    const result = battle.executeSupportAction("player1", 0);
    expect(result.success).toBe(true);
    const main = battle.getBattleState().player1.activeNexian;
    const wall = main.activeEffects.find((e) => e.supportShield)!;
    expect(wall.name).toBe("Muralha");
    expect(result.shield).toBeGreaterThan(0);
    expect(battle.getBattleState().supports.player1[0].muralhaShield).toBe(
      result.shield
    );

    // Card shield absorbs first; Muralha is the second layer.
    main.setEffects([
      ...main.activeEffects,
      {
        name: "Escudo de teste",
        target: "self",
        duration: 3,
        remainingTurns: 3,
        chance: 100,
        statsChanges: [],
        description: "pool de card",
        slot: "leftHand",
        cardName: "Escudo de teste",
        resistance: 5,
        resistanceMax: 5,
      },
    ]);
    const absorbed = new EffectManager().absorbDefense(main, 8);
    expect(absorbed.absorbed).toBe(8);
    expect(wall.resistance).toBe((result.shield ?? 0) - 3);

    // Refreshing never stacks: back to the cap, not cap + leftover.
    const manager = new EffectManager();
    manager.applyEffect(
      {
        name: "Muralha",
        target: "self",
        duration: 2,
        chance: 100,
        kind: "status",
        refreshable: true,
        supportShield: true,
        resistance: result.shield,
        resistanceMax: result.shield,
        statsChanges: [],
        description: "renova",
      },
      main
    );
    expect(main.activeEffects.filter((e) => e.supportShield)).toHaveLength(1);
    expect(wall.resistance).toBe(result.shield);
  });

  test("Restauração lendária cura e limpa 1 negativo", () => {
    const battle = battleWith([
      support("Jeneryn", "field", {
        fieldAction: "restoration",
        rarity: "legendary",
        grade: 2,
      }),
      null,
    ]);
    const main = battle.getBattleState().player1.activeNexian;
    main.stats.hp = Math.round(main.stats.hpMax * 0.5);
    main.setEffects([
      {
        name: "Lentidão",
        target: "enemy",
        duration: 2,
        remainingTurns: 2,
        chance: 100,
        kind: "status",
        negative: true,
        statsChanges: [{ stat: "vel", value: -10, type: "percentage" }],
        description: "lento",
      },
    ]);
    const result = battle.executeSupportAction("player1", 0);
    expect(result.success).toBe(true);
    expect(result.heal).toBeGreaterThan(0);
    expect(main.activeEffects.some((e) => e.name === "Lentidão")).toBe(false);
  });

  test("Ajuste pede escolha nas placas, buffa e reduz 1 cooldown relacionado", () => {
    const battle = battleWith([
      support("Lykara", "manipulation", { stat: "physicalAtk" }),
      null,
    ]);
    // Two related skills cooling down: choice required, nothing spent.
    for (const skill of battle.getBattleState().player1.activeNexian.skills)
      battle.p1Cooldowns.set(skill.id ?? skill.name, 3);
    const options = battle.getBattleState().supports.player1[0];
    expect(options.relatedSkillIds.length).toBeGreaterThan(1);
    const ask = battle.executeSupportAction("player1", 0);
    expect(ask.needsChoice).toBe(true);
    expect(battle.getBattleState().supportUsedThisTurn.player1).toBe(false);

    const chosen = options.relatedSkillIds[0];
    const beforeCd = battle.p1Cooldowns.get(chosen)!;
    const used = battle.executeSupportAction("player1", 0, chosen);
    expect(used.success).toBe(true);
    expect(battle.p1Cooldowns.get(chosen)).toBe(beforeCd - 1);
    expect(battle.getBattleState().supports.player1[0].cooldownLeft).toBe(4);
    expect(
      battle
        .getBattleState()
        .player1.activeNexian.activeEffects.some((e) =>
          e.name.startsWith("Ajuste")
        )
    ).toBe(true);
  });

  test("Disparo, Quebra, Debuff e Impulso aplicam pelo nível do suporte", () => {
    const random = jest.spyOn(Math, "random").mockReturnValue(0.01);
    try {
      const shot = battleWith([
        support("Sylphira", "projection", { rarity: "rare", grade: 3 }),
        null,
      ]);
      const foeHp = shot.getBattleState().player2.activeNexian.stats.hp;
      const shotResult = shot.executeSupportAction("player1", 0);
      expect(shotResult.success).toBe(true);
      expect(
        shot.getBattleState().player2.activeNexian.stats.hp
      ).toBeLessThanOrEqual(foeHp);

      const quebra = battleWith([support("Varkoth", "coating"), null]);
      const foe = quebra.getBattleState().player2.activeNexian;
      foe.setEffects([
        {
          name: "Peitoral de teste",
          target: "self",
          duration: 3,
          remainingTurns: 3,
          chance: 100,
          statsChanges: [],
          description: "peça",
          slot: "chest",
          cardName: "Peitoral de teste",
          armorSubclass: "chestplate",
        },
      ]);
      const quebraResult = quebra.executeSupportAction("player1", 0);
      expect(quebraResult.success).toBe(true);
      if ((quebraResult.damage ?? 0) > 0) {
        expect(quebraResult.defenseWear).toBe(1);
      }

      const debuff = battleWith([
        support("Jeneryn", "field", {
          fieldAction: "debuff",
          rarity: "elite",
          grade: 4,
        }),
        null,
      ]);
      expect(debuff.executeSupportAction("player1", 0).success).toBe(true);

      const impulso = battleWith([support("Lykara", "propulsion"), null]);
      expect(impulso.executeSupportAction("player1", 0).success).toBe(true);
      expect(
        impulso
          .getBattleState()
          .player1.activeNexian.activeEffects.some((e) => e.name === "Impulso")
      ).toBe(true);
    } finally {
      random.mockRestore();
    }
  });

  test("IA usa suporte depois dos cards e antes da habilidade", () => {
    const battle = new Battle(
      props("Ignis", 1),
      props("Storm", 99, [
        support("Jeneryn", "field", { fieldAction: "rhythm" }),
        null,
      ])
    );
    expect(battle.getCurrentTurnPlayer()).toBe("player2");
    const actions = BattleAI.chooseActions(battle, "player2");
    const types = actions.map((a) => a.type);
    expect(types).toContain("support");
    expect(types.indexOf("support")).toBeLessThan(types.indexOf("skill"));
    const lastCard = types.lastIndexOf("card");
    if (lastCard >= 0) expect(lastCard).toBeLessThan(types.indexOf("support"));
  });

  test("inimigo de treinamento espelha tipos e níveis da esquadra", () => {
    const squad = [
      support("Jeneryn", "field", {
        fieldAction: "rhythm",
        rarity: "rare",
        grade: 3,
      }),
      support("Lykara", "manipulation", { stat: "def" }),
    ];
    const mirrored = trainingOpponentSupportSquad(squad, "Storm");
    expect(mirrored[0]?.skill.category).toBe("field");
    expect(mirrored[0]?.fieldAction).toBe("rhythm");
    expect(supportBattlePower(mirrored[0]!).level).toBe(
      supportBattlePower(squad[0]).level
    );
    expect(mirrored[1]?.stat).toBe("def");
    expect(mirrored.map((s) => s?.nexianName)).not.toContain("Storm");
    expect(trainingOpponentSupportSquad([null, null], "Storm")).toEqual([
      null,
      null,
    ]);
  });
});
