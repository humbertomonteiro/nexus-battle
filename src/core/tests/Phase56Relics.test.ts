import { Battle } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import { starterCards, cardByName } from "../../data/NexianCards";
import { Nexians } from "../../data/NexiansData";
import { emptyEconomy } from "../services/Economy";
import {
  RELIC_CATALOG,
  createOwnedRelic,
  normalizeRelics,
  relicBonusOf,
  relicEffectText,
  relicGrade,
  relicRollsOf,
  rollRelic,
  sacrificeTerms,
  type OwnedRelic,
  type RelicState,
} from "../services/Relics";
import { migrateSavedPlayer } from "../services/SaveMigration";

/**
 * Fase 5.6 (Humberto, 25/12) + atributos aleatórios (27/12
 * noite): Manopla da Sinergia e do Fluxo (só da rara para
 * frente; Vínculo fora), três Martelos, Orbe do Elemento e
 * Orbe da Força. Cada cópia rola o próprio valor inteiro na
 * faixa da raridade; lendária soma porcentagem, Legado
 * inteiro e porcentagem maiores. Grau I/II/III pela posição
 * na faixa. Fundir aceita qualquer relíquia da mesma
 * raridade; a principal mantém a família e rerola na nova
 * faixa (85/50/30%, Legado garantido com joia). Afixo não
 * vem com a relíquia — entra depois na aba do humano.
 * Drop só na história; DEV sem contaminar a coleção real.
 * 28/12: slots redondos no alquimista, melhorar grau com
 * Fragmento de Relíquia + moedas, Legado Grau II/III abre
 * anexo só para Legado da mesma categoria a 50% / 25%.
 */

const relic = (
  uid: string,
  defId: string,
  rarity: OwnedRelic["rarity"],
  rolls?: OwnedRelic["rolls"]
): OwnedRelic => ({ uid, defId, rarity, ...(rolls ? { rolls } : {}) });

function stateWith(owned: OwnedRelic[]): RelicState {
  return {
    owned,
    equipped: { gauntlet: null, hammer: null, orb: null },
    annexed: { gauntlet: [null, null], hammer: [null, null], orb: [null, null] },
    devOwned: [],
    consumedDevUids: [],
  };
}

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
    economy: { ...emptyEconomy(0), jewels: 10 },
    ...extra,
  });
}

