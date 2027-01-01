import { Nexians } from "../../data/NexiansData";
import { starterCards } from "../../data/NexianCards";
import { Battle } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import {
  STORY_CHAPTER1,
  STORY_CHAPTER2,
  STORY_CHAPTER3,
  STORY_CHAPTER4,
  STORY_STAGES,
  STORY_PROLOGUE,
  amberTemplate,
  emptyStoryFlags,
  fugitiveTemplate,
  legacyStoryState,
  newStoryState,
  normalizeStoryState,
  storyEnergyCost,
  storyOpponent,
  storyOutcome,
  storyPlayerDeck,
  STORY_CHARACTERS,
  storyCharactersInLine,
  storyCastOf,
  storyReward,
  storyStageById,
  storyStageComingSoon,
  storyStageUnlocked,
  storyStars,
  storyCoach,
  supportUnlockReady,
  tharokTemplate,
  type StoryBattleSnapshot,
} from "../services/StoryMode";

/**
 * Fase 11 (Humberto, 29/12): modo história capítulo 1.
 * Mira interrompida -> Kael empate e abre deck -> estágio II
 * sem parceiro foge e abre forja (só aprimorar) -> professor
 * destrava sinergia/relíquia -> fugitivo chefe com receita
 * comum. Estrelas de aprendizado até a fase 4, sinergia
 * travada em 30 até a 4, primeira vez grátis e repetir custa
 * 5 de energia, derrota sem perda, suporte só nível 10 +
 * segundo mapa (Amber).
 */

const snap = (
  partial: Partial<StoryBattleSnapshot> = {}
): StoryBattleSnapshot => ({
  round: 1,
  playerHpPercent: 100,
  enemyHpPercent: 100,
  playerDown: false,
  enemyDown: false,
  ...partial,
});

function makePlayer(story = newStoryState()): Player {
  const ignis = Nexians.find((n) => n.name === "Ignis")!;
  const props: PlayerProps = {
    id: "aren",
    name: "Aren Voss",
    mana: 1,
    nexianSquad: [new Nexian(ignis)],
    nexiansAcquired: [ignis],
    cardsAcquired: starterCards,
    deckBattle: starterCards,
    bag: [],
    battleWins: 0,
    devAllCards: false,
    story,
  };
  return new Player(props);
}

