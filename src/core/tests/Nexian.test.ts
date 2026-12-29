import { Nexian } from "../entities/Nexian";
import type {
  NexianProps,
  Skill,
  EvolutionRequirement,
} from "../types/NexianTypes";
import type { ItemBag, Stats } from "../types/Types";
import type { ActiveEffect } from "../types/EffectTypes";

// Mock de dados para testes
const mockStats: Stats = {
  hp: 100,
  hpMax: 100,
  physicalAtk: 10, elementalAtk: 10,
  def: 10,
  vel: 10,
  critical: 10,
  resistance: 0,
  accuracy: 100,
};

const mockSkill: Skill = {
  name: "Ataque Básico",
  animation: "projectile",
  damage: 10,
  element: "fire",
  effect: {
    target: "enemy",
    name: "Damage",
    statsChanges: [{ stat: "hp", type: "fixed", value: -10 }],
    duration: 1,
    chance: 100,
    description: "Causa dano básico",
  },
  turnCooldown: 0,
  grade: 1,
  category: "projection",
};

const mockUniqueSkill: Skill = {
  name: "Chama Suprema",
  animation: "projectile",
  damage: 50,
  element: "fire",
  effect: {
    target: "enemy",
    name: "Damage",
    statsChanges: [{ stat: "hp", type: "fixed", value: -50 }],
    duration: 1,
    chance: 100,
    description: "Causa dano supremo",
  },
  turnCooldown: 0,
  grade: 1,
  category: "projection",
};

const mockEffect: ActiveEffect = {
  target: "enemy",
  name: "Burn",
  statsChanges: [{ stat: "hp", type: "fixed", value: -8 }],
  duration: 3,
  chance: 30,
  description: "Causa 8% de dano por 3 turnos",
  remainingTurns: 3,
};

const mockPermanentEffect: ActiveEffect = {
  name: "Boost",
  target: "self",
  statsChanges: [{ stat: "physicalAtk", type: "fixed", value: 10 }],
  duration: "all",
  chance: 100,
  description: "Aumenta ataque permanentemente",
  remainingTurns: "all",
};

// const mockTeamEffect: ActiveEffect = {
//   name: "TeamBuff",
//   statsChanges: [{ stat: "def", type: "fixed", value: 5}],
//   duration: 2,
//   chance: 80,
//   description: "Aumenta defesa da equipe por 2 turnos",
//   remainingTurns: 2,
//   inUse: true,
// };

const mockEvolutionRequirements: EvolutionRequirement[] = [
  {
    stage: 2,
    level: 10,
    drop: "Cristal",
    newStats: { ...mockStats, hpMax: 150, physicalAtk: 15, elementalAtk: 15 },
    synergy: 30,
  },
  {
    stage: 3,
    level: 20,
    drop: "Orbe",
    newStats: { ...mockStats, hpMax: 200, physicalAtk: 20, elementalAtk: 20 },
    synergy: 70,
  },
  {
    stage: 4,
    level: 30,
    drop: "Essência",
    newStats: { ...mockStats, hpMax: 250, physicalAtk: 25, elementalAtk: 25 },
    synergy: 95,
  },
];

const defaultNexianProps: NexianProps = {
  name: "Draco",
  people: "drakony",
  element: "fire",
  stats: mockStats,
  evolutionRequirements: mockEvolutionRequirements,
  skills: [mockSkill, mockSkill, mockSkill, mockSkill, mockSkill],
  level: 1,
  exp: 0,
  stage: 1,
  synergy: 0,
  activeEffects: [],
};

// Função auxiliar para criar um Nexian com configuração específica
function createNexian(
  stats: Partial<Stats> = {},
  activeEffects: ActiveEffect[] = []
): Nexian {
  const props: NexianProps = {
    ...defaultNexianProps,
    stats: { ...defaultNexianProps.stats, ...stats },
    activeEffects,
  };
  return new Nexian(props);
}

