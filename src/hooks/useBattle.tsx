// hooks/useBattle.tsx
import { useState, useEffect, useCallback, useRef } from "react";
import { Battle, type BattleState, type TargetKind } from "../core/entities/Battle";
import type { Skill } from "../core/types/NexianTypes";
import type { NexianCard } from "../core/types/CardsTypes";
import type { PlayerProps } from "../core/entities/Player";
import { BattleAI } from "../core/services/BattleAI";

export interface BattleLog {
  id: string;
  turn: "player1" | "player2";
  round: number;
  messages: string[];
  timestamp: number;
}

export const useBattle = (p1Props: PlayerProps, p2Props: PlayerProps) => {
  const [battle, setBattle] = useState<Battle | null>(null);
  const [battleState, setBattleState] = useState<BattleState | null>(null);
  const [isBattleActive, setIsBattleActive] = useState(false);
  const [isAITThinking, setIsAITThinking] = useState(false);
  const [battleLogs, setBattleLogs] = useState<BattleLog[]>([]);
  // Event dialog queue (Humberto, 23/12): every action's outcome is
  // explained in a dialog and the next player only acts after he reads
  // and confirms. While the queue is non-empty the AI turn is held.
  const [eventQueue, setEventQueue] = useState<BattleLog[]>([]);
  const [showFullHistory, setShowFullHistory] = useState(false);

  // Props mais recentes em refs: a identidade de p1Props/p2Props muda a cada
  // render do pai (ex.: recompensa de vitória troca o player no contexto) e
  // isso NÃO pode reiniciar a batalha. startBattle é estável; revanche
  // remonta o componente via key.
  const aiTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const p1Ref = useRef(p1Props);
  const p2Ref = useRef(p2Props);
  p1Ref.current = p1Props;
  p2Ref.current = p2Props;

  // --- Inicializa a batalha ---
  const startBattle = useCallback(() => {
    if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);
    aiTimeoutRef.current = null;
    setIsAITThinking(false);
    const newBattle = new Battle(p1Ref.current, p2Ref.current);
    setBattle(newBattle);
    setBattleState(newBattle.getBattleState());
    setIsBattleActive(true);
    setBattleLogs([]); // Limpa logs ao iniciar nova batalha
    setEventQueue([]);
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
      if (newLog.messages.length > 0)
        setEventQueue((prev) => [...prev, newLog]);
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
      type: "skill" | "card" | "pass";
      player: "player1" | "player2";
      skill?: Skill;
      card?: NexianCard;
      targetKind?: TargetKind;
      wearerKind?: TargetKind;
    }) => {
      if (!battle || !isBattleActive || battle.isBattleOver()) return;

      // Captura o round ANTES de executar — skills podem disparar endRound()
      const roundBeforeAction = battle.getBattleState().round;
      let result: any;

      if (action.type === "skill" && action.skill) {
        result = battle.executeSkillAction(
          action.player,
          action.skill,
          action.targetKind ?? "nexian"
        );
        // Defender is the AI: it decides its reaction right away
        // (defend the human / reactive barrier / let it land).
        if (result?.pendingReaction && action.player === "player1") {
          const messages = [...result.messages];
          const decision = BattleAI.decideReaction(battle, "player2");
          if (decision.reactiveCard) {
            const reactive = battle.resolveReaction("player2", {
              type: "reactive",
              card: decision.reactiveCard,
              wearer: decision.wearerKind,
            });
            messages.push(...reactive.messages);
          }
          const resolved = battle.resolveReaction("player2", {
            type: decision.defend ? "defend" : "pass",
          });
          messages.push(...resolved.messages);
          result = { ...resolved, messages };
        }
      } else if (action.type === "card" && action.card) {
        result = battle.executeCardAction(
          action.player,
          action.card,
          action.wearerKind ?? "nexian"
        );
      } else if (action.type === "pass") {
        result = battle.executePassAction(action.player);
      }

      if (result?.messages) {
        addBattleLog(action.player, result.messages, roundBeforeAction);
      }

      updateBattleState();
    },
    [battle, isBattleActive, updateBattleState, addBattleLog]
  );

  // --- Turno da IA ---
  const handleAITurn = useCallback(() => {
    if (!battle || !isBattleActive || battle.isBattleOver()) return;

    if (battle.getCurrentTurnPlayer() !== "player2") return;

    setIsAITThinking(true);

    if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);
    aiTimeoutRef.current = setTimeout(() => {
      if (!battle || battle.isBattleOver()) {
        setIsAITThinking(false);
        return;
      }

      const aiDecisions = BattleAI.chooseActions(battle, "player2");
      const allMessages: string[] = [];
      // Captura o round antes de qualquer ação da IA
      const roundBeforeAI = battle.getBattleState().round;

      for (const decision of aiDecisions) {
        if (!battle || battle.isBattleOver()) break;

        let result: any;
        if (decision.type === "card" && decision.data) {
          result = battle.executeCardAction(
            "player2",
            decision.data as NexianCard,
            decision.wearerKind ?? "nexian"
          );
        } else if (decision.type === "skill" && decision.data) {
          result = battle.executeSkillAction(
            "player2",
            decision.data as Skill,
            decision.targetKind ?? "nexian"
          );
        } else if (decision.type === "pass") {
          result = battle.executePassAction("player2");
        }

        if (result?.messages) {
          allMessages.push(...result.messages);
        }
        // Declared hit opened the player's reaction window: stop the
        // AI turn here; resolution comes from the player's decision.
        if (result?.pendingReaction) break;
      }

      // Todo o turno da IA vai num único log com o round correto
      if (allMessages.length > 0) {
        addBattleLog("player2", allMessages, roundBeforeAI);
      }

      updateBattleState();
      setIsAITThinking(false);
      aiTimeoutRef.current = null;
    }, 1500);
  }, [battle, isBattleActive, addBattleLog, updateBattleState]);

  // Leaving/unmounting cancels a pending AI turn; ordinary state
  // changes (including isAITThinking itself) must not cancel it.
  useEffect(
    () => () => {
      if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);
    },
    []
  );

  // --- Verifica turno da IA ---
  useEffect(() => {
    if (
      !battle ||
      !isBattleActive ||
      isAITThinking ||
      battle.getCurrentTurnPlayer() !== "player2" ||
      battle.getPendingReaction() ||
      eventQueue.length > 0
    ) {
      return;
    }
    handleAITurn();
  }, [battle, isBattleActive, isAITThinking, battleState, handleAITurn, eventQueue.length]);

  // --- Métodos auxiliares ---
  const getAvailableSkills = useCallback(
    (player: "player1" | "player2") => {
      if (!battle || !isBattleActive) return [];
      return battle.getAvailableSkills(player);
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

  // --- NEX EVOLUTION manual (player1) ---
  const triggerEvolution = useCallback(() => {
    if (!battle || !isBattleActive || battle.isBattleOver()) return;
    const roundBefore = battle.getBattleState().round;
    const result = battle.executeEvolution("player1");
    if (result.messages.length > 0) {
      addBattleLog("player1", result.messages, roundBefore);
    }
    updateBattleState();
  }, [battle, isBattleActive, addBattleLog, updateBattleState]);

  // --- Janela de reação do jogador (defender humano / reativo / deixar) ---
  const resolveReaction = useCallback(
    (
      choice:
        | { type: "reactive"; card: NexianCard; wearer?: TargetKind }
        | { type: "defend" }
        | { type: "pass" }
    ) => {
      if (!battle || !isBattleActive || battle.isBattleOver()) return;
      const roundBefore = battle.getBattleState().round;
      const result = battle.resolveReaction("player1", choice);
      if (result.messages.length > 0) {
        addBattleLog("player1", result.messages, roundBefore);
      }
      updateBattleState();
    },
    [battle, isBattleActive, addBattleLog, updateBattleState]
  );

  // --- Alternar visão do histórico ---
  const toggleHistoryView = () => {
    setShowFullHistory((prev) => !prev);
  };

  return {
    battleState,
    startBattle,
    executeAction,
    getAvailableSkills,
    getAvailableCards,
    isBattleActive,
    isAITThinking,
    isBattleOver,
    getWinner,
    triggerEvolution,
    resolveReaction,
    battleLogs: battleLogs,
    eventQueue,
    acknowledgeEvent: () => setEventQueue((prev) => prev.slice(1)),
    showFullHistory,
    toggleHistoryView,
    clearLogs: () => setBattleLogs([]),
  };
};