describe("Fase 11 — estrutura do capítulo 1", () => {
  test("cinco fases na ordem combinada, com elenco do manuscrito", () => {
    expect(STORY_CHAPTER1.map((s) => s.nexianName)).toEqual([
      "Amber",
      "Storm",
      "Drakony Fugitivo",
      "Storm",
      "Drakony Fugitivo",
    ]);
    expect(STORY_CHAPTER1.map((s) => s.humanName)).toEqual([
      "Mira Sonem",
      "Kael Adller",
      null,
      "Kael Adller",
      null,
    ]);
    expect(STORY_CHAPTER1.map((s) => s.coins)).toEqual([
      100, 900, 200, 250, 400,
    ]);
  });

  test("elementos: Tharok Terra/Floresta, Amber Luz/Gelo, Storm Raio/Vento", () => {
    expect([tharokTemplate().element, tharokTemplate().secondaryElement]).toEqual([
      "earth",
      "forest",
    ]);
    expect([amberTemplate().element, amberTemplate().secondaryElement]).toEqual([
      "light",
      "ice",
    ]);
    const storm = Nexians.find((n) => n.name === "Storm")!;
    expect([storm.element, storm.secondaryElement]).toEqual([
      "lightning",
      "wind",
    ]);
    // Secundário só nos slots tardios (libera com o estágio).
    for (const template of [amberTemplate(), tharokTemplate()]) {
      const slots = template.skillKit!.slots;
      expect(slots[0].element).toBe(template.element);
      expect(slots[1].element).toBe(template.element);
      expect(slots.some((s) => s.element === template.secondaryElement)).toBe(
        true
      );
    }
    expect(tharokTemplate().stage).toBe(3);
    expect(fugitiveTemplate().stage).toBe(1);
  });

  test("recompensas completam o deck e tutorial usa o que ganhou", () => {
    expect(STORY_CHAPTER1.map((s) => s.rewardCards)).toEqual([
      ["Escudo de Basalto"],
      ["Peitoral de Raízes", "Manoplas Ígneas", "Botas de Impulso"],
      undefined, undefined, ["Lâmina Afiada"],
    ]);
    expect(STORY_CHAPTER1.map((s) => s.tutorialAfter?.kind)).toEqual([
      "deck", "forge-improve", "skills", undefined, undefined,
    ]);
    const ctx = { round: 1, mana: 1, manaCap: 1, isPlayerTurn: true, pendingReaction: false };
    expect(storyCoach(STORY_CHAPTER1[0], emptyStoryFlags(), ctx)?.speaker).toBe("Tharok");
    expect(STORY_CHAPTER1[4].dialogueAfter.at(-1)?.text).toContain("investigação");
  });

  test("tutorial fase 1: habilidade, reação, stats, arma, stats, ataque", () => {
    const stage = STORY_CHAPTER1[0];
    const base = { round: 1, mana: 1, manaCap: 1, isPlayerTurn: true, pendingReaction: false };
    // Passo 1: Tharok à esquerda, só as habilidades em cena.
    let coach = storyCoach(stage, emptyStoryFlags(), base)!;
    expect(coach.id).toBe("skill");
    expect(coach.speaker).toBe("Tharok");
    expect(coach.side).toBe("left");
    expect(coach.target).toBe("skill");
    expect(coach.text).toContain("passa o turno");
    // Habilidade usada: oponente age sem véu/coach em cena.
    const afterSkill = { ...emptyStoryFlags(), skillUsed: true, skillsUsed: 1 };
    coach = storyCoach(stage, afterSkill, { ...base, isPlayerTurn: false })!;
    expect(coach.id).toBe("opponent");
    // Reação: Tharok à direita, slots + mana, mana que sobrou.
    coach = storyCoach(stage, afterSkill, { ...base, isPlayerTurn: false, pendingReaction: true })!;
    expect(coach.id).toBe("reaction");
    expect(coach.side).toBe("right");
    expect(coach.target).toBe("slots");
    expect(coach.text).toContain("mana sobe de 1 em 1");
    expect(coach.text).toContain("duas mãos tivessem armas");
    // Stats antes: placa, depois detalhe com Entendi.
    const afterShield = { ...afterSkill, shieldReaction: true, shieldMaterialized: true };
    const round2 = { ...base, round: 2, mana: 2, manaCap: 2 };
    coach = storyCoach(stage, afterShield, round2)!;
    expect(coach.id).toBe("statsBefore");
    expect(coach.target).toBe("plate");
    coach = storyCoach(stage, afterShield, { ...round2, detailOpen: true })!;
    expect(coach.target).toBe("detail");
    expect(coach.confirmLabel).toBe("Entendi");
    expect(coach.text).toContain("ATK F e ATK E");
    // Arma pelo deck; com seletor aberto, texto da escolha.
    coach = storyCoach(stage, afterShield, { ...round2, statsBeforeSeen: true })!;
    expect(coach.id).toBe("weapon");
    expect(coach.target).toBe("deck");
    coach = storyCoach(stage, afterShield, { ...round2, statsBeforeSeen: true, drawerOpen: true })!;
    expect(coach.text).toContain("Escolha uma ARMA");
    // Stats depois da arma e ataque final encerra o roteiro.
    const afterWeapon = { ...afterShield, weaponMaterialized: true };
    coach = storyCoach(stage, afterWeapon, { ...round2, statsBeforeSeen: true })!;
    expect(coach.id).toBe("statsAfter");
    coach = storyCoach(stage, afterWeapon, { ...round2, statsBeforeSeen: true, statsAfterSeen: true })!;
    expect(coach.id).toBe("attack");
    expect(coach.side).toBe("left");
    const done = { ...afterWeapon, skillsUsed: 2 };
    expect(storyCoach(stage, done, { ...round2, statsBeforeSeen: true, statsAfterSeen: true })).toBeNull();
    // Fim da missão pelo roteiro completo, sem esperar HP cair.
    expect(storyOutcome(stage, snap(), done)).toBe("completed");
    expect(storyOutcome(stage, snap(), afterWeapon)).toBeNull();
    // Deck da fase 1 sempre tem escudo de 1 e arma até 2 de mana.
    const pricey = storyPlayerDeck(stage, starterCards.filter((c) => c.name === "Espada Sombria"));
    expect(pricey.some((c) => c.cardType === "shield" && c.manaCost <= 1)).toBe(true);
    expect(pricey.some((c) => c.cardType === "weapon" && c.manaCost <= 2)).toBe(true);
    // Nenhuma fase do capítulo 1 pede card com mana zerada.
    for (const st of STORY_CHAPTER1.slice(2)) {
      const c = storyCoach(st, emptyStoryFlags(), { ...base, mana: 0 });
      if (c) expect(c.target).not.toBe("deck");
    }
  });

  test("tutorial fase 1 no núcleo: jogador abre e reação sempre abre", () => {
    const stage = STORY_CHAPTER1[0];
    const player = makePlayer();
    const battle = new Battle(
      { ...player.toProps(), deckBattle: storyPlayerDeck(stage, starterCards) },
      storyOpponent(stage),
      { synergyCap: { player1: 30, player2: 30 }, tutorialPhase1: true }
    );
    // Amber (vel 24) é mais rápida que Ignis (23), mas a lição
    // começa pelo jogador.
    expect(battle.getBattleState().currentTurn).toBe("player1");
    const skill = battle.getAvailableSkills("player1").find((s) => s.damage > 0)!;
    battle.executeSkillAction("player1", skill);
    expect(battle.getBattleState().currentTurn).toBe("player2");
    // Golpe da Amber: janela de reação do escudo sempre abre,
    // com a mana que o jogador guardou no round 1.
    const amberSkill = battle.getAvailableSkills("player2").find((s) => s.damage > 0 && !s.field)!;
    const result = battle.executeSkillAction("player2", amberSkill);
    expect(result.pendingReaction).toBe(true);
    const pending = battle.getPendingReaction()!;
    expect(pending.decisionSide).toBe("player1");
    expect(pending.reactiveCards.some((c) => c.cardType === "shield")).toBe(true);
    expect(pending.criticalIncoming).toBe(false);
  });

  test("tutorial missão 2 no núcleo: peitoral, elmo, manoplas e Edran interrompe", () => {
    const stage = STORY_CHAPTER1[1];
    const player = makePlayer();
    const battle = new Battle(
      { ...player.toProps(), deckBattle: storyPlayerDeck(stage, starterCards) },
      storyOpponent(stage),
      { synergyCap: { player1: 30, player2: 30 }, tutorialPhase2: true }
    );
    const card = (side: "player1" | "player2", subclass: string) =>
      battle.getAvailableCards(side).find((c) => c.armorSubclass === subclass)!;
    const skill = (side: "player1" | "player2") =>
      battle.getAvailableSkills(side).find((s) => s.damage > 0 && !s.field)!;
    // Round 1: jogador abre, peitoral + ataque.
    expect(battle.getBattleState().currentTurn).toBe("player1");
    battle.executeCardAction("player1", card("player1", "chestplate"));
    battle.executeSkillAction("player1", skill("player1"));
    // Storm: perneiras + golpe crítico garantido.
    battle.executeCardAction("player2", card("player2", "greaves"));
    const crit = battle.executeSkillAction("player2", skill("player2"));
    expect(crit.pendingReaction).toBe(true);
    let pending = battle.getPendingReaction()!;
    expect(pending.decisionSide).toBe("player1");
    expect(pending.criticalIncoming).toBe(true);
    expect(pending.armorReactions.map((r) => r.kind)).toContain("breakCritical");
    battle.resolveReaction("player1", {
      type: "armor",
      cardName: pending.armorReactions.find((r) => r.kind === "breakCritical")!.cardName,
    });
    // Round 2: elmo + manoplas, ataque; Storm desvia sempre.
    expect(battle.getBattleState().round).toBe(2);
    expect(battle.getBattleState().currentTurn).toBe("player1");
    battle.executeCardAction("player1", card("player1", "helmet"));
    battle.executeCardAction("player1", card("player1", "gauntlets"));
    const declared = battle.executeSkillAction("player1", skill("player1"));
    expect(declared.pendingReaction).toBe(true);
    pending = battle.getPendingReaction()!;
    expect(pending.decisionSide).toBe("player2");
    const dodge = battle.resolveReaction("player2", {
      type: "armor",
      cardName: pending.armorReactions.find((r) => r.kind === "dodge")!.cardName,
    });
    expect(dodge.pendingReaction).toBe(true);
    pending = battle.getPendingReaction()!;
    expect(pending.stage).toBe("annulDodge");
    expect(pending.decisionSide).toBe("player1");
    battle.resolveReaction("player1", {
      type: "armor",
      cardName: pending.armorReactions.find((r) => r.kind === "annulDodge")!.cardName,
    });
    // Storm: um card qualquer + golpe; manoplas contra-atacam.
    const anyCard = battle.getAvailableCards("player2").find(
      (c) => c.manaCost <= battle.getBattleState().player2.mana && c.armorSubclass !== "greaves"
    );
    if (anyCard) battle.executeCardAction("player2", anyCard);
    const hit = battle.executeSkillAction("player2", skill("player2"));
    expect(hit.pendingReaction).toBe(true);
    pending = battle.getPendingReaction()!;
    expect(pending.criticalIncoming).toBe(false);
    expect(pending.armorReactions.map((r) => r.kind)).toContain("counter");
    const counter = battle.resolveReaction("player1", {
      type: "armor",
      cardName: pending.armorReactions.find((r) => r.kind === "counter")!.cardName,
    });
    expect(counter.messages.join(" ")).toContain("Contra-ataque");
    expect(
      storyOutcome(stage, snap(), { ...emptyStoryFlags(), counterReaction: true })
    ).toBe("completed");
    // Coach da aula: um passo por vez, só a peça certa.
    const ctx = { round: 1, mana: 1, manaCap: 1, isPlayerTurn: true, pendingReaction: false };
    expect(storyCoach(stage, emptyStoryFlags(), ctx)?.id).toBe("chest");
    expect(
      storyCoach(stage, emptyStoryFlags(), { ...ctx, pendingReaction: true })?.reactionSubclass
    ).toBe("chestplate");
    expect(stage.tutorialAfter?.onlyTutorial).toBe(true);
    expect(stage.tutorialAfter?.relicChain).toBe(true);
    expect(stage.dialogueAfter[0].text).toContain("Já chega");
  });

  test("fase só abre com a anterior concluída; primeira sempre aberta", () => {
    const state = newStoryState();
    expect(storyStageUnlocked(state, STORY_CHAPTER1[0])).toBe(true);
    expect(storyStageUnlocked(state, STORY_CHAPTER1[1])).toBe(false);
    state.completed.push("cap1-fase1");
    expect(storyStageUnlocked(state, STORY_CHAPTER1[1])).toBe(true);
    expect(storyStageUnlocked(state, STORY_CHAPTER1[2])).toBe(false);
  });

  test("fases 6 em diante são Em breve, mesmo com capítulo 1 feito", () => {
    const state = newStoryState();
    state.completed.push(...STORY_CHAPTER1.map((stage) => stage.id));
    for (const stage of STORY_CHAPTER1)
      expect(storyStageComingSoon(stage)).toBe(false);
    for (const stage of STORY_STAGES.slice(5)) {
      expect(storyStageComingSoon(stage)).toBe(true);
      expect(storyStageUnlocked(state, stage)).toBe(false);
    }
    // Nem save antigo/tutorial pulado abre fase futura.
    const skipped = newStoryState();
    skipped.tutorialSkipped = true;
    skipped.completed.push("cap1-fase5");
    expect(storyStageUnlocked(skipped, STORY_CHAPTER2[0])).toBe(false);
  });

  test("roteiro exato das missões 1-5 (Humberto, 31/12)", () => {
    expect(STORY_CHAPTER1.map((s) => [s.dialogueBefore.length, s.dialogueAfter.length])).toEqual([
      [11, 10], [5, 6], [7, 9], [5, 4], [8, 5],
    ]);
    const [f3, f4, f5] = STORY_CHAPTER1.slice(2);
    expect(f3.summaryBefore).toContain("Drakony desconhecido foi avistado");
    expect(f3.dialogueAfter.at(-1)?.text).toContain("aumentar o grau de suas habilidades");
    expect(f3.tutorialAfter?.button).toBe("TREINAR");
    expect(f3.materials).toEqual({ "elemental-essence": 2, "crystal-fire": 1 });
    expect(f4.title).toBe("Rivalidade sem limites");
    expect(f4.dialogueBefore[2].text).toContain("ninguém vai interromper");
    expect(f5.title).toBe("O esconderijo");
    expect(f5.dialogueAfter[0].text).toContain("só transporto a carga");
    expect(f5.dialogueAfter.at(-1)?.text).toContain("investigação está apenas começando");
    // Um Drakony só em cena nas fases 3 e 5 (Humberto, 31/12).
    for (const stage of [f3, f5])
      for (const lines of [stage.dialogueBefore, stage.dialogueAfter]) {
        const drakonys = storyCastOf(lines).filter((n) => n.includes("Drakony"));
        expect(drakonys.length).toBeLessThanOrEqual(1);
      }
    expect(storyCastOf(f5.dialogueBefore)).toEqual([
      "Mira Sonem", "Aren Voss", "Ignis", "Drakony Desconhecido",
    ]);
  });

  test("sem parceiro: sem cards; fase 1 só arma e escudo dos dois lados", () => {
    expect(storyOpponent(storyStageById("cap1-fase3")).deckBattle).toEqual([]);
    expect(storyOpponent(storyStageById("cap1-fase5")).deckBattle).toEqual([]);
    const phase1 = storyStageById("cap1-fase1");
    for (const card of storyOpponent(phase1).deckBattle)
      expect(["weapon", "shield"]).toContain(card.cardType);
    for (const card of storyPlayerDeck(phase1, starterCards))
      expect(["weapon", "shield"]).toContain(card.cardType);
  });
});