/** Deterministic random for simulations. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe("catálogo e termos do sacrifício", () => {
  test("famílias de 27/12: 2 manoplas, 3 martelos, 2 orbes; Fluxo só rara+", () => {
    expect(RELIC_CATALOG).toHaveLength(7);
    expect(RELIC_CATALOG.filter((d) => d.type === "gauntlet")).toHaveLength(2);
    expect(RELIC_CATALOG.filter((d) => d.type === "hammer")).toHaveLength(3);
    expect(RELIC_CATALOG.filter((d) => d.type === "orb")).toHaveLength(2);
    const ids = RELIC_CATALOG.map((d) => d.id);
    expect(ids).not.toContain("gauntlet-bond");
    expect(ids).not.toContain("orb-speed");
    const fluxo = RELIC_CATALOG.find((d) => d.id === "gauntlet-mana")!;
    expect(fluxo.name).toBe("Manopla do Fluxo");
    expect(fluxo.minRarity).toBe("rare");
    expect(fluxo.bands.common).toBeUndefined();
    expect(() => createOwnedRelic("x", "gauntlet-mana", "common")).toThrow();
    const elemento = RELIC_CATALOG.find((d) => d.id === "orb-element")!;
    expect(elemento.name).toBe("Orbe do Elemento");
    const text = relicEffectText(
      relic("o", "orb-element", "legendary", { primary: 8, percent: 4 })
    );
    expect(text).toContain("+8 de atk elemental");
    expect(text).toContain("+4% de atk elemental");
  });

  test("chance escrita: 85%, 50%, Legado garantido com joia ou 30% sem", () => {
    expect(sacrificeTerms("common")).toEqual({
      next: "rare",
      chance: 85,
      jewelCost: 0,
    });
    expect(sacrificeTerms("rare")).toEqual({
      next: "legendary",
      chance: 50,
      jewelCost: 0,
    });
    expect(sacrificeTerms("legendary")).toEqual({
      next: "legacy",
      chance: 100,
      jewelCost: 3,
    });
    expect(sacrificeTerms("legendary", false)).toEqual({
      next: "legacy",
      chance: 30,
      jewelCost: 0,
    });
    expect(sacrificeTerms("legacy")).toBeNull();
  });
});

describe("atributos aleatórios e graus", () => {
  test("inteiro na faixa; porcentagem só lendária/Legado, maior no Legado", () => {
    const random = seeded(42);
    for (const def of RELIC_CATALOG) {
      for (const rarity of ["common", "rare", "legendary", "legacy"] as const) {
        const band = def.bands[rarity];
        if (!band) continue;
        for (let i = 0; i < 200; i++) {
          const rolls = rollRelic(def, rarity, random);
          expect(rolls.primary).toBeGreaterThanOrEqual(band[0]);
          expect(rolls.primary).toBeLessThanOrEqual(band[1]);
          expect(Number.isInteger(rolls.primary)).toBe(true);
          if (rarity === "common" || rarity === "rare") {
            expect(rolls.percent).toBeUndefined();
          } else {
            const percentBand = def.percentBands![rarity]!;
            expect(rolls.percent).toBeGreaterThanOrEqual(percentBand[0]);
            expect(rolls.percent).toBeLessThanOrEqual(percentBand[1]);
          }
        }
      }
      const order = ["common", "rare", "legendary", "legacy"] as const;
      for (let i = 1; i < order.length; i++) {
        const below = def.bands[order[i - 1]];
        const above = def.bands[order[i]];
        if (below && above) expect(above[0]).toBeGreaterThanOrEqual(below[0]);
      }
      expect(def.percentBands!.legacy![0]).toBeGreaterThan(
        def.percentBands!.legendary![0]
      );
    }
  });

  test("grau pela posição na faixa: I até 30%, II acima, III acima de 60%", () => {
    // Manopla da Sinergia rara: faixa 7–11.
    expect(relicGrade(relic("a", "gauntlet-synergy", "rare", { primary: 7 }))).toBe(1);
    expect(relicGrade(relic("a", "gauntlet-synergy", "rare", { primary: 8 }))).toBe(1);
    expect(relicGrade(relic("a", "gauntlet-synergy", "rare", { primary: 9 }))).toBe(2);
    expect(relicGrade(relic("a", "gauntlet-synergy", "rare", { primary: 10 }))).toBe(3);
    expect(relicGrade(relic("a", "gauntlet-synergy", "rare", { primary: 11 }))).toBe(3);
  });

  test("simulação: distribuição dos graus e custo esperado de fundir", () => {
    const random = seeded(7);
    const def = RELIC_CATALOG.find((d) => d.id === "hammer-weapon")!;
    const grades = [0, 0, 0];
    let sum = 0;
    const rolls = 20000;
    for (let i = 0; i < rolls; i++) {
      const copy: OwnedRelic = {
        uid: `sim-${i}`,
        defId: def.id,
        rarity: "legendary",
        rolls: rollRelic(def, "legendary", random),
      };
      grades[relicGrade(copy) - 1] += 1;
      sum += copy.rolls!.primary;
    }
    // Faixa 14–20 (7 valores): I = 14–15, II = 16–17, III = 18–20.
    expect(grades[0] / rolls).toBeGreaterThan(0.24);
    expect(grades[0] / rolls).toBeLessThan(0.33);
    expect(grades[2] / rolls).toBeGreaterThan(0.38);
    expect(grades[2] / rolls).toBeLessThan(0.48);
    expect(sum / rolls).toBeGreaterThan(16.7);
    expect(sum / rolls).toBeLessThan(17.3);
    const expectedSacrifices = (chance: number) => 3 / (chance / 100);
    expect(expectedSacrifices(85)).toBeCloseTo(3.53, 2);
    expect(expectedSacrifices(50)).toBe(6);
    expect(expectedSacrifices(30)).toBe(10);
  });

  test("potência da lendária cresce o efeito; save sem rolls lê o meio da faixa", () => {
    const legendary = relic("g", "gauntlet-synergy", "legendary", {
      primary: 15,
      percent: 10,
    });
    expect(relicBonusOf(legendary).synergyGainPercent).toBe(17);
    expect(relicEffectText(legendary)).toContain("+15% de sinergia");
    expect(relicEffectText(legendary)).toContain("+10% de potência");
    const oldSave = relic("old", "hammer-weapon", "rare");
    expect(relicRollsOf(oldSave).primary).toBe(11); // meio de 8–13
    expect(relicBonusOf(oldSave).weaponCardPercent).toBe(11);
  });
});

describe("equipar e bônus", () => {
  test("um de cada tipo; tipo errado recusa; bônus somam com teto", () => {
    const player = makePlayer({
      relics: stateWith([
        relic("g1", "gauntlet-mana", "legendary", { primary: 10, percent: 5 }),
        relic("h1", "hammer-weapon", "legacy", { primary: 30, percent: 18 }),
        relic("o1", "orb-element", "legacy", { primary: 14, percent: 10 }),
        relic("o2", "orb-strength", "legacy", { primary: 12, percent: 8 }),
      ]),
    });
    expect(player.equipRelic("orb", "g1")).toBe(false);
    expect(player.equipRelic("gauntlet", "g1")).toBe(true);
    expect(player.equipRelic("hammer", "h1")).toBe(true);
    expect(player.equipRelic("orb", "o1")).toBe(true);
    const bonuses = player.relicBonuses();
    expect(bonuses.manaBonus).toBe(1);
    expect(bonuses.synergyGainPercent).toBe(11); // 10 + 5% de potência
    expect(bonuses.weaponCardPercent).toBe(30); // teto, mesmo com potência
    expect(bonuses.elementalAtk).toBe(14);
    expect(bonuses.elementalAtkPercent).toBe(10);
    player.equipRelic("orb", "o2");
    expect(player.relicBonuses().elementalAtk).toBe(0);
    expect(player.relicBonuses().physicalAtk).toBe(12);
  });

  test("DEV libera cópias com rolls próprios sem contaminar a coleção real", () => {
    const player = makePlayer({ devAllCards: true });
    expect(player.effectiveRelics.length).toBeGreaterThan(50);
    expect(player.relics.owned).toHaveLength(0);
    expect(
      player.effectiveRelics.some(
        (r) => r.defId === "gauntlet-mana" && r.rarity === "common"
      )
    ).toBe(false);
    const devOrb = player.effectiveRelics.find(
      (r) => r.defId === "orb-element" && r.rarity === "legacy"
    )!;
    expect(devOrb.rolls?.primary).toBeGreaterThanOrEqual(10);
    const again = makePlayer({ devAllCards: true }).effectiveRelics.find(
      (r) => r.uid === devOrb.uid
    )!;
    expect(again.rolls).toEqual(devOrb.rolls);
    expect(player.equipRelic("orb", devOrb.uid)).toBe(true);
    expect(player.relicBonuses().elementalAtk).toBe(devOrb.rolls!.primary);
    player.setDevAllCards(false);
    expect(player.relicBonuses().elementalAtk).toBe(0);
    expect(player.relics.owned).toHaveLength(0);
  });
});

describe("sacrifício", () => {
  test("qualquer família da mesma raridade; principal mantém família e rerola", () => {
    const player = makePlayer({
      relics: stateWith([
        relic("main", "orb-element", "common", { primary: 3 }),
        relic("s1", "hammer-weapon", "common", { primary: 4 }),
        relic("s2", "gauntlet-synergy", "common", { primary: 5 }),
        relic("s3", "orb-strength", "common", { primary: 2 }),
      ]),
    });
    const sequence = [0.5, 0.5];
    const result = player.sacrificeRelic(
      "main",
      ["s1", "s2", "s3"],
      () => sequence.shift() ?? 0.5
    );
    expect(result).toMatchObject({ ok: true, success: true, chance: 85 });
    expect(player.relics.owned).toEqual([
      { uid: "main", defId: "orb-element", rarity: "rare", rolls: { primary: 4 } },
    ]);
  });

  test("rara -> lendária 50%: falha mantém principal com rolls e perde sacrificadas", () => {
    const player = makePlayer({
      relics: stateWith([
        relic("main", "orb-element", "rare", { primary: 5 }),
        relic("s1", "hammer-armor", "rare", { primary: 9 }),
        relic("s2", "gauntlet-synergy", "rare", { primary: 8 }),
        relic("s3", "orb-strength", "rare", { primary: 4 }),
      ]),
    });
    const fail = player.sacrificeRelic("main", ["s1", "s2", "s3"], () => 0.9);
    expect(fail).toMatchObject({ ok: true, success: false, chance: 50 });
    expect(player.relics.owned).toEqual([
      { uid: "main", defId: "orb-element", rarity: "rare", rolls: { primary: 5 } },
    ]);
  });

  test("lendária -> Legado garantido gastando joia, com porcentagem nova", () => {
    const player = makePlayer({
      relics: stateWith([
        relic("main", "hammer-weapon", "legendary", { primary: 20, percent: 10 }),
        relic("s1", "orb-element", "legendary", { primary: 6, percent: 3 }),
        relic("s2", "gauntlet-mana", "legendary", { primary: 8, percent: 5 }),
        relic("s3", "hammer-duration", "legendary", { primary: 9, percent: 6 }),
      ]),
    });
    const before = player.realEconomy.jewels;
    const sequence = [0.99, 0.99, 0.99];
    const result = player.sacrificeRelic(
      "main",
      ["s1", "s2", "s3"],
      () => sequence.shift() ?? 0.99
    );
    expect(result).toMatchObject({ ok: true, success: true });
    const main = player.relics.owned[0];
    expect(main.rarity).toBe("legacy");
    expect(main.rolls!.primary).toBe(30);
    expect(main.rolls!.percent).toBe(18);
    expect(player.realEconomy.jewels).toBeLessThan(before);
  });

  test("recusa raridade diferente, equipada e quantidade errada", () => {
    const player = makePlayer({
      relics: stateWith([
        relic("main", "gauntlet-synergy", "common"),
        relic("wrong-rarity", "gauntlet-mana", "rare"),
        relic("s1", "hammer-weapon", "common"),
        relic("s2", "orb-element", "common"),
      ]),
    });
    expect(
      player.sacrificeRelic("main", ["wrong-rarity", "s1", "s2"]).ok
    ).toBe(false);
    expect(player.sacrificeRelic("main", ["s1", "s2"]).ok).toBe(false);
    player.equipRelic("hammer", "s1");
    expect(
      player.sacrificeRelic("main", ["s1", "s2", "wrong-rarity"]).ok
    ).toBe(false);
    expect(player.relics.owned).toHaveLength(4);
  });

  test("sacrifício DEV não toca na coleção real nem nas joias reais", () => {
    const player = makePlayer({ devAllCards: true });
    const main = player.effectiveRelics.find(
      (r) => r.defId === "gauntlet-synergy" && r.rarity === "common"
    )!;
    const sacrifices = player.effectiveRelics
      .filter((r) => r.uid !== main.uid && r.rarity === "common")
      .slice(0, 3)
      .map((r) => r.uid);
    const result = player.sacrificeRelic(main.uid, sacrifices, () => 0);
    expect(result).toMatchObject({ ok: true, success: true });
    expect(player.relics.owned).toHaveLength(0);
    expect(player.realEconomy.jewels).toBe(10);
    const raised = player.effectiveRelics.find(
      (r) =>
        r.defId === "gauntlet-synergy" &&
        r.rarity === "rare" &&
        r.devOnly &&
        r.uid.startsWith("dev-result")
    )!;
    expect(raised.rolls!.primary).toBeGreaterThanOrEqual(7);
    for (const uid of sacrifices) {
      expect(player.effectiveRelics.some((r) => r.uid === uid)).toBe(false);
    }
  });
});

describe("melhorar grau e anexar Legado (28/12)", () => {
  test("grau sobe com fragmento + moedas, valores nunca descem", () => {
    const player = makePlayer({
      economy: {
        ...emptyEconomy(0),
        coins: 5000,
        materials: { "relic-fragment": 5 },
      },
      relics: stateWith([
        relic("g1", "gauntlet-synergy", "legacy", { primary: 18, percent: 11 }),
      ]),
    });
    const result = player.improveRelicGrade("g1");
    expect(result).toMatchObject({ ok: true, fragments: 5, coins: 1500 });
    const raised = player.relics.owned[0];
    // Faixa 18-26: primeiro valor do Grau II é 21; potência acompanha.
    expect(raised.rolls!.primary).toBe(21);
    expect(raised.rolls!.percent).toBeGreaterThan(11);
    expect(relicGrade(raised)).toBe(2);
    expect(player.realEconomy.coins).toBe(3500);
    expect(player.realEconomy.materials["relic-fragment"]).toBeUndefined();
    // Sem fragmento para o próximo grau, recusa sem gastar.
    expect(player.improveRelicGrade("g1").ok).toBe(false);
    expect(player.realEconomy.coins).toBe(3500);
  });

  test("anexo Legado mesma categoria (outra família pode), Grau II abre um e III abre dois", () => {
    const player = makePlayer({
      relics: stateWith([
        relic("main", "hammer-duration", "legacy", { primary: 14, percent: 11 }),
        relic("annex", "hammer-duration", "legacy", { primary: 12, percent: 11 }),
        relic("other-family", "hammer-weapon", "legacy", { primary: 30, percent: 18 }),
        relic("legendary", "hammer-duration", "legendary", { primary: 11, percent: 10 }),
        relic("other-category", "orb-element", "legacy", { primary: 14, percent: 10 }),
      ]),
    });
    player.equipRelic("hammer", "main");
    // Grau II: primeiro anexo abre a 50%, segundo continua fechado.
    expect(relicGrade(player.relics.owned[0])).toBe(2);
    expect(player.annexRelic("hammer", 1, "annex")).toBe(false);
    expect(player.annexRelic("hammer", 0, "other-category")).toBe(false);
    expect(player.annexRelic("hammer", 0, "legendary")).toBe(false);
    expect(player.annexRelic("hammer", 0, "annex")).toBe(true);
    const bonuses = player.relicBonuses();
    // Principal 14 + 11% de potência = 16; anexo 12 + 11% = 13, a 50% = 7.
    expect(bonuses.allCardPercent).toBe(23);
    expect(bonuses.cardDurationBonus).toBe(3); // 2 + metade de 2
    // Anexada não vira principal.
    expect(player.equipRelic("hammer", "annex")).toBe(false);
  });

  test("Grau I não abre anexo; trocar principal fecha os anexos", () => {
    const player = makePlayer({
      relics: stateWith([
        relic("grade1", "hammer-weapon", "legacy", { primary: 21, percent: 11 }),
        relic("grade3", "hammer-weapon", "legacy", { primary: 28, percent: 16 }),
        relic("annex", "hammer-weapon", "legacy", { primary: 24, percent: 12 }),
        relic("annex2", "hammer-weapon", "legacy", { primary: 22, percent: 11 }),
      ]),
    });
    player.equipRelic("hammer", "grade1");
    expect(player.annexRelic("hammer", 0, "annex")).toBe(false);
    player.equipRelic("hammer", "grade3");
    expect(player.annexRelic("hammer", 0, "annex")).toBe(true);
    expect(player.annexRelic("hammer", 1, "annex2")).toBe(true);
    player.equipRelic("hammer", "grade1");
    expect(player.relics.annexed.hammer).toEqual([null, null]);
  });

  test("normalize limpa anexo inválido e preserva o válido", () => {
    const state = normalizeRelics({
      owned: [
        relic("main", "orb-element", "legacy", { primary: 12, percent: 8 }),
        relic("ok", "orb-element", "legacy", { primary: 10, percent: 6 }),
        relic("wrong", "hammer-weapon", "legacy", { primary: 28, percent: 16 }),
      ],
      equipped: { gauntlet: null, hammer: null, orb: "main" },
      annexed: {
        gauntlet: [null, null],
        hammer: [null, null],
        orb: ["ok", "wrong"],
      },
      devOwned: [],
      consumedDevUids: [],
    });
    // Principal Grau II: só o primeiro slot existe.
    expect(state.annexed.orb).toEqual(["ok", null]);
  });
});

describe("migração do save", () => {
  test("save antigo sem relíquias começa vazio, sem perda", () => {
    const migrated = migrateSavedPlayer({
      name: "Humberto",
      nexianSquad: [Nexians[0]],
      cardsAcquired: starterCards,
      deckBattle: starterCards,
    } as unknown as Record<string, unknown>);
    expect(migrated.relics.owned).toEqual([]);
    expect(migrated.relics.equipped).toEqual({
      gauntlet: null,
      hammer: null,
      orb: null,
    });
  });

  test("famílias mortas e Fluxo comum migram para a família viva mais perto", () => {
    const state = normalizeRelics({
      owned: [
        relic("a", "gauntlet-bond", "rare"),
        relic("b", "orb-speed", "legacy"),
        relic("c", "orb-affinity", "common"),
        relic("d", "gauntlet-mana", "common"),
        relic("e", "orb-element", "legendary", { primary: 9, percent: 5 }),
      ],
      equipped: { gauntlet: null, hammer: null, orb: "b" },
      devOwned: [],
      consumedDevUids: [],
    });
    expect(state.owned.map((r) => r.defId)).toEqual([
      "gauntlet-synergy",
      "orb-strength",
      "orb-element",
      "gauntlet-synergy",
      "orb-element",
    ]);
    expect(state.owned[4].rolls).toEqual({ primary: 9, percent: 5 });
    expect(state.equipped.orb).toBe("b");
  });

  test("artefato preparado antigo converte para relíquia", () => {
    const state = normalizeRelics(undefined, [
      { id: "a1", family: "elementalAffinity", rarity: "rare" },
    ]);
    expect(state.owned).toEqual([
      { uid: "legacy-a1", defId: "orb-element", rarity: "rare" },
    ]);
  });

  test("DTO carrega relíquias com rolls (export/import sem perda)", () => {
    const player = makePlayer({
      relics: stateWith([
        relic("g1", "gauntlet-synergy", "rare", { primary: 11 }),
      ]),
    });
    player.equipRelic("gauntlet", "g1");
    expect(player.toDTO().relics?.owned).toEqual([
      {
        uid: "g1",
        defId: "gauntlet-synergy",
        rarity: "rare",
        rolls: { primary: 11 },
      },
    ]);
    expect(player.toProps().relics?.equipped.gauntlet).toBe("g1");
  });
});

describe("efeito em batalha", () => {
  function battleWithRelics(): Battle {
    const relics = stateWith([
      relic("g1", "gauntlet-mana", "legendary", { primary: 10, percent: 5 }),
      relic("h1", "hammer-weapon", "legacy", { primary: 24, percent: 11 }),
      relic("o1", "orb-element", "legacy", { primary: 14, percent: 10 }),
    ]);
    relics.equipped = { gauntlet: "g1", hammer: "h1", orb: "o1" };
    const p1 = makePlayer({ relics }).toProps();
    const p2 = makePlayer({ id: "2", name: "Oponente" }).toProps();
    return new Battle(p1, p2);
  }

  test("Manopla acelera mana, Orbe sobe atk elemental, bônus no estado", () => {
    const battle = battleWithRelics();
    const state = battle.getBattleState();
    expect(state.manaCaps.player1).toBe(2);
    expect(state.manaCaps.player2).toBe(1);
    expect(state.relicBonuses.player1.elementalAtk).toBe(14);
    // Mesmo nexian dos dois lados: a diferença é só o orbe
    // (14 fixos + 10% sobre a base com bônus do kit).
    const p1Atk = state.player1.activeNexian.getEffectiveStat("elementalAtk");
    const p2Atk = state.player2.activeNexian.getEffectiveStat("elementalAtk");
    expect(p1Atk - p2Atk).toBeGreaterThan(14);
    // Atk físico não muda com Orbe do Elemento.
    expect(state.player1.activeNexian.getEffectiveStat("physicalAtk")).toBe(
      state.player2.activeNexian.getEffectiveStat("physicalAtk")
    );
  });

  test("Martelo cresce o efeito da arma materializada", () => {
    const battle = battleWithRelics();
    const side = battle.getCurrentTurnPlayer();
    const state = battle.getBattleState();
    const weapon = cardByName("Espada Curta")!;
    const before = weapon.statsChanges[0].value;
    if (side === "player1") {
      const result = battle.executeCardAction("player1", weapon);
      expect(result.success).toBe(true);
      const effect = state.player1.activeNexian.activeEffects.find(
        (e) => e.cardName === weapon.name
      )!;
      expect(effect.statsChanges[0].value).toBeGreaterThan(before);
    }
  });

  test("sinergia ganha cresce com a Manopla", () => {
    const withRelics = battleWithRelics();
    const plain = new Battle(
      makePlayer().toProps(),
      makePlayer({ id: "2", name: "Oponente" }).toProps()
    );
    const weapon = cardByName("Espada Curta")!;
    const gainOf = (battle: Battle) => {
      if (battle.getCurrentTurnPlayer() !== "player1") return null;
      battle.executeCardAction("player1", weapon);
      return battle.getBattleState().battleSynergy.player1;
    };
    const boosted = gainOf(withRelics);
    const base = gainOf(plain);
    if (boosted !== null && base !== null) {
      expect(boosted).toBeGreaterThan(base);
    }
  });
});
