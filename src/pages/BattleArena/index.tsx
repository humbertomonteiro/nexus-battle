import { useEffect, useMemo, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import styles from "./BattleArena.module.css";
import { useBattle } from "../../hooks/useBattle";
import type { Skill } from "../../core/types/NexianTypes";
import type {
  NexianCard,
  EquipmentSlot,
} from "../../core/types/CardsTypes";
import { SLOT_LABELS } from "../../ui/labels";
import type { Player, PlayerProps } from "../../core/entities/Player";
import { usePlayer } from "../../contexts/PlayerContext";
import Card from "../../components/Card";
import type { ActiveEffect } from "../../core/types/EffectTypes";
import type { NexianElement } from "../../core/types/Types";
import { getWeaknesses } from "../../core/utils/elementChart";
import { calcBattleXP, rollBattleDrop } from "../../data/BattleDrops";
import { isCorruptedCard, rollCardRewards } from "../../core/services/CardReward";

const ELEMENT_META: Record<
  NexianElement,
  { emoji: string; color: string; label: string }
> = {
  fire: { emoji: "🔥", color: "#c0392b", label: "Fogo" },
  water: { emoji: "💧", color: "#2980b9", label: "Água" },
  earth: { emoji: "⛰️", color: "#7d6608", label: "Terra" },
  wind: { emoji: "🌪️", color: "#5dade2", label: "Vento" },
  light: { emoji: "🌟", color: "#b7950b", label: "Luz" },
  darkness: { emoji: "🌑", color: "#6c3483", label: "Trevas" },
  lightning: { emoji: "⚡", color: "#d4ac0d", label: "Raio" },
  forest: { emoji: "🌿", color: "#1e8449", label: "Floresta" },
  ice: { emoji: "❄️", color: "#1a5276", label: "Gelo" },
};

function getEffectIcon(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("burn") || n.includes("fogo") || n.includes("chama"))
    return "🔥";
  if (n.includes("freeze") || n.includes("gelo") || n.includes("congel"))
    return "❄️";
  if (n.includes("paralyze") || n.includes("eletro")) return "⚡";
  if (n.includes("blind") || n.includes("ceg")) return "🌑";
  if (n.includes("veneno") || n.includes("poison")) return "☠️";
  if (n.includes("escudo") || n.includes("shield")) return "🛡️";
  if (n.includes("aura") || n.includes("mítica")) return "✨";
  if (n.includes("fúria") || n.includes("furor")) return "💢";
  if (n.includes("cura") || n.includes("vida") || n.includes("heal"))
    return "💚";
  if (n.includes("enferrujar") || n.includes("rust")) return "🔩";
  return "🔮";
}

function getEffectStyle(effect: ActiveEffect): string {
  if (effect.statsChanges.length === 0) return styles.effectStatus;
  const hasPos = effect.statsChanges.some((c) => c.value > 0);
  const hasNeg = effect.statsChanges.some((c) => c.value < 0);
  if (hasPos && hasNeg) return styles.effectMixed;
  return hasPos ? styles.effectPositive : styles.effectNegative;
}

const CARDS_PER_PAGE = 5;
const MAX_MANA_DISPLAY = 10;

/** Body slots on the Yu-Gi-Oh field, armor pieces first. */
const SLOT_ORDER: EquipmentSlot[] = [
  "head",
  "chest",
  "arms",
  "legs",
  "rightHand",
  "leftHand",
  "protection",
];
const SLOT_ICONS: Record<EquipmentSlot, string> = {
  head: "⛑️",
  chest: "🦺",
  arms: "🧤",
  legs: "🥾",
  rightHand: "⚔️",
  leftHand: "🛡️",
  protection: "🔰",
};

interface BattleArenaProps {
  opponent: PlayerProps;
  onRematch?: () => void;
  onChooseOpponent?: () => void;
}

export default function BattleArena(props: BattleArenaProps) {
  const { player } = usePlayer();
  if (!player) return <div>Jogador não encontrado</div>;
  return <BattleArenaInner {...props} player={player} />;
}