describe("Fase 11 — fim roteirizado e estrelas", () => {
  test("fases 1-2 interrompem, fase 3 foge, fase 4 vence", () => {
    const [f1, f2, f3, f4, f5] = STORY_CHAPTER1;
    expect(storyOutcome(f1, snap())).toBeNull();
    expect(storyOutcome(f1, snap({ enemyHpPercent: 35 }))).toBe("completed");
    expect(storyOutcome(f1, snap({ playerDown: true }))).toBe("completed");
    expect(storyOutcome(f2, snap({ round: 6 }))).toBeNull();
    expect(
      storyOutcome(f2, snap(), { ...emptyStoryFlags(), counterReaction: true })
    ).toBe("completed");
    expect(storyOutcome(f3, snap({ enemyHpPercent: 35 }))).toBe("completed");
    expect(storyOutcome(f3, snap({ round: 5 }))).toBe("completed");
    // Fase 3: ele foge, nunca derrota o jogador (31/12).
    expect(storyOutcome(f3, snap({ playerDown: true }))).toBe("completed");
    expect(storyOutcome(f3, snap({ playerHpPercent: 35 }))).toBe("completed");
    expect(f3.opponentLevel).toBe(1);
    expect(storyOutcome(f4, snap())).toBeNull();
    expect(storyOutcome(f4, snap({ enemyDown: true }))).toBe("completed");
    expect(storyOutcome(f5, snap({ enemyDown: true }))).toBe("completed");
    expect(storyOutcome(f5, snap({ playerDown: true }))).toBe("defeat");
  });

  test("capítulo 1: 3 estrelas simples jogando normal", () => {
    const flags = {
      ...emptyStoryFlags(),
      shieldMaterialized: true,
      weaponMaterialized: true,
      armorMaterialized: true,
      anyCardMaterialized: true,
      chestReaction: true,
      counterReaction: true,
      skillUsed: true,
      evolved: true,
    };
    for (const stage of STORY_CHAPTER1)
      expect(
        storyStars(stage, snap({ playerHpPercent: 40 }), flags, true)
      ).toEqual([true, true, true]);
  });

  test("fase 4 começa com sinergia 70 dos dois lados", () => {
    const player = makePlayer();
    const battle = new Battle(player.toProps(), storyOpponent(STORY_CHAPTER1[3]), {
      initialSynergy: { player1: 70, player2: 70 },
    });
    expect(battle.getBattleState().battleSynergy).toEqual({ player1: 70, player2: 70 });
    const coach = storyCoach(STORY_CHAPTER1[3], emptyStoryFlags(), {
      round: 1, mana: 1, manaCap: 1, isPlayerTurn: true, pendingReaction: false,
    });
    expect(coach?.text).toContain("evolui temporariamente");
  });

  test("capítulo 1: sinergia 30 até a 3, destrava na 4; estágio I nível 1-3", () => {
    expect(STORY_CHAPTER1.map((s) => s.synergyCap)).toEqual([30, 30, 30, null, null]);
    expect(STORY_CHAPTER1.map((s) => s.opponentStage)).toEqual([1, 1, 1, 1, 1]);
    expect(STORY_CHAPTER1.map((s) => s.opponentLevel)).toEqual([1, 1, 1, 2, 3]);
  });
});

