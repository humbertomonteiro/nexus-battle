import { Battle } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import type { PlayerProps } from "../entities/Player";
import type { NexianProps, Skill } from "../types/NexianTypes";
import type { Stats } from "../types/Types";

// Smoke tests da Etapa 0: o arquivo estava vazio (suite reprovada pelo Jest).
// Cobertura completa do Battle fica para a Etapa 5 (testes do core).

const stats: Stats = {
  hp: 150,
  hpMax: 150,
  physicalAtk: 20, elementalAtk: 20,
  def: 10,
  vel: 15,
  agility: 10,
  critical: 10,
  resistanceElemental: 0,
  accuracy: 100,
};

const skill: Skill = {
  name: "Golpe de Teste",
  animation: "projectile",
  damage: 20,
  element: "fire",
  effect: {
    name: "Damage",
    statsChanges: [{ stat: "hp", type: "fixed", value: -20 }],
    duration: 1,
    chance: 100,
    description: "Causa dano de teste",
    target: "enemy",
  },
  turnCooldown: 0,
  grade: 1,
  category: "projection",
};

function makeNexianProps(name: string, vel: number): NexianProps {
  return {
    name,
    people: "drakony",
    element: "fire",
    stats: { ...stats, vel },
    evolutionRequirements: [2, 3, 4].map((stage) => ({
      stage,
      level: stage * 10,
      drop: "Cristal",
      newStats: { ...stats, vel },
      synergy: stage * 30,
    })),
    skills: [skill, skill, skill, skill, skill],
    level: 1,
    exp: 0,
    stage: 1,
    synergy: 0,
    activeEffects: [],
  };
}

function makePlayerProps(name: string, vel: number): PlayerProps {
  const nexian = new Nexian(makeNexianProps(name, vel));
  return {
    id: name,
    name,
    mana: 0,
    nexianSquad: [nexian],
    nexiansAcquired: [nexian],
    cardsAcquired: [],
    deckBattle: [],
    bag: [],
  };
}

describe("Battle (smoke)", () => {
  test("cria a batalha com estado inicial válido", () => {
    const battle = new Battle(makePlayerProps("A", 20), makePlayerProps("B", 10));
    const state = battle.getBattleState();

    expect(state.round).toBeGreaterThanOrEqual(1);
    expect(["player1", "player2"]).toContain(state.currentTurn);
    expect(battle.isBattleOver()).toBe(false);
    expect(battle.getWinner()).toBeNull();
  });

  test("o mais rápido começa o turno", () => {
    const battle = new Battle(makePlayerProps("Rápido", 30), makePlayerProps("Lento", 10));
    expect(battle.getCurrentTurnPlayer()).toBe("player1");

    const reversed = new Battle(makePlayerProps("Lento", 10), makePlayerProps("Rápido", 30));
    expect(reversed.getCurrentTurnPlayer()).toBe("player2");
  });

  test("passar o turno entrega a vez ao oponente", () => {
    const battle = new Battle(makePlayerProps("A", 20), makePlayerProps("B", 10));
    const first = battle.getCurrentTurnPlayer();
    const other = first === "player1" ? "player2" : "player1";

    const result = battle.executePassAction(first);

    expect(result.success).toBe(true);
    expect(battle.getCurrentTurnPlayer()).toBe(other);
  });
});
