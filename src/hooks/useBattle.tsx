// hooks/useBattle.tsx
import { useState, useEffect, useCallback, useRef } from "react";
import {
  Battle,
  type BattleOptions,
  type BattleState,
} from "../core/entities/Battle";
import type { Skill, SkillAnimationKind } from "../core/types/NexianTypes";
import {
  isCorruptedCard,
  type ArmorSubclass,
  type CardType,
  type EquipmentSlot,
  type NexianCard,
} from "../core/types/CardsTypes";
import type { Element } from "../core/types/Types";
import type { EffectAnimationEvent } from "../core/types/EffectTypes";
import type { PlayerProps } from "../core/entities/Player";
import { BattleAI } from "../core/services/BattleAI";

/**
 * What just happened on the field, for the arena choreography
 * (Humberto, 23/12: no giant event dialog — show it moving instead).
 * The arena animates from this descriptor + HP/gear deltas; the log
 * stays as a discreet line + history.
 */
export interface BattleActionEvent {
  id: number;
  actor: "player1" | "player2";
  kind: "skill" | "card" | "pass" | "evolution" | "reaction" | "support";
  skillName?: string;
  element?: Element;
  /** 0 = physical body strike; I+ = elemental technique. */
  grade?: number;
  animation?: SkillAnimationKind;
  category?: Skill["category"];
  criticalMultiplier?: number;
  defenseAbsorbed?: number;
  defenseWear?: number;
  heal?: boolean;
  cardName?: string;
  cardType?: CardType;
  armorSubclass?: ArmorSubclass;
  twoHanded?: boolean;
  /** Destination body slot + corrupted version, for flight/sound. */
  cardSlot?: EquipmentSlot;
  cardCorrupted?: boolean;
  reactiveCardType?: CardType;
  /** Armor subclass of the reaction piece (tutorial missão 2). */
  reactiveArmorSubclass?: ArmorSubclass;
  /** Reactive shield materialized in the reaction window. */
  reactiveCardName?: string;
  /** Hit declared, waiting on the defender's reaction decision. */
  declared?: boolean;
  /** Attack missed (evasion/Ilusão): target dodges on the field. */
  missed?: boolean;
  /** Side whose nexian auto-evolved during this action (synergy 100). */
  evolvedSide?: "player1" | "player2";
  /** Biological/elemental procs to animate on the field (25/12). */
  effectAnimations?: EffectAnimationEvent[];
  /** Support entrance (Fase 10): who enters, with what action. */
  supportNexianName?: string;
  supportName?: string;
  supportTypeId?: string;
  supportLevel?: number;
  supportTarget?: "player1" | "player2";
  supportDamage?: number;
  supportHeal?: number;
  supportShield?: number;
}

export interface BattleLog {
  id: string;
  turn: "player1" | "player2";
  round: number;
  messages: string[];
  timestamp: number;
}