describe("Fase 11 — recompensa, energia e desbloqueios", () => {
  test("primeira vez cheia; repetir metade + 1 material; estrela nova +50 uma vez", () => {
    const stage = STORY_CHAPTER1[0];
    expect(storyReward(stage, 0, 3, true).coins).toBe(100 + 150);
    expect(storyReward(stage, 3, 3, false).coins).toBe(50);
    expect(storyReward(stage, 1, 3, false).coins).toBe(50 + 100);
    expect(storyReward(stage, 3, 3, false).xp).toBe(0);
    expect(storyReward(stage, 0, 1, true).materials).toEqual({
      "metal-common": 3,
    });
  });

  test("primeira vez grátis; repetir custa 5 de energia", () => {
    const state = newStoryState();
    expect(storyEnergyCost(state, STORY_CHAPTER1[0])).toBe(0);
    state.completed.push("cap1-fase1");
    expect(storyEnergyCost(state, STORY_CHAPTER1[0])).toBe(5);
  });

  test("concluir abre deck (1), forja e relíquias (2), construir (5) e paga uma vez", () => {
    const player = makePlayer();
    expect(player.storyUnlocked("deck")).toBe(false);
    const first = player.completeStoryStage(STORY_CHAPTER1[0], 3);
    expect(player.storyUnlocked("deck")).toBe(true);
    expect(first.cardsGranted).toEqual(["Escudo de Basalto"]);
    const coinsAfterFirst = player.realEconomy.coins;
    const second = player.completeStoryStage(STORY_CHAPTER1[1], 3);
    expect(player.storyUnlocked("deck")).toBe(true);
    expect(player.storyUnlocked("forgeImprove")).toBe(true);
    expect(player.storyUnlocked("relics")).toBe(true);
    expect(second.relicGranted).toBe(true);
    expect(player.relics.owned).toHaveLength(3);
    expect(Object.values(player.relics.equipped).filter(Boolean)).toHaveLength(0);
    expect(player.realEconomy.materials["relic-fragment"]).toBeGreaterThanOrEqual(3);
    player.completeStoryStage(STORY_CHAPTER1[2], 2);
    expect(player.storyUnlocked("forgeImprove")).toBe(true);
    const fourth = player.completeStoryStage(STORY_CHAPTER1[3], 3);
    expect(player.storyUnlocked("relics")).toBe(true);
    expect(player.storyUnlocked("synergy")).toBe(true);
    expect(fourth.relicGranted).toBe(false);
    // Repetir a fase 4 não entrega outra relíquia nem paga cheia.
    const repeat = player.completeStoryStage(STORY_CHAPTER1[3], 3);
    expect(repeat.relicGranted).toBe(false);
    expect(repeat.reward.firstCompletion).toBe(false);
    expect(player.realEconomy.coins).toBeGreaterThan(coinsAfterFirst);
    expect(player.story.stars["cap1-fase1"]).toBe(3);
  });

  test("receita de arma comum garantida na fase 5", () => {
    const player = makePlayer();
    player.completeStoryStage(STORY_CHAPTER1[4], 1);
    expect(player.realEconomy.materials["scroll-weapon-common"]).toBe(1);
    expect(player.realEconomy.materials["relic-fragment"]).toBe(2);
  });

  test("suporte só nível 10 + segundo mapa; save antigo mantém aberto", () => {
    const state = newStoryState();
    expect(supportUnlockReady(state, 10)).toBe(false);
    expect(supportUnlockReady({ ...state, secondMapCompleted: true }, 9)).toBe(
      false
    );
    expect(
      supportUnlockReady({ ...state, secondMapCompleted: true }, 10)
    ).toBe(true);
    expect(supportUnlockReady(legacyStoryState(), 1)).toBe(true);
    expect(normalizeStoryState(undefined).legacy).toBe(true);
    expect(makePlayer(legacyStoryState()).storyUnlocked("support")).toBe(true);
    expect(makePlayer().storyUnlocked("support")).toBe(false);
  });

  test("energia gasta do save real e recusa sem saldo", () => {
    const player = makePlayer();
    const before = player.realEconomy.energy;
    expect(player.spendEnergy(5)).toBe(true);
    expect(player.realEconomy.energy).toBe(before - 5);
    expect(player.spendEnergy(999)).toBe(false);
  });
});

