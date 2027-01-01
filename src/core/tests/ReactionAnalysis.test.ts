import { readFileSync } from "fs";
import type { ArmorReaction } from "../services/ArmorReaction";
import {
  armorReactionAnalysis,
  shieldReactionAnalysis,
} from "../../ui/reactionAnalysis";

// Caixinha de análise da reação (01/01): clicar no slot mostra
// custo, resultado e consequência antes de confirmar; outro
// slot troca, clicar fora fecha. Sem VS no topo da batalha.

function reaction(partial: Partial<ArmorReaction>): ArmorReaction {
  return {
    cardName: "Peça",
    armorSubclass: "greaves",
    kind: "dodge",
    statsChanges: [],
    counterDamage: 0,
    counterPercent: 0,
    synergyCost: 3,
    durationCost: 1,
    label: "",
    ...partial,
  };
}

describe("Caixinha de análise da reação", () => {
  test("perneiras: custo, chance e dano se não desviar", () => {
    const analysis = armorReactionAnalysis(
      reaction({ cardName: "Botas de Impulso", dodgeChance: 30 }),
      45,
      { remainingTurns: 2 },
    );
    expect(analysis.title).toContain("Desviar");
    expect(analysis.cost).toBe("1 de duração + 3 de sinergia");
    expect(analysis.result).toContain("30%");
    expect(analysis.result).toContain("dano 0");
    expect(analysis.result).toContain("~45");
    expect(analysis.consequence).toBeUndefined();
  });

  test("última duração avisa que a peça cai", () => {
    const analysis = armorReactionAnalysis(reaction({}), 20, {
      remainingTurns: 1,
    });
    expect(analysis.consequence).toContain("última duração");
  });

  test("peitoral: mostra dano com crítico e depois da reação", () => {
    const analysis = armorReactionAnalysis(
      reaction({
        cardName: "Peitoral de Raízes",
        armorSubclass: "chestplate",
        kind: "breakCritical",
        synergyCost: 0,
        durationCost: 0,
      }),
      80,
      { criticalDamage: 120 },
    );
    expect(analysis.cost).toBe("A peça quebra");
    expect(analysis.result).toContain("Com crítico: ~120");
    expect(analysis.result).toContain("Quebrando o peitoral: ~80");
    expect(analysis.result).toContain("sem o multiplicador do crítico");
    expect(analysis.consequence).toContain("sai de campo");
  });

  test("manopla: contra-ataque total e dano que ainda recebe", () => {
    const analysis = armorReactionAnalysis(
      reaction({
        cardName: "Manoplas Ígneas",
        armorSubclass: "gauntlets",
        kind: "counter",
        counterDamage: 10,
      }),
      25,
      { counterTotal: 18, criticalDamage: 38 },
    );
    expect(analysis.result).toContain("~18");
    expect(analysis.result).toContain("ainda recebe ~38");
  });

  test("elmo sempre anular desvio das perneiras", () => {
    const analysis = armorReactionAnalysis(
      reaction({
        cardName: "Elmo",
        armorSubclass: "helmet",
        kind: "annulDodge",
      }),
      38,
    );
    expect(analysis.title).toContain("Anular desvio das perneiras");
    expect(analysis.result).toContain("~38");
  });

  test("escudo: mana que sobrou, pool e arma descartada", () => {
    const analysis = shieldReactionAnalysis(
      { name: "Escudo de Basalto", manaCost: 2, resistancePool: 40 },
      60,
      "Lâmina Afiada",
      90,
    );
    expect(analysis.cost).toBe("2 de mana que sobrou");
    expect(analysis.result).toContain("absorve até 40");
    expect(analysis.result).toContain("~90 vindo");
    expect(analysis.consequence).toContain("Descarta Lâmina Afiada");
    const free = shieldReactionAnalysis(
      { name: "Escudo de Basalto", manaCost: 1, resistancePool: 40 },
      60,
    );
    expect(free.consequence).toBe("Entra na mão livre");
  });

  test("arena: clique analisa, Reagir confirma, sem VS no topo", () => {
    const arena = readFileSync("src/pages/BattleArena/index.tsx", "utf8");
    expect(arena).toContain("data-reaction-analysis");
    expect(arena).toContain("setReactionAnalysisSlot");
    expect(arena).not.toContain("vsCrest");
    expect(arena).not.toContain(">VS<");
  });
});
