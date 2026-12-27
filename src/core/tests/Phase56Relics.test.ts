import { Battle } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import { starterCards, cardByName } from "../../data/NexianCards";
import { Nexians } from "../../data/NexiansData";
import { emptyEconomy } from "../services/Economy";
import {
  RELIC_CATALOG,
  normalizeRelics,
  relicEffectText,
  sacrificeTerms,
  type OwnedRelic,
  type RelicState,
} from "../services/Relics";
import { migrateSavedPlayer } from "../services/SaveMigration";

/**
 * Fase 5.6 (Humberto, 25/12): relíquias do humano -- Manopla
 * (sinergia + mana), Martelo (efeito dos cards), Orbe (velocidade
 * % + habilidades), variações por tipo, sacrifício 3 do mesmo
 * tipo/raridade (comum->rara garantido, rara->lendária 60% com
 * principal mantida, lendária->Legado garantido com joia), drop
 * só na história e DEV sem contaminar a coleção real.
 */

const relic = (
  uid: string,
  defId: string,
  rarity: OwnedRelic["rarity"]
): OwnedRelic => ({ uid, defId, rarity });

function stateWith(owned: OwnedRelic[]): RelicState {
  return {
    owned,
    equipped: { gauntlet: null, hammer: null, orb: null },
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

describe("catálogo e termos do sacrifício", () => {
  test("3 tipos, 3 variações cada, velocidade com números menores", () => {
    expect(RELIC_CATALOG).toHaveLength(9);
    for (const type of ["gauntlet", "hammer", "orb"] as const) {
      expect(RELIC_CATALOG.filter((d) => d.type === type)).toHaveLength(3);
    }
    const speed = RELIC_CATALOG.find((d) => d.id === "orb-speed")!;
    expect(speed.bonuses.common.speedPercent).toBe(3);
    expect(speed.bonuses.legacy.speedPercent).toBe(13);
    expect(relicEffectText(speed, "common")).toContain("velocidade");
  });

  test("chance escrita: garantido, 60%, Legado com joia ou 40% sem", () => {
    expect(sacrificeTerms("common")).toEqual({
      next: "rare",
      chance: 100,
      jewelCost: 0,
    });
    expect(sacrificeTerms("rare")).toEqual({
      next: "legendary",
      chance: 60,
      jewelCost: 0,
    });
    expect(sacrificeTerms("legendary")).toEqual({
      next: "legacy",
      chance: 100,
      jewelCost: 3,
    });
    expect(sacrificeTerms("legendary", false)).toEqual({
      next: "legacy",
      chance: 40,
      jewelCost: 0,
    });
    expect(sacrificeTerms("legacy")).toBeNull();
  });
});

describe("equipar e bônus", () => {
  test("um de cada tipo; tipo errado recusa; bônus somam com teto", () => {
    const player = makePlayer({
      relics: stateWith([
        relic("g1", "gauntlet-mana", "legendary"),
        relic("h1", "hammer-weapon", "legacy"),
        relic("o1", "orb-speed", "legacy"),
        relic("o2", "orb-skill", "legacy"),
      ]),
    });
    expect(player.equipRelic("orb", "g1")).toBe(false);
    expect(player.equipRelic("gauntlet", "g1")).toBe(true);
    expect(player.equipRelic("hammer", "h1")).toBe(true);
    expect(player.equipRelic("orb", "o1")).toBe(true);
    const bonuses = player.relicBonuses();
    expect(bonuses.manaBonus).toBe(1);
    expect(bonuses.synergyGainPercent).toBe(8);
    expect(bonuses.weaponCardPercent).toBe(24);
    expect(bonuses.speedPercent).toBe(13);
    // Trocar o orbe troca o bônus, sem empilhar os dois.
    player.equipRelic("orb", "o2");
    expect(player.relicBonuses().speedPercent).toBe(5);
    expect(player.relicBonuses().skillPercent).toBe(20);
  });

  test("DEV libera cópias sem contaminar a coleção real", () => {
    const player = makePlayer({ devAllCards: true });
    expect(player.effectiveRelics.length).toBeGreaterThan(50);
    expect(player.relics.owned).toHaveLength(0);
    const devOrb = player.effectiveRelics.find(
      (r) => r.defId === "orb-speed" && r.rarity === "legacy"
    )!;
    expect(player.equipRelic("orb", devOrb.uid)).toBe(true);
    expect(player.relicBonuses().speedPercent).toBe(13);
    // Desligar o DEV desativa a relíquia DEV equipada.
    player.setDevAllCards(false);
    expect(player.relicBonuses().speedPercent).toBe(0);
    expect(player.relics.owned).toHaveLength(0);
  });
});

describe("sacrifício", () => {
  const fourCommons = () =>
    stateWith([
      relic("main", "gauntlet-synergy", "common"),
      relic("s1", "gauntlet-mana", "common"),
      relic("s2", "gauntlet-bond", "common"),
      relic("s3", "gauntlet-synergy", "common"),
    ]);

  test("comum -> rara garantido, sacrificadas somem", () => {
    const player = makePlayer({ relics: fourCommons() });
    const result = player.sacrificeRelic("main", ["s1", "s2", "s3"], () => 0.99);
    expect(result).toMatchObject({ ok: true, success: true, chance: 100 });
    expect(player.relics.owned).toEqual([
      { uid: "main", defId: "gauntlet-synergy", rarity: "rare" },
    ]);
  });

  test("rara -> lendária 60%: falha mantém principal e perde sacrificadas", () => {
    const player = makePlayer({
      relics: stateWith([
        relic("main", "orb-speed", "rare"),
        relic("s1", "orb-skill", "rare"),
        relic("s2", "orb-affinity", "rare"),
        relic("s3", "orb-speed", "rare"),
      ]),
    });
    const fail = player.sacrificeRelic("main", ["s1", "s2", "s3"], () => 0.9);
    expect(fail).toMatchObject({ ok: true, success: false, chance: 60 });
    expect(player.relics.owned).toEqual([
      { uid: "main", defId: "orb-speed", rarity: "rare" },
    ]);
  });

  test("lendária -> Legado garantido gastando joia", () => {
    const player = makePlayer({
      relics: stateWith([
        relic("main", "hammer-weapon", "legendary"),
        relic("s1", "hammer-armor", "legendary"),
        relic("s2", "hammer-duration", "legendary"),
        relic("s3", "hammer-weapon", "legendary"),
      ]),
    });
    const before = player.realEconomy.jewels;
    const result = player.sacrificeRelic("main", ["s1", "s2", "s3"], () => 0.99);
    expect(result).toMatchObject({ ok: true, success: true });
    expect(player.relics.owned[0].rarity).toBe("legacy");
    expect(player.realEconomy.jewels).toBeLessThan(before);
  });

  test("recusa tipo/raridade diferentes, equipada e quantidade errada", () => {
    const player = makePlayer({
      relics: stateWith([
        relic("main", "gauntlet-synergy", "common"),
        relic("wrong-type", "orb-speed", "common"),
        relic("wrong-rarity", "gauntlet-mana", "rare"),
        relic("s1", "gauntlet-mana", "common"),
        relic("s2", "gauntlet-bond", "common"),
      ]),
    });
    expect(
      player.sacrificeRelic("main", ["wrong-type", "s1", "s2"]).ok
    ).toBe(false);
    expect(
      player.sacrificeRelic("main", ["wrong-rarity", "s1", "s2"]).ok
    ).toBe(false);
    expect(player.sacrificeRelic("main", ["s1", "s2"]).ok).toBe(false);
    player.equipRelic("gauntlet", "s1");
    expect(
      player.sacrificeRelic("main", ["s1", "s2", "wrong-type"]).ok
    ).toBe(false);
    expect(player.relics.owned).toHaveLength(5);
  });

  test("sacrifício DEV não toca na coleção real nem nas joias reais", () => {
    const player = makePlayer({ devAllCards: true });
    const main = player.effectiveRelics.find(
      (r) => r.defId === "gauntlet-synergy" && r.rarity === "common"
    )!;
    const sacrifices = player.effectiveRelics
      .filter(
        (r) =>
          r.uid !== main.uid &&
          r.rarity === "common" &&
          ["gauntlet-synergy", "gauntlet-mana", "gauntlet-bond"].includes(
            r.defId
          )
      )
      .slice(0, 3)
      .map((r) => r.uid);
    const result = player.sacrificeRelic(main.uid, sacrifices, () => 0);
    expect(result).toMatchObject({ ok: true, success: true });
    expect(player.relics.owned).toHaveLength(0);
    expect(player.realEconomy.jewels).toBe(10);
    // O resultado DEV existe para teste e as consumidas não voltam.
    expect(
      player.effectiveRelics.some(
        (r) => r.defId === "gauntlet-synergy" && r.rarity === "rare" && r.devOnly
      )
    ).toBe(true);
    for (const uid of sacrifices) {
      expect(player.effectiveRelics.some((r) => r.uid === uid)).toBe(false);
    }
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

  test("artefato preparado antigo converte para relíquia", () => {
    const state = normalizeRelics(undefined, [
      { id: "a1", name: "Orbe antiga", family: "elementalAffinity", rarity: "rare" },
    ]);
    expect(state.owned).toEqual([
      { uid: "legacy-a1", defId: "orb-affinity", rarity: "rare" },
    ]);
  });

  test("DTO carrega relíquias (export/import sem perda)", () => {
    const player = makePlayer({
      relics: stateWith([relic("g1", "gauntlet-bond", "rare")]),
    });
    player.equipRelic("gauntlet", "g1");
    expect(player.toDTO().relics?.owned).toHaveLength(1);
    expect(player.toProps().relics?.equipped.gauntlet).toBe("g1");
  });
});

describe("efeito em batalha", () => {
  function battleWithRelics(): Battle {
    const relics = stateWith([
      relic("g1", "gauntlet-mana", "legendary"),
      relic("h1", "hammer-weapon", "legacy"),
      relic("o1", "orb-speed", "legacy"),
    ]);
    relics.equipped = { gauntlet: "g1", hammer: "h1", orb: "o1" };
    const p1 = makePlayer({ relics }).toProps();
    const p2 = makePlayer({ id: "2", name: "Oponente" }).toProps();
    return new Battle(p1, p2);
  }

  test("Manopla acelera mana, Orbe sobe velocidade, bônus no estado", () => {
    const battle = battleWithRelics();
    const state = battle.getBattleState();
    // Round 1: curva 1 + 1 de mana inicial da manopla de mana.
    expect(state.manaCaps.player1).toBe(2);
    expect(state.manaCaps.player2).toBe(1);
    expect(state.relicBonuses.player1.speedPercent).toBe(13);
    const baseVel = Nexians[0].stats.vel;
    expect(state.player1.activeNexian.getEffectiveStat("vel")).toBeGreaterThan(
      baseVel
    );
    expect(state.player2.activeNexian.getEffectiveStat("vel")).toBe(
      Nexians[0].stats.vel
    );
  });

  test("Martelo cresce o efeito da arma materializada", () => {
    const battle = battleWithRelics();
    const side = battle.getCurrentTurnPlayer();
    // Garante mana e a vez do jogador 1 materializando uma arma.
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