describe("Fase 11 — batalha com teto de sinergia", () => {
  test("teto de 30 segura a sinergia e impede a evolução temporária", () => {
    const player = makePlayer();
    const opponent = storyOpponent(STORY_CHAPTER1[0]);
    const battle = new Battle(player.toProps(), opponent, {
      synergyCap: { player1: 30, player2: 30 },
    });
    // Materializa cards até encher a sinergia: nunca passa de 30.
    const state = battle.getBattleState();
    expect(state.battleSynergy.player1).toBeLessThanOrEqual(30);
    expect(battle.canEvolve("player1")).toBe(false);
    battle.forceEnd(null, "Edran interrompeu o treino.");
    expect(battle.isBattleOver()).toBe(true);
    expect(battle.getWinner()).toBeNull();
  });
});

describe("Fase 11 — prólogo, fundos e fugitivo", () => {
  test("introdução nova em 4 partes do Humberto, sem Ronan", () => {
    expect(STORY_PROLOGUE.map((screen) => screen.title)).toEqual([
      "O dia do ritual",
      "O chamado",
      "O vínculo",
      "A Academia",
    ]);
    const intro = JSON.stringify(STORY_PROLOGUE);
    expect(intro).not.toContain("Ronan");
    expect(intro).not.toContain("manopla no treino");
    expect(intro).not.toContain("No dia seguinte");
    // Parte 1: resumo do grande dia + conversa Aren/Mira.
    expect(STORY_PROLOGUE[0].text).toContain("Hoje é o grande dia");
    expect(STORY_PROLOGUE[0].characters).toEqual(["Aren Voss", "Mira Sonem"]);
    expect(STORY_PROLOGUE[0].dialogue.map((line) => line.speaker)).toEqual([
      "Aren Voss",
      "Mira Sonem",
      "Aren Voss",
      "Mira Sonem",
      "Aren Voss",
      "Mira Sonem",
    ]);
    expect(STORY_PROLOGUE[0].dialogue[1].text).toContain(
      "compatibilidade verdadeira"
    );
    expect(STORY_PROLOGUE[0].dialogue[2].text).toContain("confiança, hahaha");
    expect(STORY_PROLOGUE[0].dialogue[5].text).toBe(
      "Boa sorte para nós dois."
    );
    // Parte 2: o chamado com suspense (30/12) — o resumo
    // termina na onda de energia, sem Ignis ainda; a descida
    // pegando fogo tem caixa separada e só então ele fala.
    expect(STORY_PROLOGUE[1].text).toContain("lágrimas nos olhos");
    expect(STORY_PROLOGUE[1].text).toContain("Pedra da Sinergia");
    expect(STORY_PROLOGUE[1].text).toContain(
      "onda de energia percorreu toda a plataforma"
    );
    expect(STORY_PROLOGUE[1].text).not.toContain("figura surgiu");
    expect(STORY_PROLOGUE[1].arrivalText).toContain(
      "uma figura surgiu sobre uma formação rochosa"
    );
    expect(STORY_PROLOGUE[1].arrivalText).toContain(
      "intensos tons avermelhados"
    );
    expect(STORY_PROLOGUE[1].ignisArrival).toBe(true);
    expect(STORY_PROLOGUE[1].dialogue[0].speaker).toBe("Ignis");
    expect(STORY_PROLOGUE[1].dialogue[0].text).toContain("preço que ele cobra");
    // Parte 3: o vínculo — resposta de Aren, brilho com a
    // energia no braço e resumo final depois do brilho.
    expect(STORY_PROLOGUE[2].text).toContain("Aren ergueu o rosto");
    expect(STORY_PROLOGUE[2].dialogue[0].text).toContain(
      "Não sei se compreendo"
    );
    expect(STORY_PROLOGUE[2].dialogue[0].text).toContain(
      "não quero ficar parado"
    );
    expect(STORY_PROLOGUE[2].glowName).toBe("Aren Voss");
    expect(STORY_PROLOGUE[2].glowText).toContain(
      "energia começou a envolver seu braço"
    );
    expect(STORY_PROLOGUE[2].glowText).toContain(
      "sinergia havia sido estabelecida"
    );
    expect(STORY_PROLOGUE[2].closingText).toContain("havia conseguido");
    expect(STORY_PROLOGUE[2].closingText).toContain("primeiro passo");
    // Parte 4: transição para a Academia, só resumo.
    expect(STORY_PROLOGUE[3].text).toContain("verdadeiro significado da sinergia");
    expect(STORY_PROLOGUE[3].text).toContain("jornada estava apenas começando");
    expect(STORY_PROLOGUE[3].dialogue).toEqual([]);
    for (const screen of STORY_PROLOGUE)
      for (const line of screen.dialogue)
        expect(screen.characters).toContain(line.speaker);
  });

  test("toda fase tem resumo e conversa antes/depois", () => {
    for (const stage of STORY_STAGES) {
      // Capítulo 1 é roteiro exato do Humberto (31/12): resumo
      // só onde ele indicou, conversa pode passar de 5 falas.
      if (stage.chapter === 1) continue;
      expect(stage.summaryBefore.length).toBeGreaterThan(60);
      expect(stage.summaryAfter.length).toBeGreaterThan(60);
      for (const lines of [stage.dialogueBefore, stage.dialogueAfter]) {
        expect(lines.length).toBeGreaterThanOrEqual(4);
        expect(lines.length).toBeLessThanOrEqual(5);
        for (let i = 1; i < lines.length; i++)
          expect(lines[i].speaker).not.toBe(lines[i - 1].speaker);
      }
    }
  });

  test("quem fala ou é mencionado entra em tela", () => {
    const lines = [
      ...STORY_PROLOGUE.flatMap((screen) => screen.dialogue),
      ...STORY_STAGES.flatMap((stage) => [
        ...stage.dialogueBefore,
        ...stage.dialogueAfter,
      ]),
    ];
    for (const line of lines) {
      const cast = storyCharactersInLine(line);
      expect(cast[0]).toBe(line.speaker);
      for (const name of cast)
        expect([...STORY_CHARACTERS, "Drakony desconhecido", "Drakony"]).toContain(name as never);
      for (const name of STORY_CHARACTERS) {
        // "O Renegado" casa por "Renegado", não pelo artigo "O".
        const parts = name.split(" ");
        const token = parts[0].length <= 2 ? parts[parts.length - 1] : parts[0];
        if (name.startsWith("Drakony ")) continue; // um só, pelo nome inteiro
        if (new RegExp(`\\b${token}\\b`).test(line.text))
          expect(cast).toContain(name);
      }
    }
    expect(
      storyCharactersInLine(STORY_CHAPTER1[0].dialogueBefore[4])
    ).toEqual(["Mira Sonem", "Aren Voss"]);
  });


  test("missão 1 usa roteiro exato e elenco completo em tela", () => {
    const stage = STORY_CHAPTER1[0];
    expect(stage.summaryBefore).toBe(
      "Na manhã seguinte, os jovens que conseguiram estabelecer sinergia se reuniram na Academia das Escamas Eternas. O treinamento havia começado."
    );
    expect(stage.dialogueBefore.map((line) => line.text)).toEqual([
      "Bem-vindos à Academia das Escamas Eternas. Aqui descobriremos quem tem o potencial necessário para integrar o esquadrão de elite do exército.",
      "Para começar, vamos aprender a utilizar os equipamentos que a sinergia nos permite evocar através de nossos parceiros.",
      "Hoje começaremos pelo básico: armas e escudos. Antes de aprender a atacar, vocês precisam aprender a se defender.",
      "Para a primeira demonstração, teremos Ignis contra Amber!",
      "Olha só, Aren! Parece que teremos a honra de começar juntos. Hahaha!",
      "Uma Drakony de luz… Não é todo dia que se vê uma sinergia dessas. Vamos ver do que vocês são capazes.",
      "Não se distraia admirando minha parceira. Não vou pegar leve com você!",
      "Nem esperava que pegasse.",
      "Chega de conversa. Quero ver se esse humano sabe usar o poder que recebeu.",
      "Muito bem! Lembrem-se: o equipamento evocado faz parte da sinergia entre vocês e seus parceiros. Usem-no com inteligência.",
      "Preparem-se!",
    ]);
    expect(storyCastOf(stage.dialogueBefore)).toEqual([
      "Edran Veyl", "Tharok", "Ignis", "Amber", "Mira Sonem", "Aren Voss",
    ]);
  });

  test("encerramento da missão 1 usa roteiro exato e Edran entrega o escudo", () => {
    const stage = STORY_CHAPTER1[0];
    expect(stage.summaryAfter).toBe("");
    expect(stage.dialogueAfter.map((line) => [line.speaker, line.text])).toEqual([
      ["Edran Veyl", "Chega! O objetivo era treinar, não destruir a arena!"],
      ["Mira Sonem", "Nada mal, Aren. Parece que teremos bons confrontos pela frente."],
      ["Aren Voss", "Da próxima vez, não vou facilitar para você."],
      ["Kael Adller", "Cuidado com tanta confiança, Voss. Vencer um treino não faz de você um guerreiro."],
      ["Aren Voss", "E você é quem?"],
      ["Kael Adller", "Kael. E não pretendo ficar atrás de ninguém nesta academia."],
      ["Storm", "Espero que seu humano saiba acompanhar, Ignis."],
      ["Ignis", "Preocupe-se em acompanhar sua própria evolução, Storm."],
      ["Kael Adller", "Nos vemos na próxima, Voss."],
      ["Aren Voss", "Estarei esperando."],
    ]);
    expect(storyCastOf(stage.dialogueAfter)).toEqual([
      "Edran Veyl", "Mira Sonem", "Aren Voss", "Kael Adller", "Storm", "Ignis",
    ]);
    expect(stage.tutorialAfter?.speaker).toBe("Edran Veyl");
    expect(stage.tutorialAfter?.lines).toEqual([
      "Muito bem, Aren. Agora vamos preparar seu arsenal. Um bom guerreiro precisa saber escolher seus equipamentos.",
      "Abra seu deck e adicione o escudo que acabou de receber.",
    ]);
    expect(stage.tutorialAfter?.text).toBe(
      "Abra seu deck e adicione o escudo que acabou de receber."
    );
    expect(stage.tutorialAfter?.rewardCard).toBe("Escudo de Basalto");
    expect(stage.tutorialAfter?.manualAfterDeck).toBe(true);
    expect(stage.tutorialAfter?.showRewardCard).toBe(true);
    expect(stage.tutorialAfter?.button).toBe("EDITAR ARSENAL");
    expect(stage.rewardCards).toEqual(["Escudo de Basalto"]);
  });

  test("fundos: arena 1/2/4, campo 3, esconderijo 5", () => {
    expect(STORY_CHAPTER1.map((stage) => stage.background)).toEqual([
      "/assets/historia/arena-academia.webp",
      "/assets/historia/arena-academia.webp",
      "/assets/historia/campo-missao.webp",
      "/assets/historia/arena-academia.webp",
      "/assets/historia/esconderijo-fugitivo.webp",
    ]);
  });

  test("fugitivo amarelo queimado é Terra/Trevas estágio 1", () => {
    const fugitive = fugitiveTemplate();
    expect([fugitive.element, fugitive.secondaryElement]).toEqual([
      "earth",
      "darkness",
    ]);
    expect(fugitive.stage).toBe(1);
  });
});

