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
  atk: 10,
  def: 10,
  vel: 10,
  agility: 10,
  critical: 10,
  resistanceElemental: 0,
};

const mockSkill: Skill = {
  name: "Ataque Básico",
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
};

const mockUniqueSkill: Skill = {
  name: "Chama Suprema",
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
  statsChanges: [{ stat: "atk", type: "fixed", value: 10 }],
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
    newStats: { ...mockStats, hpMax: 150, atk: 15 },
    synergy: 30,
  },
  {
    stage: 3,
    level: 20,
    drop: "Orbe",
    newStats: { ...mockStats, hpMax: 200, atk: 20 },
    synergy: 70,
  },
  {
    stage: 4,
    level: 30,
    drop: "Essência",
    newStats: { ...mockStats, hpMax: 250, atk: 25 },
    synergy: 95,
  },
];

const defaultNexianProps: NexianProps = {
  name: "Draco",
  race: "dragon",
  element: "fire",
  stats: mockStats,
  evolutionRequirements: mockEvolutionRequirements,
  skills: [mockSkill, mockSkill, mockSkill, mockSkill],
  uniqueSkill: mockUniqueSkill,
  level: 1,
  exp: 0,
  stage: 1,
  synergy: 0,
  activeEffects: [],
  energyUniqueSkill: 0,
  energyUniqueSkillMax: 4,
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
      expect(nexian.race).toBe("dragon");
      expect(nexian.stage).toBe(1);
      expect(nexian.stats).toEqual(mockStats);
      expect(nexian.skills).toHaveLength(2); // Estágio 1 retorna 2 habilidades
      expect(nexian.uniqueSkill).toEqual(mockUniqueSkill);
      expect(nexian.synergy).toBe(0);
      expect(nexian.energyUniqueSkill).toBe(0);
      expect(nexian.energyUniqueSkillMax).toBe(4); // Etapa 1: unique mais alcançável
      expect(nexian.activeEffects).toEqual([]);
    });

    test("should create Nexian with valid activeEffects", () => {
      const nexian = new Nexian({
        ...defaultNexianProps,
        activeEffects: [mockEffect],
      });
      expect(nexian.activeEffects).toEqual([mockEffect]);
    });

    test("should throw error if skills length is not 4", () => {
      const invalidProps = {
        ...defaultNexianProps,
        skills: [mockSkill, mockSkill],
      };
      expect(() => new Nexian(invalidProps)).toThrow(
        "Nexian must have exactly 4 skills"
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
    test("should return 2 skills for stage 1", () => {
      const nexian = new Nexian({ ...defaultNexianProps, stage: 1 });
      expect(nexian.skills).toHaveLength(2);
      expect(nexian.skills).toEqual([mockSkill, mockSkill]);
    });

    test("should return 3 skills for stage 2", () => {
      const nexian = new Nexian({ ...defaultNexianProps, stage: 2 });
      expect(nexian.skills).toHaveLength(3);
      expect(nexian.skills).toEqual([mockSkill, mockSkill, mockSkill]);
    });

    test("should return 4 skills for stage 3", () => {
      const nexian = new Nexian({ ...defaultNexianProps, stage: 3 });
      expect(nexian.skills).toHaveLength(4);
      expect(nexian.skills).toEqual([
        mockSkill,
        mockSkill,
        mockSkill,
        mockSkill,
      ]);
    });

    test("should return 4 skills + uniqueSkill for stage 4", () => {
      const nexian = new Nexian({ ...defaultNexianProps, stage: 4 });
      expect(nexian.skills).toHaveLength(5);
      expect(nexian.skills).toEqual([
        mockSkill,
        mockSkill,
        mockSkill,
        mockSkill,
        mockUniqueSkill,
      ]);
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
      expect(nexian.stats.atk).toBe(15);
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
      const nexian = new Nexian({ ...defaultNexianProps, synergy: 20 });
      nexian.evolutionNex(2, 10);
      expect(nexian.stage).toBe(2);
      expect(nexian.stats.hpMax).toBe(150);
      expect(nexian.stats.atk).toBe(15);
      expect(nexian.skills).toHaveLength(3); // Estágio 2 retorna 3 habilidades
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
        synergy: 20,
        stats: { ...mockStats, hp: 50 },
      });
      nexian.evolutionNex(2, 10);
      expect(nexian.stats.hp).toBe(75); // 50% of 150 (new hpMax)
    });

    test("should not modify activeEffects during Nex evolution", () => {
      const nexian = new Nexian({
        ...defaultNexianProps,
        synergy: 20,
        activeEffects: [mockEffect],
      });
      nexian.evolutionNex(2, 10);
      expect(nexian.activeEffects).toEqual([mockEffect]);
    });
  });

  describe("revertNexEvolution", () => {
    test("should revert Nex evolution to original stage and stats", () => {
      const nexian = new Nexian({ ...defaultNexianProps, synergy: 20 });
      nexian.evolutionNex(2, 10);
      expect(nexian.stage).toBe(2);
      expect(nexian.stats.hpMax).toBe(150);
      nexian.revertNexEvolution();
      expect(nexian.stage).toBe(1);
      expect(nexian.stats.hpMax).toBe(100);
      expect(nexian.skills).toHaveLength(2); // Estágio 1 retorna 2 habilidades
      expect(nexian.activeEffects).toEqual([]);
    });

    test("should do nothing if no Nex evolution occurred", () => {
      const nexian = new Nexian(defaultNexianProps);
      nexian.revertNexEvolution();
      expect(nexian.stage).toBe(1);
      expect(nexian.stats.hpMax).toBe(100);
    });
  });

  describe("updateEnergyUniqueSkill", () => {
    test("should update energy within bounds", () => {
      const nexian = new Nexian(defaultNexianProps);
      const messages: string[] = [];
      nexian.updateEnergyUniqueSkill(3, messages);
      expect(nexian.energyUniqueSkill).toBe(3);
      expect(messages).toContain("Draco energia atualizada para 3/4");
    });

    test("should cap energy at energyUniqueSkillMax", () => {
      const nexian = new Nexian(defaultNexianProps);
      nexian.updateEnergyUniqueSkill(10);
      expect(nexian.energyUniqueSkill).toBe(4);
    });

    test("should reset energy to 0", () => {
      const nexian = new Nexian({
        ...defaultNexianProps,
        energyUniqueSkill: 5,
      });
      nexian.updateEnergyUniqueSkill(0);
      expect(nexian.energyUniqueSkill).toBe(0);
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
    //         stat: "resistanceElemental",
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
      const nexian = createNexian({ atk: 50 });
      expect(nexian.getEffectiveStat("atk")).toBe(50);
      expect(nexian.getEffectiveStat("hp")).toBe(100);
    });

    test("should apply single percentage effect correctly", () => {
      const effect: ActiveEffect = {
        name: "Boost",
        target: "self",
        statsChanges: [{ stat: "atk", value: 20, type: "percentage" }],
        duration: 2,
        chance: 100,
        description: "Aumenta ATK em 20%",
        remainingTurns: 2,
      };
      const nexian = createNexian({ atk: 50 }, [effect]);
      expect(nexian.getEffectiveStat("atk")).toBe(60); // 50 * (1 + 20/100) = 60
    });

    test("should stack multiple percentage effects correctly", () => {
      const effects: ActiveEffect[] = [
        {
          name: "Boost1",
          target: "self",
          statsChanges: [{ stat: "atk", value: 20, type: "percentage" }],
          duration: 2,
          chance: 100,
          description: "Aumenta ATK em 20%",
          remainingTurns: 2,
        },
        {
          name: "Boost2",
          target: "self",
          statsChanges: [{ stat: "atk", value: 30, type: "percentage" }],
          duration: 2,
          chance: 100,
          description: "Aumenta ATK em 30%",
          remainingTurns: 2,
        },
      ];
      const nexian = createNexian({ atk: 50 }, effects);
      expect(nexian.getEffectiveStat("atk")).toBe(75); // 50 * (1 + (20 + 30)/100) = 75
    });

    test("should apply single fixed effect correctly", () => {
      const effect: ActiveEffect = {
        name: "Boost",
        target: "self",
        statsChanges: [{ stat: "atk", value: 10, type: "fixed" }],
        duration: 2,
        chance: 100,
        description: "Aumenta ATK em 10",
        remainingTurns: 2,
      };
      const nexian = createNexian({ atk: 50 }, [effect]);
      expect(nexian.getEffectiveStat("atk")).toBe(60); // 50 + 10 = 60
    });

    test("should stack multiple fixed effects correctly", () => {
      const effects: ActiveEffect[] = [
        {
          name: "Boost1",
          target: "self",
          statsChanges: [{ stat: "atk", value: 10, type: "fixed" }],
          duration: 2,
          chance: 100,
          description: "Aumenta ATK em 10",
          remainingTurns: 2,
        },
        {
          name: "Boost2",
          target: "self",
          statsChanges: [{ stat: "atk", value: 5, type: "fixed" }],
          duration: 2,
          chance: 100,
          description: "Aumenta ATK em 5",
          remainingTurns: 2,
        },
      ];
      const nexian = createNexian({ atk: 50 }, effects);
      expect(nexian.getEffectiveStat("atk")).toBe(65); // 50 + 10 + 5 = 65
    });

    test("should combine fixed and percentage effects correctly", () => {
      const effects: ActiveEffect[] = [
        {
          name: "BoostPercent",
          target: "self",
          statsChanges: [{ stat: "atk", value: 20, type: "percentage" }],
          duration: 2,
          chance: 100,
          description: "Aumenta ATK em 20%",
          remainingTurns: 2,
        },
        {
          name: "BoostFixed",
          target: "self",
          statsChanges: [{ stat: "atk", value: 10, type: "fixed" }],
          duration: 2,
          chance: 100,
          description: "Aumenta ATK em 10",
          remainingTurns: 2,
        },
      ];
      const nexian = createNexian({ atk: 50 }, effects);
      expect(nexian.getEffectiveStat("atk")).toBe(70); // 50 * (1 + 20/100) + 10 = 70
    });

    test("should limit multiplier to minimum 0.25", () => {
      const effect: ActiveEffect = {
        name: "Debuff",
        target: "self",
        statsChanges: [{ stat: "atk", value: -80, type: "percentage" }],
        duration: 2,
        chance: 100,
        description: "Reduz ATK em 80%",
        remainingTurns: 2,
      };
      const nexian = createNexian({ atk: 50 }, [effect]);
      expect(nexian.getEffectiveStat("atk")).toBe(13); // 50 * 0.25 = 12.5, arredondado para 13
    });

    test("should limit multiplier to maximum 3", () => {
      const effect: ActiveEffect = {
        name: "SuperBoost",
        target: "self",
        statsChanges: [{ stat: "atk", value: 250, type: "percentage" }],
        duration: 2,
        chance: 100,
        description: "Aumenta ATK em 250%",
        remainingTurns: 2,
      };
      const nexian = createNexian({ atk: 50 }, [effect]);
      expect(nexian.getEffectiveStat("atk")).toBe(150); // 50 * 3 = 150
    });

    test("should handle zero base stat correctly", () => {
      const effect: ActiveEffect = {
        name: "Boost",
        target: "self",
        statsChanges: [
          { stat: "atk", value: 20, type: "percentage" },
          { stat: "atk", value: 10, type: "fixed" },
        ],
        duration: 2,
        chance: 100,
        description: "Aumenta ATK",
        remainingTurns: 2,
      };
      const nexian = createNexian({ atk: 0 }, [effect]);
      expect(nexian.getEffectiveStat("atk")).toBe(10); // 0 * (1 + 20/100) + 10 = 10
    });

    // test("should ignore effects with target not 'self'", () => {
    //   const effect: ActiveEffect = {
    //     name: "TeamBoost",
    //     target: "self",
    //     statsChanges: [{ stat: "atk", value: 20, type: "percentage" }],
    //     duration: 2,
    //     chance: 100,
    //     description: "Aumenta ATK da equipe",
    //     remainingTurns: 2,
    //   };
    //   const nexian = createNexian({ atk: 50 }, [effect]);
    //   expect(nexian.getEffectiveStat("atk")).toBe(50); // Ignora efeito com target: "team"
    // });

    test("should return minimum value of 1", () => {
      const effect: ActiveEffect = {
        name: "Debuff",
        target: "self",
        statsChanges: [
          { stat: "atk", value: -90, type: "percentage" },
          { stat: "atk", value: -49, type: "fixed" },
        ],
        duration: 2,
        chance: 100,
        description: "Reduz ATK drasticamente",
        remainingTurns: 2,
      };
      const nexian = createNexian({ atk: 50 }, [effect]);
      expect(nexian.getEffectiveStat("atk")).toBe(1); // 50 * 0.25 - 49 = -36.5, mas retorna 1
    });
  });
});