describe("Nexian", () => {
  describe("Constructor and Validation", () => {
    test("should create Nexian with valid props", () => {
      const nexian = new Nexian(defaultNexianProps);
      expect(nexian.name).toBe("Draco");
      expect(nexian.people).toBe("drakony");
      expect(nexian.stage).toBe(1);
      expect(nexian.stats).toEqual(mockStats);
      expect(nexian.skills).toHaveLength(3); // físico + graus I-II
      expect(nexian.synergy).toBe(0);
      expect(nexian.activeEffects).toEqual([]);
    });

    test("should create Nexian with valid activeEffects", () => {
      const nexian = new Nexian({
        ...defaultNexianProps,
        activeEffects: [mockEffect],
      });
      expect(nexian.activeEffects).toEqual([mockEffect]);
    });

    test("should throw error if skills length is not 5", () => {
      const invalidProps = {
        ...defaultNexianProps,
        skills: [mockSkill, mockSkill],
      };
      expect(() => new Nexian(invalidProps)).toThrow(
        "Nexian must have a physical strike plus techniques grades I-IV"
      );
    });

    test("should throw error if evolutionRequirements length is not 3", () => {
      const invalidProps = {
        ...defaultNexianProps,
        evolutionRequirements: [mockEvolutionRequirements[0]],
      };
      expect(() => new Nexian(invalidProps)).toThrow(
        "Evolution requirements must have exactly 3 entries (stages 2, 3, 4)"
      );
    });

    test("should throw error if evolutionRequirements stages are invalid", () => {
      const invalidRequirements = [
        {
          stage: 1,
          level: 10,
          drop: "Cristal",
          newStats: mockStats,
          synergy: 30,
        },
        mockEvolutionRequirements[1],
        mockEvolutionRequirements[2],
      ];
      const invalidProps = {
        ...defaultNexianProps,
        evolutionRequirements: invalidRequirements,
      };
      expect(() => new Nexian(invalidProps)).toThrow(
        "Invalid stage 1 in evolution requirements"
      );
    });

    test("should throw error if evolutionRequirements stages are not unique", () => {
      const invalidRequirements = [
        {
          stage: 2,
          level: 10,
          drop: "Cristal",
          newStats: mockStats,
          synergy: 30,
        },
        { stage: 2, level: 20, drop: "Orbe", newStats: mockStats, synergy: 70 },
        mockEvolutionRequirements[2],
      ];
      const invalidProps = {
        ...defaultNexianProps,
        evolutionRequirements: invalidRequirements,
      };
      expect(() => new Nexian(invalidProps)).toThrow(
        "Evolution requirements must include unique stages 2, 3, and 4"
      );
    });

    test("should throw error if evolutionRequirements has invalid level", () => {
      const invalidRequirements = [
        {
          stage: 2,
          level: 0,
          drop: "Cristal",
          newStats: mockStats,
          synergy: 30,
        },
        mockEvolutionRequirements[1],
        mockEvolutionRequirements[2],
      ];
      const invalidProps = {
        ...defaultNexianProps,
        evolutionRequirements: invalidRequirements,
      };
      expect(() => new Nexian(invalidProps)).toThrow(
        "Invalid level 0 for stage 2"
      );
    });

    test("should throw error if evolutionRequirements has empty drop", () => {
      const invalidRequirements = [
        { stage: 2, level: 10, drop: "", newStats: mockStats, synergy: 30 },
        mockEvolutionRequirements[1],
        mockEvolutionRequirements[2],
      ];
      const invalidProps = {
        ...defaultNexianProps,
        evolutionRequirements: invalidRequirements,
      };
      expect(() => new Nexian(invalidProps)).toThrow(
        "Drop is required for stage 2"
      );
    });

    test("should throw error if evolutionRequirements has negative synergy", () => {
      const invalidRequirements = [
        {
          stage: 2,
          level: 10,
          drop: "Cristal",
          newStats: mockStats,
          synergy: -1,
        },
        mockEvolutionRequirements[1],
        mockEvolutionRequirements[2],
      ];
      const invalidProps = {
        ...defaultNexianProps,
        evolutionRequirements: invalidRequirements,
      };
      expect(() => new Nexian(invalidProps)).toThrow(
        "Invalid synergy -1 for stage 2"
      );
    });
  });

  describe("Skills by Stage", () => {
    test("should return physical + grades I-II for stage 1", () => {
      const nexian = new Nexian({ ...defaultNexianProps, stage: 1 });
      expect(nexian.skills).toHaveLength(3);
    });

    test("should return 4 skills for stage 2", () => {
      const nexian = new Nexian({ ...defaultNexianProps, stage: 2 });
      expect(nexian.skills).toHaveLength(4);
    });

    test("should return 5 skills for stage 3", () => {
      const nexian = new Nexian({ ...defaultNexianProps, stage: 3 });
      expect(nexian.skills).toHaveLength(5);
    });

    test("should return physical + grades I-IV for stage 4 (no unique)", () => {
      const nexian = new Nexian({ ...defaultNexianProps, stage: 4 });
      expect(nexian.skills).toHaveLength(5);
    });

    test("should throw error for invalid stage", () => {
      const nexian = new Nexian({ ...defaultNexianProps, stage: 5 });
      expect(() => nexian.skills).toThrow("Invalid stage");
    });
  });

  describe("tryEvolve", () => {
    test("should evolve to next stage with sufficient level and item", () => {
      const nexian = new Nexian({ ...defaultNexianProps, level: 10 });
      const playerBag: ItemBag[] = [{ name: "Cristal", quantity: 1 }];
      const result = nexian.tryEvolve(playerBag);
      expect(result).toBe(true);
      expect(nexian.stage).toBe(2);
      expect(nexian.stats.hpMax).toBe(150);
      expect(nexian.stats.physicalAtk).toBe(15);
    });

    test("should not evolve if level is insufficient", () => {
      const nexian = new Nexian({ ...defaultNexianProps, level: 5 });
      const playerBag: ItemBag[] = [{ name: "Cristal", quantity: 1 }];
      const result = nexian.tryEvolve(playerBag);
      expect(result).toBe(false);
      expect(nexian.stage).toBe(1);
    });

    test("should not evolve if item is missing", () => {
      const nexian = new Nexian({ ...defaultNexianProps, level: 10 });
      const playerBag: ItemBag[] = [{ name: "Pedra", quantity: 1 }];
      const result = nexian.tryEvolve(playerBag);
      expect(result).toBe(false);
      expect(nexian.stage).toBe(1);
    });

    test("should not evolve if no further evolutions exist", () => {
      const nexian = new Nexian({ ...defaultNexianProps, stage: 4 });
      const playerBag: ItemBag[] = [{ name: "Essência", quantity: 1 }];
      const result = nexian.tryEvolve(playerBag);
      expect(result).toBe(false);
      expect(nexian.stage).toBe(4);
    });
  });

  describe("evolutionNex", () => {
    test("should perform Nex evolution with sufficient synergy", () => {
      const nexian = new Nexian({ ...defaultNexianProps, synergy: 90 });
      nexian.evolutionNex(2, 10);
      expect(nexian.stage).toBe(2);
      expect(nexian.stats.hpMax).toBe(150);
      expect(nexian.stats.physicalAtk).toBe(15);
      expect(nexian.skills).toHaveLength(4); // Estágio 2: físico + graus I-III
    });

    test("should not perform Nex evolution if synergy is insufficient", () => {
      const nexian = new Nexian({ ...defaultNexianProps, synergy: 10 });
      nexian.evolutionNex(2, 10);
      expect(nexian.stage).toBe(1);
      expect(nexian.stats.hpMax).toBe(100);
    });

    test("should not perform Nex evolution if newStage is invalid", () => {
      const nexian = new Nexian({ ...defaultNexianProps, synergy: 50 });
      nexian.evolutionNex(3, 30);
      expect(nexian.stage).toBe(1);
      expect(nexian.stats.hpMax).toBe(100);
    });

    test("should maintain HP percentage during Nex evolution", () => {
      const nexian = new Nexian({
        ...defaultNexianProps,
        synergy: 90,
        stats: { ...mockStats, hp: 50 },
      });
      nexian.evolutionNex(2, 10);
      expect(nexian.stats.hp).toBe(75); // 50% of 150 (new hpMax)
    });

    test("should not modify activeEffects during Nex evolution", () => {
      const nexian = new Nexian({
        ...defaultNexianProps,
        synergy: 90,
        activeEffects: [mockEffect],
      });
      nexian.evolutionNex(2, 10);
      expect(nexian.activeEffects).toEqual([mockEffect]);
    });
  });

  describe("revertNexEvolution", () => {
    test("should revert Nex evolution to original stage and stats", () => {
      const nexian = new Nexian({ ...defaultNexianProps, synergy: 90 });
      nexian.evolutionNex(2, 10);
      expect(nexian.stage).toBe(2);
      expect(nexian.stats.hpMax).toBe(150);
      nexian.revertNexEvolution();
      expect(nexian.stage).toBe(1);
      expect(nexian.stats.hpMax).toBe(100);
      expect(nexian.skills).toHaveLength(3); // físico + graus I-II
      expect(nexian.activeEffects).toEqual([]);
    });

    test("should do nothing if no Nex evolution occurred", () => {
      const nexian = new Nexian(defaultNexianProps);
      nexian.revertNexEvolution();
      expect(nexian.stage).toBe(1);
      expect(nexian.stats.hpMax).toBe(100);
    });
  });

  describe("updateSynergy", () => {
    test("should increment synergy", () => {
      const nexian = new Nexian(defaultNexianProps);
      nexian.updateSynergy(10);
      expect(nexian.synergy).toBe(10);
      nexian.updateSynergy(5);
      expect(nexian.synergy).toBe(15);
    });
  });

  describe("setEffects", () => {
    // test("should set valid active effects", () => {
    //   const nexian = new Nexian(defaultNexianProps);
    //   const effects: ActiveEffect[] = [
    //     mockEffect,
    //     mockPermanentEffect,
    //     mockTeamEffect,
    //   ];
    //   nexian.setEffects(effects);
    //   expect(nexian.activeEffects).toEqual(effects);
    // });

    test("should replace existing effects", () => {
      const nexian = new Nexian({
        ...defaultNexianProps,
        activeEffects: [mockEffect],
      });
      const newEffects: ActiveEffect[] = [
        {
          ...mockEffect,
          name: "Cegar",
          statsChanges: [{ stat: "vel", type: "fixed", value: -80 }],
          duration: 1,
          remainingTurns: 1,
        },
      ];
      nexian.setEffects(newEffects);
      expect(nexian.activeEffects).toEqual(newEffects);
      expect(nexian.activeEffects).not.toContain(mockEffect);
    });

    // test("should set effect with teamEnemy target", () => {
    //   const nexian = new Nexian(defaultNexianProps);
    //   const teamEnemyEffect: ActiveEffect = {
    //     ...mockEffect,
    //     name: "Poison",
    //     statsChanges: [
    //       { stat: "hp", type: "fixed", value: -5, target: "teamEnemy" },
    //     ],
    //     duration: 2,
    //     remainingTurns: 2,
    //     inUse: true,
    //   };
    //   nexian.setEffects([teamEnemyEffect]);
    //   expect(nexian.activeEffects).toEqual([teamEnemyEffect]);
    // });

    // test("should set effect with all target", () => {
    //   const nexian = new Nexian(defaultNexianProps);
    //   const allEffect: ActiveEffect = {
    //     ...mockEffect,
    //     name: "Aura",
    //     statsChanges: [
    //       {
    //         stat: "resistance",
    //         type: "fixed",
    //         value: 10,
    //         target: "all",
    //       },
    //     ],
    //     duration: "all",
    //     remainingTurns: "all",
    //     inUse: false,
    //   };
    //   nexian.setEffects([allEffect]);
    //   expect(nexian.activeEffects).toEqual([allEffect]);
    // });

    test("should throw error if remainingTurns exceeds duration", () => {
      const invalidEffect: ActiveEffect = { ...mockEffect, remainingTurns: 5 };
      const nexian = new Nexian(defaultNexianProps);
      expect(() => nexian.setEffects([invalidEffect])).toThrow(
        "Invalid remainingTurns 5 for effect Burn"
      );
    });

    test("should throw error if remainingTurns is 'all' but duration is not", () => {
      const invalidEffect: ActiveEffect = {
        ...mockEffect,
        remainingTurns: "all",
      };
      const nexian = new Nexian(defaultNexianProps);
      expect(() => nexian.setEffects([invalidEffect])).toThrow(
        "Effect Burn with duration 3 cannot have remainingTurns 'all'"
      );
    });
  });

  describe("hasEffect", () => {
    test("should return true if effect exists", () => {
      const nexian = new Nexian({
        ...defaultNexianProps,
        activeEffects: [mockEffect],
      });
      expect(nexian.hasEffect("Burn")).toBe(true);
    });

    test("should return false if effect does not exist", () => {
      const nexian = new Nexian(defaultNexianProps);
      expect(nexian.hasEffect("Cegar")).toBe(false);
    });
  });

  describe("decrementEffects", () => {
    test("should decrement remainingTurns and remove expired effects", () => {
      const effect1: ActiveEffect = { ...mockEffect, remainingTurns: 2 };
      const effect2: ActiveEffect = {
        ...mockEffect,
        name: "Cegar",
        statsChanges: [{ stat: "vel", type: "fixed", value: -80 }],
        remainingTurns: 1,
      };
      const effect3: ActiveEffect = mockPermanentEffect;
      const nexian = new Nexian({
        ...defaultNexianProps,
        activeEffects: [effect1, effect2, effect3],
      });
      nexian.decrementEffects();
      expect(nexian.activeEffects).toHaveLength(2);
      expect(nexian.activeEffects[0].name).toBe("Burn");
      expect(nexian.activeEffects[0].remainingTurns).toBe(1);
      expect(nexian.activeEffects[1].name).toBe("Boost");
      expect(nexian.activeEffects[1].remainingTurns).toBe("all");
    });

    test("should not modify effects with remainingTurns 'all'", () => {
      const nexian = new Nexian({
        ...defaultNexianProps,
        activeEffects: [mockPermanentEffect],
      });
      nexian.decrementEffects();
      expect(nexian.activeEffects).toEqual([mockPermanentEffect]);
    });

    test("should handle empty effects array", () => {
      const nexian = new Nexian(defaultNexianProps);
      nexian.decrementEffects();
      expect(nexian.activeEffects).toEqual([]);
    });
  });

  describe("toDTO", () => {
    test("should return all props including activeEffects", () => {
      const nexian = new Nexian({
        ...defaultNexianProps,
        activeEffects: [mockEffect],
      });
      const dto = nexian.toDTO();
      expect(dto).toEqual({
        ...defaultNexianProps,
        activeEffects: [mockEffect],
      });
    });
  });

  describe("getEffectiveStat", () => {
    test("should return base stat value when no effects are active", () => {
      const nexian = createNexian({ physicalAtk: 50, elementalAtk: 50 });
      expect(nexian.getEffectiveStat("physicalAtk")).toBe(50);
      expect(nexian.getEffectiveStat("hp")).toBe(100);
    });

    test("should apply single percentage effect correctly", () => {
      const effect: ActiveEffect = {
        name: "Boost",
        target: "self",
        statsChanges: [{ stat: "physicalAtk", value: 20, type: "percentage" }],
        duration: 2,
        chance: 100,
        description: "Aumenta ATK em 20%",
        remainingTurns: 2,
      };
      const nexian = createNexian({ physicalAtk: 50, elementalAtk: 50 }, [effect]);
      expect(nexian.getEffectiveStat("physicalAtk")).toBe(60); // 50 * (1 + 20/100) = 60
    });

    test("should stack multiple percentage effects correctly", () => {
      const effects: ActiveEffect[] = [
        {
          name: "Boost1",
          target: "self",
          statsChanges: [{ stat: "physicalAtk", value: 20, type: "percentage" }],
          duration: 2,
          chance: 100,
          description: "Aumenta ATK em 20%",
          remainingTurns: 2,
        },
        {
          name: "Boost2",
          target: "self",
          statsChanges: [{ stat: "physicalAtk", value: 30, type: "percentage" }],
          duration: 2,
          chance: 100,
          description: "Aumenta ATK em 30%",
          remainingTurns: 2,
        },
      ];
      const nexian = createNexian({ physicalAtk: 50, elementalAtk: 50 }, effects);
      // Teto suave (28/12): +50% bruto -> +30% efetivo; 50 * 1,3 = 65.
      expect(nexian.getRawStat("physicalAtk")).toBe(75);
      expect(nexian.getEffectiveStat("physicalAtk")).toBe(65);
    });

    test("should apply single fixed effect correctly", () => {
      const effect: ActiveEffect = {
        name: "Boost",
        target: "self",
        statsChanges: [{ stat: "physicalAtk", value: 10, type: "fixed" }],
        duration: 2,
        chance: 100,
        description: "Aumenta ATK em 10",
        remainingTurns: 2,
      };
      const nexian = createNexian({ physicalAtk: 50, elementalAtk: 50 }, [effect]);
      expect(nexian.getEffectiveStat("physicalAtk")).toBe(60); // 50 + 10 = 60
    });

    test("should stack multiple fixed effects correctly", () => {
      const effects: ActiveEffect[] = [
        {
          name: "Boost1",
          target: "self",
          statsChanges: [{ stat: "physicalAtk", value: 10, type: "fixed" }],
          duration: 2,
          chance: 100,
          description: "Aumenta ATK em 10",
          remainingTurns: 2,
        },
        {
          name: "Boost2",
          target: "self",
          statsChanges: [{ stat: "physicalAtk", value: 5, type: "fixed" }],
          duration: 2,
          chance: 100,
          description: "Aumenta ATK em 5",
          remainingTurns: 2,
        },
      ];
      const nexian = createNexian({ physicalAtk: 50, elementalAtk: 50 }, effects);
      expect(nexian.getEffectiveStat("physicalAtk")).toBe(65); // 50 + 10 + 5 = 65
    });

    test("should combine fixed and percentage effects correctly", () => {
      const effects: ActiveEffect[] = [
        {
          name: "BoostPercent",
          target: "self",
          statsChanges: [{ stat: "physicalAtk", value: 20, type: "percentage" }],
          duration: 2,
          chance: 100,
          description: "Aumenta ATK em 20%",
          remainingTurns: 2,
        },
        {
          name: "BoostFixed",
          target: "self",
          statsChanges: [{ stat: "physicalAtk", value: 10, type: "fixed" }],
          duration: 2,
          chance: 100,
          description: "Aumenta ATK em 10",
          remainingTurns: 2,
        },
      ];
      const nexian = createNexian({ physicalAtk: 50, elementalAtk: 50 }, effects);
      expect(nexian.getEffectiveStat("physicalAtk")).toBe(72); // (50 + 10) * 1.2 = 72 (% sobre stat de batalha, 25/12)
    });

    test("teto de redução: stat nunca abaixo de 50% do valor com build (25/12)", () => {
      const effect: ActiveEffect = {
        name: "Debuff",
        target: "self",
        statsChanges: [{ stat: "physicalAtk", value: -80, type: "percentage" }],
        duration: 2,
        chance: 100,
        description: "Reduz ATK em 80%",
        remainingTurns: 2,
      };
      const nexian = createNexian({ physicalAtk: 50, elementalAtk: 50 }, [effect]);
      expect(nexian.getEffectiveStat("physicalAtk")).toBe(25); // -80% limitado a -50%: 50 * 0.5
    });

    test("should soft-cap the ATK percent bonus (28/12)", () => {
      const effect: ActiveEffect = {
        name: "SuperBoost",
        target: "self",
        statsChanges: [{ stat: "physicalAtk", value: 250, type: "percentage" }],
        duration: 2,
        chance: 100,
        description: "Aumenta ATK em 250%",
        remainingTurns: 2,
      };
      const nexian = createNexian({ physicalAtk: 50, elementalAtk: 50 }, [effect]);
      // +250% bruto -> +30% efetivo (teto suave); bruto segue 50 * 3.
      expect(nexian.getRawStat("physicalAtk")).toBe(150);
      expect(nexian.getEffectiveStat("physicalAtk")).toBe(65);
    });

    test("should handle zero base stat correctly", () => {
      const effect: ActiveEffect = {
        name: "Boost",
        target: "self",
        statsChanges: [
          { stat: "physicalAtk", value: 20, type: "percentage" },
          { stat: "physicalAtk", value: 10, type: "fixed" },
        ],
        duration: 2,
        chance: 100,
        description: "Aumenta ATK",
        remainingTurns: 2,
      };
      const nexian = createNexian({ physicalAtk: 0, elementalAtk: 0 }, [effect]);
      expect(nexian.getEffectiveStat("physicalAtk")).toBe(12); // (0 + 10) * 1.2 = 12
    });

    // test("should ignore effects with target not 'self'", () => {
    //   const effect: ActiveEffect = {
    //     name: "TeamBoost",
    //     target: "self",
    //     statsChanges: [{ stat: "physicalAtk", value: 20, type: "percentage" }],
    //     duration: 2,
    //     chance: 100,
    //     description: "Aumenta ATK da equipe",
    //     remainingTurns: 2,
    //   };
    //   const nexian = createNexian({ physicalAtk: 50, elementalAtk: 50 }, [effect]);
    //   expect(nexian.getEffectiveStat("physicalAtk")).toBe(50); // Ignora efeito com target: "team"
    // });

    test("teto de redução segura mesmo com debuff fixo junto", () => {
      const effect: ActiveEffect = {
        name: "Debuff",
        target: "self",
        statsChanges: [
          { stat: "physicalAtk", value: -90, type: "percentage" },
          { stat: "physicalAtk", value: -49, type: "fixed" },
        ],
        duration: 2,
        chance: 100,
        description: "Reduz ATK drasticamente",
        remainingTurns: 2,
      };
      const nexian = createNexian({ physicalAtk: 50, elementalAtk: 50 }, [effect]);
      expect(nexian.getEffectiveStat("physicalAtk")).toBe(25); // piso de 50% do build (50/2)
    });
  });
});