export const useBattle = (
  p1Props: PlayerProps,
  p2Props: PlayerProps,
  options: BattleOptions = {}
) => {
  const [battle, setBattle] = useState<Battle | null>(null);
  const [battleState, setBattleState] = useState<BattleState | null>(null);
  const [isBattleActive, setIsBattleActive] = useState(false);
  const [isAITThinking, setIsAITThinking] = useState(false);
  const [battleLogs, setBattleLogs] = useState<BattleLog[]>([]);
  // Last action on the field, for the 2D choreography. No dialog
  // holds the next player anymore (Humberto, 23/12).
  const [lastAction, setLastAction] = useState<BattleActionEvent | null>(null);
  const actionSeqRef = useRef(0);
  const emitAction = useCallback(
    (event: Omit<BattleActionEvent, "id">) => {
      actionSeqRef.current += 1;
      setLastAction({ ...event, id: actionSeqRef.current });
    },
    []
  );
  const [showFullHistory, setShowFullHistory] = useState(false);
  /** Stages before an action, to spot the automatic evolution. */
  const stagesOf = (b: Battle) => {
    const state = b.getBattleState();
    return {
      player1: state.player1.activeNexian.stage,
      player2: state.player2.activeNexian.stage,
      overload1: state.overloadActive.player1,
      overload2: state.overloadActive.player2,
    };
  };
  const evolvedSideSince = (
    b: Battle,
    before: ReturnType<typeof stagesOf>
  ): "player1" | "player2" | undefined => {
    const after = stagesOf(b);
    // Sobrecarga Nex (stage 4) is the same epic moment, same aura.
    if (
      after.player1 > before.player1 ||
      (after.overload1 && !before.overload1)
    )
      return "player1";
    if (
      after.player2 > before.player2 ||
      (after.overload2 && !before.overload2)
    )
      return "player2";
    return undefined;
  };

  // Props mais recentes em refs: a identidade de p1Props/p2Props muda a cada
  // render do pai (ex.: recompensa de vitória troca o player no contexto) e
  // isso NÃO pode reiniciar a batalha. startBattle é estável; revanche
  // remonta o componente via key.
  const aiTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aiGenerationRef = useRef(0);
  const p1Ref = useRef(p1Props);
  const p2Ref = useRef(p2Props);
  p1Ref.current = p1Props;
  p2Ref.current = p2Props;
  const optionsRef = useRef(options);
  optionsRef.current = options;

  // --- Inicializa a batalha ---
  const startBattle = useCallback(() => {
    aiGenerationRef.current += 1;
    if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);
    aiTimeoutRef.current = null;
    setIsAITThinking(false);
    const newBattle = new Battle(p1Ref.current, p2Ref.current, optionsRef.current);
    setBattle(newBattle);
    setBattleState(newBattle.getBattleState());
    setIsBattleActive(true);
    // A ordem do round 1 nasce no construtor: sem semear, ela
    // nunca aparece no histórico (Humberto 30/12).
    const initial = newBattle.getBattleState();
    setBattleLogs(
      initial.messages.length
        ? [
            {
              id: crypto.randomUUID(),
              turn: initial.currentTurn,
              round: initial.round,
              messages: initial.messages.filter((m) => m.trim() !== ""),
              timestamp: Date.now(),
            },
          ]
        : []
    );
    setLastAction(null);
  }, []);

  // --- Adiciona log ao histórico ---
  const addBattleLog = useCallback(
    (turn: "player1" | "player2", messages: string[], round: number) => {
      const newLog: BattleLog = {
        id: crypto.randomUUID(),
        turn,
        round,
        messages: messages.filter((msg) => msg.trim() !== ""), // Remove mensagens vazias
        timestamp: Date.now(),
      };

      setBattleLogs((prev) => [...prev, newLog]);
    },
    []
  );

  // --- Atualiza estado da batalha ---
  const updateBattleState = useCallback(() => {
    if (battle && isBattleActive) {
      setBattleState(battle.getBattleState());
    }
  }, [battle, isBattleActive]);

  // --- Execução genérica de ações (player1) ---
  const executeAction = useCallback(
    (action: {
      type: "skill" | "card" | "pass" | "biological" | "support" | "build";
      player: "player1" | "player2";
      skill?: Skill;
      card?: NexianCard;
      cardName?: string;
      supportSlot?: number;
      targetSkillId?: string;
      buildActionId?: string;
    }) => {
      if (!battle || !isBattleActive || battle.isBattleOver()) return;

      // Captura o round ANTES de executar — skills podem disparar endRound()
      const roundBeforeAction = battle.getBattleState().round;
      const stagesBefore = stagesOf(battle);
      let result: any;
      let reactiveCardName: string | undefined;

      if (action.type === "skill" && action.skill) {
        result = battle.executeSkillAction(action.player, action.skill);
        // AI decides whenever the reaction decision is its side:
        // defender reactions, and annulling a dodge with its helmet
        // after the player's greaves dodge (26/12 order). A pending
        // decision for the player stops here for the popover.
        if (result?.pendingReaction) {
          const messages = [...result.messages];
          let guard = 0;
          while (
            battle.getPendingReaction()?.decisionSide === "player2" &&
            guard++ < 4
          ) {
            const tutorialDodge =
              optionsRef.current.tutorialPhase2
                ? battle
                    .getPendingReaction()
                    ?.armorReactions.find((r) => r.kind === "dodge")
                : undefined;
            const decision = tutorialDodge
              ? { armorCardName: tutorialDodge.cardName }
              : BattleAI.decideReaction(battle, "player2");
            reactiveCardName =
              decision.reactiveCard?.name ?? decision.armorCardName;
            const resolved = decision.reactiveCard
              ? battle.resolveReaction("player2", {
                  type: "reactive",
                  card: decision.reactiveCard,
                })
              : decision.armorCardName
                ? battle.resolveReaction("player2", {
                    type: "armor",
                    cardName: decision.armorCardName,
                  })
                : battle.resolveReaction("player2", { type: "pass" });
            messages.push(...resolved.messages);
            result = { ...resolved, messages };
            if (!resolved.pendingReaction) break;
          }
        }
      } else if (action.type === "card" && action.card) {
        result = battle.executeCardAction(action.player, action.card);
      } else if (action.type === "biological" && action.cardName) {
        result = battle.executeBiologicalSkillAction(action.player, action.cardName);
      } else if (action.type === "support" && action.supportSlot !== undefined) {
        result = battle.executeSupportAction(
          action.player,
          action.supportSlot,
          action.targetSkillId
        );
      } else if (action.type === "build" && action.buildActionId) {
        result = battle.executeBuildAction(action.player, action.buildActionId);
      } else if (action.type === "pass") {
        result = battle.executePassAction(action.player);
      }

      if (result?.messages) {
        addBattleLog(action.player, result.messages, roundBeforeAction);
      }
      if (action.type === "skill" && action.skill) {
        emitAction({
          actor: action.player,
          kind: "skill",
          skillName: action.skill.name,
          element: action.skill.element,
          grade: action.skill.grade,
          animation: action.skill.animation,
          category: action.skill.category,
          criticalMultiplier: result?.criticalMultiplier,
          defenseAbsorbed: result?.defenseAbsorbed,
          defenseWear: result?.defenseWear,
          heal: Boolean(action.skill.healPercent || action.skill.field?.healPercent),
          reactiveCardName,
          declared: Boolean(result?.pendingReaction),
          missed: Boolean(result?.missed),
          evolvedSide: evolvedSideSince(battle, stagesBefore),
          effectAnimations: [
            ...(result?.effectAnimations ?? []),
            ...battle.drainEffectAnimations(),
          ],
        });
      } else if (action.type === "card" && action.card) {
        emitAction({
          actor: action.player,
          kind: "card",
          cardName: action.card.name,
          cardType: action.card.cardType,
          armorSubclass: action.card.armorSubclass,
          twoHanded: action.card.twoHanded,
          cardSlot: action.card.slot,
          cardCorrupted: isCorruptedCard(action.card),
          evolvedSide: evolvedSideSince(battle, stagesBefore),
        });
      } else if (action.type === "biological") {
        emitAction({
          actor: action.player,
          kind: "skill",
          skillName: action.cardName,
          animation: "projectile",
          criticalMultiplier: result?.criticalMultiplier,
          effectAnimations: result?.effectAnimations ?? [],
        });
      } else if (action.type === "support" && result?.success) {
        emitAction({
          actor: action.player,
          kind: "support",
          skillName: result.supportName,
          element: result.support?.skill.element,
          grade: result.support?.skill.grade,
          animation:
            result.typeId === "quebra" ? "physical" : "projectile",
          category: result.support?.skill.category,
          defenseAbsorbed: result.defenseAbsorbed,
          defenseWear: result.defenseWear,
          heal: (result.heal ?? 0) > 0,
          missed: Boolean(result.missed),
          evolvedSide: evolvedSideSince(battle, stagesBefore),
          effectAnimations: result.effectAnimations ?? [],
          supportNexianName: result.support?.nexianName,
          supportName: result.supportName,
          supportTypeId: result.typeId,
          supportLevel: result.supportLevel,
          supportTarget: result.target,
          supportDamage: result.damage,
          supportHeal: result.heal,
          supportShield: result.shield,
        });
      } else if (action.type === "build" && action.buildActionId) {
        result = battle.executeBuildAction(action.player, action.buildActionId);
      } else if (action.type === "pass") {
        emitAction({ actor: action.player, kind: "pass", effectAnimations: battle.drainEffectAnimations() });
      }

      updateBattleState();
    },
    [battle, isBattleActive, updateBattleState, addBattleLog, emitAction]
  );

  // --- Turno da IA ---
  // Sequenced one decision at a time (Humberto, 23/12): each AI action
  // lands on the field, animates, then the next one comes — no dialog
  // to confirm, no whole turn resolving in a single frame.
  const handleAITurn = useCallback(() => {
    if (!battle || !isBattleActive || battle.isBattleOver()) return;
    if (battle.getCurrentTurnPlayer() !== "player2") return;

    setIsAITThinking(true);
    const generation = ++aiGenerationRef.current;
    const alive = () =>
      aiGenerationRef.current === generation && !battle.isBattleOver();
    const wait = (ms: number) =>
      new Promise<void>((resolve) => setTimeout(resolve, ms));

    void (async () => {
      // A beat of "opponent thinking" before the first move. If the
      // player's last action auto-evolved a nexian, the epic moment
      // (~2.4s) finishes before the AI moves — never overlap it.
      await wait(lastAction?.evolvedSide ? 2550 : 850);
      if (!alive()) {
        if (aiGenerationRef.current === generation) setIsAITThinking(false);
        return;
      }
      // Tutorial missão 2: Storm segue o roteiro da aula —
      // round 1 perneiras + golpe crítico, round 2 um card
      // qualquer + golpe para o contra-ataque das manoplas.
      const aiDecisions = optionsRef.current.tutorialPhase2
        ? (() => {
            const state = battle.getBattleState();
            const mana = state.player2.mana;
            const cards = battle.getAvailableCards("player2");
            const skills = battle
              .getAvailableSkills("player2")
              .filter((skill) => skill.damage > 0 && !skill.healPercent)
              .sort((a, b) => a.damage - b.damage);
            const decisions: ReturnType<typeof BattleAI.chooseActions> = [];
            const equipped = state.equipment.player2;
            if (state.round === 1) {
              const greaves = cards.find(
                (c) => c.armorSubclass === "greaves" && c.manaCost <= mana
              );
              if (greaves && !equipped.some((e) => e.slot === "legs"))
                decisions.push({ type: "card", data: greaves });
            } else {
              const anyCard = cards.find(
                (c) =>
                  c.manaCost <= mana &&
                  c.armorSubclass !== "greaves" &&
                  !equipped.some((e) => e.slot === c.slot)
              );
              if (anyCard) decisions.push({ type: "card", data: anyCard });
            }
            if (skills[0]) decisions.push({ type: "skill", data: skills[0] });
            else decisions.push({ type: "pass" });
            return decisions;
          })()
        : BattleAI.chooseActions(battle, "player2");
      for (const decision of aiDecisions) {
        if (!alive()) break;
        const roundBefore = battle.getBattleState().round;
        const stagesBefore = stagesOf(battle);
        let result: any;
        if (decision.type === "card" && decision.data) {
          const card = decision.data as NexianCard;
          result = battle.executeCardAction("player2", card);
          emitAction({
            actor: "player2",
            kind: "card",
            cardName: card.name,
            cardType: card.cardType,
            armorSubclass: card.armorSubclass,
            twoHanded: card.twoHanded,
            cardSlot: card.slot,
            cardCorrupted: isCorruptedCard(card),
            evolvedSide: evolvedSideSince(battle, stagesBefore),
          });
        } else if (decision.type === "skill" && decision.data) {
          const skill = decision.data as Skill;
          result = battle.executeSkillAction("player2", skill);
          emitAction({
            actor: "player2",
            kind: "skill",
            skillName: skill.name,
            element: skill.element,
            grade: skill.grade,
            animation: skill.animation,
            category: skill.category,
            criticalMultiplier: result?.criticalMultiplier,
            defenseAbsorbed: result?.defenseAbsorbed,
            defenseWear: result?.defenseWear,
            heal: Boolean(skill.healPercent || skill.field?.healPercent),
            declared: Boolean(result?.pendingReaction),
            missed: Boolean(result?.missed),
            evolvedSide: evolvedSideSince(battle, stagesBefore),
            effectAnimations: [
              ...(result?.effectAnimations ?? []),
              ...battle.drainEffectAnimations(),
            ],
          });
        } else if (decision.type === "support" && decision.supportSlot !== undefined) {
          result = battle.executeSupportAction(
            "player2",
            decision.supportSlot,
            decision.targetSkillId
          );
          if (result?.success) {
            emitAction({
              actor: "player2",
              kind: "support",
              skillName: result.supportName,
              element: result.support?.skill.element,
              grade: result.support?.skill.grade,
              animation:
                result.typeId === "quebra" ? "physical" : "projectile",
              category: result.support?.skill.category,
              defenseAbsorbed: result.defenseAbsorbed,
              defenseWear: result.defenseWear,
              heal: (result.heal ?? 0) > 0,
              missed: Boolean(result.missed),
              evolvedSide: evolvedSideSince(battle, stagesBefore),
              effectAnimations: result.effectAnimations ?? [],
              supportNexianName: result.support?.nexianName,
              supportName: result.supportName,
              supportTypeId: result.typeId,
              supportLevel: result.supportLevel,
              supportTarget: result.target,
              supportDamage: result.damage,
              supportHeal: result.heal,
              supportShield: result.shield,
            });
          }
        } else if (decision.type === "biological" && decision.data) {
          result = battle.executeBiologicalSkillAction("player2", decision.data as string);
          emitAction({
            actor: "player2",
            kind: "skill",
            skillName: decision.data as string,
            animation: "projectile",
            effectAnimations: result?.effectAnimations ?? [],
          });
        } else if (decision.type === "pass") {
          result = battle.executePassAction("player2");
          emitAction({ actor: "player2", kind: "pass", effectAnimations: battle.drainEffectAnimations() });
        }
        if (result?.messages?.length) {
          addBattleLog("player2", result.messages, roundBefore);
        }
        updateBattleState();
        // Declared hit opened the player's reaction window: stop here;
        // resolution comes from the player's decision.
        if (result?.pendingReaction) break;
        // Let the action animate before the next one; an automatic
        // evolution is an epic ~2.4s moment, never cut short.
        await wait(
          evolvedSideSince(battle, stagesBefore)
            ? 2500
            : decision.type === "support"
              ? 1750
              : 1200
        );
      }
      if (aiGenerationRef.current === generation) setIsAITThinking(false);
    })();
  }, [battle, isBattleActive, addBattleLog, updateBattleState, emitAction, lastAction]);

  // --- Verifica turno da IA ---
  useEffect(() => {
    if (
      !battle ||
      !isBattleActive ||
      isAITThinking ||
      battle.getCurrentTurnPlayer() !== "player2" ||
      battle.getPendingReaction()
    ) {
      return;
    }
    handleAITurn();
  }, [battle, isBattleActive, isAITThinking, battleState, handleAITurn]);

  // --- Métodos auxiliares ---
  const getAvailableSkills = useCallback(
    (player: "player1" | "player2") => {
      if (!battle || !isBattleActive) return [];
      return battle.getAvailableSkills(player);
    },
    [battle, isBattleActive]
  );

  const getSkillCooldowns = useCallback(
    (player: "player1" | "player2") => {
      if (!battle || !isBattleActive) return {};
      return battle.getSkillCooldowns(player);
    },
    [battle, isBattleActive]
  );

  const getAvailableCards = useCallback(
    (player: "player1" | "player2") => {
      if (!battle || !isBattleActive) return [];
      return battle.getAvailableCards(player);
    },
    [battle, isBattleActive]
  );

  const isBattleOver = useCallback(() => {
    if (!battle || !isBattleActive) return false;
    return battle.isBattleOver();
  }, [battle, isBattleActive]);

  const getWinner = useCallback(() => {
    if (!battle || !isBattleActive) return null;
    return battle.getWinner();
  }, [battle, isBattleActive]);

  // // --- Logs do turno atual ---
  // const getCurrentTurnLogs = useCallback(() => {
  //   if (battleLogs.length === 0) return [];

  //   const currentRound = battleState?.round || 1;
  //   const currentTurn = battleState?.currentTurn || "player1";

  //   // Retorna apenas os logs do turno atual
  //   return battleLogs.filter(
  //     (log) => log.round === currentRound && log.turn === currentTurn
  //   );
  // }, [battleLogs, battleState]);

  // --- Janela de reação do jogador (escudo reativo / deixar) ---
  const resolveReaction = useCallback(
    (
      choice:
        | {
            type: "reactive";
            card: NexianCard;
            slot?: "rightHand" | "leftHand";
          }
        | { type: "armor"; cardName: string }
        | { type: "pass" }
    ) => {
      if (!battle || !isBattleActive || battle.isBattleOver()) return;
      const roundBefore = battle.getBattleState().round;
      const stagesBefore = stagesOf(battle);
      const pending = battle.getPendingReaction();
      const pendingSkill = pending?.skill;
      let result = battle.resolveReaction("player1", choice);
      // Player dodged with greaves: the AI attacker may annul with
      // its helmet right away (26/12 order).
      let guard = 0;
      while (
        result.pendingReaction &&
        battle.getPendingReaction()?.decisionSide === "player2" &&
        guard++ < 4
      ) {
        const decision = BattleAI.decideReaction(battle, "player2");
        const resolved = decision.armorCardName
          ? battle.resolveReaction("player2", {
              type: "armor",
              cardName: decision.armorCardName,
            })
          : battle.resolveReaction("player2", { type: "pass" });
        result = {
          ...resolved,
          messages: [...result.messages, ...resolved.messages],
        };
      }
      if (result.messages.length > 0) {
        addBattleLog("player1", result.messages, roundBefore);
      }
      emitAction({
        actor: pending?.attacker ?? "player2",
        kind: "reaction",
        skillName: pendingSkill?.name,
        element: pendingSkill?.element,
        grade: pendingSkill?.grade,
        animation: pendingSkill?.animation,
        category: pendingSkill?.category,
        criticalMultiplier: result.criticalMultiplier,
        defenseAbsorbed: result.defenseAbsorbed,
        defenseWear: result.defenseWear,
        reactiveCardName:
          choice.type === "reactive"
            ? choice.card.name
            : choice.type === "armor"
              ? choice.cardName
              : undefined,
        reactiveCardType:
          choice.type === "reactive"
            ? choice.card.cardType
            : choice.type === "armor"
              ? "armor"
              : undefined,
        reactiveArmorSubclass:
          choice.type === "armor"
            ? pending?.armorReactions.find(
                (r) => r.cardName === choice.cardName
              )?.armorSubclass
            : undefined,
        missed: Boolean(result.missed),
        evolvedSide: evolvedSideSince(battle, stagesBefore),
        effectAnimations: [
          ...(result.effectAnimations ?? []),
          ...battle.drainEffectAnimations(),
        ],
      });
      updateBattleState();
    },
    [battle, isBattleActive, addBattleLog, updateBattleState, emitAction]
  );

  // --- Alternar visão do histórico ---
  /** Fim roteirizado da história (Fase 11). */
  const forceEnd = useCallback(
    (winner: "player1" | "player2" | null, reason: string) => {
      if (!battle || battle.isBattleOver()) return;
      battle.forceEnd(winner, reason);
      updateBattleState();
    },
    [battle, updateBattleState]
  );

  const toggleHistoryView = () => {
    setShowFullHistory((prev) => !prev);
  };

  return {
    battleState,
    startBattle,
    executeAction,
    getAvailableSkills,
    getSkillCooldowns,
    getAvailableCards,
    isBattleActive,
    isAITThinking,
    isBattleOver,
    getWinner,
    resolveReaction,
    forceEnd,
    battleLogs: battleLogs,
    lastAction,
    showFullHistory,
    toggleHistoryView,
    clearLogs: () => setBattleLogs([]),
  };
};