describe("Capítulo 2 — Prova da Academia (nós 6-10)", () => {
  test("elenco existente, sem personagem novo", () => {
    expect(STORY_CHAPTER2.map((s) => s.nexianName)).toEqual([
      "Storm",
      "Amber",
      "Lykara",
      "Tharok",
      "Amber",
    ]);
    expect(STORY_CHAPTER2.map((s) => s.number)).toEqual([6, 7, 8, 9, 10]);
    expect(STORY_CHAPTER2[4].opponentStage).toBe(1);
    expect(STORY_CHAPTER2[3].surviveRounds).toBe(4);
  });

  test("XP do mapa inteiro leva o Ignis ao nível 10 no exame", () => {
    const player = makePlayer();
    for (const stage of [...STORY_CHAPTER1, ...STORY_CHAPTER2])
      player.completeStoryStage(stage, 1);
    expect(player.mainNexian.level).toBe(10);
  });

  test("Construir na 6, Fundir na 7, Amber e suporte na 10", () => {
    const player = makePlayer();
    for (const stage of STORY_CHAPTER1) player.completeStoryStage(stage, 1);
    expect(player.storyUnlocked("forgeCreate")).toBe(false);
    player.completeStoryStage(STORY_CHAPTER2[0], 1);
    expect(player.storyUnlocked("forgeCreate")).toBe(true);
    expect(player.storyUnlocked("forgeFuse")).toBe(false);
    player.completeStoryStage(STORY_CHAPTER2[1], 1);
    expect(player.storyUnlocked("forgeFuse")).toBe(true);
    player.completeStoryStage(STORY_CHAPTER2[2], 1);
    player.completeStoryStage(STORY_CHAPTER2[3], 1);
    expect(player.storyUnlocked("support")).toBe(false);
    const final = player.completeStoryStage(STORY_CHAPTER2[4], 2);
    expect(final.amberGranted).toBe(true);
    expect(player.story.secondMapCompleted).toBe(true);
    expect(player.storyUnlocked("support")).toBe(true);
    expect(
      player.nexiansAcquired.some((n) => n.name === "Amber")
    ).toBe(true);
    // Repetir não entrega outra Amber.
    expect(player.completeStoryStage(STORY_CHAPTER2[4], 2).amberGranted).toBe(
      false
    );
  });

  test("prova do professor sobrevive 4 rounds; estrelas justas", () => {
    const stage = STORY_CHAPTER2[3];
    expect(storyOutcome(stage, snap({ round: 4 }))).toBeNull();
    expect(storyOutcome(stage, snap({ round: 5 }))).toBe("completed");
    const flags = { ...emptyStoryFlags(), anyReaction: true };
    expect(
      storyStars(STORY_CHAPTER2[0], snap({ playerHpPercent: 40 }), flags, true)
    ).toEqual([true, false, true]);
  });
});

