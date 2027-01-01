import { readFileSync } from "fs";
import type { ArmorReaction } from "../services/ArmorReaction";
import {
  armorReactionAnalysis,
  armorReactionLabel,
  reactionDetailInitialSlot,
  reactionDetailItems,
  shieldReactionAnalysis,
  shieldReactionLabel,
} from "../../ui/reactionAnalysis";

// Reação direta no slot (01/01): clique reage na hora com
// texto curto e número principal; caixinha só para escolher
// entre vários escudos; Detalhes explica cada reação.
// Sem VS no topo da batalha.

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

describe("Reação direta no slot", () => {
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

  test("textos curtos do slot com o número principal", () => {
    expect(
      armorReactionLabel(reaction({ kind: "annulDodge", armorSubclass: "helmet" }), 38),
    ).toBe("Evitar desvio");
    expect(
      armorReactionLabel(
        reaction({ kind: "breakCritical", armorSubclass: "chestplate" }),
        80,
        { criticalDamage: 100 },
      ),
    ).toBe("Evitar crítico ~100");
    expect(
      armorReactionLabel(
        reaction({ kind: "counter", armorSubclass: "gauntlets", counterDamage: 10 }),
        25,
        { counterTotal: 45 },
      ),
    ).toBe("Contra-atacar ~45 de dano");
    expect(
      armorReactionLabel(reaction({ kind: "dodge", dodgeChance: 20 }), 45),
    ).toBe("Desviar 20% de chance");
    expect(shieldReactionLabel({ resistancePool: 40 })).toBe(
      "Absorver 40 de dano",
    );
  });

  test("detalhes: todas as peças na ordem dos slots, abertas destacadas", () => {
    const items = reactionDetailItems({
      legs: armorReactionAnalysis(reaction({ dodgeChance: 20 }), 45),
      chest: armorReactionAnalysis(
        reaction({
          cardName: "Peitoral de Raízes",
          armorSubclass: "chestplate",
          kind: "breakCritical",
        }),
        80,
        { criticalDamage: 120 },
      ),
    });
    // Ícones na ordem dos slots: elmo, peitoral, manoplas,
    // perneiras, escudo — todas presentes e expansíveis.
    expect(items.map((item) => item.slot)).toEqual([
      "head",
      "chest",
      "arms",
      "legs",
      "leftHand",
    ]);
    expect(items.map((item) => item.piece)).toEqual([
      "Elmo",
      "Peitoral",
      "Manoplas",
      "Perneiras",
      "Escudo",
    ]);
    // Só as abertas ganham destaque (cor/bg).
    expect(
      items.filter((item) => item.available).map((item) => item.slot),
    ).toEqual(["chest", "legs"]);
    // Fechadas ainda têm explicação genérica ao clicar no ícone.
    for (const item of items) {
      expect(item.analysis.title.length).toBeGreaterThan(0);
      expect(item.analysis.result.length).toBeGreaterThan(0);
    }
    expect(items[0].analysis.title).toContain("Anular desvio das perneiras");
    // Várias abertas: abre a primeira na ordem dos ícones, e
    // as outras continuam destacadas como disponíveis.
    expect(reactionDetailInitialSlot(items)).toBe("chest");
    // Uma só aberta já deixa a explicação dela aberta.
    const single = reactionDetailItems({
      arms: armorReactionAnalysis(
        reaction({ armorSubclass: "gauntlets", kind: "counter" }),
        25,
      ),
    });
    expect(reactionDetailInitialSlot(single)).toBe("arms");
  });

  test("arena: clique reage direto, escudo escolhe, Detalhes explica", () => {
    const arena = readFileSync("src/pages/BattleArena/index.tsx", "utf8");
    // Sem caixinha de análise travando a reação.
    expect(arena).not.toContain("data-reaction-analysis");
    expect(arena).not.toContain("setReactionAnalysisSlot");
    // Slot reage direto; vários escudos abrem a escolha.
    expect(arena).toContain("action.react()");
    expect(arena).toContain('data-reaction-panel="shield-choice"');
    expect(arena).toContain("shieldChoice.shields.length > 1");
    expect(arena).toContain("Pool {card.resistancePool ?? 0}");
    // Vários escudos: carrossel rolável, navegação minimalista.
    expect(arena).toContain('data-shield-choice-track="true"');
    expect(arena).toContain("shieldChoice.shields.length > 2");
    expect(arena).toContain('aria-label="Escudos anteriores"');
    expect(arena).toContain('aria-label="Próximos escudos"');
    const arenaCss = readFileSync(
      "src/pages/BattleArena/BattleArena.module.css",
      "utf8",
    );
    // Dois inteiros e metade do terceiro visíveis.
    expect(arenaCss).toContain("calc((100% - var(--space-3) * 2) / 2.5)");
    expect(arenaCss).toContain("overflow-x: auto");
    // Botão Detalhes ao lado do Não reagir.
    expect(arena).toContain('data-reaction-panel="details"');
    expect(arena).toContain("data-reaction-details-button");
    // Detalhes: ícones em cima, uma explicação por vez.
    expect(arena).toContain("data-reaction-detail-slot");
    expect(arena).toContain("data-reaction-available");
    expect(arena).toContain("data-reaction-detail-selected");
    expect(arena).toContain("data-reaction-detail-explanation");
    expect(arena).toContain("<SlotGlyph slot={detail.slot}");
    expect(arena).toContain("setReactionDetailSelected(detail.slot)");
    expect(arena).toContain("reactionDetailInitialSlot(reactionDetails)");
    expect(arena).not.toContain('"Ver mais"');
    expect(arena).not.toContain("reactionDetailExpanded");
    expect(arena).not.toContain("vsCrest");
    expect(arena).not.toContain(">VS<");
    // Topo da batalha (01/01): sem "provável", histórico à
    // esquerda da placa do inimigo, plaquinhas de turno como
    // antes (figura, nome e vel) e round no topo; quem desce
    // são as estrelas da história.
    expect(arena).not.toContain("Provável");
    expect(arena).not.toContain("enemyIntent");
    expect(arena).toContain("data-battle-history-icon");
    expect(arena).toContain("battleHistoryFloat");
    expect(arena).toContain("styles.turnQueueVel");
    expect(arena).not.toContain("data-turn-queue-figure");
    expect(arena).not.toContain("data-turn-queue-info");
    expect(arena).not.toContain("setTurnInfoKey");
    expect(arenaCss).toContain("var(--battle-story-stars-top)");
    expect(arenaCss).toContain("var(--battle-story-stars-top-compact)");
    expect(arenaCss).not.toContain("var(--battle-top-center-top)");
    expect(arenaCss).not.toContain("var(--battle-turn-figure)");
    const slots = readFileSync(
      "src/pages/BattleArena/EquipmentSlots.tsx",
      "utf8",
    );
    expect(slots).toContain("clique para reagir");
    expect(slots).not.toContain("analisar custo e resultado");
  });
});