function BattleArenaInner({
  opponent,
  onRematch,
  onChooseOpponent,
  player,
}: BattleArenaProps & { player: Player }) {
  const { createPlayer } = usePlayer();

  const playerDTO = useMemo(() => player, [player]);

  const {
    battleState,
    startBattle,
    executeAction,
    isBattleActive,
    isAITThinking,
    getAvailableSkills,
    getAvailableCards,
    isBattleOver,
    getWinner,
    triggerEvolution,
    resolveReaction,
    battleLogs,
    clearLogs,
  } = useBattle(playerDTO, opponent);

  const [hitEffect, setHitEffect] = useState<Set<"player1" | "player2">>(
    new Set()
  );
  const [selectedEffect, setSelectedEffect] = useState<ActiveEffect | null>(
    null
  );
  const [nexEvoDisplay, setNexEvoDisplay] = useState<{
    nexianName: string;
    newStage: number;
    newSkillName: string;
  } | null>(null);
  const [cardsOffset, setCardsOffset] = useState(0);
  // Etapa 2.3: mira no humano (botão de oportunidade) e em quem
  // materializar o equipamento (parceiro ou humano).
  const [targetHuman, setTargetHuman] = useState(false);
  const [wearerKind, setWearerKind] = useState<"nexian" | "human">("nexian");
  const [rewards, setRewards] = useState<{
    xp: number;
    drop: string | null;
    levelsGained: number;
    newLevel: number;
  } | null>(null);
  const [cardChoices, setCardChoices] = useState<NexianCard[]>([]);
  const [chosenCard, setChosenCard] = useState<string | null>(null);
  const prevHpRef = useRef<{ player1: number; player2: number } | null>(null);
  const prevStageRef = useRef<{ player1: number; player2: number } | null>(
    null
  );
  const historyEndRef = useRef<HTMLDivElement>(null);
  const rewardsApplied = useRef(false);

  const battleOver = isBattleOver();
  const winner = battleOver ? getWinner() : null;

  useEffect(() => {
    startBattle();
  }, [startBattle]);

  useEffect(() => {
    if (!battleState) return;
    const p1Hp = battleState.player1.activeNexian.stats.hp;
    const p2Hp = battleState.player2.activeNexian.stats.hp;
    let cleanup: (() => void) | undefined;
    if (prevHpRef.current) {
      const newHit = new Set<"player1" | "player2">();
      if (p1Hp < prevHpRef.current.player1) newHit.add("player1");
      if (p2Hp < prevHpRef.current.player2) newHit.add("player2");
      if (newHit.size > 0) {
        setHitEffect(newHit);
        const t = setTimeout(() => setHitEffect(new Set()), 600);
        cleanup = () => clearTimeout(t);
      }
    }
    prevHpRef.current = { player1: p1Hp, player2: p2Hp };
    return cleanup;
  }, [battleState]);

  useEffect(() => {
    if (!battleState) return;
    const s2 = battleState.player2.activeNexian.stage;
    if (prevStageRef.current && s2 > prevStageRef.current.player2) {
      const skills = battleState.player2.activeNexian.skills;
      setNexEvoDisplay({
        nexianName: battleState.player2.activeNexian.name,
        newStage: s2,
        newSkillName:
          skills[skills.length - 1]?.name ?? "nova técnica",
      });
    }
    prevStageRef.current = {
      player1: battleState.player1.activeNexian.stage,
      player2: s2,
    };
  }, [battleState]);

  useEffect(() => {
    if (!nexEvoDisplay) return;
    const t = setTimeout(() => setNexEvoDisplay(null), 3200);
    return () => clearTimeout(t);
  }, [nexEvoDisplay]);

  useEffect(() => {
    historyEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [battleLogs]);

  useEffect(() => {
    if (winner !== "player1" || !player || rewardsApplied.current) return;
    rewardsApplied.current = true;

    const xp = calcBattleXP(battleState!.round);
    const drop = rollBattleDrop(battleState!.player2.activeNexian.people);

    const { levelsGained, newLevel } = player.mainNexian.gainExp(xp);
    if (drop) player.addItem(drop, 1);
    player.registerWin();

    setRewards({ xp, drop, levelsGained, newLevel });
    setCardChoices(rollCardRewards(3));

    createPlayer({
      id: player.id,
      name: player.name,
      nexianSquad: player.nexianSquad,
      deckBattle: player.deckBattle,
      mana: player.mana,
      bag: player.bag,
      nexiansAcquired: player.nexiansAcquired,
      cardsAcquired: player.cardsAcquired,
      battleWins: player.battleWins,
    });
  }, [winner]);

  if (!battleState || !isBattleActive) return <div>Carregando batalha...</div>;

  const p1 = battleState.player1;
  const p2 = battleState.player2;
  const isHit1 = hitEffect.has("player1");
  const isHit2 = hitEffect.has("player2");

  const handleChooseRewardCard = (card: NexianCard) => {
    if (chosenCard) return;
    player.addCard(card);
    setChosenCard(card.name);
    createPlayer({
      id: player.id,
      name: player.name,
      nexianSquad: player.nexianSquad,
      deckBattle: player.deckBattle,
      mana: player.mana,
      bag: player.bag,
      nexiansAcquired: player.nexiansAcquired,
      cardsAcquired: player.cardsAcquired,
      battleWins: player.battleWins,
    });
  };

  const opportunity = battleState.humanTargetOpportunity.player1;
  const opponentOpportunity = battleState.humanTargetOpportunity.player2;
  const pending = battleState.pendingReaction;
  const pendingForPlayer = pending?.defender === "player1" ? pending : null;

  const handleSkillClick = (skill: Skill) => {
    if (battleState.currentTurn !== "player1" || isAITThinking || battleOver)
      return;
    const aimHuman =
      !skill.healPercent &&
      ((targetHuman && opportunity.available) ||
        p2.activeNexian.stats.hp <= 0);
    executeAction({
      type: "skill",
      player: "player1",
      skill,
      targetKind: aimHuman ? "human" : "nexian",
    });
    setTargetHuman(false);
  };

  const handleCardClick = (card: NexianCard) => {
    if (battleState.currentTurn !== "player1" || isAITThinking || battleOver)
      return;
    executeAction({ type: "card", player: "player1", card, wearerKind });
  };

  const handlePassClick = () => {
    if (battleState.currentTurn !== "player1" || isAITThinking || battleOver)
      return;
    executeAction({ type: "pass", player: "player1" });
  };

  const isPlayerTurn =
    battleState.currentTurn === "player1" &&
    !isAITThinking &&
    !battleOver &&
    !pending;

  // Evolução: sinergia 100, 3 de mana, uma vez por batalha (difícil).
  const canP1Evolve =
    isPlayerTurn &&
    !battleState.evolvedThisBattle.player1 &&
    p1.activeNexian.stage < 4 &&
    battleState.battleSynergy["player1"] >= 100 &&
    p1.mana >= 3;

  const handleEvolution = () => {
    if (!canP1Evolve) return;
    const nexian = p1.activeNexian;
    const nextStage = nexian.stage + 1;
    const skills = nexian.skills;
    triggerEvolution();
    setNexEvoDisplay({
      nexianName: nexian.name,
      newStage: nextStage,
      newSkillName:
        skills[skills.length - 1]?.name ?? "nova técnica",
    });
  };

  const allCards = getAvailableCards("player1");
  const visibleCards = allCards.slice(
    cardsOffset,
    cardsOffset + CARDS_PER_PAGE
  );
  const canPrev = cardsOffset > 0;
  const canNext = cardsOffset + CARDS_PER_PAGE < allCards.length;

  // Feed central: últimas mensagens dos últimos 3 logs (max 5 entradas)
  const recentFeedMessages = battleLogs
    .slice(-3)
    .flatMap((log) =>
      log.messages.map((text, mi) => ({ id: `${log.id}-${mi}`, text, turn: log.turn }))
    )
    .slice(-5);

  // Group logs by round
  const groupedLogs = battleLogs.reduce<
    { round: number; logs: typeof battleLogs }[]
  >((acc, log) => {
    const existing = acc.find((g) => g.round === log.round);
    if (existing) existing.logs.push(log);
    else acc.push({ round: log.round, logs: [log] });
    return acc;
  }, []);

  // Stat bar helper
  const StatBar = ({
    label,
    value,
    max,
    fillClass,
    icon,
  }: {
    label: string;
    value: number;
    max: number;
    fillClass: string;
    icon?: string;
  }) => (
    <div className={styles.statBarRow}>
      <div className={styles.statBarLabel}>
        {icon && <span>{icon}</span>}
        <span>{label}</span>
      </div>
      <div className={styles.statBarTrack}>
        <div
          className={fillClass}
          style={{
            width: `${Math.max(0, Math.min(100, (value / max) * 100))}%`,
          }}
        />
      </div>
      <span className={styles.statBarValue}>
        {Math.ceil(value)} / {max}
      </span>
    </div>
  );

  // Mana droplets helper: current / round cap (rising curve)
  const ManaDroplets = ({ mana, cap }: { mana: number; cap: number }) => (
    <div className={styles.manaRow}>
      <span className={styles.manaLabel}>
        MANA {mana}/{cap}
        {cap < MAX_MANA_DISPLAY ? ` (próximo round: ${cap + 1})` : ""}
      </span>
      <div className={styles.manaDroplets}>
        {Array.from({ length: MAX_MANA_DISPLAY }).map((_, i) => (
          <span
            key={i}
            className={
              i < mana
                ? styles.manaDropFilled
                : i < cap
                  ? styles.manaDropCap
                  : styles.manaDropEmpty
            }
          >
            💧
          </span>
        ))}
      </div>
    </div>
  );

  // Yu-Gi-Oh field: one visible card per body slot, with duration counter.
  const EquipmentSlots = ({
    equipment,
  }: {
    equipment: ActiveEffect[];
  }) => (
    <div className={styles.equipmentSlots}>
      {SLOT_ORDER.map((slot) => {
        const item = equipment.find(
          (e) =>
            e.slot === slot ||
            (e.twoHanded && (slot === "rightHand" || slot === "leftHand"))
        );
        const counter =
          item?.remainingTurns === "all" ? "∞" : item?.remainingTurns;
        return (
          <div
            key={slot}
            className={`${styles.equipmentSlot} ${
              item ? styles.equipmentSlotFilled : styles.equipmentSlotEmpty
            }`}
            title={
              item
                ? `${item.cardName} — ${SLOT_LABELS[slot]}${item.twoHanded ? " (duas mãos)" : ""}: ${item.description}`
                : `${SLOT_LABELS[slot]} vazio`
            }
          >
            <span className={styles.equipmentSlotIcon}>{SLOT_ICONS[slot]}</span>
            <span className={styles.equipmentSlotName}>
              {item ? item.cardName : SLOT_LABELS[slot]}
            </span>
            {item && (
              <span
                className={`${styles.equipmentCounter} ${
                  counter === 1 ? styles.equipmentCounterLast : ""
                }`}
              >
                {counter}
              </span>
            )}
            {item?.barrier !== undefined && item.barrier > 0 && (
              <span className={styles.equipmentBarrier}>
                🔰{Math.round(item.barrier)}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );

  // Humano em campo: HP, equipamento dele e a conta de velocidade.
  const HumanPanel = ({ side }: { side: "player1" | "player2" }) => {
    const human = battleState.humans[side];
    const opp =
      side === "player1" ? opportunity : opponentOpportunity;
    const diffLabel = `${opp.difference >= 0 ? "+" : ""}${opp.difference}`;
    return (
      <div className={styles.humanPanel}>
        <div className={styles.humanTitle}>
          🧑 Humano · {human.name}
          {human.stats.hp <= 0 ? " ☠️" : ""}
        </div>
        <StatBar
          label="HP humano"
          value={human.stats.hp}
          max={human.stats.hpMax}
          icon="❤️"
          fillClass={`${styles.hpBarFill} ${
            human.stats.hp / human.stats.hpMax < 0.25
              ? styles.hpLow
              : human.stats.hp / human.stats.hpMax < 0.5
                ? styles.hpMid
                : ""
          }`}
        />
        <EquipmentSlots equipment={battleState.humanEquipment[side]} />
        <div
          className={`${styles.velAccount} ${
            opp.available ? styles.velAccountOpen : ""
          }`}
        >
          {opp.exposed
            ? side === "player1"
              ? "🎯 Parceiro oponente caiu: humano é alvo comum"
              : "⚠️ Seu parceiro caiu: seu humano é alvo comum"
            : side === "player1"
              ? `vel ${opp.attackerVel} − ${opp.defenderVel} = ${diffLabel} p/ o humano (precisa ≥ +${opp.threshold})`
              : opp.available
                ? `⚠️ Conta aberta contra seu humano: vel ${opp.attackerVel} − ${opp.defenderVel} = ${diffLabel}`
                : `Guarda do seu humano: vel ${opp.attackerVel} − ${opp.defenderVel} = ${diffLabel} (abre em +${opp.threshold})`}
        </div>
      </div>
    );
  };

  return (
    <div className={styles.arenaContainer}>
      {/* ── Overlays ─────────────────────────────── */}
      <AnimatePresence>
        {battleOver && (
          <motion.div
            className={styles.battleEndOverlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            <motion.div
              className={styles.battleEndCard}
              initial={{ scale: 0.4, y: 80 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 220, damping: 18 }}
            >
              {winner === "player1" ? (
                <>
                  <div className={styles.resultIcon}>👑</div>
                  <h2 className={styles.victoryText}>VITÓRIA!</h2>
                  <p className={styles.resultSub}>
                    {p1.name} dominou a batalha!
                  </p>
                  {rewards && (
                    <motion.div
                      className={styles.rewardSection}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.4 }}
                    >
                      <h3 className={styles.rewardTitle}>RECOMPENSAS</h3>
                      <div className={styles.rewardItems}>
                        <span className={styles.rewardXP}>✨ +{rewards.xp} EXP</span>
                        {rewards.drop && (
                          <span className={styles.rewardDrop}>📦 {rewards.drop}</span>
                        )}
                        {rewards.levelsGained > 0 && (
                          <span className={styles.rewardLevel}>
                            ⬆ NÍVEL {rewards.newLevel}!
                          </span>
                        )}
                      </div>
                    </motion.div>
                  )}
                  {cardChoices.length > 0 && !chosenCard && (
                    <div className={styles.cardRewardSection}>
                      <h3 className={styles.rewardTitle}>
                        ESCOLHA 1 CARTA PARA SUA COLEÇÃO
                      </h3>
                      <div className={styles.cardRewardChoices}>
                        {cardChoices.map((card) => (
                          <div key={card.name} className={styles.cardRewardOption}>
                            <Card
                              card={card}
                              variant="collection"
                              onClick={() => handleChooseRewardCard(card)}
                            />
                            {isCorruptedCard(card) && (
                              <span className={styles.corruptedBadge}>
                                ☠️ CORROMPIDA
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                      <button
                        className={styles.skipRewardButton}
                        onClick={() => setChosenCard("skipped")}
                      >
                        Pular recompensa
                      </button>
                    </div>
                  )}
                  {chosenCard && chosenCard !== "skipped" && (
                    <p className={styles.chosenCardText}>
                      🃏 {chosenCard} entrou para sua coleção! Monte o deck no
                      painel de cartas.
                    </p>
                  )}
                </>
              ) : winner === "player2" ? (
                <>
                  <div className={styles.resultIcon}>💀</div>
                  <h2 className={styles.defeatText}>DERROTA!</h2>
                  <p className={styles.resultSub}>
                    {p2.name} venceu desta vez...
                  </p>
                </>
              ) : (
                <>
                  <div className={styles.resultIcon}>⚖️</div>
                  <h2 className={styles.victoryText}>EMPATE!</h2>
                  <p className={styles.resultSub}>Ambos caíram juntos!</p>
                </>
              )}
              {battleState.endReason && (
                <p className={styles.resultSub}>{battleState.endReason}</p>
              )}
              <div className={styles.resultStats}>
                <span>Round final: {battleState.round}</span>
              </div>
              <div className={styles.battleEndActions}>
                <button
                  className={styles.rematchButton}
                  onClick={onRematch}
                  disabled={winner === "player1" && cardChoices.length > 0 && !chosenCard}
                >
                  ⚔️ Revanche
                </button>
                <button
                  className={styles.chooseButton}
                  onClick={onChooseOpponent}
                  disabled={winner === "player1" && cardChoices.length > 0 && !chosenCard}
                >
                  ⚔️ Outro Oponente
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedEffect && (
          <motion.div
            className={styles.effectOverlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedEffect(null)}
          >
            <motion.div
              className={styles.effectPopup}
              initial={{ scale: 0.8, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.8, y: 20 }}
              transition={{ type: "spring", stiffness: 300, damping: 22 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className={styles.effectPopupHeader}>
                <span>
                  {getEffectIcon(selectedEffect.name)} {selectedEffect.name}
                </span>
                <button
                  className={styles.effectPopupClose}
                  onClick={() => setSelectedEffect(null)}
                >
                  ✕
                </button>
              </div>
              {selectedEffect.description && (
                <p className={styles.effectPopupDesc}>
                  {selectedEffect.description}
                </p>
              )}
              <div className={styles.effectPopupTurns}>
                ⏱{" "}
                {selectedEffect.remainingTurns === "all"
                  ? "Permanente"
                  : `${selectedEffect.remainingTurns} turno(s) restante(s)`}
              </div>
              {selectedEffect.statsChanges.length > 0 && (
                <div className={styles.effectPopupStats}>
                  <span className={styles.effectPopupStatsTitle}>
                    Efeitos nos stats:
                  </span>
                  {selectedEffect.statsChanges.map((change, i) => (
                    <div
                      key={i}
                      className={
                        change.value > 0 ? styles.statPos : styles.statNeg
                      }
                    >
                      {change.stat}: {change.value > 0 ? "+" : ""}
                      {change.value}
                      {change.type === "percentage" ? "%" : ""}
                    </div>
                  ))}
                </div>
              )}
              {selectedEffect.statsChanges.length === 0 && (
                <div className={styles.effectPopupStatus}>
                  Efeito de status ativo
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {nexEvoDisplay && (
          <motion.div
            className={styles.nexEvoOverlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            <motion.div
              className={styles.nexEvoCard}
              initial={{ scale: 0.3, y: 80, rotate: -4 }}
              animate={{ scale: 1, y: 0, rotate: 0 }}
              exit={{ scale: 0.85, y: -40, opacity: 0 }}
              transition={{ type: "spring", stiffness: 280, damping: 22 }}
            >
              <div className={styles.nexEvoTitle}>⚡ NEX EVOLUTION! ⚡</div>
              <div className={styles.nexEvoNexianName}>
                {nexEvoDisplay.nexianName}
              </div>
              <div className={styles.nexEvoStage}>
                Estágio {nexEvoDisplay.newStage}
              </div>
              <div className={styles.nexEvoNewSkill}>
                🌟 Nova habilidade:{" "}
                <strong>{nexEvoDisplay.newSkillName}</strong>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>


      {/* ── Main Content ─────────────────────────── */}
      <div className={styles.battleMain}>
        {/* ── ARENA title bar ── */}
        <div className={styles.arenaTitleBar}>
          <div className={styles.arenaTitleDecor} />
          <span className={styles.arenaTitleText}>ARENA</span>
          <div className={styles.arenaTitleDecor} />
        </div>

        {/* ── Player header row ── */}
        <div className={styles.playerHeaderRow}>
          <div className={styles.playerHeaderLeft}>
            <span
              className={styles.playerHeaderElem}
              style={{
                color: ELEMENT_META[p1.activeNexian.element]?.color,
                background: `${ELEMENT_META[p1.activeNexian.element]?.color}22`,
                borderColor: `${
                  ELEMENT_META[p1.activeNexian.element]?.color
                }55`,
              }}
            >
              {ELEMENT_META[p1.activeNexian.element]?.emoji}
            </span>
            <div className={styles.playerHeaderInfo}>
              <h2 className={styles.nexianName}>{p1.activeNexian.name}</h2>
            </div>
          </div>

          <div className={styles.roundBadgeCenter}>
            ROUND {battleState.round}
          </div>

          <div className={styles.playerHeaderRight}>
            <div className={styles.playerHeaderInfo}>
              <h2 className={`${styles.nexianName} ${styles.nexianNameRight}`}>
                {p2.activeNexian.name}
              </h2>
            </div>
            <span
              className={styles.playerHeaderElem}
              style={{
                color: ELEMENT_META[p2.activeNexian.element]?.color,
                background: `${ELEMENT_META[p2.activeNexian.element]?.color}22`,
                borderColor: `${
                  ELEMENT_META[p2.activeNexian.element]?.color
                }55`,
              }}
            >
              {ELEMENT_META[p2.activeNexian.element]?.emoji}
            </span>
          </div>
        </div>

        {/* ── Fila do round: ordem por velocidade, ×2 = ação extra ── */}
        <div className={styles.turnQueue} aria-label="Ordem do round">
          <span className={styles.turnQueueLabel}>Ordem:</span>
          {battleState.turnQueue.map((entry, index) => {
            const nexian =
              entry.side === "player1" ? p1.activeNexian : p2.activeNexian;
            return (
              <span key={index} className={styles.turnQueueItemWrap}>
                {index > 0 && <span className={styles.turnQueueArrow}>→</span>}
                <span
                  className={`${styles.turnQueueItem} ${
                    entry.current ? styles.turnQueueCurrent : ""
                  } ${entry.acted ? styles.turnQueueActed : ""} ${
                    entry.extra ? styles.turnQueueExtra : ""
                  }`}
                  title={
                    entry.extra
                      ? "Ação extra: velocidade dobrada, sinergia pela metade"
                      : `vel ${nexian.getEffectiveStat("vel")}`
                  }
                >
                  {nexian.name}
                  {entry.extra ? " ×2" : ""}
                </span>
              </span>
            );
          })}
          <span
            className={styles.enemyIntent}
            title={
              battleState.enemyIntentExact
                ? "Instinto Ferani: intenção exata do inimigo"
                : "Alvo provável do inimigo neste round"
            }
          >
            🎯 {battleState.enemyIntentExact ? "Intenção" : "Provável"}:{" "}
            {battleState.enemyIntent === "human"
              ? "seu humano"
              : battleState.enemyIntent === "heal"
                ? "curar a dupla"
                : "seu nexian"}
          </span>
        </div>
        {battleState.isExtraActionTurn && !battleOver && (
          <div className={styles.extraActionBanner}>
            ⚡ Ação extra de{" "}
            {battleState.currentTurn === "player1"
              ? p1.activeNexian.name
              : p2.activeNexian.name}{" "}
            (velocidade dobrada — sinergia gerada pela metade)
          </div>
        )}

        {/* ── Battle Area (images + VS) ── */}
        <div className={styles.battleArea}>
          <div
            className={`${styles.nexianImageFrame} ${
              isHit1 ? styles.hitEffect : ""
            }`}
          >
            <img
              src={`/assets/${p1.activeNexian.name.toLowerCase()}.jpg`}
              onError={(e) => {
                (e.target as HTMLImageElement).src = "/assets/default.png";
              }}
              alt={p1.activeNexian.name}
              className={styles.nexianImg}
            />
          </div>

          <div className={styles.centerArena}>
            <div className={styles.vsLabel}>VS</div>
          </div>

          <div
            className={`${styles.nexianImageFrame} ${
              isHit2 ? styles.hitEffect : ""
            }`}
          >
            <img
              src={`/assets/${p2.activeNexian.name.toLowerCase()}.jpg`}
              onError={(e) => {
                (e.target as HTMLImageElement).src = "/assets/default.png";
              }}
              alt={p2.activeNexian.name}
              className={`${styles.nexianImg} ${styles.nexianImgFlipped}`}
            />
          </div>
        </div>

        {/* ── Stats Row ── */}
        <div className={styles.statsRow}>
          <div className={styles.nexianStatsPanel}>
            <HumanPanel side="player1" />
            <div className={styles.nexianElemRow}>
              <span
                className={styles.nexianElemBadge}
                style={{
                  color: ELEMENT_META[p1.activeNexian.element]?.color,
                  background: `${
                    ELEMENT_META[p1.activeNexian.element]?.color
                  }22`,
                  borderColor: `${
                    ELEMENT_META[p1.activeNexian.element]?.color
                  }55`,
                }}
              >
                {ELEMENT_META[p1.activeNexian.element]?.emoji}{" "}
                {ELEMENT_META[p1.activeNexian.element]?.label}
              </span>
              <span className={styles.nexianElemWeakLabel}>fraqueza:</span>
              {getWeaknesses(p1.activeNexian.element).map((w) => (
                <span
                  key={w}
                  className={styles.nexianElemWeakIcon}
                  title={ELEMENT_META[w]?.label}
                  style={{ color: ELEMENT_META[w]?.color }}
                >
                  {ELEMENT_META[w]?.emoji}
                </span>
              ))}
            </div>
            <StatBar
              label="HP"
              value={p1.activeNexian.stats.hp}
              max={p1.activeNexian.stats.hpMax}
              icon="❤️"
              fillClass={`${styles.hpBarFill} ${
                p1.activeNexian.stats.hp / p1.activeNexian.stats.hpMax < 0.25
                  ? styles.hpLow
                  : p1.activeNexian.stats.hp / p1.activeNexian.stats.hpMax < 0.5
                  ? styles.hpMid
                  : ""
              }`}
            />
            {(() => {
              const synVal = battleState.battleSynergy["player1"];
              const synFull = synVal >= 100;
              const evolved = battleState.evolvedThisBattle.player1;
              const active = battleState.evolutionActive.player1;
              return (
                <StatBar
                  label={`Sinergia (+${Math.floor(synVal / 10)}% atk/def)${active ? " ⚡ evoluído" : evolved ? " (evolução usada)" : synFull ? " ✨" : ""}`}
                  value={synVal}
                  max={100}
                  icon="💜"
                  fillClass={`${styles.synergyBarFill} ${
                    synFull ? styles.synergyFull : ""
                  }`}
                />
              );
            })()}
            <ManaDroplets mana={p1.mana} cap={battleState.manaCap} />
            <EquipmentSlots equipment={battleState.equipment.player1} />
            {p1.activeNexian.activeEffects.some((e) => !e.slot) && (
              <div className={styles.effectsList}>
                {p1.activeNexian.activeEffects
                  .filter((e) => !e.slot)
                  .map((e) => (
                  <button
                    key={e.name}
                    className={`${styles.effectBadge} ${getEffectStyle(e)}`}
                    onClick={() => setSelectedEffect(e)}
                  >
                    {getEffectIcon(e.name)}{" "}
                    {e.remainingTurns === "all" ? "∞" : `${e.remainingTurns}t`}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className={styles.statsCenterFeed}>
            <AnimatePresence initial={false}>
              {isAITThinking && (
                <motion.div
                  key="ai-thinking"
                  className={styles.feedAIThinking}
                  initial={{ opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.88 }}
                  transition={{ duration: 0.2 }}
                >
                  ⚔️ Oponente pensando...
                </motion.div>
              )}
              {recentFeedMessages.map(({ id, text, turn }) => (
                <motion.div
                  key={id}
                  className={`${styles.feedMsg} ${
                    turn === "player1" ? styles.feedMsgPlayer : styles.feedMsgAI
                  }`}
                  initial={{ opacity: 0, x: turn === "player1" ? -12 : 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.22 }}
                >
                  {text}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          <div className={styles.nexianStatsPanel}>
            <HumanPanel side="player2" />
            <div className={styles.nexianElemRow}>
              <span
                className={styles.nexianElemBadge}
                style={{
                  color: ELEMENT_META[p2.activeNexian.element]?.color,
                  background: `${
                    ELEMENT_META[p2.activeNexian.element]?.color
                  }22`,
                  borderColor: `${
                    ELEMENT_META[p2.activeNexian.element]?.color
                  }55`,
                }}
              >
                {ELEMENT_META[p2.activeNexian.element]?.emoji}{" "}
                {ELEMENT_META[p2.activeNexian.element]?.label}
              </span>
              <span className={styles.nexianElemWeakLabel}>fraqueza:</span>
              {getWeaknesses(p2.activeNexian.element).map((w) => (
                <span
                  key={w}
                  className={styles.nexianElemWeakIcon}
                  title={ELEMENT_META[w]?.label}
                  style={{ color: ELEMENT_META[w]?.color }}
                >
                  {ELEMENT_META[w]?.emoji}
                </span>
              ))}
            </div>
            <StatBar
              label="HP"
              value={p2.activeNexian.stats.hp}
              max={p2.activeNexian.stats.hpMax}
              icon="❤️"
              fillClass={`${styles.hpBarFill} ${
                p2.activeNexian.stats.hp / p2.activeNexian.stats.hpMax < 0.25
                  ? styles.hpLow
                  : p2.activeNexian.stats.hp / p2.activeNexian.stats.hpMax < 0.5
                  ? styles.hpMid
                  : ""
              }`}
            />
            {(() => {
              const synVal = battleState.battleSynergy["player2"];
              const synFull = synVal >= 100;
              const evolved = battleState.evolvedThisBattle.player2;
              const active = battleState.evolutionActive.player2;
              return (
                <StatBar
                  label={`Sinergia (+${Math.floor(synVal / 10)}% atk/def)${active ? " ⚡ evoluído" : evolved ? " (evolução usada)" : synFull ? " ✨" : ""}`}
                  value={synVal}
                  max={100}
                  icon="💜"
                  fillClass={`${styles.synergyBarFill} ${
                    synFull ? styles.synergyFull : ""
                  }`}
                />
              );
            })()}
            <ManaDroplets mana={p2.mana} cap={battleState.manaCap} />
            <EquipmentSlots equipment={battleState.equipment.player2} />
            {p2.activeNexian.activeEffects.some((e) => !e.slot) && (
              <div className={styles.effectsList}>
                {p2.activeNexian.activeEffects
                  .filter((e) => !e.slot)
                  .map((e) => (
                  <button
                    key={e.name}
                    className={`${styles.effectBadge} ${getEffectStyle(e)}`}
                    onClick={() => setSelectedEffect(e)}
                  >
                    {getEffectIcon(e.name)}{" "}
                    {e.remainingTurns === "all" ? "∞" : `${e.remainingTurns}t`}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Bottom: Actions ── */}
        <div className={styles.actionsArea}>
          {/* Cards Section */}
          <div className={styles.cardsSection}>
            <div className={styles.sectionHeader}>
              <div className={styles.sectionDivider} />
              <span className={styles.sectionTitle}>CARTAS</span>
              <div className={styles.sectionDivider} />
            </div>

            <div className={styles.wearerToggle}>
              <span>Materializar em:</span>
              <button
                className={`${styles.wearerBtn} ${wearerKind === "nexian" ? styles.wearerBtnActive : ""}`}
                onClick={() => setWearerKind("nexian")}
              >
                Parceiro
              </button>
              <button
                className={`${styles.wearerBtn} ${wearerKind === "human" ? styles.wearerBtnActive : ""}`}
                onClick={() => setWearerKind("human")}
                title="Equipar o humano é uso de morte iminente: quase sempre vale mais equipar o parceiro."
              >
                Humano (emergência)
              </button>
            </div>

            <div className={styles.cardsContainer}>
              <button
                className={styles.cardsNavBtn}
                onClick={() =>
                  setCardsOffset((o) => Math.max(0, o - CARDS_PER_PAGE))
                }
                disabled={!canPrev}
              >
                {"<<"}
              </button>

              <div className={styles.cardsRow}>
                <AnimatePresence mode="popLayout">
                  {visibleCards.map((card) => {
                    const noMana = card.manaCost > p1.mana;
                    const wrongWearer =
                      (card.target === "partner" && wearerKind !== "nexian") ||
                      (card.target === "human" && wearerKind !== "human");
                    const cardDisabled =
                      !isPlayerTurn ||
                      noMana ||
                      wrongWearer ||
                      battleState.materializedThisRound.player1;
                    return (
                      <motion.button
                        key={card.name}
                        layout
                        initial={{ opacity: 0, y: 20, scale: 0.85 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -90, scale: 0.25, rotate: -12 }}
                        transition={{ duration: 0.32, ease: "easeOut" }}
                        whileTap={cardDisabled ? {} : { scale: 0.92 }}
                        onClick={() => handleCardClick(card)}
                        className={`${styles.cardAction} ${
                          noMana ? styles.cardNoMana : ""
                        }`}
                        disabled={cardDisabled}
                        title={
                          wrongWearer
                            ? card.target === "human"
                              ? "Só pode ser materializado no humano"
                              : "Só pode ser materializado no parceiro"
                            : noMana
                            ? `Mana insuficiente: custa ${card.manaCost}, você tem ${p1.mana} (teto do round ${battleState.manaCap})`
                            : battleState.materializedThisRound.player1
                              ? "Você já materializou um equipamento neste round"
                              : card.description
                        }
                      >
                        <Card card={card} disabled={cardDisabled} />
                      </motion.button>
                    );
                  })}
                </AnimatePresence>
                {allCards.length === 0 && (
                  <div className={styles.noCards}>Nenhuma carta disponível</div>
                )}
              </div>

              <button
                className={styles.cardsNavBtn}
                onClick={() => setCardsOffset((o) => o + CARDS_PER_PAGE)}
                disabled={!canNext}
              >
                {">>"}
              </button>
            </div>

            <div className={styles.cardsHint}>
              {battleState.materializedThisRound.player1
                ? "Equipamento materializado neste round — o próximo vem no round seguinte."
                : `Mana ${p1.mana}/${battleState.manaCap}: monte a armadura peça a peça, 1 equipamento por round.`}
            </div>
          </div>

          {/* Skills + Pass Section */}
          <div className={styles.skillsSection}>
            <div className={styles.sectionHeader}>
              <div className={styles.sectionDivider} />
              <span className={styles.sectionTitle}>HABILIDADES</span>
              <div className={styles.sectionDivider} />
            </div>

            {isPlayerTurn && opportunity.available && (
              <button
                className={`${styles.targetHumanButton} ${targetHuman ? styles.targetHumanActive : ""}`}
                onClick={() => setTargetHuman((v) => !v)}
              >
                🎯 Atacar o humano
                {opportunity.exposed
                  ? " (sem guarda — alvo comum)"
                  : ` (vel ${opportunity.attackerVel} − ${opportunity.defenderVel} = +${opportunity.difference} ≥ +${opportunity.threshold})`}
                {targetHuman ? " — escolha a técnica" : ""}
              </button>
            )}
            {isPlayerTurn && !opportunity.available && p1.activeNexian.stats.hp > 0 && (
              <div className={styles.cardsHint}>
                Sem oportunidade de atacar o humano: vel {opportunity.attackerVel} − {opportunity.defenderVel} = {opportunity.difference >= 0 ? "+" : ""}{opportunity.difference} (precisa ≥ +{opportunity.threshold}).
              </div>
            )}
            {p1.activeNexian.stats.hp <= 0 && !battleOver && (
              <div className={styles.cardsHint}>
                Seu parceiro caiu: o humano ficou sozinho. Materialize proteção nele ou passe o turno.
              </div>
            )}

            <div className={styles.skillsList}>
              {getAvailableSkills("player1").map((skill) => {
                const elemColor =
                  ELEMENT_META[skill.element as NexianElement]?.color ??
                  "#c8a951";
                const elemEmoji =
                  ELEMENT_META[skill.element as NexianElement]?.emoji ?? "⚔️";
                return (
                  <button
                    key={skill.name}
                    className={styles.skillItem}
                    onClick={() => handleSkillClick(skill)}
                    disabled={!isPlayerTurn}
                  >
                    <div
                      className={styles.skillIcon}
                      style={{
                        background: `radial-gradient(circle at 35% 35%, ${elemColor}99, #0a0400)`,
                        boxShadow: `0 0 14px ${elemColor}55, inset 0 0 10px ${elemColor}22`,
                      }}
                    >
                      <span>{elemEmoji}</span>
                    </div>
                    <div className={styles.skillInfo}>
                      <span
                        className={styles.skillItemName}
                        style={{ color: elemColor }}
                      >
                        {skill.name.toUpperCase()}
                      </span>
                      <span className={styles.skillItemDesc}>
                        {skill.healPercent
                          ? `Restaura ${skill.healPercent}% do HP`
                          : `Causa ${skill.damage} de dano`}
                        {skill.grade > 0 ? ` · Grau ${["", "I", "II", "III", "IV"][skill.grade]}` : " · Físico"}.
                      </span>
                      <span className={styles.skillItemCooldown}>
                        {skill.turnCooldown > 0
                          ? `CD: ${skill.turnCooldown} turnos`
                          : "Sem cooldown"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {canP1Evolve && (
              <motion.button
                className={styles.nexEvoButton}
                onClick={handleEvolution}
                animate={{
                  boxShadow: [
                    "0 0 10px #a855f7, 0 0 20px #7c3aed",
                    "0 0 22px #ffd700, 0 0 40px #a855f7",
                    "0 0 10px #a855f7, 0 0 20px #7c3aed",
                  ],
                }}
                transition={{ duration: 1.4, repeat: Infinity }}
              >
                ⚡ NEX EVOLUTION! (3 de mana)
              </motion.button>
            )}
            {isPlayerTurn &&
              !battleState.evolvedThisBattle.player1 &&
              battleState.battleSynergy["player1"] >= 100 &&
              p1.mana < 3 && (
                <div className={styles.cardsHint}>
                  Sinergia 100! A evolução custa 3 de mana — você tem {p1.mana}.
                </div>
              )}

            <div className={styles.passSection}>
              <div className={styles.passSectionTitle}>PASSAR TURNO</div>
              <button
                className={styles.passButton}
                onClick={handlePassClick}
                disabled={!isPlayerTurn}
              >
                PASSAR TURNO {">>"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Janela de reação ─────────────────────── */}
      <AnimatePresence>
        {pendingForPlayer && !battleOver && (
          <motion.div
            className={styles.reactionOverlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className={styles.reactionCard}
              initial={{ scale: 0.85, y: 24 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 16 }}
              transition={{ type: "spring", stiffness: 300, damping: 24 }}
            >
              <h3 className={styles.reactionTitle}>⚠️ Janela de reação</h3>
              <p className={styles.reactionText}>
                {p2.activeNexian.name} declarou{" "}
                <strong>{pendingForPlayer.skill.name}</strong> contra{" "}
                {pendingForPlayer.targetKind === "human"
                  ? `seu humano ${battleState.humans.player1.name} (HP ${Math.ceil(battleState.humans.player1.stats.hp)}/${battleState.humans.player1.stats.hpMax})`
                  : `${p1.activeNexian.name} (HP ${Math.ceil(p1.activeNexian.stats.hp)}/${p1.activeNexian.stats.hpMax})`}
                : dano estimado ~{pendingForPlayer.estimatedDamage}.
              </p>
              {pendingForPlayer.canDefend && (
                <button
                  className={styles.reactionDefendBtn}
                  onClick={() => resolveReaction({ type: "defend" })}
                >
                  🛡️ {p1.activeNexian.name} defende o humano (recebe ~
                  {pendingForPlayer.defendDamageEstimate} de dano ×1,5, +15 de
                  sinergia)
                </button>
              )}
              {pendingForPlayer.reactiveCards.map((card) => (
                <button
                  key={card.name}
                  className={styles.reactionCardBtn}
                  onClick={() =>
                    resolveReaction({
                      type: "reactive",
                      card,
                      wearer: pendingForPlayer.targetKind,
                    })
                  }
                >
                  🔰 {card.name} ({card.manaCost} de mana, desconta do próximo
                  enchimento)
                </button>
              ))}
              <button
                className={styles.reactionPassBtn}
                onClick={() => resolveReaction({ type: "pass" })}
              >
                Não reagir — deixar acertar
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── History Sidebar ───────────────────────── */}
      <div className={styles.historyPanel}>
        <div className={styles.historyHeader}>
          <span className={styles.historyIcon}>📜</span>
          HISTÓRICO DE BATALHA
        </div>

        <div className={styles.historyContent}>
          {groupedLogs.length === 0 ? (
            <div className={styles.emptyHistory}>
              <p>Nenhuma ação ainda...</p>
              <p className={styles.emptySubtitle}>As ações aparecerão aqui</p>
            </div>
          ) : (
            groupedLogs.map(({ round, logs }) => (
              <div key={round}>
                <div className={styles.roundDivider}>ROUND {round}</div>
                <AnimatePresence initial={false}>
                  {logs.map((log) => (
                    <motion.div
                      key={log.id}
                      className={styles.logEntry}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.25 }}
                    >
                      <span
                        className={`${styles.logBadge} ${
                          log.turn === "player1"
                            ? styles.logBadgePlayer
                            : styles.logBadgeAI
                        }`}
                      >
                        {log.turn === "player1" ? "VOCÊ" : "IA"}
                      </span>
                      <div className={styles.logMessages}>
                        {log.messages.map((msg, i) => (
                          <p key={i} className={styles.logMessage}>
                            {msg}
                          </p>
                        ))}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            ))
          )}
          <div ref={historyEndRef} />
        </div>

        <button className={styles.clearLogBtn} onClick={clearLogs}>
          LIMPAR LOG
        </button>
      </div>
    </div>
  );
}
