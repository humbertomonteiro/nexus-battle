import { Player, type PlayerProps } from "../entities/Player";
import { Nexian } from "../entities/Nexian";
import type { NexianCard } from "../types/CardsTypes";
import type {
  NexianProps,
  Skill,
  EvolutionRequirement,
} from "../types/NexianTypes";
import type { Stats } from "../types/Types";

const mockStats: Stats = {
  hp: 100,
  hpMax: 100,
  physicalAtk: 10, elementalAtk: 10,
  def: 10,
  vel: 10,
  agility: 10,
  critical: 10,
  resistanceElemental: 0,
  accuracy: 100,
};

const mockSkill: Skill = {
  name: "Ataque Básico",
  animation: "projectile",
  damage: 10,
  element: "fire",
  effect: {
    name: "Damage",
    statsChanges: [{ stat: "hp", type: "fixed", value: -10 }],
    duration: 1,
    chance: 100,
    description: "Causa dano básico",
    target: "enemy",
  },
  turnCooldown: 0,
  grade: 1,
  category: "projection",
};

const mockEvolutionRequirements: EvolutionRequirement[] = [
  {
    stage: 2,
    level: 10,
    drop: "Cristal",
    newStats: { ...mockStats, hpMax: 150 },
    synergy: 30,
  },
  {
    stage: 3,
    level: 20,
    drop: "Orbe",
    newStats: { ...mockStats, hpMax: 200 },
    synergy: 70,
  },
  {
    stage: 4,
    level: 30,
    drop: "Essência",
    newStats: { ...mockStats, hpMax: 250 },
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

const mockCards: NexianCard[] = [
  {
    name: "Fireball",
    type: "equipment",
    family: "oneHandWeapon",
    art: "oneHandWeapon",
    slot: "rightHand",
    manaCost: 10,
    statsChanges: [{ stat: "physicalAtk", type: "percentage", value: 20 }],
    durationTurns: 1,
    description: "",
    rarity: "common",
  },
];

const defaultPlayerProps: PlayerProps = {
  bag: [],
  cardsAcquired: [...mockCards],
  deckBattle: [...mockCards],
  id: "teste",
  mana: 5, // Inicializar com mana < 10 para testar addMana
  name: "Player teste",
  nexiansAcquired: [defaultNexianProps],
  nexianSquad: [new Nexian(defaultNexianProps)],
};

describe("Player", () => {
  describe("Mana Methods", () => {
    test("addMana should increase mana up to limit", () => {
      const player = new Player(defaultPlayerProps);
      player.addMana(3);
      expect(player.mana).toBe(8); // 5 + 3
      player.addMana(5);
      expect(player.mana).toBe(10); // Limite de 10
    });

    test("addMana should throw error for negative amount", () => {
      const player = new Player(defaultPlayerProps);
      expect(() => player.addMana(-1)).toThrow(
        "Quantidade de mana deve ser não negativa"
      );
    });

    test("consumeMana should decrease mana when sufficient", () => {
      const player = new Player(defaultPlayerProps);
      const result = player.consumeMana(3);
      expect(result).toBe(true);
      expect(player.mana).toBe(2); // 5 - 3
    });

    test("consumeMana should return false when insufficient", () => {
      const player = new Player(defaultPlayerProps);
      const result = player.consumeMana(6);
      expect(result).toBe(false);
      expect(player.mana).toBe(5); // Mana inalterado
    });

    test("consumeMana should throw error for negative amount", () => {
      const player = new Player(defaultPlayerProps);
      expect(() => player.consumeMana(-1)).toThrow(
        "Quantidade de mana deve ser não negativa"
      );
    });
  });

  describe("Constructor Validation", () => {
    test("should throw error for negative mana", () => {
      const invalidProps: PlayerProps = {
        ...defaultPlayerProps,
        mana: -1,
      };
      expect(() => new Player(invalidProps)).toThrow(
        "Mana não pode ser negativa"
      );
    });

    test("should throw error for mana above 10", () => {
      const invalidProps: PlayerProps = {
        ...defaultPlayerProps,
        mana: 11,
      };
      expect(() => new Player(invalidProps)).toThrow(
        "Mana não pode ser maior que 10."
      );
    });

    test("should throw error for empty squad", () => {
      const invalidProps: PlayerProps = {
        ...defaultPlayerProps,
        nexianSquad: [],
      };
      expect(() => new Player(invalidProps)).toThrow(
        "O esquadrão deve ter entre 1 e 3 Nexians"
      );
    });

    test("should throw error for squad with more than 3 Nexians", () => {
      const invalidProps: PlayerProps = {
        ...defaultPlayerProps,
        nexianSquad: [
          new Nexian(defaultNexianProps),
          new Nexian(defaultNexianProps),
          new Nexian(defaultNexianProps),
          new Nexian(defaultNexianProps),
        ],
      };
      expect(() => new Player(invalidProps)).toThrow(
        "O esquadrão deve ter entre 1 e 3 Nexians"
      );
    });

    test("should throw error for empty name", () => {
      const invalidProps: PlayerProps = {
        ...defaultPlayerProps,
        name: "",
      };
      expect(() => new Player(invalidProps)).toThrow(
        "Nome do jogador é obrigatório"
      );
    });
  });
});
