import { Player, type PlayerProps } from "../entities/Player";
import { Nexian } from "../entities/Nexian";
import type {
  NexianProps,
  Skill,
  EvolutionRequirement,
} from "../types/NexianTypes";
import type { ItemBag, Stats } from "../types/Types";
import type { NexianCard } from "../types/CardsTypes";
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
  name: "Burn",
  statsChanges: [{ stat: "hp", type: "fixed", value: -8 }],
  duration: 3,
  chance: 30,
  description: "Causa 8% de dano por 3 turnos",
  remainingTurns: 3,
  target: "enemy",
};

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

const mockNexianProps: NexianProps = {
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

const mockNexian = new Nexian(mockNexianProps);

const mockCard: NexianCard = {
  name: "Fireball",
  manaCost: 3,
  rarity: "common",
  durationTurns: 2,
  statsChanges: [{ stat: "physicalAtk", type: "percentage", value: 20 }],
  type: "equipment",
  cardType: "weapon",
  art: "oneHandWeapon",
  slot: "rightHand",
  description: "+20% de atk por 2 turnos",
};

const mockItem: ItemBag = { name: "Cristal", quantity: 2 };

const defaultPlayerProps: PlayerProps = {
  id: "player1",
  name: "Jogador",
  nexianSquad: [mockNexian],
  deckBattle: [],
  mana: 10,
  bag: [mockItem],
  nexiansAcquired: [mockNexianProps],
  cardsAcquired: [mockCard],
};

describe("Player", () => {
  describe("Constructor and Validation", () => {
    test("should create Player with valid props", () => {
      const player = new Player(defaultPlayerProps);
      expect(player.id).toBe("player1");
      expect(player.name).toBe("Jogador");
      expect(player.nexianSquad).toHaveLength(1);
      expect(player.nexianSquad[0].name).toBe("Draco");
      expect(player.deckBattle).toEqual([]);
      expect(player.cardsAcquired).toEqual([mockCard]);
      expect(player.mana).toBe(10);
      expect(player.bag).toEqual([mockItem]);
      expect(player.nexiansAcquired).toEqual([mockNexianProps]);
      expect(player.activeNexian.name).toBe("Draco");
      expect(player.mainNexian.name).toBe("Draco");
      expect(player.currentActiveNexianIndex).toBe(0);
    });

    test("should throw error if name is empty", () => {
      const invalidProps = { ...defaultPlayerProps, name: "" };
      expect(() => new Player(invalidProps)).toThrow(
        "Nome do jogador é obrigatório"
      );
    });

    test("should throw error if nexianSquad is empty", () => {
      const invalidProps = { ...defaultPlayerProps, nexianSquad: [] };
      expect(() => new Player(invalidProps)).toThrow(
        "O esquadrão deve ter entre 1 e 3 Nexians"
      );
    });

    test("should throw error if nexianSquad has more than 3 Nexians", () => {
      const invalidProps = {
        ...defaultPlayerProps,
        nexianSquad: [mockNexian, mockNexian, mockNexian, mockNexian],
      };
      expect(() => new Player(invalidProps)).toThrow(
        "O esquadrão deve ter entre 1 e 3 Nexians"
      );
    });

    test("should throw error if mana is negative", () => {
      const invalidProps = { ...defaultPlayerProps, mana: -1 };
      expect(() => new Player(invalidProps)).toThrow(
        "Mana não pode ser negativa"
      );
    });

    test("should throw error if deckBattle contains card not in cardsAcquired", () => {
      const invalidProps = {
        ...defaultPlayerProps,
        deckBattle: [{ ...mockCard, name: "InvalidCard" }],
      };
      expect(() => new Player(invalidProps)).toThrow(
        "Algumas cartas do deckBattle não estão em cardsAcquired"
      );
    });

    test("should initialize with Nexian in nexianSquad", () => {
      const player = new Player({
        ...defaultPlayerProps,
        nexianSquad: [mockNexian],
      });
      expect(player.nexianSquad[0]).toBeInstanceOf(Nexian);
      expect(player.nexianSquad[0].name).toBe("Draco");
    });

    test("should initialize with NexianProps in nexianSquad", () => {
      const player = new Player({
        ...defaultPlayerProps,
        nexianSquad: [new Nexian(mockNexianProps)],
      });
      expect(player.nexianSquad[0]).toBeInstanceOf(Nexian);
      expect(player.nexianSquad[0].name).toBe("Draco");
    });
  });

  describe("Getters", () => {
    test("should return correct id", () => {
      const player = new Player(defaultPlayerProps);
      expect(player.id).toBe("player1");
    });

    test("should return correct name", () => {
      const player = new Player(defaultPlayerProps);
      expect(player.name).toBe("Jogador");
    });

    test("should return correct nexianSquad", () => {
      const player = new Player({
        ...defaultPlayerProps,
        nexianSquad: [
          mockNexian,
          new Nexian({ ...mockNexianProps, name: "Draco2" }),
        ],
      });
      expect(player.nexianSquad).toHaveLength(2);
      expect(player.nexianSquad[0].name).toBe("Draco");
      expect(player.nexianSquad[1].name).toBe("Draco2");
    });

    test("should return correct activeNexian", () => {
      const player = new Player({
        ...defaultPlayerProps,
        nexianSquad: [
          mockNexian,
          new Nexian({ ...mockNexianProps, name: "Draco2" }),
        ],
      });
      player.setActiveNexian(1);
      expect(player.activeNexian.name).toBe("Draco2");
    });

    test("should return correct mainNexian", () => {
      const player = new Player(defaultPlayerProps);
      expect(player.mainNexian.name).toBe("Draco");
    });

    test("should return correct allNexians", () => {
      const player = new Player({
        ...defaultPlayerProps,
        nexianSquad: [
          mockNexian,
          new Nexian({ ...mockNexianProps, name: "Draco2" }),
        ],
      });
      expect(player.allNexians).toHaveLength(2);
      expect(player.allNexians[0].name).toBe("Draco");
      expect(player.allNexians[1].name).toBe("Draco2");
    });

    test("should return correct currentActiveNexianIndex", () => {
      const player = new Player(defaultPlayerProps);
      player.setActiveNexian(0);
      expect(player.currentActiveNexianIndex).toBe(0);
    });

    test("should return correct deckBattle", () => {
      const player = new Player({
        ...defaultPlayerProps,
        deckBattle: [mockCard],
      });
      expect(player.deckBattle).toEqual([mockCard]);
    });

    test("should return correct cardsAcquired", () => {
      const player = new Player(defaultPlayerProps);
      expect(player.cardsAcquired).toEqual([mockCard]);
    });

    test("should return correct mana", () => {
      const player = new Player(defaultPlayerProps);
      expect(player.mana).toBe(10);
    });

    test("should return correct bag", () => {
      const player = new Player(defaultPlayerProps);
      expect(player.bag).toEqual([mockItem]);
    });

    test("should return correct nexiansAcquired", () => {
      const player = new Player(defaultPlayerProps);
      expect(player.nexiansAcquired).toEqual([mockNexianProps]);
    });
  });

  describe("Inventory Methods", () => {
    test("hasItem should return true if item exists", () => {
      const player = new Player(defaultPlayerProps);
      expect(player.hasItem("Cristal")).toBe(true);
      expect(player.hasItem("Orbe")).toBe(false);
    });

    test("getItemQuantity should return correct quantity", () => {
      const player = new Player(defaultPlayerProps);
      expect(player.getItemQuantity("Cristal")).toBe(2);
      expect(player.getItemQuantity("Orbe")).toBe(0);
    });

    test("addItem should add new item", () => {
      const player = new Player(defaultPlayerProps);
      player.addItem("Orbe", 3);
      expect(player.bag).toContainEqual({ name: "Orbe", quantity: 3 });
      expect(player.bag).toContainEqual({ name: "Cristal", quantity: 2 });
    });

    test("addItem should increment existing item quantity", () => {
      const player = new Player(defaultPlayerProps);
      player.addItem("Cristal", 1);
      expect(player.bag).toContainEqual({ name: "Cristal", quantity: 3 });
    });

    test("addItem should throw error for invalid quantity", () => {
      const player = new Player(defaultPlayerProps);
      expect(() => player.addItem("Orbe", 0)).toThrow(
        "Quantidade deve ser um inteiro positivo"
      );
      expect(() => player.addItem("Orbe", -1)).toThrow(
        "Quantidade deve ser um inteiro positivo"
      );
      expect(() => player.addItem("Orbe", 1.5)).toThrow(
        "Quantidade deve ser um inteiro positivo"
      );
    });

    test("removeItem should remove item quantity", () => {
      const player = new Player(defaultPlayerProps);
      player.removeItem("Cristal", 1);
      expect(player.bag).toContainEqual({ name: "Cristal", quantity: 1 });
    });

    test("removeItem should remove item completely if quantity becomes 0", () => {
      const player = new Player({
        ...defaultPlayerProps,
        bag: [{ name: "Cristal", quantity: 2 }],
      });
      player.removeItem("Cristal", 2);
      expect(player.bag).toEqual([]);
    });

    test("removeItem should throw error if item not found", () => {
      const player = new Player(defaultPlayerProps);
      expect(() => player.removeItem("Orbe", 1)).toThrow(
        "Item Orbe não encontrado"
      );
    });

    test("removeItem should throw error if quantity is insufficient", () => {
      const player = new Player(defaultPlayerProps);
      expect(() => player.removeItem("Cristal", 3)).toThrow(
        "Quantidade insuficiente de Cristal"
      );
    });

    test("removeItem should throw error for invalid quantity", () => {
      const player = new Player(defaultPlayerProps);
      expect(() => player.removeItem("Cristal", 0)).toThrow(
        "Quantidade deve ser um inteiro positivo"
      );
      expect(() => player.removeItem("Cristal", -1)).toThrow(
        "Quantidade deve ser um inteiro positivo"
      );
      expect(() => player.removeItem("Cristal", 1.5)).toThrow(
        "Quantidade deve ser um inteiro positivo"
      );
    });
  });

  describe("Mana Methods", () => {
    test("addMana should increase mana", () => {
      const player = new Player(defaultPlayerProps);
      player.addMana(5);
      expect(player.mana).toBe(10); //max é 10
    });

    test("addMana should throw error for negative amount", () => {
      const player = new Player(defaultPlayerProps);
      expect(() => player.addMana(-5)).toThrow(
        "Quantidade de mana deve ser não negativa"
      );
    });

    test("consumeMana should consume mana if sufficient", () => {
      const player = new Player(defaultPlayerProps);
      const result = player.consumeMana(5);
      expect(result).toBe(true);
      expect(player.mana).toBe(5);
    });

    test("consumeMana should return false if insufficient mana", () => {
      const player = new Player(defaultPlayerProps);
      const result = player.consumeMana(15);
      expect(result).toBe(false);
      expect(player.mana).toBe(10);
    });

    test("consumeMana should throw error for negative amount", () => {
      const player = new Player(defaultPlayerProps);
      expect(() => player.consumeMana(-5)).toThrow(
        "Quantidade de mana deve ser não negativa"
      );
    });
  });

  describe("Card Methods", () => {
    test("addCard should add new card to cardsAcquired", () => {
      const player = new Player(defaultPlayerProps);
      const newCard: NexianCard = { ...mockCard, name: "Thunderbolt" };
      player.addCard(newCard);
      expect(player.cardsAcquired).toContainEqual(newCard);
      expect(player.cardsAcquired).toContainEqual(mockCard);
    });

    test("addCard should throw error for invalid card", () => {
      const player = new Player(defaultPlayerProps);
      expect(() => player.addCard({ ...mockCard, name: "" })).toThrow(
        "Carta inválida"
      );
      expect(() => player.addCard(null as any)).toThrow("Carta inválida");
    });

    test("removeCard should remove card from cardsAcquired and deckBattle", () => {
      const player = new Player({
        ...defaultPlayerProps,
        deckBattle: [mockCard],
      });
      player.removeCard("Fireball");
      expect(player.cardsAcquired).toEqual([]);
      expect(player.deckBattle).toEqual([]);
    });

    test("removeCard should throw error for invalid card name", () => {
      const player = new Player(defaultPlayerProps);
      expect(() => player.removeCard("")).toThrow("Nome da carta inválido");
    });

    test("updateDeckBattle should update deckBattle with valid cards", () => {
      const player = new Player(defaultPlayerProps);
      const newDeck: NexianCard[] = [mockCard];
      player.updateDeckBattle(newDeck);
      expect(player.deckBattle).toEqual(newDeck);
    });

    test("updateDeckBattle should throw error for invalid deck", () => {
      const player = new Player(defaultPlayerProps);
      expect(() => player.updateDeckBattle(null as any)).toThrow(
        "O deck deve ser um array"
      );
      expect(() =>
        player.updateDeckBattle([{ ...mockCard, name: "" }])
      ).toThrow("Cartas inválidas no deck");
      expect(() =>
        player.updateDeckBattle([{ ...mockCard, name: "InvalidCard" }])
      ).toThrow("Algumas cartas do deck não estão em cardsAcquired");
    });
  });

  describe("Nexian Methods", () => {
    test("addNexian should add to nexianSquad if less than 3", () => {
      const player = new Player(defaultPlayerProps);
      const newNexianProps: NexianProps = {
        ...mockNexianProps,
        name: "Draco2",
      };
      player.addNexian(newNexianProps);
      expect(player.nexianSquad).toHaveLength(2);
      expect(player.nexianSquad[1].name).toBe("Draco2");
      expect(player.nexiansAcquired).toHaveLength(2);
      expect(player.nexiansAcquired[1].name).toBe("Draco2");
    });

    test("addNexian should add only to nexiansAcquired if squad is full", () => {
      const draco2Props = { ...mockNexianProps, name: "Draco2" };
      const draco3Props = { ...mockNexianProps, name: "Draco3" };
      const player = new Player({
        ...defaultPlayerProps,
        nexianSquad: [
          mockNexian,
          new Nexian(draco2Props),
          new Nexian(draco3Props),
        ],
        nexiansAcquired: [mockNexianProps, draco2Props, draco3Props],
      });
      const newNexianProps: NexianProps = {
        ...mockNexianProps,
        name: "Draco4",
      };
      player.addNexian(newNexianProps);
      expect(player.nexianSquad).toHaveLength(3);
      expect(player.nexiansAcquired).toHaveLength(4);
      expect(player.nexiansAcquired[3].name).toBe("Draco4");
    });

    test("addNexianToSquad should add to nexianSquad", () => {
      const player = new Player(defaultPlayerProps);
      const newNexianProps: NexianProps = {
        ...mockNexianProps,
        name: "Draco2",
      };
      player.addNexianToSquad(newNexianProps);
      expect(player.nexianSquad).toHaveLength(2);
      expect(player.nexianSquad[1].name).toBe("Draco2");
      expect(player.nexiansAcquired).toHaveLength(2);
      expect(player.nexiansAcquired[1].name).toBe("Draco2");
    });

    test("addNexianToSquad should throw error if squad is full", () => {
      const player = new Player({
        ...defaultPlayerProps,
        nexianSquad: [
          mockNexian,
          new Nexian({ ...mockNexianProps, name: "Draco2" }),
          new Nexian({ ...mockNexianProps, name: "Draco3" }),
        ],
      });
      expect(() =>
        player.addNexianToSquad({ ...mockNexianProps, name: "Draco4" })
      ).toThrow("O esquadrão já possui o máximo de 3 Nexians");
    });

    test("removeNexianFromSquad should remove Nexian and adjust activeNexianIndex", () => {
      const draco2Props = { ...mockNexianProps, name: "Draco2" };
      const player = new Player({
        ...defaultPlayerProps,
        nexianSquad: [mockNexian, new Nexian(draco2Props)],
        nexiansAcquired: [mockNexianProps, draco2Props],
      });
      player.setActiveNexian(1);
      player.removeNexianFromSquad("Draco2");
      expect(player.nexianSquad).toHaveLength(1);
      expect(player.nexianSquad[0].name).toBe("Draco");
      expect(player.currentActiveNexianIndex).toBe(0);
      expect(player.nexiansAcquired).toHaveLength(2); // Mantém em nexiansAcquired
    });

    test("removeNexianFromSquad should throw error if squad has only one Nexian", () => {
      const player = new Player(defaultPlayerProps);
      expect(() => player.removeNexianFromSquad("Draco")).toThrow(
        "O esquadrão deve ter pelo menos 1 Nexian"
      );
    });

    test("removeNexianFromSquad should throw error if Nexian not found", () => {
      const draco2Props = { ...mockNexianProps, name: "Draco2" };
      const player = new Player({
        ...defaultPlayerProps,
        nexianSquad: [mockNexian, new Nexian(draco2Props)],
        nexiansAcquired: [mockNexianProps, draco2Props],
      });
      expect(() => player.removeNexianFromSquad("Draco3")).toThrow(
        "Nexian Draco3 não encontrado no esquadrão"
      );
    });

    test("setActiveNexian should set correct active Nexian", () => {
      const player = new Player({
        ...defaultPlayerProps,
        nexianSquad: [
          mockNexian,
          new Nexian({ ...mockNexianProps, name: "Draco2" }),
        ],
      });
      player.setActiveNexian(1);
      expect(player.activeNexian.name).toBe("Draco2");
      expect(player.currentActiveNexianIndex).toBe(1);
    });

    test("setActiveNexian should throw error for invalid index", () => {
      const player = new Player(defaultPlayerProps);
      expect(() => player.setActiveNexian(1)).toThrow(
        "Índice de Nexian inválido"
      );
      expect(() => player.setActiveNexian(-1)).toThrow(
        "Índice de Nexian inválido"
      );
    });
  });

  describe("toDTO", () => {
    test("should return correct PlayerDTO with NexianProps", () => {
      const player = new Player({
        ...defaultPlayerProps,
        nexianSquad: [
          mockNexian,
          new Nexian({ ...mockNexianProps, name: "Draco2" }),
        ],
      });
      const dto = player.toDTO();
      expect(dto).toEqual({
        id: "player1",
        name: "Jogador",
        nexianSquad: [
          mockNexian.toDTO(),
          expect.objectContaining({ name: "Draco2" }),
        ],
        deckBattle: [],
        mana: 10,
        bag: [mockItem],
        nexiansAcquired: [
          expect.objectContaining({ name: "Draco" }),
          expect.objectContaining({ name: "Draco2" }),
        ],
        cardsAcquired: [mockCard],
        battleWins: 0,
        humanLevel: 0,
        humanGender: undefined,
        cardForge: {},
        decks: [
          { id: "starter", name: "Deck Iniciante", cards: [] },
          { id: "deck-2", name: "Deck 2", cards: [] },
          { id: "deck-3", name: "Deck 3", cards: [] },
        ],
        activeDeckId: "starter",
        devAllCards: false,
        relics: {
          owned: [],
          equipped: { gauntlet: null, hammer: null, orb: null },
          annexed: {
            gauntlet: [null, null],
            hammer: [null, null],
            orb: [null, null],
          },
          devOwned: [],
          consumedDevUids: [],
        },
        skillSwapWarningDisabled: false,
        fuseWarningDisabled: false,
        supportSquad: [null, null],
        // Sem história no save = save antigo, tudo aberto (Fase 11).
        story: {
          stars: {},
          completed: [],
          unlocks: {
            deck: true,
            forgeImprove: true,
            forgeCreate: true,
            forgeFuse: true,
            relics: true,
            synergy: true,
            support: true,
            supportSecond: true,
          },
          secondMapCompleted: false,
          prologueSeen: true,
          amberGranted: false,
          tutorialSkipped: false,
          homePointsGuideSeen: true,
          starChestsClaimed: [],
          legacy: true,
        },
        humanStats: { hpMax: 0, physicalAtk: 0, elementalAtk: 0, def: 0, vel: 0, resistance: 0, critical: 0, accuracy: 0, unspent: 0 },
        economy: expect.objectContaining({
          coins: 0,
          jewels: 0,
          energy: 30,
          materials: {},
          artifacts: [],
        }),
      });
      expect(dto.nexianSquad[0]).toBeInstanceOf(Object); // NexianProps, não Nexian
    });
  });
});