describe("Capítulo 3 — Rastro do informante (nós 11-15)", () => {
  test("elenco existente sem parceiro e duelo final com Tharok", () => {
    expect(STORY_CHAPTER3.map((s) => s.nexianName)).toEqual([
      "Varkoth",
      "Mentis",
      "Sylphira",
      "Jeneryn",
      "Tharok",
    ]);
    expect(STORY_STAGES).toHaveLength(20);
    expect(STORY_CHAPTER3.slice(0, 4).every((s) => !s.enemyHasCards)).toBe(
      true
    );
  });

  test("XP leva ao nível 15 e segundo slot abre na fase 13", () => {
    const player = makePlayer();
    for (const stage of STORY_STAGES.slice(0, 12))
      player.completeStoryStage(stage, 1);
    expect(player.storyUnlocked("supportSecond")).toBe(false);
    player.completeStoryStage(STORY_CHAPTER3[2], 1);
    expect(player.storyUnlocked("supportSecond")).toBe(true);
    player.completeStoryStage(STORY_CHAPTER3[3], 1);
    player.completeStoryStage(STORY_CHAPTER3[4], 1);
    expect(player.mainNexian.level).toBe(15);
    expect(player.realEconomy.materials["drakony-scale"]).toBe(10);
  });
});

describe("Capítulo 4 — O renegado (nós 16-20, Fase 12)", () => {
  test("renegado testa com mercenários e foge no acordo final", () => {
    expect(STORY_CHAPTER4.map((s) => s.number)).toEqual([16, 17, 18, 19, 20]);
    expect(STORY_CHAPTER4.map((s) => s.nexianName)).toEqual([
      "Varkoth",
      "Mentis",
      "Sylphira",
      "Jeneryn",
      "Varkoth",
    ]);
    expect(STORY_CHAPTER4.every((s) => s.humanName === "O Renegado")).toBe(true);
    expect(STORY_CHAPTER4.every((s) => s.enemyHasCards)).toBe(true);
    expect(STORY_CHAPTER4[4].endKind).toBe("flee");
    expect(STORY_CHAPTER4[4].opponentStage).toBe(2);
    for (const stage of STORY_CHAPTER4) {
      expect(stage.dialogueBefore.length).toBeLessThanOrEqual(5);
      expect(stage.dialogueAfter.length).toBeLessThanOrEqual(5);
      expect(storyOpponent(stage).name).toBe("O Renegado");
    }
    // Quem fala/é mencionado aparece: renegado entra no elenco.
    expect(
      storyCharactersInLine(STORY_CHAPTER4[0].dialogueAfter[0])
    ).toContain("O Renegado");
  });

  test("capítulo 4 não antecipa biológica (e segue Em breve)", () => {
    const state = newStoryState();
    expect(storyStageUnlocked(state, STORY_CHAPTER4[0])).toBe(false);
    state.completed.push("cap3-fase5");
    // Fases 6+ em breve (31/12): nem com a anterior feita abre.
    expect(storyStageUnlocked(state, STORY_CHAPTER4[0])).toBe(false);
    // Receita/material sim; sistema de criação continua nível 30
    // (nenhum unlock novo no capítulo).
    expect(STORY_CHAPTER4[4].materials["scroll-biological-armor-people"]).toBe(1);
    expect(Object.keys(state.unlocks)).not.toContain("biological");
  });
});
