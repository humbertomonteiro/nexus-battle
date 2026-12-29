import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { Battle } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import { emptyEconomy, materialById } from "../services/Economy";
import {
  IGNIS_PERMANENT_EVOLUTION,
  IGNIS_STAGE_STATS,
  NEX_OVERLOAD,
  ignisOpponentStage,
  ignisStageStats,
} from "../services/NexianEvolution";
import {
  calcOpponentLevel,
  scaleNexianToLevel,
} from "../services/OpponentScaling";
import { migrateSavedPlayer } from "../services/SaveMigration";
import { armorReactionForCard } from "../services/ArmorReaction";
import { unlockedSkillSlots } from "../services/Skills";
import { emptyAttributeTraining } from "../services/AttributeTraining";
import { Nexians } from "../../data/NexiansData";
import { cardByName, starterCards } from "../../data/NexianCards";
import EvolutionPanel from "../../pages/Dashboard/components/DuoScreens/EvolutionPanel";
import EvolutionFx from "../../pages/Dashboard/components/DuoScreens/EvolutionFx";
import InventoryPanel from "../../pages/Dashboard/components/InventoryPanel";
import { parseBattleLogMessage } from "../../ui/logText";

/**
 * Fase 8 (Humberto, 28/12): evolução permanente só do Ignis --
 * stats/custos aprovados, garantida e irreversível, sem joia;
 * save antigo estágio 1 vira 2, novo/reset fica 1; sinergia 100
 * usa o próximo estágio e no 4 vira Sobrecarga Nex; oponente
 * Ignis por faixa de nível, Elite +1 com teto 4.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const ignisTemplate = Nexians.find((n) => n.name === "Ignis")!;
const stormTemplate = Nexians.find((n) => n.name === "Storm")!;

function ignisProps(stage = 1, level = 0): PlayerProps["nexianSquad"][number] {
  return new Nexian({
    ...ignisTemplate,
    stage,
    level,
    exp: 37,
    stats: { ...ignisStageStats(stage) },
    skillKit: ignisTemplate.skillKit
      ? { slots: ignisTemplate.skillKit.slots.map((s) => ({ ...s })) }
      : undefined,
  });
}

function makePlayer(extra: Partial<PlayerProps> = {}): Player {
  return new Player({
    id: "1",
    name: "Humberto",
    nexianSquad: [ignisProps(1, 15)],
    deckBattle: starterCards,
    mana: 0,
    bag: [],
    nexiansAcquired: [],
    cardsAcquired: starterCards,
    humanGender: "male",
    economy: {
      ...emptyEconomy(0),
      coins: 500,
      materials: { "drakony-scale": 10, "elemental-essence": 5 },
      seenMaterialIds: ["drakony-scale", "elemental-essence"],
    },
    ...extra,
  });
}

function battleProps(
  name: string,
  nexian: Nexian
): PlayerProps {
  return {
    id: name,
    name,
    mana: 0,
    nexianSquad: [nexian],
    nexiansAcquired: [],
    cardsAcquired: [],
    deckBattle: [],
    bag: [],
    battleWins: 0,
  };
}

async function render(node: React.ReactNode): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(<>{node}</>);
  });
  return host;
}

describe("Fase 8 — stats e custos aprovados", () => {
  test("tabela dos 4 estágios exata", () => {
    const table = [1, 2, 3, 4].map((stage) => {
      const s = IGNIS_STAGE_STATS[stage as 1 | 2 | 3 | 4];
      return [
        s.hpMax,
        s.physicalAtk,
        s.elementalAtk,
        s.def,
        s.vel,
        s.critical,
        s.resistance,
        s.accuracy,
      ];
    });
    expect(table).toEqual([
      [130, 24, 21, 15, 23, 6, 2, 100],
      [155, 29, 25, 18, 25, 8, 3, 100],
      [185, 34, 30, 21, 27, 10, 5, 101],
      [225, 40, 36, 25, 29, 13, 8, 102],
    ]);
    expect(ignisTemplate.stage).toBe(1);
    expect(ignisTemplate.stats).toEqual(ignisStageStats(1));
  });

  test("custos exatos, sem joia", () => {
    expect(IGNIS_PERMANENT_EVOLUTION).toEqual([
      {
        stage: 2,
        level: 15,
        coins: 500,
        materials: [
          { materialId: "drakony-scale", quantity: 10 },
          { materialId: "elemental-essence", quantity: 5 },
        ],
      },
      {
        stage: 3,
        level: 35,
        coins: 1500,
        materials: [
          { materialId: "drakony-essence", quantity: 5 },
          { materialId: "elemental-essence", quantity: 10 },
          { materialId: "crystal-fire", quantity: 3 },
        ],
      },
      {
        stage: 4,
        level: 60,
        coins: 4000,
        materials: [
          { materialId: "drakony-heart", quantity: 1 },
          { materialId: "elemental-essence", quantity: 20 },
          { materialId: "crystal-fire", quantity: 5 },
        ],
      },
    ]);
    expect(materialById("drakony-scale")?.name).toBe("Escama de Drakony");
    expect(materialById("drakony-essence")?.name).toBe("Essência de Drakony");
    expect(materialById("drakony-heart")?.name).toBe("Coração de Drakony");
  });

  test("slots de habilidade 2/3/4/4", () => {
    expect([1, 2, 3, 4].map(unlockedSkillSlots)).toEqual([2, 3, 4, 4]);
    expect(ignisProps(1).skills).toHaveLength(3); // físico + 2
    expect(ignisProps(2).skills).toHaveLength(4);
    expect(ignisProps(3).skills).toHaveLength(5);
    expect(ignisProps(4).skills).toHaveLength(5);
  });
});

describe("Fase 8 — evoluir pagando, preservando a build", () => {
  test("sucesso gasta exato e preserva nível/EXP/treino/pontos/kit/deck", () => {
    const player = makePlayer({
      humanStats: {
        hpMax: 2,
        physicalAtk: 1,
        elementalAtk: 0,
        def: 0,
        vel: 0,
        resistance: 0,
        critical: 0,
        accuracy: 1,
        unspent: 3,
      },
    });
    const training = emptyAttributeTraining();
    training.bonus.physicalAtk = 3;
    training.locked = ["physicalAtk"];
    player.activeNexian.setTraining(training);
    const kitBefore = player.activeNexian.skillKit;
    const deckBefore = [...player.activeDeck.cards];

    const result = player.evolveActiveNexian();
    expect(result).toMatchObject({ ok: true, stage: 2 });
    expect(player.activeNexian.permanentStage).toBe(2);
    expect(player.activeNexian.stats).toEqual(ignisStageStats(2));
    expect(player.activeNexian.level).toBe(15);
    expect(player.activeNexian.exp).toBe(37);
    expect(player.activeNexian.training.bonus.physicalAtk).toBe(3);
    expect(player.activeNexian.training.locked).toEqual(["physicalAtk"]);
    expect(player.humanStats).toMatchObject({ hpMax: 2, unspent: 3 });
    expect(player.activeNexian.skillKit).toEqual(kitBefore);
    expect(player.activeDeck.cards).toEqual(deckBefore);
    expect(player.realEconomy.coins).toBe(0);
    expect(player.realEconomy.materials).toEqual({});
    expect(player.realEconomy.seenMaterialIds).toEqual(
      expect.arrayContaining(["drakony-scale", "elemental-essence"])
    );
  });

  test("crescimento de nível registrado não é apagado pelo delta", () => {
    const nexian = ignisProps(2, 35);
    // 35 níveis de crescimento já gravados nos stats.
    const grown = {
      ...ignisStageStats(2),
      hp: 155 + 70,
      hpMax: 155 + 70,
      physicalAtk: 29 + 35,
      elementalAtk: 25 + 35,
      def: 18 + 35,
      vel: 25 + 35,
    };
    const player = makePlayer({
      nexianSquad: [
        new Nexian({ ...ignisTemplate, stage: 2, level: 35, stats: grown }),
      ],
      economy: {
        ...emptyEconomy(0),
        coins: 1500,
        materials: {
          "drakony-essence": 5,
          "elemental-essence": 10,
          "crystal-fire": 3,
        },
      },
    });
    void nexian;
    expect(player.evolveActiveNexian()).toMatchObject({ ok: true, stage: 3 });
    expect(player.activeNexian.stats.hpMax).toBe(185 + 70);
    expect(player.activeNexian.stats.physicalAtk).toBe(34 + 35);
    expect(player.activeNexian.stats.vel).toBe(27 + 35);
    expect(player.activeNexian.stats.accuracy).toBe(101);
  });

  test("sem nível/moeda/item não gasta nada", () => {
    const lowLevel = makePlayer({ nexianSquad: [ignisProps(1, 14)] });
    expect(lowLevel.evolveActiveNexian()).toMatchObject({ ok: false });
    expect(lowLevel.activeNexian.permanentStage).toBe(1);
    expect(lowLevel.realEconomy.coins).toBe(500);

    const poor = makePlayer({
      economy: {
        ...emptyEconomy(0),
        coins: 499,
        materials: { "drakony-scale": 10, "elemental-essence": 5 },
      },
    });
    expect(poor.evolveActiveNexian()).toMatchObject({ ok: false });
    expect(poor.realEconomy.materials["drakony-scale"]).toBe(10);

    const noItem = makePlayer({
      economy: {
        ...emptyEconomy(0),
        coins: 500,
        materials: { "drakony-scale": 9, "elemental-essence": 5 },
      },
    });
    const result = noItem.evolveActiveNexian();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain("Escama de Drakony");
    expect(noItem.realEconomy.coins).toBe(500);
  });

  test("estágio 4 é o máximo; outro nexian não evolui permanente", () => {
    const max = makePlayer({ nexianSquad: [ignisProps(4, 60)] });
    expect(max.evolveActiveNexian()).toMatchObject({ ok: false });
    const storm = makePlayer({
      nexianSquad: [new Nexian({ ...stormTemplate, level: 60 })],
    });
    expect(storm.evolveActiveNexian()).toMatchObject({ ok: false });
    expect(storm.activeNexian.permanentStage).toBe(1);
  });
});

describe("Fase 8 — DEV não contamina o save real", () => {
  test("evoluir com DEV vai para o overlay; desligar volta ao real", () => {
    const player = makePlayer({
      nexianSquad: [ignisProps(1, 60)],
      devAllCards: true,
      economy: { ...emptyEconomy(0), coins: 40, materials: {} },
    });
    expect(player.economy.materials["drakony-heart"]).toBeGreaterThanOrEqual(1);
    expect(player.evolveActiveNexian()).toMatchObject({ ok: true, stage: 2 });
    expect(player.evolveActiveNexian()).toMatchObject({ ok: true, stage: 3 });
    expect(player.evolveActiveNexian()).toMatchObject({ ok: true, stage: 4 });
    expect(player.activeNexian.permanentStage).toBe(4);
    expect(player.activeNexian.realStage).toBe(1);
    expect(player.activeNexian.devStage).toBe(4);
    expect(player.realEconomy.coins).toBe(40);
    expect(player.realEconomy.materials).toEqual({});

    const saved = player.toProps();
    expect(saved.economy?.coins).toBe(40);
    const restored = new Player(saved);
    expect(restored.activeNexian.permanentStage).toBe(4);
    restored.setDevAllCards(false);
    expect(restored.activeNexian.permanentStage).toBe(1);
    expect(restored.activeNexian.stats).toEqual(ignisStageStats(1));
  });
});

describe("Fase 8 — migração do save", () => {
  test("save antigo Ignis estágio 1 vira 2, stats preservados", () => {
    const migrated = migrateSavedPlayer({
      name: "Humberto",
      nexianSquad: [
        {
          name: "Ignis",
          stage: 1,
          level: 20,
          exp: 90,
          stats: { ...ignisStageStats(2), hp: 100 },
        },
      ],
      cardsAcquired: [],
      deckBattle: [],
      bag: [],
      battleWins: 3,
    });
    const nexian = migrated.nexianSquad[0] as {
      stage: number;
      level: number;
      stats: { hp: number; hpMax: number };
      evolutionVersion?: number;
    };
    expect(nexian.stage).toBe(2);
    expect(nexian.level).toBe(20);
    expect(nexian.stats.hp).toBe(100);
    expect(nexian.stats.hpMax).toBe(155);
    expect(nexian.evolutionVersion).toBeDefined();
  });

  test("save novo/reset estágio 1 fica 1 ao recarregar", () => {
    const migrated = migrateSavedPlayer({
      name: "Humberto",
      nexianSquad: [
        {
          name: "Ignis",
          stage: 1,
          level: 0,
          exp: 0,
          evolutionVersion: ignisTemplate.evolutionVersion,
          stats: { ...ignisStageStats(1) },
        },
      ],
      cardsAcquired: [],
      deckBattle: [],
      bag: [],
      battleWins: 0,
    });
    expect((migrated.nexianSquad[0] as { stage: number }).stage).toBe(1);
    expect(ignisTemplate.evolutionVersion).toBeDefined();
  });
});

describe("Fase 8 — sinergia 100 em batalha", () => {
  function makeBattle(stage: number) {
    const battle = new Battle(
      battleProps("Humberto", ignisProps(stage, 0)),
      battleProps("Storm", new Nexian(stormTemplate))
    );
    (battle as unknown as { battleSynergy: { player1: number } }).battleSynergy.player1 =
      100;
    return battle;
  }

  test("estágio 2 usa o 3 por 2 rounds, depois sinergia 30 + sobrecarga", () => {
    const battle = makeBattle(2);
    const result = battle.executeEvolution("player1");
    expect(result.messages.join(" ")).toContain("Estágio 3");
    let state = battle.getBattleState();
    expect(state.player1.activeNexian.stage).toBe(3);
    expect(state.player1.activeNexian.stats.hpMax).toBe(185);
    expect(state.player1.activeNexian.skills).toHaveLength(5);
    expect(state.evolutionActive.player1).toBe(true);
    expect(battle.canEvolve("player1")).toBe(false);

    battle.executePassAction(state.currentTurn);
    battle.executePassAction(battle.getBattleState().currentTurn);
    state = battle.getBattleState();
    expect(state.round).toBe(2);
    expect(state.player1.activeNexian.stage).toBe(3);

    battle.executePassAction(state.currentTurn);
    battle.executePassAction(battle.getBattleState().currentTurn);
    state = battle.getBattleState();
    expect(state.round).toBe(3);
    expect(state.player1.activeNexian.stage).toBe(2);
    expect(state.battleSynergy.player1).toBe(30);
    expect(
      state.player1.activeNexian.activeEffects.some(
        (e) => e.name === "Sobrecarga"
      )
    ).toBe(true);
  });

  test("estágio 4: Sobrecarga Nex exata, uma vez, aura e fim em 30", () => {
    const battle = makeBattle(4);
    const nexian = battle.getBattleState().player1.activeNexian;
    const hpBefore = nexian.stats.hp;
    const velBefore = nexian.getEffectiveStat("vel");
    const critBefore = nexian.getEffectiveStat("critical");
    const resistBefore = nexian.getEffectiveStat("resistance");

    const result = battle.executeEvolution("player1");
    expect(result.messages.join(" ")).toContain("Sobrecarga Nex");
    let state = battle.getBattleState();
    expect(state.overloadActive.player1).toBe(true);
    expect(state.evolutionActive.player1).toBe(true);
    expect(state.player1.activeNexian.stage).toBe(4);
    const effect = state.player1.activeNexian.activeEffects.find(
      (e) => e.name === NEX_OVERLOAD.name
    )!;
    expect(effect.duration).toBe(2);
    expect(effect.statsChanges).toEqual([
      { stat: "physicalAtk", value: 15, type: "percentage" },
      { stat: "elementalAtk", value: 15, type: "percentage" },
      { stat: "def", value: 10, type: "percentage" },
      { stat: "critical", value: 5, type: "fixed" },
      { stat: "resistance", value: 5, type: "fixed" },
    ]);
    expect(state.player1.activeNexian.stats.hp).toBe(hpBefore);
    expect(state.player1.activeNexian.getEffectiveStat("vel")).toBe(velBefore);
    // +5 pontos brutos; o teto suave amolece e a Sobrecarga fura
    // um pouco (28/12): efetivo sobe, mas menos que 5 no crítico.
    expect(state.player1.activeNexian.getRawStat("critical")).toBe(
      critBefore + 5
    );
    expect(state.player1.activeNexian.getEffectiveStat("critical")).toBeGreaterThan(
      critBefore
    );
    expect(state.player1.activeNexian.getEffectiveStat("critical")).toBeLessThan(
      critBefore + 5
    );
    expect(state.player1.activeNexian.getEffectiveStat("resistance")).toBe(
      resistBefore + 5
    );
    expect(battle.canEvolve("player1")).toBe(false);
    expect(battle.executeEvolution("player1").messages).toEqual([]);

    battle.executePassAction(state.currentTurn);
    battle.executePassAction(battle.getBattleState().currentTurn);
    state = battle.getBattleState();
    expect(state.round).toBe(2);
    expect(state.overloadActive.player1).toBe(true);

    battle.executePassAction(state.currentTurn);
    battle.executePassAction(battle.getBattleState().currentTurn);
    state = battle.getBattleState();
    expect(state.round).toBe(3);
    expect(state.overloadActive.player1).toBe(false);
    expect(state.battleSynergy.player1).toBe(30);
    expect(
      state.player1.activeNexian.activeEffects.some(
        (e) => e.name === NEX_OVERLOAD.name
      )
    ).toBe(false);
    expect(
      state.player1.activeNexian.activeEffects.some(
        (e) => e.name === "Sobrecarga"
      )
    ).toBe(true);
  });
});

describe("Fase 8 — oponente Ignis por nível", () => {
  test("faixas 15/35/60, Elite +1 teto 4, outros intactos", () => {
    expect([0, 14, 15, 34, 35, 59, 60, 99].map((l) => ignisOpponentStage(l))).toEqual([
      1, 1, 2, 2, 3, 3, 4, 4,
    ]);
    expect(ignisOpponentStage(14, true)).toBe(2);
    expect(ignisOpponentStage(59, true)).toBe(4);
    expect(ignisOpponentStage(60, true)).toBe(4);

    const scaled = scaleNexianToLevel(ignisTemplate, 35);
    expect(scaled.stage).toBe(3);
    expect(scaled.stats.hpMax).toBe(185 + 70);
    expect(scaled.stats.physicalAtk).toBe(34 + 35);
    const elite = scaleNexianToLevel(ignisTemplate, 14, { elite: true });
    expect(elite.stage).toBe(2);
    const storm = scaleNexianToLevel(stormTemplate, 60, { elite: true });
    expect(storm.stage).toBe(1);
  });
});

describe("Fase 8 — tela Evolução e inventário", () => {
  test("custo com você tem, falta e botão desabilitado", async () => {
    const player = makePlayer({
      economy: {
        ...emptyEconomy(0),
        coins: 120,
        materials: { "drakony-scale": 3, "elemental-essence": 5 },
      },
    });
    const host = await render(
      <EvolutionPanel player={player} createPlayer={() => undefined} />
    );
    expect(host.textContent).toContain("Estágio 1 → 2");
    expect(host.textContent).toContain("Escama de Drakony ×10 · você tem 3");
    expect(host.textContent).toContain("500 moedas · você tem 120");
    expect(host.textContent).toContain("130");
    expect(host.textContent).toContain("155");
    expect(host.textContent).toContain("Falta:");
    // Centro é preview: 4 estágios, futuros só silhueta.
    const stages = [...host.querySelectorAll("[data-stage-state]")];
    expect(stages.map((el) => el.getAttribute("data-stage-state"))).toEqual([
      "current",
      "silhouette",
      "silhouette",
      "silhouette",
    ]);
    // Stats numa caixa só, requisitos noutra caixa só.
    expect(host.querySelectorAll('[aria-label^="Stats do estágio"]')).toHaveLength(1);
    expect(host.querySelectorAll('[aria-label="Para evoluir"]')).toHaveLength(1);
    const button = [...host.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Evoluir"
    ) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  test("confirmar evolui e revela o estágio novo", async () => {
    const player = makePlayer();
    let saved: PlayerProps | null = null;
    const fxCalls: [number, number][] = [];
    const host = await render(
      <EvolutionPanel
        player={player}
        createPlayer={(props) => {
          saved = props;
        }}
        onEvolutionFx={(from, to) => fxCalls.push([from, to])}
      />
    );
    const open = [...host.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Evoluir"
    ) as HTMLButtonElement;
    expect(open.disabled).toBe(false);
    await act(async () => open.click());
    expect(host.textContent).toContain("irreversível");
    const confirm = [...host.querySelectorAll("button")]
      .filter((b) => b.textContent?.trim() === "Evoluir")
      .at(-1) as HTMLButtonElement;
    await act(async () => confirm.click());
    expect(player.activeNexian.permanentStage).toBe(2);
    expect(saved).not.toBeNull();
    // Animação acontece no nexian da esquerda (callback), não no centro.
    expect(fxCalls).toEqual([[1, 2]]);
    expect(host.textContent).toContain("evoluiu para o estágio 2");
  });

  test("estágio 4 mostra máximo e Sobrecarga Nex", async () => {
    const host = await render(
      <EvolutionPanel
        player={makePlayer({ nexianSquad: [ignisProps(4, 60)] })}
        createPlayer={() => undefined}
      />
    );
    expect(host.textContent).toContain("Estágio máximo");
    expect(host.textContent).toContain("Sobrecarga Nex");
    expect(host.textContent).toContain("+15% atk");
  });

  test("fx nasce no canto esquerdo, troca de arte e volta", async () => {
    const host = await render(
      <EvolutionFx
        name="Ignis"
        element="fire"
        fx={{
          fromStage: 1,
          toStage: 2,
          origin: { left: 40, top: 120, width: 220, height: 480 },
          key: 1,
        }}
        onDone={() => undefined}
      />
    );
    const overlay = host.querySelector('[data-evolution-fx="1-2"]');
    expect(overlay).toBeTruthy();
    const imgs = [...host.querySelectorAll("img")].map((img) =>
      img.getAttribute("src")
    );
    expect(imgs).toEqual([
      "/assets/nexians/ignis-stage-1.webp",
      "/assets/nexians/ignis-stage-2.webp",
    ]);
    expect(host.textContent).toContain("Estágio 2");
  });

  test("itens de Drakony aparecem no inventário Nexian", async () => {
    const player = makePlayer({
      economy: {
        ...emptyEconomy(0),
        materials: {
          "drakony-scale": 2,
          "drakony-essence": 1,
          "drakony-heart": 1,
        },
        seenMaterialIds: ["drakony-scale", "drakony-essence", "drakony-heart"],
      },
    });
    const host = await render(<InventoryPanel player={player} />);
    const category = [...host.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Nexian"
    ) as HTMLButtonElement;
    await act(async () => category.click());
    expect(host.textContent).toContain("Evolução do Ignis");
    expect(host.textContent).toContain("Escama de Drakony");
    expect(host.textContent).toContain("Essência de Drakony");
    expect(host.textContent).toContain("Coração de Drakony");
  });
});


describe("ajuste 28/12 — DEV nível de teste sem contaminar", () => {
  test("presets 15/60/80 valem p/ evoluir/oponente/EXP; desligar volta ao real", () => {
    const player = makePlayer({
      nexianSquad: [ignisProps(1, 3)],
      devAllCards: true,
      economy: { ...emptyEconomy(0), coins: 40, materials: {} },
    });
    const nexian = player.activeNexian;
    expect(nexian.level).toBe(3);
    expect(nexian.exp).toBe(37);

    // Gate da primeira evolução sem farmar.
    expect(player.setDevLevel(15)).toBe(true);
    expect(nexian.level).toBe(15);
    expect(nexian.exp).toBe(0);
    expect(nexian.realLevel).toBe(3);
    expect(nexian.realExp).toBe(37);
    // Stats seguem a curva do gainExp: +12 níveis sobre o real.
    expect(nexian.stats.hpMax).toBe(130 + 24);
    expect(nexian.stats.physicalAtk).toBe(24 + 12);
    expect(player.evolveActiveNexian()).toMatchObject({ ok: true, stage: 2 });
    expect(nexian.stats.hpMax).toBe(155 + 24);

    // Teto real do jogo e oponente acompanhando o nível DEV.
    expect(player.setDevLevel(80)).toBe(true);
    expect(nexian.level).toBe(80);
    expect(nexian.stats.hpMax).toBe(155 + 77 * 2);
    expect(calcOpponentLevel(nexian.level, 0)).toBe(80);
    expect(scaleNexianToLevel(ignisTemplate, nexian.level).stage).toBe(4);
    expect(player.evolveActiveNexian()).toMatchObject({ ok: true, stage: 3 });
    expect(player.evolveActiveNexian()).toMatchObject({ ok: true, stage: 4 });

    // Recompensa de EXP cai no real, preset DEV não se mexe.
    const gained = nexian.gainExp(1000);
    expect(gained.levelsGained).toBeGreaterThan(0);
    expect(nexian.realLevel).toBeGreaterThan(3);
    expect(nexian.level).toBe(80);
    expect(nexian.exp).toBe(0);

    // Save/restore mantém overlay; desligar volta nível/EXP/stats reais.
    const restored = new Player(player.toProps());
    expect(restored.activeNexian.level).toBe(80);
    expect(restored.activeNexian.permanentStage).toBe(4);
    restored.setDevAllCards(false);
    expect(restored.activeNexian.level).toBe(restored.activeNexian.realLevel);
    expect(restored.activeNexian.exp).toBe(restored.activeNexian.realExp);
    expect(restored.activeNexian.permanentStage).toBe(1);
    expect(restored.setDevLevel(60)).toBe(false);
  });

  test("controle na tela Evolução só com DEV, preset clica e reflete", async () => {
    const player = makePlayer({
      nexianSquad: [ignisProps(1, 3)],
      devAllCards: true,
      economy: { ...emptyEconomy(0), coins: 0, materials: {} },
    });
    let saved: PlayerProps | null = null;
    const host = await render(
      <EvolutionPanel
        player={player}
        createPlayer={(props) => {
          saved = props;
        }}
      />
    );
    expect(host.textContent).toContain("DEV nível 3");
    expect(host.textContent).toContain("real 3");
    const preset = [...host.querySelectorAll("button")].find(
      (b) => b.getAttribute("aria-label") === "DEV nível 80 máximo"
    ) as HTMLButtonElement;
    expect(preset).toBeTruthy();
    await act(async () => preset.click());
    expect(player.activeNexian.level).toBe(80);
    expect(saved).not.toBeNull();

    const off = await render(
      <EvolutionPanel
        player={makePlayer({ nexianSquad: [ignisProps(1, 3)] })}
        createPlayer={() => undefined}
      />
    );
    expect(off.textContent).not.toContain("DEV nível");
  });
});

describe("ajuste 28/12 — elmo só anula desvio das perneiras", () => {
  test("card, reação e histórico dizem isso, curto", () => {
    const helmet = cardByName("Elmo de Ferro")!;
    const reaction = armorReactionForCard(helmet)!;
    expect(reaction.label).toContain("anula desvio das perneiras");
    expect(reaction.help).toContain("não anula Instinto, Ilusão nem escudo");
    expect(helmet.description).toContain("anula desvio das perneiras");

    const pending = parseBattleLogMessage(
      "🪖 Ignis pode anular o desvio das perneiras com o elmo!"
    );
    expect(pending.title).toBe("Anular desvio das perneiras?");
    const done = parseBattleLogMessage(
      "🪖 Elmo de Ferro anulou o desvio das perneiras: o golpe acerta!"
    );
    expect(done.detail).toBe("anulou o desvio das perneiras");
  });
});
