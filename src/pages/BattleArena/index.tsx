import { useEffect, useMemo, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import styles from "./BattleArena.module.css";
import { useBattle } from "../../hooks/useBattle";
import type { Skill } from "../../core/types/NexianTypes";
import type {
  NexianCard,
  EquipmentSlot,
} from "../../core/types/CardsTypes";
import { SLOT_LABELS, PEOPLE_LABELS, PASSIVE_LABELS } from "../../ui/labels";
import { nexianArt, handleNexianArtError, shouldFlipArt } from "../../ui/nexianArt";
import {
  SlotIcon,
  ElementIcon,
  SwordsIcon,
  HourglassIcon,
  ScrollIcon,
  TargetIcon,
  SparkIcon,
  CrownIcon,
  SkullIcon,
  HumanIcon,
  WarningIcon,
  ExitIcon,
  RotateIcon,
} from "../../ui/icons";
import { stripEmoji } from "../../ui/logText";
import type { Player, PlayerProps } from "../../core/entities/Player";
import { usePlayer } from "../../contexts/PlayerContext";
import Card from "../../components/Card";
import type { ActiveEffect } from "../../core/types/EffectTypes";
import type { NexianElement } from "../../core/types/Types";
import { getWeaknesses } from "../../core/utils/elementChart";
import { calcBattleXP, rollBattleDrop } from "../../data/BattleDrops";
import { isCorruptedCard, rollCardRewards } from "../../core/services/CardReward";

/**
 * BattleArena — medieval dark layout from Humberto's reference:
 * gothic castle + blood moon full-screen, duelists face to face,
 * ornate corner plates (portrait, name, level, HP/synergy/mana bars),
 * VS crest top-center, elemental skills on the side rails, cards hidden
 * in a deck at the left that opens the hand, equipment strip at the
 * bottom, hourglass turn indicator and red end-turn button.
 * Mechanics untouched — presentation and UX only.
 */

const ELEMENT_META: Record<
  NexianElement,
  { color: string; label: string }
> = {
  fire: { color: "#c65a3a", label: "Fogo" },
  water: { color: "#5b93b8", label: "Água" },
  earth: { color: "#b08d3e", label: "Terra" },
  wind: { color: "#7fae9d", label: "Vento" },
  light: { color: "#cbb26a", label: "Luz" },
  darkness: { color: "#8d7bb8", label: "Trevas" },
  lightning: { color: "#c9b458", label: "Raio" },
  forest: { color: "#6d9a5f", label: "Floresta" },
  ice: { color: "#8fb4c4", label: "Gelo" },
};

/** Effect badge glyph: element line-icon or a generic spark. */
function EffectGlyph({ name }: { name: string }) {
  const n = name.toLowerCase();
  const element: NexianElement | null =
    n.includes("burn") || n.includes("fogo") || n.includes("chama")
      ? "fire"
      : n.includes("freeze") || n.includes("gelo") || n.includes("congel")
        ? "ice"
        : n.includes("paralyze") || n.includes("eletro")
          ? "lightning"
          : n.includes("blind") || n.includes("ceg") || n.includes("aura")
            ? "darkness"
            : n.includes("cura") || n.includes("vida") || n.includes("heal")
              ? "forest"
              : null;
  return element ? (
    <ElementIcon element={element} size={15} />
  ) : (
    <SparkIcon size={15} />
  );
}

function getEffectStyle(effect: ActiveEffect): string {
  if (effect.statsChanges.length === 0) return styles.effectStatus;
  const hasPos = effect.statsChanges.some((c) => c.value > 0);
  const hasNeg = effect.statsChanges.some((c) => c.value < 0);
  if (hasPos && hasNeg) return styles.effectMixed;
  return hasPos ? styles.effectPositive : styles.effectNegative;
}

const MAX_MANA_DISPLAY = 10;

const SLOT_ORDER: EquipmentSlot[] = [
  "head",
  "chest",
  "arms",
  "legs",
  "rightHand",
  "leftHand",
  "protection",
];
interface BattleArenaProps {
  opponent: PlayerProps;
  onRematch?: () => void;
  onChooseOpponent?: () => void;
  /** Leave mid-battle without reward or recorded result. */
  onLeaveBattle?: () => void;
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
  onLeaveBattle,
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
  const [targetHuman, setTargetHuman] = useState(false);
  const [wearerKind, setWearerKind] = useState<"nexian" | "human">("nexian");
  const [handOpen, setHandOpen] = useState(false);
  const [equipmentOpen, setEquipmentOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [rotateHintDismissed, setRotateHintDismissed] = useState(
    () =>
      typeof window !== "undefined" &&
      window.localStorage.getItem("nexus-rotate-hint-dismissed") === "1"
  );
  /** Floating combat feedback: damage/heal numbers + materialize labels. */
  const [floaters, setFloaters] = useState<
    {
      id: number;
      side: "player1" | "player2";
      kind: "damage" | "heal" | "materialize" | "humanDamage";
      text: string;
    }[]
  >([]);
  const [lungeSide, setLungeSide] = useState<"player1" | "player2" | null>(
    null
  );
  const floaterIdRef = useRef(0);
  const reducedMotion = useMemo(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    []
  );
  const [historyOpen, setHistoryOpen] = useState(false);
  const [rewards, setRewards] = useState<{
    xp: number;
    drop: string | null;
    levelsGained: number;
    newLevel: number;
  } | null>(null);
  const [cardChoices, setCardChoices] = useState<NexianCard[]>([]);
  const [chosenCard, setChosenCard] = useState<string | null>(null);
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

  const prevSnapshotRef = useRef<{
    hp: { player1: number; player2: number };
    humanHp: { player1: number; player2: number };
    gear: { player1: Set<string>; player2: Set<string> };
  } | null>(null);

  /**
   * Combat feedback from state deltas (presentation only): hit shake,
   * attacker lunge, floating damage/heal numbers, and a condensation
   * label when equipment materializes on a duo.
   */
  useEffect(() => {
    if (!battleState) return;
    const gearOf = (side: "player1" | "player2") =>
      new Set(
        [
          ...battleState.equipment[side].map((e) => e.cardName),
          ...battleState.humanEquipment[side].map((e) => e.cardName),
        ].filter((n): n is string => Boolean(n))
      );
    const snap = {
      hp: {
        player1: battleState.player1.activeNexian.stats.hp,
        player2: battleState.player2.activeNexian.stats.hp,
      },
      humanHp: {
        player1: battleState.humans.player1.stats.hp,
        player2: battleState.humans.player2.stats.hp,
      },
      gear: { player1: gearOf("player1"), player2: gearOf("player2") },
    };
    const prev = prevSnapshotRef.current;
    prevSnapshotRef.current = snap;
    if (!prev) return;

    const timers: ReturnType<typeof setTimeout>[] = [];
    const newFloaters: typeof floaters = [];
    const newHit = new Set<"player1" | "player2">();
    let lunger: "player1" | "player2" | null = null;

    (["player1", "player2"] as const).forEach((side) => {
      const delta = Math.round(snap.hp[side] - prev.hp[side]);
      if (delta < 0) {
        newHit.add(side);
        lunger = side === "player1" ? "player2" : "player1";
        newFloaters.push({
          id: ++floaterIdRef.current,
          side,
          kind: "damage",
          text: `${delta}`,
        });
      } else if (delta > 0) {
        newFloaters.push({
          id: ++floaterIdRef.current,
          side,
          kind: "heal",
          text: `+${delta}`,
        });
      }
      const humanDelta = Math.round(snap.humanHp[side] - prev.humanHp[side]);
      if (humanDelta < 0) {
        newFloaters.push({
          id: ++floaterIdRef.current,
          side,
          kind: "humanDamage",
          text: `humano ${humanDelta}`,
        });
      }
      snap.gear[side].forEach((name) => {
        if (!prev.gear[side].has(name)) {
          newFloaters.push({
            id: ++floaterIdRef.current,
            side,
            kind: "materialize",
            text: name,
          });
        }
      });
    });

    if (newHit.size > 0) {
      setHitEffect(newHit);
      timers.push(setTimeout(() => setHitEffect(new Set()), 600));
    }
    if (lunger && !reducedMotion) {
      setLungeSide(lunger);
      timers.push(setTimeout(() => setLungeSide(null), 520));
    }
    if (newFloaters.length > 0) {
      const ids = new Set(newFloaters.map((f) => f.id));
      setFloaters((cur) => [...cur.slice(-6), ...newFloaters]);
      timers.push(
        setTimeout(
          () => setFloaters((cur) => cur.filter((f) => !ids.has(f.id))),
          1500
        )
      );
    }
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    if (historyOpen)
      historyEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [battleLogs, historyOpen]);

  // Close the hand when it stops being the player's turn.
  useEffect(() => {
    if (battleState && battleState.currentTurn !== "player1")
      setHandOpen(false);
  }, [battleState?.currentTurn]);

  // A declared winner closes every combat prompt immediately.
  useEffect(() => {
    if (!battleOver) return;
    setTargetHuman(false);
    setHandOpen(false);
    setEquipmentOpen(false);
    setLeaveConfirmOpen(false);
  }, [battleOver]);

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

  if (!battleState || !isBattleActive)
    return <div className={styles.loading}>Carregando batalha...</div>;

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
      !skill.healPercent && targetHuman && opportunity.available;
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
    setHandOpen(false);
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
  const playableCount = allCards.filter(
    (c) => c.manaCost <= p1.mana
  ).length;
  const availableSkillNames = new Set(
    getAvailableSkills("player1").map((s) => s.name)
  );

  const recentFeedMessages = battleLogs
    .slice(-3)
    .flatMap((log) =>
      log.messages.map((text, mi) => ({
        id: `${log.id}-${mi}`,
        text,
        turn: log.turn,
      }))
    )
    .slice(-4);

  const groupedLogs = battleLogs.reduce<
    { round: number; logs: typeof battleLogs }[]
  >((acc, log) => {
    const existing = acc.find((g) => g.round === log.round);
    if (existing) existing.logs.push(log);
    else acc.push({ round: log.round, logs: [log] });
    return acc;
  }, []);

  /** Angled bar like the reference HP/MP plates, value inside. */
  const PlateBar = ({
    label,
    value,
    max,
    fillClass,
    text,
  }: {
    label: string;
    value: number;
    max: number;
    fillClass: string;
    text?: string;
  }) => (
    <div className={styles.plateBarRow}>
      <span className={styles.plateBarLabel}>{label}</span>
      <div className={styles.plateBarTrack}>
        <div
          className={fillClass}
          style={{
            width: `${Math.max(0, Math.min(100, (value / max) * 100))}%`,
          }}
        />
        <span className={styles.plateBarText}>
          {text ?? `${Math.ceil(value)} / ${max}`}
        </span>
      </div>
    </div>
  );

  /**
   * Ornate corner plate: framed portrait + name/level + bars.
   * Player top-left, opponent top-right (mirrored), as in the reference.
   * Bars: nexian HP (red), synergy (violet), human mana (blue) and the
   * human partner HP — the duo readable at a glance.
   */
  const CornerPlate = ({ side }: { side: "player1" | "player2" }) => {
    const owner = side === "player1" ? p1 : p2;
    const nexian = owner.activeNexian;
    const human = battleState.humans[side];
    const synVal = battleState.battleSynergy[side];
    const synFull = synVal >= 100;
    const evolved = battleState.evolvedThisBattle[side];
    const active = battleState.evolutionActive[side];
    const hpRatio = nexian.stats.hp / nexian.stats.hpMax;
    const opp = side === "player1" ? opportunity : opponentOpportunity;
    const diffLabel = `${opp.difference >= 0 ? "+" : ""}${opp.difference}`;
    return (
      <section
        className={`${styles.cornerPlate} ${
          side === "player1" ? styles.plateLeft : styles.plateRight
        } ${
          battleState.currentTurn === side && !battleOver
            ? styles.plateActive
            : ""
        }`}
        aria-label={
          side === "player1" ? "Sua dupla" : "Dupla oponente"
        }
      >
        <div className={styles.portraitFrame}>
          <img
            src={nexianArt(nexian.name, nexian.stage)}
            onError={(e) => handleNexianArtError(e, nexian.name)}
            alt={nexian.name}
            className={styles.portraitImg}
          />
          <span
            className={styles.portraitElement}
            title={`${ELEMENT_META[nexian.element]?.label}${
              nexian.secondaryElement
                ? ` + ${ELEMENT_META[nexian.secondaryElement]?.label}`
                : ""
            } · fraqueza: ${getWeaknesses(nexian.element)
              .map((w) => ELEMENT_META[w]?.label)
              .join(", ")}`}
            style={{
              color: ELEMENT_META[nexian.element]?.color,
              borderColor: ELEMENT_META[nexian.element]?.color,
            }}
          >
            <ElementIcon element={nexian.element} size={16} />
          </span>
        </div>
        <div className={styles.plateBody}>
          <div className={styles.plateNameRow}>
            <h2 className={styles.plateName}>{nexian.name}</h2>
            <span className={styles.plateLevel}>
              Lv. {nexian.level} · Est. {nexian.stage}
            </span>
          </div>
          <div className={styles.plateSub}>
            {PEOPLE_LABELS[nexian.people]} · {PASSIVE_LABELS[nexian.people]}{" "}
            · {ELEMENT_META[nexian.element]?.label}
            {nexian.secondaryElement
              ? ` + ${ELEMENT_META[nexian.secondaryElement]?.label}`
              : ""}
            {active
              ? " · evoluído"
              : evolved
                ? " · evolução usada"
                : synFull
                  ? " · sinergia cheia"
                  : ""}
          </div>
          <PlateBar
            label="HP"
            value={nexian.stats.hp}
            max={nexian.stats.hpMax}
            fillClass={`${styles.hpFill} ${
              hpRatio < 0.25 ? styles.hpLow : hpRatio < 0.5 ? styles.hpMid : ""
            }`}
          />
          <PlateBar
            label="SIN"
            value={synVal}
            max={100}
            text={`${Math.floor(synVal)}/100 · +${Math.floor(synVal / 10)}%`}
            fillClass={`${styles.synergyFill} ${synFull ? styles.synergyFull : ""}`}
          />
          <PlateBar
            label="MP"
            value={owner.mana}
            max={MAX_MANA_DISPLAY}
            text={`${owner.mana}/${battleState.manaCap}${
              battleState.manaCap < MAX_MANA_DISPLAY
                ? ` · próx ${battleState.manaCap + 1}`
                : ""
            }`}
            fillClass={styles.manaFill}
          />
          <div className={styles.humanRow}>
            <span className={styles.humanName}>
              <HumanIcon size={14} /> {human.name}
              {human.stats.hp <= 0 ? " (caído)" : ""}
            </span>
            <span className={styles.humanHpTrack}>
              <span
                className={styles.humanHpFill}
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, (human.stats.hp / human.stats.hpMax) * 100)
                  )}%`,
                }}
              />
            </span>
            <span className={styles.humanHpText}>
              {Math.ceil(human.stats.hp)}/{human.stats.hpMax}
            </span>
          </div>
          {battleState.humanEquipment[side].length > 0 && (
            <div className={styles.humanGear}>
              {battleState.humanEquipment[side].map((item) => (
                <span key={item.cardName} className={styles.humanGearChip}>
                  <SlotIcon slot={item.slot ?? "protection"} size={13} /> {item.cardName} ·{" "}
                  {item.remainingTurns === "all" ? "∞" : item.remainingTurns}
                </span>
              ))}
            </div>
          )}
          {opp.available && (
            <div className={`${styles.velAccount} ${styles.velAccountOpen}`}>
              {side === "player1"
                ? `Conta aberta: vel ${opp.attackerVel} − ${opp.defenderVel} = ${diffLabel} (≥ +${opp.threshold})`
                : `Conta aberta contra seu humano: ${diffLabel}`}
            </div>
          )}
          {nexian.activeEffects.some((e) => !e.slot) && (
            <div className={styles.effectsList}>
              {nexian.activeEffects
                .filter((e) => !e.slot)
                .map((e) => (
                  <button
                    key={e.name}
                    className={`${styles.effectBadge} ${getEffectStyle(e)}`}
                    onClick={() => setSelectedEffect(e)}
                  >
                    <EffectGlyph name={e.name} />{" "}
                    {e.remainingTurns === "all" ? "∞" : `${e.remainingTurns}t`}
                  </button>
                ))}
            </div>
          )}
        </div>
      </section>
    );
  };

  /**
   * Elemental skills rail, as in the reference: glowing circular icon +
   * dark name plaque. Player side is clickable (cooldown shown when a
   * technique is unavailable); opponent side is display-only.
   */
  const SkillRail = ({ side }: { side: "player1" | "player2" }) => {
    const nexian = side === "player1" ? p1.activeNexian : p2.activeNexian;
    const skills = nexian.skills;
    return (
      <nav
        className={`${styles.skillRail} ${
          side === "player1" ? styles.railLeft : styles.railRight
        } ${
          side === "player1" && (isPlayerTurn || pendingForPlayer)
            ? styles.railActive
            : ""
        }`}
        aria-label={
          side === "player1"
            ? "Suas habilidades elementais"
            : "Habilidades elementais do oponente"
        }
      >
        <div className={styles.railTitle}>
          {side === "player1" && pendingForPlayer ? (
            <>
              <HourglassIcon size={13} /> Reaja!
            </>
          ) : side === "player1" && isPlayerTurn ? (
            <>
              <HourglassIcon size={13} /> Seu turno
            </>
          ) : (
            "Habilidades Elementais"
          )}
        </div>
        <div className={styles.railSkills}>
          {skills.map((skill) => {
            const meta =
              ELEMENT_META[skill.element as NexianElement] ??
              ELEMENT_META.fire;
            const isPhysical = skill.grade === 0;
            const onCooldown =
              side === "player1" && !availableSkillNames.has(skill.name);
            const disabled =
              side !== "player1" || !isPlayerTurn || onCooldown;
            const detail = skill.healPercent
              ? `Cura ${skill.healPercent}%`
              : `${skill.damage} dano`;
            return (
              <button
                key={skill.name}
                className={`${styles.skillPlaque} ${
                  onCooldown ? styles.skillCooldown : ""
                } ${targetHuman && side === "player1" && !skill.healPercent ? styles.skillAiming : ""}`}
                onClick={() => side === "player1" && handleSkillClick(skill)}
                disabled={disabled}
                title={
                  side === "player1"
                    ? onCooldown
                      ? `${skill.name} em recarga`
                      : `${skill.name} — ${detail}${
                          skill.turnCooldown > 0
                            ? ` · recarga ${skill.turnCooldown} turnos`
                            : ""
                        }`
                    : `${skill.name} — ${detail}`
                }
              >
                <span
                  className={styles.skillOrb}
                  style={{
                    color: meta.color,
                    borderColor: meta.color,
                    boxShadow: `0 0 14px ${meta.color}66, inset 0 0 12px ${meta.color}44`,
                  }}
                >
                  {isPhysical ? <SwordsIcon size={22} /> : <ElementIcon element={skill.element as NexianElement} size={22} />}
                </span>
                <span className={styles.skillPlaqueBody}>
                  <span className={styles.skillPlaqueName}>{skill.name}</span>
                  <span className={styles.skillPlaqueDetail}>
                    {onCooldown
                      ? "em recarga"
                      : `${detail}${
                          skill.grade > 0
                            ? ` · Grau ${["", "I", "II", "III", "IV"][skill.grade]}`
                            : " · Físico"
                        }${skill.turnCooldown > 0 ? ` · CD ${skill.turnCooldown}` : ""}`}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        {side === "player1" && (
          <button
            className={styles.endTurnButton}
            onClick={handlePassClick}
            disabled={!isPlayerTurn}
            aria-label="Finalizar seu turno"
          >
            <HourglassIcon size={14} /> Finalizar turno
          </button>
        )}
      </nav>
    );
  };

  /** Continuous equipment: 7 body slots with duration counters. */
  const EquipmentRow = ({
    side,
    label,
  }: {
    side: "player1" | "player2";
    label: string;
  }) => (
    <div className={styles.equipmentRow}>
      <span className={styles.equipmentRowLabel}>{label}</span>
      <div className={styles.equipmentSlots}>
        {SLOT_ORDER.map((slot) => {
          const item = battleState.equipment[side].find(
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
              <span className={styles.equipmentSlotIcon}>
                <SlotIcon slot={slot} size={20} />
              </span>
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
                  <SlotIcon slot="protection" size={12} /> {Math.round(item.barrier)}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className={styles.arenaContainer}>
      {/* ── Battle end / rewards ─────────────────── */}
      <AnimatePresence>
        {battleOver && (
          <motion.div
            className={styles.overlay}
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
                  <div className={styles.resultIcon}><CrownIcon size={44} /></div>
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
                        <span className={styles.rewardChip}>
                          <SparkIcon size={15} /> +{rewards.xp} EXP
                        </span>
                        {rewards.drop && (
                          <span className={styles.rewardChip}>
                            {rewards.drop}
                          </span>
                        )}
                        {rewards.levelsGained > 0 && (
                          <span className={styles.rewardChip}>
                            NÍVEL {rewards.newLevel}!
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
                          <div
                            key={card.name}
                            className={styles.cardRewardOption}
                          >
                            <Card
                              card={card}
                              variant="collection"
                              onClick={() => handleChooseRewardCard(card)}
                            />
                            {isCorruptedCard(card) && (
                              <span className={styles.corruptedBadge}>
                                CORROMPIDA
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                      <button
                        className={styles.ghostButton}
                        onClick={() => setChosenCard("skipped")}
                      >
                        Pular recompensa
                      </button>
                    </div>
                  )}
                  {chosenCard && chosenCard !== "skipped" && (
                    <p className={styles.chosenCardText}>
                      {chosenCard} entrou para sua coleção! Monte o deck no
                      painel de cartas.
                    </p>
                  )}
                </>
              ) : winner === "player2" ? (
                <>
                  <div className={styles.resultIcon}><SkullIcon size={44} /></div>
                  <h2 className={styles.defeatText}>DERROTA!</h2>
                  <p className={styles.resultSub}>
                    {p2.name} venceu desta vez...
                  </p>
                </>
              ) : (
                <>
                  <div className={styles.resultIcon}><SwordsIcon size={44} /></div>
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
                  disabled={
                    winner === "player1" &&
                    cardChoices.length > 0 &&
                    !chosenCard
                  }
                >
                  <SwordsIcon size={16} /> Revanche
                </button>
                <button
                  className={styles.ghostButton}
                  onClick={onChooseOpponent}
                  disabled={
                    winner === "player1" &&
                    cardChoices.length > 0 &&
                    !chosenCard
                  }
                >
                  <SwordsIcon size={16} /> Outro Oponente
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Effect detail ────────────────────────── */}
      <AnimatePresence>
        {selectedEffect && (
          <motion.div
            className={styles.overlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedEffect(null)}
          >
            <motion.div
              className={styles.popupCard}
              initial={{ scale: 0.8, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.8, y: 20 }}
              transition={{ type: "spring", stiffness: 300, damping: 22 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className={styles.popupHeader}>
                <span>
                  <EffectGlyph name={selectedEffect.name} /> {selectedEffect.name}
                </span>
                <button
                  className={styles.popupClose}
                  onClick={() => setSelectedEffect(null)}
                  aria-label="Fechar"
                >
                  ✕
                </button>
              </div>
              {selectedEffect.description && (
                <p className={styles.popupDesc}>
                  {selectedEffect.description}
                </p>
              )}
              <div className={styles.popupTurns}>
                <HourglassIcon size={14} />{" "}
                {selectedEffect.remainingTurns === "all"
                  ? "Permanente"
                  : `${selectedEffect.remainingTurns} turno(s) restante(s)`}
              </div>
              {selectedEffect.statsChanges.length > 0 ? (
                <div className={styles.popupStats}>
                  <span className={styles.popupStatsTitle}>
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
              ) : (
                <div className={styles.popupStatus}>
                  Efeito de status ativo
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Evolution ────────────────────────────── */}
      <AnimatePresence>
        {nexEvoDisplay && (
          <motion.div
            className={styles.overlay}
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
              <img
                src={nexianArt(
                  nexEvoDisplay.nexianName,
                  nexEvoDisplay.newStage
                )}
                onError={(e) =>
                  handleNexianArtError(e, nexEvoDisplay.nexianName)
                }
                alt={nexEvoDisplay.nexianName}
                className={styles.nexEvoArt}
              />
              <div className={styles.nexEvoTitle}><SparkIcon size={20} /> NEX EVOLUTION! <SparkIcon size={20} /></div>
              <div className={styles.nexEvoNexianName}>
                {nexEvoDisplay.nexianName}
              </div>
              <div className={styles.nexEvoStage}>
                Estágio {nexEvoDisplay.newStage}
              </div>
              <div className={styles.nexEvoNewSkill}>
                Nova habilidade:{" "}
                <strong>{nexEvoDisplay.newSkillName}</strong>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Leave battle confirmation ────────────── */}
      <AnimatePresence>
        {leaveConfirmOpen && !battleOver && (
          <motion.div
            className={styles.overlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLeaveConfirmOpen(false)}
          >
            <motion.div
              className={styles.leaveCard}
              role="dialog"
              aria-modal="true"
              aria-labelledby="leave-battle-title"
              initial={{ scale: 0.88, y: 24 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 16 }}
              transition={{ type: "spring", stiffness: 300, damping: 24 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className={styles.resultIcon}>
                <ExitIcon size={38} />
              </div>
              <h2 id="leave-battle-title" className={styles.leaveTitle}>
                Sair da partida?
              </h2>
              <p className={styles.resultSub}>
                Você volta para a escolha de oponente sem recompensa e sem
                registrar vitória ou derrota.
              </p>
              <div className={styles.battleEndActions}>
                <button
                  className={styles.ghostButton}
                  onClick={() => setLeaveConfirmOpen(false)}
                >
                  Continuar batalha
                </button>
                <button
                  className={styles.leaveConfirmButton}
                  onClick={() => (onLeaveBattle ?? onChooseOpponent)?.()}
                >
                  <ExitIcon size={16} /> Sair da partida
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Field ────────────────────────────────── */}
      <div className={styles.field}>
        {!rotateHintDismissed && !battleOver && (
          <div className={styles.rotateHint} role="note">
            <RotateIcon size={20} />
            <span>
              <strong>Jogue na horizontal</strong>
              <small>Gire o celular para ver os dois nexians com espaço.</small>
            </span>
            <button
              className={styles.rotateHintButton}
              onClick={() => {
                window.localStorage.setItem(
                  "nexus-rotate-hint-dismissed",
                  "1"
                );
                setRotateHintDismissed(true);
              }}
            >
              Continuar assim
            </button>
          </div>
        )}
        <div className={styles.fieldShade} aria-hidden="true" />

        <CornerPlate side="player1" />
        <CornerPlate side="player2" />

        <div className={styles.vsCrest} aria-hidden="true">
          <span className={styles.vsText}>VS</span>
        </div>

        <div className={styles.topCenter}>
          <span className={styles.roundBadge}>
            ROUND {battleState.round}
          </span>
          <div className={styles.turnQueue} aria-label="Ordem do round">
            {battleState.turnQueue.map((entry, index) => {
              const nexian =
                entry.side === "player1"
                  ? p1.activeNexian
                  : p2.activeNexian;
              return (
                <span key={index} className={styles.turnQueueItemWrap}>
                  {index > 0 && (
                    <span className={styles.turnQueueArrow}>→</span>
                  )}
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
          </div>
          <span
            className={styles.enemyIntent}
            title={
              battleState.enemyIntentExact
                ? "Instinto Ferani: intenção exata do inimigo"
                : "Alvo provável do inimigo neste round"
            }
          >
            <TargetIcon size={13} /> {battleState.enemyIntentExact ? "Intenção" : "Provável"}:{" "}
            {battleState.enemyIntent === "human"
              ? "seu humano"
              : battleState.enemyIntent === "heal"
                ? "curar a dupla"
                : "seu nexian"}
          </span>
          <button
            className={styles.historyToggle}
            onClick={() => setHistoryOpen(true)}
            aria-label="Abrir histórico de batalha"
          >
            <ScrollIcon size={14} /> Histórico
          </button>
        </div>

        {battleState.isExtraActionTurn && !battleOver && (
          <div className={styles.extraActionBanner}>
            <SparkIcon size={14} /> Ação extra de{" "}
            {battleState.currentTurn === "player1"
              ? p1.activeNexian.name
              : p2.activeNexian.name}{" "}
            (velocidade dobrada — sinergia gerada pela metade)
          </div>
        )}

        {/* Duelists face to face: art flipped only when its native
            facing points away from the rival (Storm/Jeneryn/Sylphira
            are born looking left). */}
        {(["player1", "player2"] as const).map((side) => {
          const nexian =
            side === "player1" ? p1.activeNexian : p2.activeNexian;
          const isHit = side === "player1" ? isHit1 : isHit2;
          return (
            <div
              key={side}
              className={`${styles.nexianFigure} ${
                side === "player1"
                  ? styles.figurePlayer
                  : styles.figureOpponent
              } ${isHit ? styles.hitEffect : ""} ${
                lungeSide === side
                  ? side === "player1"
                    ? styles.lungeRight
                    : styles.lungeLeft
                  : ""
              } ${
                battleState.currentTurn === side && !battleOver
                  ? styles.figureActive
                  : ""
              }`}
            >
              <img
                src={nexianArt(nexian.name, nexian.stage)}
                onError={(e) => handleNexianArtError(e, nexian.name)}
                alt={nexian.name}
                className={`${styles.nexianImg} ${
                  shouldFlipArt(nexian.name, side)
                    ? styles.nexianImgFlipped
                    : ""
                }`}
              />
              <div className={styles.groundShadow} aria-hidden="true" />
              {isHit && !reducedMotion && (
                <div className={styles.impactFlash} aria-hidden="true" />
              )}
              <div className={styles.floaterLayer} aria-hidden="true">
                <AnimatePresence>
                  {floaters
                    .filter((f) => f.side === side)
                    .map((f) => (
                      <motion.span
                        key={f.id}
                        className={`${styles.floater} ${
                          f.kind === "damage"
                            ? styles.floaterDamage
                            : f.kind === "heal"
                              ? styles.floaterHeal
                              : f.kind === "humanDamage"
                                ? styles.floaterHuman
                                : styles.floaterMaterialize
                        }`}
                        initial={
                          reducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, y: 14, scale: 0.85 }
                        }
                        animate={{ opacity: 1, y: -34, scale: 1 }}
                        exit={{ opacity: 0, y: -52 }}
                        transition={{ duration: reducedMotion ? 0.15 : 0.85, ease: "easeOut" }}
                      >
                        {f.kind === "materialize" ? (
                          <>
                            <SparkIcon size={14} /> {f.text}
                          </>
                        ) : (
                          f.text
                        )}
                      </motion.span>
                    ))}
                </AnimatePresence>
              </div>
            </div>
          );
        })}

        <SkillRail side="player1" />
        <SkillRail side="player2" />

        {/* Center prompts: human target / evolution / hints */}
        <div className={styles.centerPrompts}>
          {isPlayerTurn && opportunity.available && (
            <button
              className={`${styles.targetHumanButton} ${
                targetHuman ? styles.targetHumanActive : ""
              }`}
              onClick={() => setTargetHuman((v) => !v)}
            >
              <TargetIcon size={16} /> Atacar o humano
              {` (vel ${opportunity.attackerVel} − ${opportunity.defenderVel} = +${opportunity.difference} ≥ +${opportunity.threshold})`}
              {targetHuman ? " — escolha a técnica" : ""}
            </button>
          )}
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
              <SparkIcon size={16} /> NEX EVOLUTION! (3 de mana)
            </motion.button>
          )}
          {isPlayerTurn &&
            !battleState.evolvedThisBattle.player1 &&
            battleState.battleSynergy["player1"] >= 100 &&
            p1.mana < 3 && (
              <div className={styles.centerHint}>
                Sinergia 100! A evolução custa 3 de mana — você tem {p1.mana}.
              </div>
            )}
        </div>

        {/* Feed over the field */}
        <div className={styles.fieldFeed} aria-live="polite">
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
                Oponente pensando...
              </motion.div>
            )}
            {recentFeedMessages.slice(-2).map(({ id, text, turn }) => (
              <motion.div
                key={id}
                className={`${styles.feedMsg} ${
                  turn === "player1" ? styles.feedMsgPlayer : styles.feedMsgAI
                }`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
              >
                {stripEmoji(text)}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* ── Bottom bar: deck · equipment (turn reads from lit skills + deck) ── */}
      <div className={styles.bottomBar}>
        {!battleOver && (
          <button
            className={styles.leaveButton}
            onClick={() => setLeaveConfirmOpen(true)}
            aria-label="Sair da partida"
          >
            <ExitIcon size={19} />
            <span>Sair</span>
          </button>
        )}
        <button
          className={`${styles.deckButton} ${
            handOpen ? styles.deckButtonOpen : ""
          } ${!isPlayerTurn && !pendingForPlayer ? styles.deckButtonDim : ""} ${
            isPlayerTurn &&
            !battleState.materializedThisRound.player1 &&
            playableCount > 0
              ? styles.deckButtonGlow
              : ""
          }`}
          onClick={() => setHandOpen((v) => !v)}
          aria-expanded={handOpen}
          aria-label={
            handOpen
              ? "Fechar a mão de cartas"
              : `Abrir o baralho: ${allCards.length} cartas, mana ${p1.mana} de ${battleState.manaCap}`
          }
        >
          <span className={styles.deckStack} aria-hidden="true">
            <span className={styles.deckCardBack} />
            <span className={styles.deckCardBack} />
            <span className={styles.deckCardFace}><SparkIcon size={24} /></span>
          </span>
          <span className={styles.deckButtonText}>
            <strong>Baralho</strong>
            <small>
              {allCards.length} cartas · mana {p1.mana}/{battleState.manaCap}
              {battleState.materializedThisRound.player1
                ? " · já materializou"
                : ""}
              {battleOver
                ? ""
                : pendingForPlayer
                  ? " · reaja!"
                  : isPlayerTurn
                    ? " · seu turno"
                    : " · turno do oponente"}
            </small>
          </span>
          <span className={styles.deckChevron} aria-hidden="true">
            {handOpen ? "▾" : "▴"}
          </span>
        </button>

        <button
          className={`${styles.equipmentToggle} ${
            equipmentOpen ? styles.equipmentToggleOpen : ""
          }`}
          onClick={() => setEquipmentOpen((v) => !v)}
          aria-expanded={equipmentOpen}
          aria-label={
            equipmentOpen
              ? "Fechar equipamentos em campo"
              : "Ver equipamentos em campo e contadores de duração"
          }
        >
          <SlotIcon slot="chest" size={20} />
          <span className={styles.equipmentToggleText}>
            <strong>Equipamentos</strong>
            <small>
              {battleState.equipment.player1.length +
                battleState.humanEquipment.player1.length}{" "}
              seus ·{" "}
              {battleState.equipment.player2.length +
                battleState.humanEquipment.player2.length}{" "}
              do oponente
            </small>
          </span>
          <span className={styles.deckChevron} aria-hidden="true">
            {equipmentOpen ? "▾" : "▴"}
          </span>
        </button>

      </div>

      {/* ── Equipment sheet: hidden by default, opens on tap ── */}
      <AnimatePresence>
        {equipmentOpen && (
          <>
            <motion.div
              className={styles.handBackdrop}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEquipmentOpen(false)}
            />
            <motion.section
              className={styles.equipmentSheet}
              initial={{ y: "105%" }}
              animate={{ y: 0 }}
              exit={{ y: "105%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              aria-label="Equipamentos em campo"
            >
              <div className={styles.handHeader}>
                <div className={styles.handTitleBlock}>
                  <h3 className={styles.handTitle}>
                    <SlotIcon slot="chest" size={18} /> Equipamentos em campo
                  </h3>
                  <span className={styles.handMana}>
                    Contador = rounds restantes de cada peça
                  </span>
                </div>
                <button
                  className={styles.handClose}
                  onClick={() => setEquipmentOpen(false)}
                  aria-label="Fechar equipamentos"
                >
                  ✕ Fechar
                </button>
              </div>
              <div className={styles.equipmentSheetBody}>
                <EquipmentRow side="player2" label={p2.activeNexian.name} />
                <EquipmentRow side="player1" label={p1.activeNexian.name} />
                {(["player1", "player2"] as const).map(
                  (side) =>
                    battleState.humanEquipment[side].length > 0 && (
                      <div key={side} className={styles.humanGearSheet}>
                        <span className={styles.equipmentRowLabel}>
                          {battleState.humans[side].name}
                        </span>
                        {battleState.humanEquipment[side].map((item) => (
                          <span key={item.cardName} className={styles.humanGearChip}>
                            <SlotIcon slot={item.slot ?? "protection"} size={13} />{" "}
                            {item.cardName} ·{" "}
                            {item.remainingTurns === "all"
                              ? "∞"
                              : item.remainingTurns}
                          </span>
                        ))}
                      </div>
                    )
                )}
              </div>
            </motion.section>
          </>
        )}
      </AnimatePresence>

      {/* ── Hand sheet (cards hidden in the deck) ── */}
      <AnimatePresence>
        {handOpen && (
          <>
            <motion.div
              className={styles.handBackdrop}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setHandOpen(false)}
            />
            <motion.section
              className={styles.handSheet}
              initial={{ y: "105%" }}
              animate={{ y: 0 }}
              exit={{ y: "105%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              aria-label="Sua mão de cartas"
            >
              <div className={styles.handHeader}>
                <div className={styles.handTitleBlock}>
                  <h3 className={styles.handTitle}><SparkIcon size={17} /> Sua mão</h3>
                  <span className={styles.handMana}>
                    Mana {p1.mana}/{battleState.manaCap}
                    {battleState.manaCap < MAX_MANA_DISPLAY
                      ? ` · próx. round ${battleState.manaCap + 1}`
                      : ""}{" "}
                    · 1 equipamento por round
                  </span>
                </div>
                <div className={styles.wearerToggle}>
                  <span>Materializar em:</span>
                  <button
                    className={`${styles.wearerBtn} ${
                      wearerKind === "nexian" ? styles.wearerBtnActive : ""
                    }`}
                    onClick={() => setWearerKind("nexian")}
                  >
                    Parceiro
                  </button>
                  <button
                    className={`${styles.wearerBtn} ${
                      wearerKind === "human" ? styles.wearerBtnActive : ""
                    }`}
                    onClick={() => setWearerKind("human")}
                    title="Equipar o humano é uso de morte iminente: quase sempre vale mais equipar o parceiro."
                  >
                    Humano (emergência)
                  </button>
                </div>
                <button
                  className={styles.handClose}
                  onClick={() => setHandOpen(false)}
                  aria-label="Fechar a mão"
                >
                  ✕ Fechar
                </button>
              </div>

              <div className={styles.handScroll}>
                <div className={styles.handCards}>
                  {allCards.map((card) => {
                    const noMana = card.manaCost > p1.mana;
                    const wrongWearer =
                      (card.target === "partner" && wearerKind !== "nexian") ||
                      (card.target === "human" && wearerKind !== "human");
                    const cardDisabled =
                      !isPlayerTurn ||
                      noMana ||
                      wrongWearer ||
                      battleState.materializedThisRound.player1;
                    const reason = wrongWearer
                      ? card.target === "human"
                        ? "Só no humano"
                        : "Só no parceiro"
                      : noMana
                        ? `Falta mana (${card.manaCost})`
                        : battleState.materializedThisRound.player1
                          ? "Já materializou neste round"
                          : !isPlayerTurn
                            ? "Aguarde seu turno"
                            : null;
                    return (
                      <div key={card.name} className={styles.handCardWrap}>
                        <button
                          onClick={() => handleCardClick(card)}
                          className={`${styles.cardAction} ${
                            noMana ? styles.cardNoMana : ""
                          }`}
                          disabled={cardDisabled}
                          title={reason ?? card.description}
                          aria-label={`${card.name}, custo ${card.manaCost} de mana${reason ? `. ${reason}` : ""}`}
                        >
                          <Card card={card} disabled={cardDisabled} />
                        </button>
                        {reason && (
                          <span className={styles.cardReason}>{reason}</span>
                        )}
                      </div>
                    );
                  })}
                  {allCards.length === 0 && (
                    <div className={styles.noCards}>
                      Nenhuma carta disponível
                    </div>
                  )}
                </div>
              </div>
              <p className={styles.handHint}>
                {battleState.materializedThisRound.player1
                  ? "Equipamento materializado neste round — o próximo vem no round seguinte."
                  : "Toque numa carta para materializar. Role para o lado para ver todas."}
              </p>
            </motion.section>
          </>
        )}
      </AnimatePresence>

      {/* ── Reaction window ──────────────────────── */}
      <AnimatePresence>
        {pendingForPlayer && !battleOver && (
          <motion.div
            className={styles.overlay}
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
              <h3 className={styles.reactionTitle}><WarningIcon size={18} /> Janela de reação</h3>
              <p className={styles.reactionText}>
                {p2.activeNexian.name} declarou{" "}
                <strong>{pendingForPlayer.skill.name}</strong> contra{" "}
                {pendingForPlayer.targetKind === "human"
                  ? `seu humano ${battleState.humans.player1.name} (HP ${Math.ceil(battleState.humans.player1.stats.hp)}/${battleState.humans.player1.stats.hpMax})`
                  : `${p1.activeNexian.name} (HP ${Math.ceil(p1.activeNexian.stats.hp)}/${p1.activeNexian.stats.hpMax})`}
                : dano estimado ~{pendingForPlayer.estimatedDamage}.
              </p>
              <div className={styles.reactionOptions}>
                {pendingForPlayer.canDefend && (
                  <button
                    className={styles.reactionDefendBtn}
                    onClick={() => resolveReaction({ type: "defend" })}
                  >
                    <SlotIcon slot="leftHand" size={16} /> {p1.activeNexian.name} defende o humano (recebe ~
                    {pendingForPlayer.defendDamageEstimate} de dano ×1,5, +15
                    de sinergia)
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
                    <SlotIcon slot="protection" size={15} /> {card.name} ({card.manaCost} de mana, desconta do
                    próximo enchimento)
                  </button>
                ))}
                <button
                  className={styles.reactionPassBtn}
                  onClick={() => resolveReaction({ type: "pass" })}
                >
                  Não reagir — deixar acertar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── History drawer ───────────────────────── */}
      <AnimatePresence>
        {historyOpen && (
          <>
            <motion.div
              className={styles.handBackdrop}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setHistoryOpen(false)}
            />
            <motion.aside
              className={styles.historyDrawer}
              initial={{ x: "105%" }}
              animate={{ x: 0 }}
              exit={{ x: "105%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              aria-label="Histórico de batalha"
            >
              <div className={styles.historyHeader}>
                <span><ScrollIcon size={15} /> Histórico de batalha</span>
                <button
                  className={styles.popupClose}
                  onClick={() => setHistoryOpen(false)}
                  aria-label="Fechar histórico"
                >
                  ✕
                </button>
              </div>
              <div className={styles.historyContent}>
                {groupedLogs.length === 0 ? (
                  <div className={styles.emptyHistory}>
                    <p>Nenhuma ação ainda...</p>
                    <p className={styles.emptySubtitle}>
                      As ações aparecerão aqui
                    </p>
                  </div>
                ) : (
                  groupedLogs.map(({ round, logs }) => (
                    <div key={round}>
                      <div className={styles.roundDivider}>ROUND {round}</div>
                      {logs.map((log) => (
                        <div key={log.id} className={styles.logEntry}>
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
                                {stripEmoji(msg)}
                              </p>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ))
                )}
                <div ref={historyEndRef} />
              </div>
              <button className={styles.clearLogBtn} onClick={clearLogs}>
                LIMPAR LOG
              </button>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
