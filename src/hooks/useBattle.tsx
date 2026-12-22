// hooks/useBattle.tsx
import { useState, useEffect, useCallback, useRef } from "react";
import { Battle, type BattleState } from "../core/entities/Battle";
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
  const [showFullHistory, setShowFullHistory] = useState(false);

  // Props mais recentes em refs: a identidade de p1Props/p2Props muda a cada
  // render do pai (ex.: recompensa de vitória troca o player no contexto) e
  // isso NÃO pode reiniciar a batalha. startBattle é estável; revanche
  // remonta o componente via key.
  const p1Ref = useRef(p1Props);
  const p2Ref = useRef(p2Props);
  p1Ref.current = p1Props;
  p2Ref.current = p2Props;

  // --- Inicializa a batalha ---
  const startBattle = useCallback(() => {
    const newBattle = new Battle(p1Ref.current, p2Ref.current);
    setBattle(newBattle);
    setBattleState(newBattle.getBattleState());
    setIsBattleActive(true);
    setBattleLogs([]); // Limpa logs ao iniciar nova batalha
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
      type: "skill" | "card" | "pass";
      player: "player1" | "player2";
      skill?: Skill;
      card?: NexianCard;
    }) => {
      if (!battle || !isBattleActive) return;

      // Captura o round ANTES de executar — skills podem disparar endRound()
      const roundBeforeAction = battle.getBattleState().round;
      let result: any;

      if (action.type === "skill" && action.skill) {
        result = battle.executeSkillAction(action.player, action.skill);
      } else if (action.type === "card" && action.card) {
        result = battle.executeCardAction(action.player, action.card);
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

    const aiTimeout = setTimeout(() => {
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
          result = battle.executeCardAction("player2", decision.data as NexianCard);
        } else if (decision.type === "skill" && decision.data) {
          result = battle.executeSkillAction("player2", decision.data as Skill);
        } else if (decision.type === "pass") {
          result = battle.executePassAction("player2");
        }

        if (result?.messages) {
          allMessages.push(...result.messages);
        }
      }

      // Todo o turno da IA vai num único log com o round correto
      if (allMessages.length > 0) {
        addBattleLog("player2", allMessages, roundBeforeAI);
      }

      updateBattleState();
      setIsAITThinking(false);
    }, 1500);

    return () => clearTimeout(aiTimeout);
  }, [battle, isBattleActive, addBattleLog, updateBattleState]);

  // --- Verifica turno da IA ---
  useEffect(() => {
    if (
      !battle ||
      !isBattleActive ||
      isAITThinking ||
      battle.getCurrentTurnPlayer() !== "player2"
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
    battleLogs: battleLogs,
    showFullHistory,
    toggleHistoryView,
    clearLogs: () => setBattleLogs([]),
  };
};
