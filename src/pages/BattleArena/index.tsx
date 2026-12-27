import { useCallback, useEffect, useMemo, useState, useRef, type CSSProperties } from "react";
import { motion, AnimatePresence } from "framer-motion";
import styles from "./BattleArena.module.css";
import { useBattle } from "../../hooks/useBattle";
import type { Skill } from "../../core/types/NexianTypes";
import {
  isCorruptedCard,
  type NexianCard,
} from "../../core/types/CardsTypes";
import { PEOPLE_LABELS, PASSIVE_LABELS, RARITY_LABELS, SLOT_LABELS, cardTypeLabel } from "../../ui/labels";
import { nexianArt, handleNexianArtError, shouldFlipArt, hasCutoutArt } from "../../ui/nexianArt";
import {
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
  SoundIcon,
  SoundMutedIcon,
  MusicIcon,
  MusicMutedIcon,
  CardTypeIcon,
  PeopleIcon,
  BiologicalIcon,
} from "../../ui/icons";
import { stripEmoji } from "../../ui/logText";
import {
  playBattleSound,
  playCardHoverSound,
  playCardUseSound,
  playElementSound,
  playEffectSound,
  isSoundMuted,
  setSoundMuted,
  isMusicMuted,
  setMusicMuted,
  setMusicTheme,
  unlockAudio,
} from "../../ui/battleSounds";
import type { Player, PlayerProps } from "../../core/entities/Player";
import { usePlayer } from "../../contexts/PlayerContext";
import Card from "../../components/Card";
import EquipmentSlots from "./EquipmentSlots";
import type {
  ActiveEffect,
  EffectAnimationKind,
} from "../../core/types/EffectTypes";
import type { NexianElement, People } from "../../core/types/Types";
import { getWeaknesses } from "../../core/utils/elementChart";
import { calcBattleXP } from "../../data/BattleDrops";
import {
  materialById,
  rollVictoryEconomy,
} from "../../core/services/Economy";
import { rollVictoryCardDrop } from "../../core/services/CardReward";
import {
  trainingDifficultyById,
  type TrainingDifficulty,
} from "../../core/services/TrainingDifficulty";
import { cardSynergyGain } from "../../core/services/CardManager";
import { cardByName } from "../../data/NexianCards";
import { peoplePassives } from "../../data/PeoplePassives";
import {
  elementalEffectDescription,
  elementalEffectShortText,
} from "../../core/services/ElementalEffects";
import HelpTip from "../../ui/HelpTip";
import CardZoom from "../../ui/CardZoom";
import { forgeEffectLines } from "../../core/services/Forge";

/**
 * BattleArena — medieval dark layout from Humberto's reference:
 * gothic castle + blood moon full-screen, duelists face to face,
 * lean corner plates (portrait, name, level, HP/synergy),
 * VS crest top-center, hand bottom-left, his skills bottom-right,
 * active effects as origin icons under each plate, mana crystals
 * vertical on the side of each nexian, duelists centered a touch left,
 * tiny leave button bottom-right,
 * synthesized WebAudio sound effects with a remembered mute.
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

/**
 * Effect symbol by origin (Fase 1.4, Humberto): element effects carry
 * their element glyph, people passives carry their people's glyph,
 * anything else falls back to the bearer's people — the icon says
 * where the effect came from, the tiny name below says which.
 */
const PASSIVE_PEOPLE: Record<string, People> = {
  "ímpeto": "drakony",
  "dreno": "nharuk",
  "veneno": "kheprid",
  "cura": "thalassai",
  "instinto": "ferani",
  "ilusão": "etheren",
};

function effectElement(name: string): NexianElement | null {
  const n = name.toLowerCase();
  if (/burn|queimadura|chama|fogo|erupção|incandescente|solar/.test(n)) return "fire";
  if (/lentidão|gelo|congel|glacial/.test(n)) return "ice";
  if (/eletrocutado|eletro|atordoante|trovão|tempestade/.test(n)) return "lightning";
  if (/dreno de sinergia|sombra|abissal|trevas/.test(n)) return "darkness";
  if (/veneno da lâmina|espinhos|seiva|floresta|restauradora/.test(n)) return "forest";
  if (/pele de terra|pedra|rocha|terra|sismo|tremor|prisão/.test(n)) return "earth";
  if (/vento|vendaval|rajada|cortante|asas velozes/.test(n)) return "wind";
  if (/purificação|água|maré|jato|maelstrom/.test(n)) return "water";
  if (/luz|clarão|aurora|radiante|celestial|purificadora/.test(n)) return "light";
  return null;
}

function EffectGlyph({
  name,
  people,
  size = 18,
}: {
  name: string;
  people?: People;
  size?: number;
}) {
  const base = name.toLowerCase().split(":")[0].trim();
  const passivePeople = PASSIVE_PEOPLE[base];
  if (passivePeople) return <PeopleIcon people={passivePeople} size={size} />;
  const element = effectElement(name);
  if (element) return <ElementIcon element={element} size={size} />;
  if (people) return <PeopleIcon people={people} size={size} />;
  return <SparkIcon size={size} />;
}

function getEffectStyle(effect: ActiveEffect): string {
  if (effect.statsChanges.length === 0) return styles.effectStatus;
  const hasPos = effect.statsChanges.some((c) => c.value > 0);
  const hasNeg = effect.statsChanges.some((c) => c.value < 0);
  if (hasPos && hasNeg) return styles.effectMixed;
  return hasPos ? styles.effectPositive : styles.effectNegative;
}


/**
 * Field animations for the 15 biological/elemental effects
 * (Humberto, 25/12: "quero ter uma forma de ver acontecendo").
 * Proc burst + name tag when it lands; statuses that stay on the
 * body keep a discreet particle overlay while active. Essential
 * motion: plays under reduced-motion too (CSS restates durations).
 */
const EFFECT_FX_META: Record<
  EffectAnimationKind,
  { label: string; className: string }
> = {
  impeto: { label: "Ímpeto!", className: "fxImpeto" },
  dreno: { label: "Dreno −1 mana", className: "fxDreno" },
  veneno: { label: "Veneno!", className: "fxVeneno" },
  instinto: { label: "Instinto!", className: "fxInstinto" },
  cura: { label: "Cura", className: "fxCura" },
  ilusao: { label: "Ilusão!", className: "fxIlusao" },
  queimadura: { label: "Queimadura!", className: "fxQueimadura" },
  lentidao: { label: "Lentidão!", className: "fxLentidao" },
  eletrocutado: { label: "Eletrocutado!", className: "fxEletrocutado" },
  drenoSinergia: { label: "−sinergia", className: "fxDrenoSinergia" },
  purificacao: { label: "Purificação!", className: "fxPurificacao" },
  luzVeloz: { label: "Luz Veloz!", className: "fxLuzVeloz" },
  ventoOlhos: { label: "Vento nos Olhos!", className: "fxVentoOlhos" },
  peleTerra: { label: "Pele de Terra!", className: "fxPeleTerra" },
  seivaViva: { label: "Seiva Viva", className: "fxSeivaViva" },
};

/** Active status name -> persistent overlay kind, while it lasts. */
const PERSISTENT_FX: Record<string, EffectAnimationKind> = {
  "Ímpeto": "impeto",
  Veneno: "veneno",
  Queimadura: "queimadura",
  "Lentidão": "lentidao",
  Eletrocutado: "eletrocutado",
  "Luz Veloz": "luzVeloz",
  "Vento nos Olhos": "ventoOlhos",
  "Pele de Terra": "peleTerra",
};

function EffectFx({
  kind,
  persistent = false,
  ghostArt,
  ghostFlip = false,
}: {
  kind: EffectAnimationKind;
  persistent?: boolean;
  /** Ilusão: the nexian's own art as the fading double. */
  ghostArt?: string;
  ghostFlip?: boolean;
}) {
  const meta = EFFECT_FX_META[kind];
  return (
    <div
      className={`${styles.effectFx} ${styles[meta.className]} ${
        persistent ? styles.effectFxPersistent : ""
      }`}
      data-effect-fx={kind}
      data-effect-fx-persistent={persistent || undefined}
      aria-hidden="true"
    >
      {kind === "ilusao" && ghostArt && (
        <img
          src={ghostArt}
          alt=""
          className={`${styles.fxGhost} ${ghostFlip ? styles.nexianImgFlipped : ""}`}
        />
      )}
      {Array.from({ length: 10 }).map((_, i) => (
        <span
          key={i}
          style={
            {
              "--i": i,
              left: `${14 + (i % 5) * 18}%`,
              animationDelay: `${(i % 5) * 0.13}s`,
            } as CSSProperties
          }
        />
      ))}
      {!persistent && <em className={styles.effectFxLabel}>{meta.label}</em>}
    </div>
  );
}

const MAX_MANA_DISPLAY = 10;

interface BattleArenaProps {
  opponent: PlayerProps;
  onRematch?: () => void;
  onChooseOpponent?: () => void;
  /** Leave mid-battle without reward or recorded result. */
  onLeaveBattle?: () => void;
  /** Training difficulty: scales XP/material/card rewards (24/12). */
  difficulty?: TrainingDifficulty;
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
  difficulty = trainingDifficultyById("normal"),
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
    resolveReaction,
    battleLogs,
    clearLogs,
    lastAction,
  } = useBattle(playerDTO, opponent);

  const [hitEffect, setHitEffect] = useState<Set<"player1" | "player2">>(
    new Set()
  );
  const [selectedEffect, setSelectedEffect] = useState<ActiveEffect | null>(
    null
  );
  const [nexEvoDisplay, setNexEvoDisplay] = useState<{
    side: "player1" | "player2";
    nexianName: string;
    oldStage: number;
    newStage: number;
    newSkillName: string;
  } | null>(null);
  /** After the epic evolution, the nexian stays enlarged a beat longer
      so he can actually see the new form (Humberto, 23/12). */
  const [evoShowcaseSide, setEvoShowcaseSide] = useState<
    "player1" | "player2" | null
  >(null);
  /** Sound mute, remembered across battles (23/12). */
  const [soundMuted, setSoundMutedState] = useState(() => isSoundMuted());
  /** Music mute, separate from effects, remembered (Fase 0). */
  const [musicMuted, setMusicMutedState] = useState(() => isMusicMuted());
  /** Tense theme while in battle, calm back in menus (Fase 0). */
  useEffect(() => {
    setMusicTheme("battle");
    return () => setMusicTheme("calm");
  }, []);
  /** Lean plates (23/12): only HP + synergy on the plate; the rest
      lives in a details panel opened by tapping the plate. */
  const [plateDetails, setPlateDetails] = useState<
    "player1" | "player2" | null
  >(null);
  /** Touch preview: tap enlarges the card, Jogar confirms (23/12). */
  const [cardPreview, setCardPreview] = useState<{
    card: NexianCard;
    disabled: boolean;
    reason: string | null;
  } | null>(null);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [dropZoom, setDropZoom] = useState(false);
  /** Mobile landscape card drawer (Humberto, 24/12): the hand rests
   *  as tiny cards so the duelists own the field; this button opens
   *  a slide of big readable cards to drag through and choose. */
  const [handDrawerOpen, setHandDrawerOpen] = useState(false);
  /** Skill whose effect is expanded in the plate details (24/12):
   *  elemental techniques carry effects that were invisible in
   *  battle — tapping the skill row shows what it does. */
  const [expandedSkill, setExpandedSkill] = useState<string | null>(null);
  /** Whether the open drawer last saw an affordable card: it closes
   *  by itself when mana runs out for every available card, but
   *  opening it with no mana still lets him read the hand. */
  const drawerHadAffordableRef = useRef(false);
  /** Plate details scroll per side: the panel remounts on battle
   *  updates, so the position is kept here and restored. */
  const plateDetailsScrollRef = useRef<Record<string, number>>({});
  /** Hover preview: enlarged card rendered FIXED and clamped inside
   *  the viewport — scaling inside the hand strip got eaten by its
   *  overflow (Humberto, 23/12: "Card está sendo comido"). */
  const [hoverCard, setHoverCard] = useState<{
    card: NexianCard;
    disabled: boolean;
    left: number;
    width: number;
  } | null>(null);
  /** Hand scroll (Humberto, 23/12: "Não to conseguindo scrollar os
   *  cards"): the scroller used to be pointer-events:none, so wheel
   *  and drag never reached it. Wheel turns horizontal, mouse drag
   *  pans, touch keeps native pan-x, arrows show when more cards
   *  hide on a side. A real drag suppresses the click so panning
   *  never plays a card. Pointer capture is taken ONLY after the
   *  drag threshold: capturing on pointerdown retargeted pointerup
   *  and click to the scroller, so card buttons never received the
   *  click (Humberto, 23/12: "Não tá dando para selecionar os
   *  cards em batalha"). A plain click/tap never captures. */
  const handScrollRef = useRef<HTMLDivElement>(null);
  const handDragRef = useRef<{
    pointerId: number;
    startX: number;
    startScroll: number;
    dragged: boolean;
  } | null>(null);
  /** Timestamp until which the click after a real drag is swallowed. */
  const handSuppressClickUntilRef = useRef(0);
  /** After playing, cards slide under the still cursor and would
      instantly reopen the hover preview over the hand. */
  const hoverSuppressUntilRef = useRef(0);
  /** Whole-card hover preview, fixed + clamped inside the viewport
   *  (hand cards and filled equipment slots share it). */
  const openHoverCard = useCallback((card: NexianCard, rect: DOMRect) => {
    if (Date.now() < hoverSuppressUntilRef.current) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches)
      return;
    const width = Math.min(
      204,
      window.innerWidth - 16,
      (window.innerHeight - 16) * (1011 / 1600)
    );
    const left = Math.min(
      Math.max(rect.left + rect.width / 2 - width / 2, 8),
      window.innerWidth - width - 8
    );
    setHoverCard({ card, disabled: false, left, width });
  }, []);

  const [handScrollEdges, setHandScrollEdges] = useState({ left: false, right: false });
  const syncHandScrollEdges = useCallback(() => {
    const el = handScrollRef.current;
    if (!el) return;
    const next = {
      left: el.scrollLeft > 4,
      right: el.scrollLeft < el.scrollWidth - el.clientWidth - 4,
    };
    setHandScrollEdges((prev) =>
      prev.left === next.left && prev.right === next.right ? prev : next
    );
  }, []);
  // Callback ref: the hand mounts after the loading state, so an
  // effect-on-mount would find no element and wheel would never bind.
  const handScrollCleanupRef = useRef<(() => void) | null>(null);
  const setHandScrollRef = useCallback((el: HTMLDivElement | null) => {
    handScrollCleanupRef.current?.();
    handScrollCleanupRef.current = null;
    handScrollRef.current = el;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!delta) return;
      e.preventDefault();
      el.scrollLeft += delta;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(syncHandScrollEdges)
        : null;
    ro?.observe(el);
    syncHandScrollEdges();
    handScrollCleanupRef.current = () => {
      el.removeEventListener("wheel", onWheel);
      ro?.disconnect();
    };
  }, [syncHandScrollEdges]);
  const scrollHandBy = (dir: 1 | -1) => {
    const el = handScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(180, el.clientWidth * 0.7), behavior: "smooth" });
  };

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
      kind: "damage" | "heal" | "materialize" | "dodge" | "critical" | "absorbed" | "wear" | "synergy";
      text: string;
    }[]
  >([]);
  /** Screen shake on heavy hits; slot flash when gear materializes. */
  const [fieldShake, setFieldShake] = useState(false);
  const [recentGear, setRecentGear] = useState<{
    side: "player1" | "player2";
    name: string;
  } | null>(null);
  /**
   * Card activation flight (Fase 1.2): the card leaves the hand (or
   * the opponent's side) and seats into its destination slot, with
   * real measured coordinates — trajectory legible, slot flashing
   * as it lands. Essential motion: plays under reduced-motion too.
   */
  const [cardFlight, setCardFlight] = useState<{
    id: number;
    card: NexianCard;
    from: { x: number; y: number };
    dx: number;
    dy: number;
  } | null>(null);
  /** Where the played card sat in the hand, captured on click —
      by animation time it has already left the hand. */
  const pendingFlightStartRef = useRef<{ x: number; y: number } | null>(null);
  /** Choreography of the last action (no dialog: show it moving). */
  const [anim, setAnim] = useState<typeof lastAction>(null);
  const [showEnd, setShowEnd] = useState(false);
  const [showReaction, setShowReaction] = useState(false);
  const [reactionAnchor, setReactionAnchor] = useState<{ left: number; bottom: number } | null>(null);
  const [feedLogId, setFeedLogId] = useState<string | null>(null);
  const floaterIdRef = useRef(0);
  // Reduced motion only softens aggressive effects (screen shake).
  // Essential game motion (strike, projectile, flying card, heal)
  // always plays — with Windows animation effects off, the battle
  // must not look frozen (Humberto, 23/12: "não vi animação nenhuma").
  const reducedMotion = useMemo(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    []
  );
  const [historyOpen, setHistoryOpen] = useState(false);
  const [rewards, setRewards] = useState<{
    xp: number;
    coins: number;
    drops: { name: string; quantity: number }[];
    levelsGained: number;
    newLevel: number;
    humanPointsGained: number;
  } | null>(null);
  const [cardDrop, setCardDrop] = useState<NexianCard | null>(null);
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
        battleState.equipment[side]
          .map((e) => e.cardName)
          .filter((n): n is string => Boolean(n))
      );
    const snap = {
      hp: {
        player1: battleState.player1.activeNexian.stats.hp,
        player2: battleState.player2.activeNexian.stats.hp,
      },
      gear: { player1: gearOf("player1"), player2: gearOf("player2") },
    };
    const prev = prevSnapshotRef.current;
    prevSnapshotRef.current = snap;
    if (!prev) return;

    const timers: ReturnType<typeof setTimeout>[] = [];
    const newFloaters: typeof floaters = [];
    const newHit = new Set<"player1" | "player2">();
    let heavyHit = false;
    let gearFlash: { side: "player1" | "player2"; name: string } | null =
      null;

    (["player1", "player2"] as const).forEach((side) => {
      const delta = Math.round(snap.hp[side] - prev.hp[side]);
      if (delta < 0) {
        newHit.add(side);
        const hpMax =
          side === "player1"
            ? battleState.player1.activeNexian.stats.hpMax
            : battleState.player2.activeNexian.stats.hpMax;
        if (-delta >= hpMax * 0.16) heavyHit = true;
        const isCritical =
          (lastAction?.criticalMultiplier ?? 1) > 1 &&
          lastAction?.actor !== side;
        if (isCritical) heavyHit = true;
        newFloaters.push({
          id: ++floaterIdRef.current,
          side,
          kind: isCritical ? "critical" : "damage",
          text: isCritical ? `CRÍTICO ${delta}` : `${delta}`,
        });
      } else if (delta > 0) {
        newFloaters.push({
          id: ++floaterIdRef.current,
          side,
          kind: "heal",
          text: `+${delta}`,
        });
      }
      snap.gear[side].forEach((name) => {
        if (!prev.gear[side].has(name)) {
          gearFlash = { side, name };
          newFloaters.push({
            id: ++floaterIdRef.current,
            side,
            kind: "materialize",
            text: name,
          });
          // Materializing feeds synergy (rarity + mana): show the gain.
          const materialized = cardByName(name);
          if (materialized) {
            newFloaters.push({
              id: ++floaterIdRef.current,
              side,
              kind: "synergy",
              text: `+${cardSynergyGain(materialized)} sinergia`,
            });
          }
        }
      });
    });

    if (newHit.size > 0) {
      setHitEffect(newHit);
      timers.push(setTimeout(() => setHitEffect(new Set()), 600));
    }
    if (heavyHit && !reducedMotion) {
      setFieldShake(true);
      timers.push(setTimeout(() => setFieldShake(false), 480));
    }
    if (gearFlash) {
      setRecentGear(gearFlash);
      timers.push(setTimeout(() => setRecentGear(null), 1400));
    }
    if (newFloaters.length > 0) {
      const ids = new Set(newFloaters.map((f) => f.id));
      setFloaters((cur) => [...cur.slice(-6), ...newFloaters]);
      // Not in `timers`: the cleanup below runs on the next state
      // change and would cancel the removal, stacking numbers forever.
      setTimeout(
        () => setFloaters((cur) => cur.filter((f) => !ids.has(f.id))),
        1900
      );
    }
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [battleState]);

  /**
   * Choreography pacing: each action animates ~0.9-1.6s on the field
   * and input waits only for that motion — never for a dialog.
   */
  useEffect(() => {
    if (!lastAction) return;
    setAnim(lastAction);
    const duration =
      lastAction.kind === "evolution" || lastAction.evolvedSide
        ? 2450
        : lastAction.kind === "pass"
          ? 320
          : lastAction.kind === "card"
            ? 1050
            : 1180;
    const t = setTimeout(() => setAnim(null), duration);
    return () => clearTimeout(t);
  }, [lastAction, reducedMotion]);

  // Card flight to its slot (Fase 1.2): measure start (hand card
  // captured on click, or the opponent's side for the AI) and the
  // destination slot actually occupied in state, then fly.
  useEffect(() => {
    const cardName =
      anim?.kind === "card" ? anim.cardName : anim?.reactiveCardName;
    if (!anim || !cardName || !battleState) return;
    const card = cardByName(cardName);
    if (!card) return;
    const side: "player1" | "player2" =
      anim.kind === "card"
        ? anim.actor
        : anim.kind === "reaction"
          ? "player1"
          : anim.actor === "player1"
            ? "player2"
            : "player1";
    const raf = requestAnimationFrame(() => {
      const equipped = battleState.equipment[side].find(
        (e) => e.cardName === cardName
      );
      const slot = equipped?.slot ?? anim.cardSlot ?? card.slot;
      const slotEl = document.querySelector(
        `[data-slot-side="${side}"][data-slot="${slot}"]`
      );
      if (!slotEl) return;
      const slotRect = slotEl.getBoundingClientRect();
      const to = {
        x: slotRect.left + slotRect.width / 2,
        y: slotRect.top + slotRect.height / 2,
      };
      let from = side === "player1" ? pendingFlightStartRef.current : null;
      pendingFlightStartRef.current = null;
      if (!from) {
        // AI (or touch preview): leaves from that side's equipment
        // row, above the slots, like drawn from its deck.
        const row = document.querySelector(
          `[data-equipment-side="${side}"]`
        );
        const rect = row?.getBoundingClientRect();
        from = rect
          ? { x: rect.left + rect.width / 2, y: rect.top - 70 }
          : { x: window.innerWidth / 2, y: window.innerHeight * 0.72 };
      }
      setCardFlight({
        id: anim.id,
        card,
        from,
        dx: to.x - from.x,
        dy: to.y - from.y,
      });
    });
    const clear = setTimeout(() => setCardFlight(null), 1080);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(clear);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anim]);

  // Dodge feedback (Humberto, 23/12): a missed attack reads on the
  // field — target slips aside, "Desviou!" floats, no impact.
  useEffect(() => {
    if (!lastAction?.missed) return;
    const side = lastAction.actor === "player1" ? "player2" : "player1";
    const id = ++floaterIdRef.current;
    const t = setTimeout(() => {
      setFloaters((cur) => [
        ...cur.slice(-6),
        { id, side, kind: "dodge" as const, text: "Desviou!" },
      ]);
    }, 430);
    const clear = setTimeout(
      () => setFloaters((cur) => cur.filter((f) => f.id !== id)),
      2100
    );
    void clear;
    return () => clearTimeout(t);
  }, [lastAction]);

  // Defense absorption/wear read in the scene, not only in the log.
  useEffect(() => {
    if (!lastAction?.defenseAbsorbed || lastAction.declared) return;
    const side: "player1" | "player2" = lastAction.actor === "player1" ? "player2" : "player1";
    const absorbedId = ++floaterIdRef.current;
    const wearId = ++floaterIdRef.current;
    const t = setTimeout(() => {
      setFloaters((cur) => [
        ...cur.slice(-6),
        {
          id: absorbedId,
          side,
          kind: "absorbed" as const,
          text: `−${Math.round(lastAction.defenseAbsorbed ?? 0)} absorvido`,
        },
        ...((lastAction.defenseWear ?? 0) > 0
          ? [{
              id: wearId,
              side,
              kind: "wear" as const,
              text: `defesa rachou −${lastAction.defenseWear}t`,
            }]
          : []),
      ]);
    }, 500);
    const clear = setTimeout(
      () => setFloaters((cur) => cur.filter((f) => f.id !== absorbedId && f.id !== wearId)),
      1650
    );
    void clear;
    return () => clearTimeout(t);
  }, [lastAction]);

  // Sound follows the choreography: what moves, sounds (23/12).
  useEffect(() => {
    if (!lastAction) return;
    // Effect proc sounds land with their field animation (25/12).
    lastAction.effectAnimations?.forEach((e) => playEffectSound(e.kind));
    if (lastAction.kind === "card") {
      // Metal condensing into the slot, timbre by type (Fase 1.2).
      playCardUseSound(lastAction.cardType ?? "armor", lastAction.cardCorrupted);
    } else if (lastAction.kind === "evolution" || lastAction.evolvedSide)
      playBattleSound("evolution");
    else if (lastAction.kind === "pass") playBattleSound("pass");
    else if (lastAction.declared) playBattleSound("click");
    else if (lastAction.missed) playBattleSound("dodge");
    else if (lastAction.heal) playBattleSound("heal");
    else {
      // Reactive shield materializes with metal, strike still sounds.
      if (lastAction.reactiveCardName) playCardUseSound("shield");
      if (lastAction.animation === "defensive") playBattleSound("defensive");
      else if (lastAction.animation === "construction")
        playBattleSound("construction");
      else if (
        lastAction.element &&
        lastAction.element !== "physical" &&
        (lastAction.grade ?? 0) > 0 &&
        lastAction.animation !== "physical"
      )
        playElementSound(lastAction.element, lastAction.grade ?? 1);
      else playBattleSound("physical");
      if ((lastAction.defenseAbsorbed ?? 0) > 0) playBattleSound("shield");
      if ((lastAction.criticalMultiplier ?? 1) > 1)
        playBattleSound("critical");
    }
  }, [lastAction]);

  // Result sting when the victory/defeat card lands.
  useEffect(() => {
    if (!showEnd || !winner) return;
    playBattleSound(
      winner === "player1" ? "victory" : winner === "player2" ? "defeat" : "draw"
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showEnd]);

  // First pointer interaction unlocks WebAudio (browser policy).
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  // Victory/defeat card waits for the fall to be seen.
  useEffect(() => {
    if (!battleOver) {
      setShowEnd(false);
      return;
    }
    const t = setTimeout(() => setShowEnd(true), 1350);
    return () => clearTimeout(t);
  }, [battleOver, reducedMotion]);

  // Reaction prompt waits for the declared strike to travel.
  const pendingKey = battleState?.pendingReaction
    ? `reaction-${battleState.pendingReaction.id}`
    : null;
  useEffect(() => {
    if (!pendingKey) {
      setShowReaction(false);
      return;
    }
    const t = setTimeout(() => setShowReaction(true), 780);
    return () => clearTimeout(t);
  }, [pendingKey, reducedMotion]);

  // The reaction window owns the bottom of the field: the card
  // drawer closes so the popover anchors on the resting hand.
  const pendingReactionKey = battleState?.pendingReaction?.id ?? null;
  useEffect(() => {
    if (pendingReactionKey) setHandDrawerOpen(false);
  }, [pendingReactionKey]);

  // Drawer closes by itself when no available card fits the mana
  // left (Humberto, 24/12): chaining cards keeps it open while one
  // is affordable; spending the last mana closes it. Opening with
  // no mana does not bounce shut — he can still read the hand and
  // closes it himself.
  const drawerMana = battleState?.player1.mana ?? null;
  useEffect(() => {
    if (!handDrawerOpen || drawerMana === null) {
      drawerHadAffordableRef.current = false;
      return;
    }
    const anyAffordable = getAvailableCards("player1").some(
      (card) => card.manaCost <= drawerMana
    );
    if (drawerHadAffordableRef.current && !anyAffordable) {
      setHandDrawerOpen(false);
      drawerHadAffordableRef.current = false;
      return;
    }
    drawerHadAffordableRef.current = anyAffordable;
  }, [handDrawerOpen, drawerMana, battleState, getAvailableCards]);

  // Anchor the small reaction popover just above the usable card.
  useEffect(() => {
    if (!showReaction || !battleState?.pendingReaction) {
      setReactionAnchor(null);
      return;
    }
    if (!battleState.pendingReaction.reactiveCards.length) {
      // Armor-only reaction: center the popover above the hand.
      const width = Math.min(360, window.innerWidth - 16);
      setReactionAnchor({
        left: Math.max(8, window.innerWidth / 2 - width / 2),
        bottom: 120,
      });
      return;
    }
    const first = battleState.pendingReaction.reactiveCards[0];
    const el = document.querySelector<HTMLElement>(
      `[data-card-name="${CSS.escape(first.name)}"]`
    );
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = Math.min(360, window.innerWidth - 16);
    setReactionAnchor({
      left: Math.min(Math.max(rect.left + rect.width / 2 - width / 2, 8), window.innerWidth - width - 8),
      bottom: Math.max(8, window.innerHeight - rect.top + 10),
    });
  }, [showReaction, battleState?.pendingReaction]);

  // Discreet feed line: last outcome, fades on its own.
  const lastLog = battleLogs[battleLogs.length - 1] ?? null;
  useEffect(() => {
    if (!lastLog) return;
    setFeedLogId(lastLog.id);
    const t = setTimeout(() => setFeedLogId(null), 4600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastLog?.id]);

  // Automatic evolution banner, whichever side hit synergy 100.
  useEffect(() => {
    if (!battleState) return;
    const stages = {
      player1: battleState.player1.activeNexian.stage,
      player2: battleState.player2.activeNexian.stage,
    };
    if (prevStageRef.current) {
      for (const side of ["player1", "player2"] as const) {
        if (stages[side] > prevStageRef.current[side]) {
          const nexian =
            side === "player1"
              ? battleState.player1.activeNexian
              : battleState.player2.activeNexian;
          setNexEvoDisplay({
            side,
            nexianName: nexian.name,
            oldStage: prevStageRef.current[side],
            newStage: stages[side],
            newSkillName:
              nexian.skills[nexian.skills.length - 1]?.name ??
              "nova técnica",
          });
        }
      }
    }
    prevStageRef.current = stages;
  }, [battleState]);

  useEffect(() => {
    if (!nexEvoDisplay) return;
    const side = nexEvoDisplay.side;
    const t = setTimeout(() => {
      setNexEvoDisplay(null);
      setEvoShowcaseSide(side);
    }, 2450);
    return () => clearTimeout(t);
  }, [nexEvoDisplay]);

  useEffect(() => {
    if (!evoShowcaseSide) return;
    const t = setTimeout(() => setEvoShowcaseSide(null), 1800);
    return () => clearTimeout(t);
  }, [evoShowcaseSide]);

  useEffect(() => {
    if (historyOpen)
      historyEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [battleLogs, historyOpen]);

  // A declared winner closes every combat prompt immediately.
  useEffect(() => {
    if (!battleOver) return;
    setCardPreview(null);
    setLeaveConfirmOpen(false);
  }, [battleOver]);

  useEffect(() => {
    if (winner !== "player1" || !player || rewardsApplied.current) return;
    rewardsApplied.current = true;

    // Training difficulty scales the reward (24/12): lower
    // difficulty, less drop; higher, more.
    const xp = Math.round(
      calcBattleXP(battleState!.round) * difficulty.xpMultiplier
    );
    // Fase 4 economy: coins every victory; named materials split by
    // difficulty (Fácil common, Elite legendary/fragment).
    const economyReward = rollVictoryEconomy(
      difficulty.id,
      [
        battleState!.player2.activeNexian.element,
        battleState!.player2.activeNexian.secondaryElement,
      ].filter((e): e is NexianElement => Boolean(e)),
      Math.random
    );

    const { levelsGained, newLevel } = player.mainNexian.gainExp(xp);
    // Level up grants the HUMAN stat points to distribute (Fase 3).
    const humanPointsGained = player.grantHumanStatPoints(levelsGained);
    player.applyEconomyReward(economyReward);
    player.registerWin();
    // Simple reward most wins; a card only drops occasionally.
    const droppedCard = rollVictoryCardDrop(
      player.cardsAcquired.map((c) => c.name),
      Math.random,
      difficulty.cardDropMultiplier
    );
    if (droppedCard) player.addCard(droppedCard);

    setRewards({
      xp,
      coins: economyReward.coins,
      drops: Object.entries(economyReward.materials).map(([id, quantity]) => ({
        name: materialById(id)?.name ?? id,
        quantity,
      })),
      levelsGained,
      newLevel,
      humanPointsGained,
    });
    setCardDrop(droppedCard);

    createPlayer(player.toProps());
  }, [winner]);

  if (!battleState || !isBattleActive)
    return <div className={styles.loading}>Carregando batalha...</div>;

  const p1 = battleState.player1;
  const p2 = battleState.player2;
  const isHit1 = hitEffect.has("player1");
  const isHit2 = hitEffect.has("player2");


  const pending = battleState.pendingReaction;
  const pendingForPlayer = pending?.decisionSide === "player1" ? pending : null;

  const handleSkillClick = (skill: Skill) => {
    if (battleState.currentTurn !== "player1" || isAITThinking || battleOver)
      return;
    executeAction({ type: "skill", player: "player1", skill });
  };

  const handleCardClick = (card: NexianCard) => {
    if (battleState.currentTurn !== "player1" || isAITThinking || battleOver)
      return;
    executeAction({ type: "card", player: "player1", card });
    setCardPreview(null);
    // Drawer stays open while another card fits the mana; the
    // effect above closes it when none does (Humberto, 24/12).
  };

  const handleBiologicalClick = (cardName: string) => {
    if (battleState.currentTurn !== "player1" || isAITThinking || battleOver)
      return;
    executeAction({ type: "biological", player: "player1", cardName });
  };

  const handlePassClick = () => {
    if (battleState.currentTurn !== "player1" || isAITThinking || battleOver)
      return;
    executeAction({ type: "pass", player: "player1" });
  };

  const animating = anim !== null;
  const isPlayerTurn =
    battleState.currentTurn === "player1" &&
    !isAITThinking &&
    !battleOver &&
    !pending &&
    !animating;

  const hpCostOf = (card: NexianCard) =>
    card.hpCostPercent
      ? Math.ceil((p1.activeNexian.stats.hpMax * card.hpCostPercent) / 100)
      : 0;
  const canAfford = (card: NexianCard) =>
    card.manaCost <= p1.mana && p1.activeNexian.stats.hp > hpCostOf(card);
  const reactiveNames = new Set(
    pendingForPlayer?.reactiveCards.map((c) => c.name) ?? []
  );
  const allCards = [...getAvailableCards("player1")].sort(
    (a, b) =>
      Number(reactiveNames.has(b.name)) - Number(reactiveNames.has(a.name)) ||
      Number(canAfford(b)) - Number(canAfford(a)) ||
      a.manaCost - b.manaCost
  );
  const availableSkillIds = new Set(
    getAvailableSkills("player1").map((s) => s.id ?? s.name)
  );


  const groupedLogs = battleLogs.reduce<
    { round: number; logs: typeof battleLogs }[]
  >((acc, log) => {
    const existing = acc.find((g) => g.round === log.round);
    if (existing) existing.logs.push(log);
    else acc.push({ round: log.round, logs: [log] });
    return acc;
  }, []);

  // ── Choreography derived from the last action ──────────────────
  const animTargetSide: "player1" | "player2" | null = anim
    ? anim.heal || anim.kind === "card" || anim.kind === "evolution"
      ? anim.actor
      : anim.actor === "player1"
        ? "player2"
        : "player1"
    : null;
  const animSkill = anim?.kind === "skill" || anim?.kind === "reaction";
  const animPhysical = animSkill && anim?.animation === "physical";
  const animProjectile = animSkill && anim?.animation === "projectile" && !anim?.heal;
  const animDefensive = animSkill && anim?.animation === "defensive";
  const animConstruction = animSkill && anim?.animation === "construction";
  const animElemental = animProjectile;
  const animColor =
    anim?.element && anim.element !== "physical"
      ? ELEMENT_META[anim.element].color
      : "#ffb59d";
  const feedMessages = (() => {
    if (!lastLog || feedLogId !== lastLog.id) return [];
    const interesting = lastLog.messages.filter((m) =>
      /dano|curou|defendeu|errou|desviou|ilusão|crítico|escudo|absorv|rach|resistência|materializ|evoluiu|evolução|declarou|passou a vez|caiu/i.test(
        m
      )
    );
    return (interesting.length ? interesting : lastLog.messages).slice(-2);
  })();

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
   * Bars: nexian HP (red) and synergy (violet) — lean plate; the
   * human amplifier lives in the details panel (Fase 3).
   */
  const CornerPlate = ({ side }: { side: "player1" | "player2" }) => {
    const owner = side === "player1" ? p1 : p2;
    const nexian = owner.activeNexian;
    const synVal = battleState.battleSynergy[side];
    const synFull = synVal >= 100;
    const hpRatio = nexian.stats.hp / nexian.stats.hpMax;
    const open = plateDetails === side;
    return (
      <button
        type="button"
        className={`${styles.cornerPlate} ${
          side === "player1" ? styles.plateLeft : styles.plateRight
        } ${
          battleState.currentTurn === side && !battleOver
            ? styles.plateActive
            : ""
        }`}
        aria-expanded={open}
        aria-label={`${
          side === "player1" ? "Sua dupla" : "Dupla oponente"
        }: ${nexian.name}. Toque para ${open ? "fechar" : "ver"} os detalhes`}
        onClick={() => setPlateDetails(open ? null : side)}
      >
        <span className={styles.portraitFrame}>
          <img
            src={nexianArt(nexian.name, nexian.stage)}
            onError={(e) => handleNexianArtError(e, nexian.name)}
            alt=""
            className={`${styles.portraitImg} ${
              hasCutoutArt(nexian.name) ? styles.cutoutPortrait : ""
            }`}
          />
          <span
            className={styles.portraitElement}
            style={{
              color: ELEMENT_META[nexian.element]?.color,
              borderColor: ELEMENT_META[nexian.element]?.color,
            }}
          >
            <ElementIcon element={nexian.element} size={13} />
          </span>
        </span>
        <span className={styles.plateBody}>
          <span className={styles.plateNameRow}>
            <span className={styles.plateName}>{nexian.name}</span>
            <span className={styles.plateLevel}>
              Lv. {nexian.level} · Est. {nexian.stage}
            </span>
          </span>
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
            text={`${Math.floor(synVal)}/100`}
            fillClass={`${styles.synergyFill} ${synFull ? styles.synergyFull : ""}`}
          />
        </span>
        <span className={styles.plateDetailsHint} aria-hidden="true">
          {open ? "▴" : "▾"}
        </span>
      </button>
    );
  };

  /**
   * Plate details panel (23/12): everything that left the lean plate
   * — people/passive/elements/precision, split attack/def/vel, the
   * human amplifier and the skills. Opens under the plate,
   * closes on its button or by tapping the plate again; the battle
   * keeps running behind it.
   */
  const PlateDetails = ({ side }: { side: "player1" | "player2" }) => {
    const owner = side === "player1" ? p1 : p2;
    const nexian = owner.activeNexian;
    const human = battleState.humans[side];
    const synVal = battleState.battleSynergy[side];
    const evolved = battleState.evolvedThisBattle[side];
    const active = battleState.evolutionActive[side];
    const amp = battleState.amplification[side];
    return (
      <section
        className={`${styles.plateDetails} ${
          side === "player1"
            ? styles.plateDetailsLeft
            : styles.plateDetailsRight
        }`}
        aria-label={`Detalhes de ${nexian.name}`}
        ref={(el) => {
          if (el) el.scrollTop = plateDetailsScrollRef.current[side] ?? 0;
        }}
        onScroll={(e) => {
          plateDetailsScrollRef.current[side] = e.currentTarget.scrollTop;
        }}
        // Mouse drag scrolls the details (24/12): wheel and touch
        // pan-y are native; desktop drag needs this. A real drag
        // suppresses the click so it never closes/selects by accident.
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse" || e.button !== 0) return;
          if ((e.target as HTMLElement).closest("button")) return;
          const el = e.currentTarget;
          // Capture so the drag keeps scrolling even when the
          // pointer leaves the panel bounds mid-drag.
          el.setPointerCapture(e.pointerId);
          el.dataset.dragStartY = String(e.clientY);
          el.dataset.dragStartScroll = String(el.scrollTop);
          el.dataset.dragMoved = "";
        }}
        onPointerMove={(e) => {
          const el = e.currentTarget;
          if (e.pointerType !== "mouse" || !(e.buttons & 1)) return;
          if (el.dataset.dragStartY === undefined) return;
          const dy = e.clientY - Number(el.dataset.dragStartY);
          if (Math.abs(dy) > 4) el.dataset.dragMoved = "1";
          if (el.dataset.dragMoved)
            el.scrollTop = Number(el.dataset.dragStartScroll) - dy;
        }}
        onClickCapture={(e) => {
          const el = e.currentTarget;
          if (el.dataset.dragMoved) {
            e.preventDefault();
            e.stopPropagation();
            el.dataset.dragMoved = "";
          }
        }}
      >
        <div className={styles.plateDetailsHead}>
          <strong>
            {nexian.name} · Lv. {nexian.level} · Est. {nexian.stage}
          </strong>
          <button
            type="button"
            className={styles.plateDetailsClose}
            aria-label="Fechar detalhes"
            onClick={() => setPlateDetails(null)}
          >
            ✕
          </button>
        </div>
        <div className={styles.plateSub}>
          {PEOPLE_LABELS[nexian.people]} · {PASSIVE_LABELS[nexian.people]}{" "}
          · {ELEMENT_META[nexian.element]?.label}
          {nexian.secondaryElement
            ? ` + ${ELEMENT_META[nexian.secondaryElement]?.label}`
            : ""}
          {` · precisão ${nexian.getEffectiveStat("accuracy")}`}
          {` · fraqueza: ${getWeaknesses(nexian.element)
            .map((w) => ELEMENT_META[w]?.label)
            .join(", ")}`}
          {active
            ? " · evoluído"
            : evolved
              ? " · evolução usada"
              : synVal >= 100
                ? " · sinergia cheia"
                : ""}
        </div>
        <p className={styles.platePassive}>
          <strong>Passiva {PASSIVE_LABELS[nexian.people]}:</strong>{" "}
          {peoplePassives[nexian.people].description}
        </p>
        {/* Stat squares like the dashboard (Humberto, 24/12): the
            amplification and the human bonus read as squares, not
            running text. */}
        <div className={styles.detailStats}>
          {[
            { label: "ATK F", value: nexian.getEffectiveStat("physicalAtk") },
            { label: "ATK E", value: nexian.getEffectiveStat("elementalAtk") },
            { label: "DEF", value: nexian.getEffectiveStat("def") },
            { label: "VEL", value: nexian.getEffectiveStat("vel") },
            { label: "SIN", value: `+${Math.floor(synVal / 10)}%` },
            { label: "AMP E", value: `+${amp.elementalPercent}%`, human: true },
            { label: "AMP F", value: `+${amp.physicalPercent}%`, human: true },
            { label: "PRE", value: `+${human.statPoints.accuracy}`, human: true },
            { label: "RES", value: `+${human.statPoints.resistance}`, human: true },
            { label: "CRI", value: `+${human.statPoints.critical}`, human: true },
          ].map((stat) => (
            <div
              key={stat.label}
              className={`${styles.detailStat} ${stat.human ? styles.detailStatHuman : ""}`}
            >
              <span className={styles.detailStatLabel}>{stat.label}</span>
              <span className={styles.detailStatValue}>{stat.value}</span>
            </div>
          ))}
        </div>
        <div className={styles.humanRow}>
          <span className={styles.humanName}>
            <HumanIcon size={14} /> {human.name} · Lv. {human.level} ·
            amplifica o parceiro
          </span>
        </div>
        {/* Skills live hidden in the details (Fase 1.4 refinement):
            the old toggle sat over the opponent's mana rail, and
            peeking is not important enough to own field space. */}
        <div className={styles.plateSkills}>
          <div className={styles.plateSkillsTitle}>Habilidades</div>
          {nexian.skills.map((skill) => {
            const meta =
              ELEMENT_META[skill.element as NexianElement] ??
              ELEMENT_META.fire;
            const attackKind =
              skill.grade === 0 || skill.category === "coating" || skill.category === "propulsion"
                ? "físico"
                : "elemental";
            const ampPct =
              attackKind === "elemental"
                ? amp.elementalPercent
                : amp.physicalPercent;
            const detail = skill.healPercent
              ? `Cura ${skill.healPercent}% · amp +${amp.elementalPercent}%`
              : skill.field
                ? `Sem dano · buff de área por ${skill.field.durationRounds} rounds${skill.field.cleanse ? ` · limpa e cura leve ${skill.field.healPercent}%` : ""}`
                : `${skill.damage} dano ${attackKind} · amp +${ampPct}%`;
            const expanded = expandedSkill === `${side}:${skill.name}`;
            return (
              <div key={skill.id ?? skill.name} className={styles.plateSkillItem}>
              <button
                type="button"
                className={`${styles.opponentSkillRow} ${styles.plateSkillRow}`}
                aria-expanded={expanded}
                aria-label={`${skill.name} — ver efeito`}
                onClick={(e) => {
                  setExpandedSkill(expanded ? null : `${side}:${skill.name}`);
                  if (!expanded) {
                    const label = e.currentTarget
                      .closest("section")
                      ?.getAttribute("aria-label");
                    requestAnimationFrame(() => {
                      // Fresh query: the panel remounts on the
                      // expansion render, the clicked node is gone.
                      const panel = label
                        ? document.querySelector(
                            `section[aria-label="${CSS.escape(label)}"]`
                          )
                        : null;
                      const eff =
                        panel?.querySelector("[data-skill-effect]");
                      if (!panel || !eff) return;
                      const delta =
                        eff.getBoundingClientRect().bottom -
                        panel.getBoundingClientRect().bottom +
                        8;
                      if (delta > 0) panel.scrollTop += delta;
                    });
                  }
                }}
              >
                <span
                  className={styles.skillOrb}
                  style={{
                    color: meta.color,
                    borderColor: meta.color,
                    boxShadow: `0 0 12px ${meta.color}55, inset 0 0 10px ${meta.color}40`,
                  }}
                >
                  {skill.grade === 0 ? (
                    <SwordsIcon size={18} />
                  ) : (
                    <ElementIcon
                      element={skill.element as NexianElement}
                      size={18}
                    />
                  )}
                </span>
                <span className={styles.skillPlaqueBody}>
                  <span className={styles.skillPlaqueName}>{skill.name}</span>
                  <span className={styles.skillPlaqueDetail}>
                    {detail}
                                        {skill.turnCooldown > 0
                      ? ` · CD ${skill.turnCooldown}`
                      : ""}
                  </span>
                </span>
                <span className={styles.plateSkillChevron} aria-hidden="true">
                  {expanded ? "▾" : "▸"}
                </span>
              </button>
              {expanded && (
                <p className={styles.plateSkillEffect} data-skill-effect={skill.name} onClick={() => setExpandedSkill(null)} title="Toque para fechar">
                  <strong>Efeito:</strong> {skill.effect.description}
                  {skill.grade > 0 &&
                    elementalEffectShortText(
                      skill.element,
                      skill.elementalChanceBonus ?? 0,
                      skill.rarity === "elite"
                    ) && (
                      <>
                        {" "}
                        {elementalEffectShortText(
                          skill.element,
                          skill.elementalChanceBonus ?? 0,
                          skill.rarity === "elite"
                        )}
                        .{" "}
                        <span
                          onClick={(event) => event.stopPropagation()}
                        >
                          <HelpTip label="O que faz o efeito do elemento">
                            {elementalEffectDescription(skill.element)}
                          </HelpTip>
                        </span>
                      </>
                    )}
                  <span className={styles.plateSkillEffectMeta}>
                    {detail}
                    {skill.grade > 0 ? "" : " · golpe físico"}
                    {skill.turnCooldown > 0
                      ? ` · recarga ${skill.turnCooldown} turnos`
                      : " · sem recarga"}
                  </span>
                </p>
              )}
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  /**
   * Mana crystals on the side of each nexian (Fase 1.4, Humberto's
   * annotated capture): a vertical column beside the character on
   * both sides — his leaves the hand zone, the opponent's leaves
   * under his plate. Full = available, hollow = spent this round,
   * faint = not yet gained; fills from the bottom, grows by round.
   */
  /** The crystal row itself, shared by the side rails and the
   *  mobile card drawer (Humberto, 24/12: crystals horizontal in
   *  the drawer head, same look, updating as cards materialize). */
  const ManaCrystalRow = ({
    side,
    idSuffix,
  }: {
    side: "player1" | "player2";
    idSuffix: string;
  }) => {
    const owner = side === "player1" ? p1 : p2;
    return (
      <span className={styles.manaCrystals} aria-hidden="true">
        {Array.from({ length: MAX_MANA_DISPLAY }).map((_, i) => (
          <svg
            key={i}
            viewBox="0 0 24 24"
            className={`${styles.manaCrystal} ${
              i < owner.mana
                ? styles.manaCrystalFull
                : i < battleState.manaCaps[side]
                  ? styles.manaCrystalSpent
                  : styles.manaCrystalFuture
            }`}
          >
            <defs>
              <linearGradient
                id={`mana-crystal-${idSuffix}`}
                x1="0"
                y1="0"
                x2="1"
                y2="1"
              >
                <stop offset="0%" stopColor="#a9cfff" />
                <stop offset="45%" stopColor="#3f7fe0" />
                <stop offset="100%" stopColor="#123a8f" />
              </linearGradient>
            </defs>
            <path
              d="M12 1.2 21.5 8.2 17.8 22.8 6.2 22.8 2.5 8.2Z"
              fill={`url(#mana-crystal-${idSuffix})`}
              stroke="rgba(190,230,255,.85)"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <path d="M12 1.2 15.5 22.8M2.5 8.2h19M12 1.2 8.5 22.8" fill="none" />
          </svg>
        ))}
      </span>
    );
  };

  const ManaCrystals = ({ side }: { side: "player1" | "player2" }) => {
    const owner = side === "player1" ? p1 : p2;
    return (
      <div
        className={`${styles.manaSideRail} ${
          side === "player1" ? styles.manaSidePlayer : styles.manaSideOpponent
        }`}
        role="img"
        aria-label={
          side === "player1"
            ? `Sua mana ${owner.mana} de ${battleState.manaCaps[side]}`
            : `Mana do oponente ${owner.mana} de ${battleState.manaCaps[side]}`
        }
        title={`Mana ${owner.mana}/${battleState.manaCaps[side]}${
          battleState.manaCaps[side] < MAX_MANA_DISPLAY
            ? ` · próximo round ${battleState.manaCaps[side] + 1}`
            : ""
        }`}
      >
        <ManaCrystalRow side={side} idSuffix={side} />
      </div>
    );
  };

  /**
   * Active effects as icons only (Fase 1.4, Humberto): symbol by
   * origin (element or people), tiny name below, duration chip on
   * the corner, tap opens what the effect does. No "efeitos" text
   * occupying the field; empty row keeps its height so nothing
   * jumps when the first effect lands. Under each lean plate.
   */
  const ActiveEffects = ({ side }: { side: "player1" | "player2" }) => {
    const nexian = side === "player1" ? p1.activeNexian : p2.activeNexian;
    const effects = nexian.activeEffects.filter((e) => !e.slot);
    return (
      <div
        className={`${styles.activeEffects} ${
          side === "player1"
            ? styles.activeEffectsPlayer
            : styles.activeEffectsOpponent
        }`}
        aria-label={
          side === "player1"
            ? "Efeitos ativos do seu nexian"
            : "Efeitos ativos do oponente"
        }
      >
        {effects.map((e) => (
          <button
            key={e.name}
            className={`${styles.effectBadge} ${getEffectStyle(e)}`}
            onClick={() => setSelectedEffect(e)}
            title={`${e.name} — ${e.description}`}
            aria-label={`${e.name}, ${
              e.remainingTurns === "all"
                ? "permanente"
                : `${e.remainingTurns} turno(s) restante(s)`
            }. Toque para ver o que faz`}
          >
            <span className={styles.effectIcon}>
              <EffectGlyph name={e.name} people={nexian.people} size={15} />
              <span className={styles.effectTurns} aria-hidden="true">
                {e.remainingTurns === "all" ? "∞" : e.remainingTurns}
              </span>
            </span>
            <span className={styles.effectName}>{e.name}</span>
          </button>
        ))}
      </div>
    );
  };

  /**
   * His elemental skills in the bottom-right zone (red in Humberto's
   * annotated capture, 23/12), with his active effects above them;
   * hand + mana crystals own the bottom-left. Turn reads from the
   * lit bar, as before.
   */
  const PlayerSkillBar = () => {
    const skills = p1.activeNexian.skills;
    const biologicalSkills = battleState.biologicalSkills?.player1 ?? [];
    return (
      <nav
        className={`${styles.skillBar} ${
          isPlayerTurn || pendingForPlayer ? styles.railActive : ""
        }`}
        aria-label="Suas habilidades elementais"
      >
        <div className={styles.skillBarTitle}>
          {pendingForPlayer ? (
            <>
              <span className={styles.turnAmber}>
                <HourglassIcon size={13} />
              </span>{" "}
              Reaja!
            </>
          ) : (
            <SparkIcon size={15} />
          )}
        </div>
        {/* Two rows, as many columns as the skills need (23/12):
            reading order left-to-right, Finalizar turno last. */}
        <div
          className={styles.skillBarSkills}
          style={{
            gridTemplateColumns: `repeat(${Math.ceil(
              (skills.length + biologicalSkills.length + 1) / 2
            )}, minmax(0, 1fr))`,
          }}
        >
          {skills.map((skill) => {
            const meta =
              ELEMENT_META[skill.element as NexianElement] ??
              ELEMENT_META.fire;
            const isPhysical = skill.grade === 0;
            const onCooldown = !availableSkillIds.has(skill.id ?? skill.name);
            const attackKind =
              skill.grade === 0 || skill.category === "coating" || skill.category === "propulsion"
                ? "físico"
                : "elemental";
            const amp = battleState.amplification.player1;
            const ampPct =
              attackKind === "elemental"
                ? amp.elementalPercent
                : amp.physicalPercent;
            const detail = skill.healPercent
              ? `Cura ${skill.healPercent}% · amp +${amp.elementalPercent}%`
              : skill.field
                ? `Sem dano · buff de área por ${skill.field.durationRounds} rounds${skill.field.cleanse ? ` · limpa e cura leve ${skill.field.healPercent}%` : ""}`
                : `${skill.damage} dano ${attackKind} · amp +${ampPct}%`;
            return (
              <button
                key={skill.id ?? skill.name}
                className={`${styles.skillPlaque} ${
                  onCooldown ? styles.skillCooldown : ""
                }`}
                onClick={() => handleSkillClick(skill)}
                disabled={!isPlayerTurn || onCooldown}
                title={
                  onCooldown
                    ? `${skill.name} em recarga`
                    : `${skill.name} — ${detail}${
                        skill.turnCooldown > 0
                          ? ` · recarga ${skill.turnCooldown} turnos`
                          : ""
                      }`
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
                  {isPhysical ? <SwordsIcon size={20} /> : <ElementIcon element={skill.element as NexianElement} size={20} />}
                </span>
                <span className={styles.skillPlaqueBody}>
                  <span className={styles.skillPlaqueName}>{skill.name}</span>
                  <span className={styles.skillPlaqueDetail}>
                    {onCooldown
                      ? "em recarga"
                      : `${detail}${skill.turnCooldown > 0 ? ` · CD ${skill.turnCooldown}` : ""}`}
                  </span>
                </span>
              </button>
            );
          })}
          {biologicalSkills.map((option) => {
            const meta = option.element
              ? ELEMENT_META[option.element] ?? ELEMENT_META.fire
              : null;
            const ready =
              option.cooldownLeft === 0 && option.affordable;
            const category =
              option.kind === "people"
                ? "raça"
                : option.kind === "element"
                  ? "elemento"
                  : "híbrida";
            return (
              <button
                key={`biological-${option.cardName}`}
                className={`${styles.skillPlaque} ${
                  ready ? "" : styles.skillCooldown
                }`}
                onClick={() => handleBiologicalClick(option.cardName)}
                disabled={!isPlayerTurn || !ready}
                title={
                  option.cooldownLeft > 0
                    ? `${option.skillName} em recarga por ${option.cooldownLeft} round(s)`
                    : !option.affordable
                      ? `HP insuficiente: pede ${option.hpCost} de HP (${option.hpCostPercent}%)`
                      : `Habilidade biológica de ${category} de ${option.cardName} — ${option.skillName}, ${option.damage} de dano, cooldown ${option.cooldownRounds}, ${option.effectChance}% de chance de ativar ${option.kind === "people" ? "a passiva" : option.kind === "element" ? "o efeito do elemento" : "a passiva e o efeito do elemento"}, usar paga ${option.hpCost} de HP (${option.hpCostPercent}%)${option.samePeople && option.sameElement ? ", mesma raça e elemento: HP extra" : option.samePeople ? ", mesma raça: HP extra" : option.sameElement ? ", mesmo elemento: HP extra" : ""}`
                }
              >
                <span
                  className={styles.skillOrb}
                  style={
                    meta
                      ? {
                          color: meta.color,
                          borderColor: meta.color,
                          boxShadow: `0 0 14px ${meta.color}66, inset 0 0 12px ${meta.color}44`,
                        }
                      : {
                          color: "#3f9e5f",
                          borderColor: "#3f9e5f",
                          boxShadow:
                            "0 0 14px #3f9e5f66, inset 0 0 12px #3f9e5f44",
                        }
                  }
                >
                  {option.element ? (
                    <ElementIcon element={option.element} size={20} />
                  ) : (
                    <BiologicalIcon size={20} />
                  )}
                </span>
                <span className={styles.skillPlaqueBody}>
                  <span className={styles.skillPlaqueName}>
                    {option.skillName} · {option.cardName}
                  </span>
                  <span className={styles.skillPlaqueDetail}>
                    {option.cooldownLeft > 0
                      ? `recarga ${option.cooldownLeft} round(s)`
                      : `${option.damage} dano · ${option.effectChance}% efeito · ${option.hpCost} HP · CD ${option.cooldownRounds}`}
                  </span>
                </span>
              </button>
            );
          })}
          <button
            className={styles.endTurnButton}
            onClick={handlePassClick}
            disabled={!isPlayerTurn}
            aria-label="Finalizar seu turno"
          >
            <span className={styles.turnAmber}>
              <HourglassIcon size={15} />
            </span>{" "}
            Passar turno
          </button>
        </div>
      </nav>
    );
  };

  return (
    <div className={styles.arenaContainer}>
      {/* ── Battle end / rewards ─────────────────── */}
      <AnimatePresence>
        {battleOver && showEnd && (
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
                        <span className={styles.rewardChip}>
                          +{rewards.coins} moedas
                        </span>
                        {rewards.drops.map((drop) => (
                          <span key={drop.name} className={styles.rewardChip}>
                            {drop.name}
                            {drop.quantity > 1 ? ` ×${drop.quantity}` : ""}
                          </span>
                        ))}
                        {rewards.levelsGained > 0 && (
                          <span className={styles.rewardChip}>
                            NÍVEL {rewards.newLevel}!
                          </span>
                        )}
                        {rewards.humanPointsGained > 0 && (
                          <span className={styles.rewardChip}>
                            Humano: +{rewards.humanPointsGained} ponto(s) de
                            atributo para distribuir
                          </span>
                        )}
                      </div>
                    </motion.div>
                  )}
                  {cardDrop && (
                    <div className={styles.cardRewardSection}>
                      <h3 className={styles.rewardTitle}>
                        DROP RARO — {cardDrop.name} entrou para sua coleção!
                      </h3>
                      <div className={styles.cardRewardChoices}>
                        <Card
                          card={cardDrop}
                          variant="collection"
                          ariaLabel={`Ampliar ${cardDrop.name}`}
                          onClick={() => setDropZoom(true)}
                        />
                      </div>
                      <p className={styles.chosenCardText}>
                        Monte o deck no painel de cartas (máx. 14).
                      </p>
                    </div>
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
                >
                  <SwordsIcon size={16} /> Revanche
                </button>
                <button
                  className={styles.ghostButton}
                  onClick={onChooseOpponent}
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
              {selectedEffect.cardName &&
                cardByName(selectedEffect.cardName) && (
                  <div className={styles.popupCardArt}>
                    <Card
                      card={cardByName(selectedEffect.cardName)!}
                      variant="detail"
                    />
                  </div>
                )}
              {(selectedEffect.description ||
                selectedEffect.name.includes(": recarga")) && (
                <p className={styles.popupDesc}>
                  {selectedEffect.description ||
                    `Recarga da passiva ${selectedEffect.name.split(":")[0]} — ela só dispara de novo quando este contador acabar.`}
                </p>
              )}
              <div className={styles.popupTurns}>
                <HourglassIcon size={14} />{" "}
                {selectedEffect.remainingTurns === "all"
                  ? "Permanente"
                  : `${selectedEffect.remainingTurns} turno(s) restante(s)`}
              </div>
              {selectedEffect.resistance !== undefined && (
                <div className={styles.popupDefense}>
                  Resistência da defesa: {Math.round(selectedEffect.resistance)}/{Math.round(selectedEffect.resistanceMax ?? selectedEffect.resistance)}
                  {(selectedEffect.defenseWear ?? 0) > 0
                    ? ` · desgaste −${selectedEffect.defenseWear} turno(s)`
                    : ""}
                </div>
              )}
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
                      {{
                        physicalAtk: "Ataque físico",
                        elementalAtk: "Ataque elemental",
                        def: "Defesa",
                        vel: "Velocidade",
                        critical: "Crítico",
                        resistance: "Resistência elemental",
                        accuracy: "Precisão",
                        hp: "HP",
                        hpMax: "HP máximo",
                      }[change.stat] ?? change.stat}: {change.value > 0 ? "+" : ""}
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
      <div className={`${styles.field} ${fieldShake ? styles.fieldShake : ""}`}>
        {/* ── Epic evolution moment (Humberto, 23/12): the field
            darkens around the evolving nexian, aura spirals up, the
            old form burns into light, tension, then the new stage
            bursts out larger with a shockwave and falling embers.
            ~2.4s, input waits only for the animation. ── */}
        <AnimatePresence>
          {nexEvoDisplay && (
            <motion.div
              key={`evo-epic-${nexEvoDisplay.side}-${nexEvoDisplay.newStage}`}
              data-testid="evolution-epic"
              data-side={nexEvoDisplay.side}
              className={`${styles.evoEpic} ${
                nexEvoDisplay.side === "player1"
                  ? styles.evoEpicPlayer
                  : styles.evoEpicOpponent
              }`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              role="status"
              aria-label={`${nexEvoDisplay.nexianName} evoluiu para o estágio ${nexEvoDisplay.newStage}`}
            >
              <div className={styles.evoEpicShade} aria-hidden="true" />
              <div className={styles.evoEpicFigure} aria-hidden="true">
                <div className={styles.evoEpicAura} />
                <div className={styles.evoEpicRings}>
                  <span /><span /><span />
                </div>
                <div className={styles.evoEpicSpiral}>
                  {Array.from({ length: 18 }).map((_, i) => (
                    <span
                      key={i}
                      style={
                        {
                          "--angle": `${i * 40}deg`,
                          animationDelay: `${(i % 6) * 0.14}s`,
                        } as CSSProperties
                      }
                    />
                  ))}
                </div>
                <img
                  src={nexianArt(nexEvoDisplay.nexianName, nexEvoDisplay.oldStage)}
                  onError={(e) => handleNexianArtError(e, nexEvoDisplay.nexianName)}
                  alt=""
                  className={`${styles.evoEpicArt} ${styles.evoEpicArtOld} ${
                    hasCutoutArt(nexEvoDisplay.nexianName) ? styles.cutoutArt : ""
                  } ${
                    shouldFlipArt(nexEvoDisplay.nexianName, nexEvoDisplay.side)
                      ? styles.nexianImgFlipped
                      : ""
                  }`}
                />
                <div className={styles.evoEpicFlash} />
                <img
                  src={nexianArt(nexEvoDisplay.nexianName, nexEvoDisplay.newStage)}
                  onError={(e) => handleNexianArtError(e, nexEvoDisplay.nexianName)}
                  alt=""
                  className={`${styles.evoEpicArt} ${styles.evoEpicArtNew} ${
                    hasCutoutArt(nexEvoDisplay.nexianName) ? styles.cutoutArt : ""
                  } ${
                    shouldFlipArt(nexEvoDisplay.nexianName, nexEvoDisplay.side)
                      ? styles.nexianImgFlipped
                      : ""
                  }`}
                />
                <div className={styles.evoEpicShockwave} />
                <div className={styles.evoEpicEmbers}>
                  {Array.from({ length: 16 }).map((_, i) => (
                    <span
                      key={i}
                      style={
                        {
                          left: `${8 + ((i * 53) % 84)}%`,
                          "--ember-delay": `${(i % 5) * 0.09}s`,
                        } as CSSProperties
                      }
                    />
                  ))}
                </div>
              </div>
              <div className={styles.evoEpicPlate}>
                <strong>
                  {nexEvoDisplay.nexianName.toUpperCase()} — ESTÁGIO{" "}
                  {["", "I", "II", "III", "IV"][nexEvoDisplay.newStage] ??
                    nexEvoDisplay.newStage}
                </strong>
                <small>
                  <SparkIcon size={13} /> NEX EVOLUTION · nova habilidade:{" "}
                  {nexEvoDisplay.newSkillName}
                </small>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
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
        {plateDetails && <PlateDetails side={plateDetails} />}

        <div className={styles.vsCrest} aria-hidden="true">
          <span className={styles.vsText}>VS</span>
        </div>

        <div className={styles.topCenter}>
          <span
            className={styles.roundBadge}
            title={`Round ${battleState.round}`}
            aria-label={`Round ${battleState.round}`}
          >
            <span className={styles.turnAmber}>
              <HourglassIcon size={14} />
            </span>
            {battleState.round}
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
            {battleState.enemyIntent === "heal"
              ? "curar o nexian"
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
              data-synergy-glow={battleState.synergyGlow[side]}
              className={`${styles.nexianFigure} ${
                battleState.synergyGlow[side] === 2
                  ? styles.synergyGlowStrong
                  : battleState.synergyGlow[side] === 1
                    ? styles.synergyGlowLight
                    : ""
              } ${
                side === "player1"
                  ? styles.figurePlayer
                  : styles.figureOpponent
              } ${isHit ? styles.hitEffect : ""} ${
                anim && anim.actor === side && animPhysical
                  ? side === "player1"
                    ? styles.strikeRight
                    : styles.strikeLeft
                  : ""
              } ${
                anim && anim.actor === side && animElemental
                  ? styles.castPulse
                  : ""
              } ${
                anim && anim.actor === side && animDefensive
                  ? styles.guardStance
                  : ""
              } ${
                anim && anim.actor === side && animConstruction
                  ? side === "player1"
                    ? styles.constructionRight
                    : styles.constructionLeft
                  : ""
              } ${
                anim &&
                animTargetSide === side &&
                (anim.criticalMultiplier ?? 1) > 1 &&
                !anim.declared
                  ? styles.criticalTarget
                  : ""
              } ${
                anim?.missed && animTargetSide === side && !anim.declared
                  ? side === "player1"
                    ? styles.dodgeLeft
                    : styles.dodgeRight
                  : ""
              } ${
                anim?.heal && anim.actor === side ? styles.healGlow : ""
              } ${
                (anim?.kind === "evolution" && anim.actor === side) ||
                anim?.evolvedSide === side
                  ? styles.evoGlow
                  : ""
              } ${evoShowcaseSide === side ? styles.evoShowcase : ""} ${
                hasCutoutArt(nexian.name) && nexian.stage <= 1
                  ? styles.stageYoung
                  : ""
              } ${
                nexian.stats.hp <= 0 ? styles.figureFallen : ""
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
                  hasCutoutArt(nexian.name) ? styles.cutoutArt : ""
                } ${
                  shouldFlipArt(nexian.name, side)
                    ? styles.nexianImgFlipped
                    : ""
                }`}
              />
              <div className={styles.groundShadow} aria-hidden="true" />
              {isHit && (
                <div
                  className={styles.impactFlash}
                  style={{ "--fx": animColor } as CSSProperties}
                  aria-hidden="true"
                />
              )}
              {anim &&
                animTargetSide === side &&
                (anim.kind === "skill" || anim.kind === "reaction") &&
                !anim.heal &&
                !anim.missed &&
                !anim.declared &&
                (
                  <div
                    key={`burst-${anim.id}`}
                    className={`${styles.impactBurst} ${(anim.criticalMultiplier ?? 1) > 1 ? styles.impactBurstCritical : ""}`}
                    style={{ "--fx": animColor } as CSSProperties}
                    aria-hidden="true"
                  >
                    {Array.from({ length: 14 }).map((_, i) => (
                      <span
                        key={i}
                        style={
                          {
                            "--angle": `${(360 / 14) * i + (i % 3) * 9}deg`,
                            "--dist": `${54 + (i % 4) * 22}px`,
                          } as CSSProperties
                        }
                      />
                    ))}
                  </div>
                )}
              {anim?.heal && anim.actor === side && (
                <div
                  key={`heal-${anim.id}`}
                  className={styles.healSparkles}
                  aria-hidden="true"
                >
                  {Array.from({ length: 12 }).map((_, i) => (
                    <span
                      key={i}
                      style={
                        {
                          left: `${18 + (i % 6) * 13}%`,
                          animationDelay: `${(i % 4) * 0.12}s`,
                        } as CSSProperties
                      }
                    />
                  ))}
                </div>
              )}
              {((anim?.kind === "evolution" && anim.actor === side) ||
                anim?.evolvedSide === side) && (
                <div
                  key={`evo-${anim.id}`}
                  className={styles.evoRing}
                  aria-hidden="true"
                />
              )}
              {battleState.synergyGlow[side] > 0 && (
                <div
                  className={`${styles.synergyAura} ${
                    battleState.synergyGlow[side] === 2
                      ? styles.synergyAuraStrong
                      : styles.synergyAuraLight
                  }`}
                  aria-hidden="true"
                >
                  {battleState.synergyGlow[side] === 2 &&
                    Array.from({ length: 10 }).map((_, i) => (
                      <span
                        key={i}
                        style={
                          {
                            left: `${12 + (i % 5) * 19}%`,
                            animationDelay: `${(i % 5) * 0.35}s`,
                          } as CSSProperties
                        }
                      />
                    ))}
                </div>
              )}
              {/* Persistent status overlay: discreet particles while
                  the effect stays on the body (25/12). */}
              {nexian.activeEffects
                .filter((e) => !e.slot && PERSISTENT_FX[e.name])
                .map((e) => (
                  <EffectFx
                    key={`fx-persist-${e.name}`}
                    kind={PERSISTENT_FX[e.name]}
                    persistent
                  />
                ))}
              {/* Proc burst: the moment the effect lands, named. */}
              {anim?.effectAnimations
                ?.filter((e) => e.side === side)
                .map((e, i) => (
                  <EffectFx
                    key={`fx-${anim.id}-${e.kind}-${i}`}
                    kind={e.kind}
                    ghostArt={
                      e.kind === "ilusao"
                        ? nexianArt(nexian.name, nexian.stage)
                        : undefined
                    }
                    ghostFlip={shouldFlipArt(nexian.name, side)}
                  />
                ))}
              {anim && anim.actor === side && animPhysical && !anim.declared && (
                <div key={`slash-${anim.id}`} className={`${styles.slashTrail} ${side === "player1" ? styles.slashTrailRight : styles.slashTrailLeft}`} aria-hidden="true"><span /><span /><span /></div>
              )}
              {anim && anim.actor === side && animDefensive && (
                <div key={`guard-${anim.id}`} className={styles.guardDome} style={{ "--fx": animColor } as CSSProperties} aria-hidden="true"><span /><span /><span /></div>
              )}
              {anim && anim.actor === side && animConstruction && (
                <div key={`construct-${anim.id}`} className={`${styles.constructedWeapon} ${side === "player1" ? styles.constructedWeaponRight : styles.constructedWeaponLeft}`} style={{ "--fx": animColor } as CSSProperties} aria-hidden="true">
                  <SwordsIcon size={54} />
                  <span /><span /><span /><span />
                </div>
              )}
              {anim && animTargetSide === side && (anim.defenseAbsorbed ?? 0) > 0 && !anim.declared && (
                <div key={`shield-${anim.id}`} className={`${styles.shieldWall} ${(anim.defenseWear ?? 0) > 0 ? styles.shieldWallCracked : ""}`} aria-hidden="true"><span /><span /><span /></div>
              )}
              {anim && animTargetSide === side && (anim.criticalMultiplier ?? 1) > 1 && !anim.declared && !anim.missed && (
                <div key={`crit-${anim.id}`} className={styles.criticalFlash} aria-hidden="true" />
              )}
              {anim &&
                anim.actor === side &&
                anim.skillName &&
                (anim.kind === "skill" || anim.kind === "reaction") && (
                  <div
                    key={`cast-${anim.id}`}
                    className={styles.castName}
                    style={{ "--fx": animColor } as CSSProperties}
                    aria-hidden="true"
                  >
                    {anim.skillName}
                  </div>
                )}
              {anim?.missed && animTargetSide === side && !anim.declared && (
                <div
                  key={`dodge-trail-${anim.id}`}
                  className={`${styles.dodgeTrail} ${
                    side === "player1"
                      ? styles.dodgeTrailLeft
                      : styles.dodgeTrailRight
                  }`}
                  aria-hidden="true"
                >
                  <span />
                  <span />
                  <span />
                </div>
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
                                : f.kind === "dodge"
                                  ? styles.floaterDodge
                                  : f.kind === "critical"
                                    ? styles.floaterCritical
                                    : f.kind === "absorbed"
                                      ? styles.floaterAbsorbed
                                      : f.kind === "wear"
                                        ? styles.floaterWear
                                        : f.kind === "synergy"
                                          ? styles.floaterSynergy
                                          : styles.floaterMaterialize
                        }`}
                        initial={{ opacity: 0, y: 14, scale: 0.85 }}
                        animate={{ opacity: 1, y: -34, scale: 1 }}
                        exit={{ opacity: 0, y: -52 }}
                        transition={{
                          duration: 0.9,
                          delay:
                            f.kind === "damage" || f.kind === "critical"
                              ? 0.5
                              : 0.05,
                          ease: "easeOut",
                        }}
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

        <ActiveEffects side="player1" />
        <ActiveEffects side="player2" />
        <ManaCrystals side="player1" />
        <ManaCrystals side="player2" />
        <EquipmentSlots
          side="player1"
          label={`Equipamentos · ${p1.activeNexian.name}`}
          equipment={battleState.equipment.player1}
          recentGearName={
            recentGear?.side === "player1" ? recentGear.name : undefined
          }
          onSelect={setSelectedEffect}
          onHoverCard={openHoverCard}
          onHoverEnd={() => setHoverCard(null)}
        />
        <EquipmentSlots
          side="player2"
          label={`Equipamentos · ${p2.activeNexian.name}`}
          equipment={battleState.equipment.player2}
          recentGearName={
            recentGear?.side === "player2" ? recentGear.name : undefined
          }
          onSelect={setSelectedEffect}
          onHoverCard={openHoverCard}
          onHoverEnd={() => setHoverCard(null)}
        />


        {/* Elemental projectile travelling to the target. */}
        {anim && animElemental && (
          <div
            key={`proj-${anim.id}`}
            className={`${styles.projectile} ${
              anim.actor === "player1"
                ? styles.projectileRight
                : styles.projectileLeft
            } ${anim.missed ? styles.projectileMiss : ""}`}
            style={{ "--fx": animColor } as CSSProperties}
            aria-hidden="true"
          >
            {anim.element && anim.element !== "physical" && (
              <ElementIcon element={anim.element} size={26} />
            )}
          </div>
        )}

        {/* Card activation flight (Fase 1.2): the actual card leaves
            the hand (or the opponent's side) and seats into its
            destination slot; the slot flashes as it lands. */}
        {cardFlight && (
          <div
            key={`flight-${cardFlight.id}`}
            className={styles.cardFlight}
            data-card-flight={cardFlight.card.name}
            style={
              {
                left: cardFlight.from.x,
                top: cardFlight.from.y,
                "--flight-dx": `${cardFlight.dx}px`,
                "--flight-dy": `${cardFlight.dy}px`,
              } as CSSProperties
            }
            aria-hidden="true"
          >
            <Card card={cardFlight.card} variant="hand" />
          </div>
        )}

        {/* Discreet outcome line — the field shows it, this just names
            it briefly; history keeps the full record. */}
        <div className={styles.fieldFeed} aria-live="polite">
          <AnimatePresence initial={false} mode="wait">
            {feedMessages.length > 0 ? (
              <motion.div
                key={lastLog?.id}
                className={`${styles.feedMsg} ${
                  lastLog?.turn === "player1"
                    ? styles.feedMsgPlayer
                    : styles.feedMsgAI
                }`}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
              >
                {feedMessages.map((msg, i) => (
                  <div key={i}>{stripEmoji(msg)}</div>
                ))}
              </motion.div>
            ) : isAITThinking ? (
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
            ) : null}
          </AnimatePresence>
        </div>
      </div>

      {/* ── Hand always visible along the bottom (23/12): no deck
          button to open it — the space was already there. Playable
          cards glow, unaffordable ones dim, hover/tap preview reads
          the whole card. Tiny leave + sound controls bottom-right. ── */}
      <section className={styles.handStrip} aria-label="Sua mão de cartas">
        <div className={styles.handZone}>
        {/* Mobile landscape only (CSS hides it elsewhere): opens the
            slide of big readable cards; at rest the hand is tiny. */}
        <button
          type="button"
          className={styles.cardsDrawerButton}
          aria-label={`Abrir cartas (${allCards.length} na mão)`}
          aria-expanded={handDrawerOpen}
          onClick={() => setHandDrawerOpen(true)}
        >
          <ScrollIcon size={18} />
          <span>Cartas</span>
          <span className={styles.cardsDrawerCount}>{allCards.length}</span>
        </button>
        <div className={styles.handScrollWrap}>
          {handScrollEdges.left && (
            <button type="button" className={`${styles.handArrow} ${styles.handArrowLeft}`} onClick={() => scrollHandBy(-1)} aria-label="Ver cartas anteriores">‹</button>
          )}
          {handScrollEdges.right && (
            <button type="button" className={`${styles.handArrow} ${styles.handArrowRight}`} onClick={() => scrollHandBy(1)} aria-label="Ver mais cartas">›</button>
          )}
        <div
          className={styles.handScroll}
          ref={setHandScrollRef}
          onScroll={syncHandScrollEdges}
          onPointerDown={(e) => {
            // Mouse drag-to-pan only; touch keeps native pan-x and
            // its tap. No pointer capture here — see note above.
            if (e.pointerType !== "mouse" || e.button !== 0) return;
            const el = handScrollRef.current;
            if (!el) return;
            handDragRef.current = {
              pointerId: e.pointerId,
              startX: e.clientX,
              startScroll: el.scrollLeft,
              dragged: false,
            };
          }}
          onPointerMove={(e) => {
            const drag = handDragRef.current;
            const el = handScrollRef.current;
            if (!drag || !el || e.pointerId !== drag.pointerId) return;
            if (e.buttons === 0) {
              handDragRef.current = null;
              return;
            }
            const dx = e.clientX - drag.startX;
            if (!drag.dragged && Math.abs(dx) > 6) {
              drag.dragged = true;
              setHoverCard(null);
              // Capture only now, so the pan keeps tracking outside
              // the strip without stealing plain clicks.
              try {
                el.setPointerCapture(e.pointerId);
              } catch {
                /* capture is an enhancement; pan still works inside */
              }
            }
            if (drag.dragged) el.scrollLeft = drag.startScroll - dx;
          }}
          onPointerUp={(e) => {
            const drag = handDragRef.current;
            if (drag && e.pointerId === drag.pointerId && drag.dragged) {
              // Swallow only the click this drag is about to produce.
              handSuppressClickUntilRef.current = Date.now() + 400;
            }
            handDragRef.current = null;
          }}
          onPointerCancel={() => {
            if (handDragRef.current?.dragged) {
              handSuppressClickUntilRef.current = Date.now() + 400;
            }
            handDragRef.current = null;
          }}
          onClickCapture={(e) => {
            if (Date.now() < handSuppressClickUntilRef.current) {
              e.preventDefault();
              e.stopPropagation();
              handSuppressClickUntilRef.current = 0;
            }
          }}
        >
          <div className={styles.handCards}>
            {allCards.map((card, cardIndex) => {
              const noMana = card.manaCost > p1.mana;
              const noHp = p1.activeNexian.stats.hp <= hpCostOf(card);
              const cardDisabled = !isPlayerTurn || noMana || noHp;
              const playable = isPlayerTurn && !noMana && !noHp;
              const reason = noHp
                ? `HP insuficiente p/ o pacto (${hpCostOf(card)})`
                : noMana
                  ? `Falta mana (${card.manaCost})`
                  : !isPlayerTurn
                    ? "Aguarde seu turno"
                    : null;
              return (
                <div
                  key={`${card.name}-${cardIndex}`}
                  className={styles.handCardWrap}
                >
                  <button
                    data-card-name={card.name}
                    onMouseEnter={(e) => {
                      if (Date.now() < hoverSuppressUntilRef.current) return;
                      if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
                      playCardHoverSound();
                      const rect = e.currentTarget.getBoundingClientRect();
                      const width = Math.min(
                        204,
                        window.innerWidth - 16,
                        (window.innerHeight - 16) * (1011 / 1600)
                      );
                      const left = Math.min(
                        Math.max(rect.left + rect.width / 2 - width / 2, 8),
                        window.innerWidth - width - 8
                      );
                      setHoverCard({ card, disabled: cardDisabled, left, width });
                    }}
                    onMouseLeave={() => setHoverCard(null)}
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      pendingFlightStartRef.current = {
                        x: r.left + r.width / 2,
                        y: r.top + r.height / 2,
                      };
                      setHoverCard(null);
                      hoverSuppressUntilRef.current = Date.now() + 900;
                      // Mobile landscape: the resting cards are tiny,
                      // so a tap opens the readable slide instead.
                      if (
                        window.matchMedia(
                          "(hover: none) and (max-height: 500px) and (orientation: landscape)"
                        ).matches
                      ) {
                        setHandDrawerOpen(true);
                      } else if (window.matchMedia("(hover: none)").matches) {
                        // Touch: first tap enlarges to read, Jogar
                        // confirms. Mouse hover already previews, so
                        // click plays directly.
                        setCardPreview({
                          card,
                          disabled: cardDisabled,
                          reason,
                        });
                      } else if (!cardDisabled) {
                        handleCardClick(card);
                      }
                    }}
                    className={`${styles.cardAction} ${
                      noMana || noHp ? styles.cardNoMana : ""
                    } ${playable ? styles.cardPlayable : ""} ${
                      reactiveNames.has(card.name) ? styles.cardReactionUsable : ""
                    }`}
                    aria-disabled={cardDisabled}
                    aria-label={`${card.name}, ${isCorruptedCard(card) ? `custo ${card.hpCostPercent}% de HP` : `custo ${card.manaCost} de mana`}${reason ? `. ${reason}` : ""}`}
                  >
                    <Card card={card} disabled={cardDisabled} variant="hand" />
                  </button>
                </div>
              );
            })}
            {allCards.length === 0 && (
              <div className={styles.noCards}>Nenhuma carta disponível</div>
            )}
          </div>
        </div>
        </div>

        </div>

        <div className={styles.skillZone}>
          <PlayerSkillBar />
        </div>

        <div className={styles.handStripControls}>
          <button
            className={styles.soundButton}
            onClick={() => {
              const next = !soundMuted;
              setSoundMuted(next);
              setSoundMutedState(next);
              if (!next) playBattleSound("click");
            }}
            aria-label={soundMuted ? "Ligar o som" : "Desligar o som"}
            aria-pressed={soundMuted}
            title={soundMuted ? "Som desligado" : "Som ligado"}
          >
            {soundMuted ? <SoundMutedIcon size={16} /> : <SoundIcon size={16} />}
          </button>
          <button
            className={styles.soundButton}
            onClick={() => {
              const next = !musicMuted;
              unlockAudio();
              setMusicMuted(next);
              setMusicMutedState(next);
            }}
            aria-label={musicMuted ? "Ligar a música" : "Desligar a música"}
            aria-pressed={musicMuted}
            title={musicMuted ? "Música desligada" : "Música ligada"}
          >
            {musicMuted ? <MusicMutedIcon size={16} /> : <MusicIcon size={16} />}
          </button>
          {!battleOver && (
            <button
              className={styles.leaveButton}
              onClick={() => setLeaveConfirmOpen(true)}
              aria-label="Sair da partida"
            >
              <ExitIcon size={13} />
              <span>Sair</span>
            </button>
          )}
        </div>
      </section>

      {/* ── Card drawer (mobile landscape, Humberto 24/12): slide of
          big readable cards over the bottom of the field — drag to
          browse, tap to read/confirm, close without playing. ── */}
      <AnimatePresence>
        {handDrawerOpen && (
          <>
            <motion.div
              className={styles.cardDrawerBackdrop}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setHandDrawerOpen(false)}
            />
            <motion.aside
              className={styles.cardDrawer}
              initial={{ y: "105%" }}
              animate={{ y: 0 }}
              exit={{ y: "105%" }}
              transition={{ type: "spring", stiffness: 340, damping: 34 }}
              role="dialog"
              aria-label="Suas cartas"
            >
              <div className={styles.cardDrawerHead}>
                <strong>Suas cartas</strong>
                <span>arraste para escolher · toque para ver</span>
                {/* Mana crystals horizontal in the drawer head
                    (Humberto, 24/12, annotated screenshot): see
                    what is left without closing the drawer. */}
                <div
                  className={styles.cardDrawerMana}
                  role="img"
                  aria-label={`Sua mana ${p1.mana} de ${battleState.manaCaps.player1}`}
                  title={`Mana ${p1.mana}/${battleState.manaCaps.player1}`}
                >
                  <ManaCrystalRow side="player1" idSuffix="drawer" />
                </div>
                <button
                  type="button"
                  className={styles.cardDrawerClose}
                  aria-label="Fechar cartas"
                  onClick={() => setHandDrawerOpen(false)}
                >
                  ✕
                </button>
              </div>
              {/* Slots ride with the drawer (Humberto, 24/12): see
                  where each card lands without closing it. */}
              <div className={styles.cardDrawerSlots}>
                <EquipmentSlots
                  side="player1"
                  variant="drawer"
                  label={`Equipamentos · ${p1.activeNexian.name}`}
                  equipment={battleState.equipment.player1}
                  recentGearName={
                    recentGear?.side === "player1" ? recentGear.name : undefined
                  }
                  onSelect={setSelectedEffect}
                />
              </div>
              <div className={styles.cardDrawerScroll}>
                <div className={styles.cardDrawerCards}>
                  {allCards.map((card, cardIndex) => {
                    const noMana = card.manaCost > p1.mana;
                    const noHp = p1.activeNexian.stats.hp <= hpCostOf(card);
                    const cardDisabled = !isPlayerTurn || noMana || noHp;
                    const playable = isPlayerTurn && !noMana && !noHp;
                    const reason = noHp
                      ? `HP insuficiente p/ o pacto (${hpCostOf(card)})`
                      : noMana
                        ? `Falta mana (${card.manaCost})`
                        : !isPlayerTurn
                          ? "Aguarde seu turno"
                          : null;
                    return (
                      <button
                        key={`${card.name}-${cardIndex}`}
                        type="button"
                        data-card-name={card.name}
                        className={`${styles.cardDrawerCard} ${
                          playable ? styles.cardPlayable : ""
                        } ${noMana || noHp ? styles.cardNoMana : ""}`}
                        aria-disabled={cardDisabled}
                        aria-label={`${card.name}, ${isCorruptedCard(card) ? `custo ${card.hpCostPercent}% de HP` : `custo ${card.manaCost} de mana`}${reason ? `. ${reason}` : ""}`}
                        onClick={(e) => {
                          const r = e.currentTarget.getBoundingClientRect();
                          pendingFlightStartRef.current = {
                            x: r.left + r.width / 2,
                            y: r.top + r.height / 2,
                          };
                          if (window.matchMedia("(hover: none)").matches) {
                            setCardPreview({
                              card,
                              disabled: cardDisabled,
                              reason,
                            });
                          } else if (!cardDisabled) {
                            handleCardClick(card);
                          }
                        }}
                      >
                        <Card card={card} disabled={cardDisabled} variant="plain" />
                      </button>
                    );
                  })}
                  {allCards.length === 0 && (
                    <div className={styles.noCards}>Nenhuma carta disponível</div>
                  )}
                </div>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ── Reaction popover: small, above the usable card, field visible ── */}
      <AnimatePresence>
        {pendingForPlayer && !battleOver && showReaction && (
          <motion.div
            className={styles.reactionPopover}
            style={reactionAnchor ? { left: reactionAnchor.left, bottom: reactionAnchor.bottom } : undefined}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            role="dialog"
            aria-label="Janela de reação"
          >
            <div className={styles.reactionPopoverTitle}>
              <WarningIcon size={15} /> Usar reação?
            </div>
            <p className={styles.reactionPopoverText}>
              Uma reação por turno, sem tempo — escolha com calma.
            </p>
            <p className={styles.reactionPopoverText}>
              {pendingForPlayer.stage === "annulDodge" ? (
                <>
                  {p2.activeNexian.name} desviou! Anular o desvio com o elmo?
                </>
              ) : (
                <>
                  {p2.activeNexian.name} usa <strong>{pendingForPlayer.skill.name}</strong> em{" "}
                  {p1.activeNexian.name}
                  {" "}· ~{pendingForPlayer.estimatedDamage} de dano
                  {pendingForPlayer.criticalIncoming
                    ? " · ⚡ crítico vindo — quebrar o peitoral evita"
                    : ""}
                </>
              )}
            </p>
            <div className={styles.reactionPopoverOptions}>
              {pendingForPlayer.reactiveCards.map((card) => {
                const resistance = card.resistancePool ?? 0;
                return (
                  <div key={card.name} className={styles.reactionOption}>
                    <span className={styles.reactionOptionIcon}>
                      <CardTypeIcon card={card} size={18} />
                    </span>
                    <span className={styles.reactionOptionBody}>
                      <strong>{card.name}</strong>
                      <small>
                        resistência {resistance} · {card.manaCost} mana · {card.durationTurns} rounds
                      </small>
                    </span>
                    <button
                      className={styles.reactionUseBtn}
                      onClick={(e) => {
                        const r = e.currentTarget.getBoundingClientRect();
                        pendingFlightStartRef.current = {
                          x: r.left + r.width / 2,
                          y: r.top + r.height / 2,
                        };
                        resolveReaction({ type: "reactive", card });
                      }}
                    >
                      Usar
                    </button>
                  </div>
                );
              })}
              {pendingForPlayer.armorReactions.map((reaction) => (
                <div key={reaction.cardName} className={styles.reactionOption}>
                  <span className={styles.reactionOptionIcon}>
                    <CardTypeIcon
                      card={{ cardType: "armor", armorSubclass: reaction.armorSubclass } as NexianCard}
                      size={18}
                    />
                  </span>
                  <span className={styles.reactionOptionBody}>
                    <strong>{reaction.cardName}</strong>
                    <small>{reaction.label.replace(/^Reação: /, "")}</small>
                  </span>
                  <button
                    className={styles.reactionUseBtn}
                    onClick={() =>
                      resolveReaction({ type: "armor", cardName: reaction.cardName })
                    }
                  >
                    Reagir
                  </button>
                </div>
              ))}
            </div>
            <button className={styles.reactionPassBtn} onClick={() => resolveReaction({ type: "pass" })}>
              {pendingForPlayer.stage === "annulDodge" ? "Não anular — deixar desviar" : "Não usar — deixar acertar"}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {dropZoom && cardDrop && (
        <CardZoom
          card={cardDrop}
          heading={cardDrop.name}
          meta={`${cardTypeLabel(cardDrop)} · ${RARITY_LABELS[cardDrop.rarity]} · ${SLOT_LABELS[cardDrop.slot]}${cardDrop.twoHanded ? " · duas mãos" : ""}`}
          effects={forgeEffectLines(cardDrop)}
          onClose={() => setDropZoom(false)}
        />
      )}

      {/* ── Hover preview: whole card, fixed + clamped, never eaten ── */}
      {hoverCard && (
        <div
          className={styles.hoverCardPreview}
          style={{ left: hoverCard.left, width: hoverCard.width, height: hoverCard.width * (1600 / 1011) }}
          aria-hidden="true"
        >
          <div style={{ transform: `scale(${hoverCard.width / 140})`, transformOrigin: "top left" }}>
            <Card card={hoverCard.card} disabled={hoverCard.disabled} variant="plain" />
          </div>
        </div>
      )}

      {/* ── Card preview (touch): enlarged, Jogar confirms ── */}
      <AnimatePresence>
        {cardPreview && (
          <motion.div
            className={styles.overlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCardPreview(null)}
          >
            <motion.div
              className={styles.cardPreviewBox}
              initial={{ scale: 0.85, y: 24 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 16 }}
              transition={{ type: "spring", stiffness: 300, damping: 24 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className={styles.cardPreviewCard}>
                <Card card={cardPreview.card} disabled={cardPreview.disabled} />
              </div>
              {cardPreview.reason && (
                <p className={styles.cardPreviewReason}>
                  {cardPreview.reason}
                </p>
              )}
              <div className={styles.battleEndActions}>
                <button
                  className={styles.ghostButton}
                  onClick={() => setCardPreview(null)}
                >
                  Voltar
                </button>
                <button
                  className={styles.rematchButton}
                  disabled={cardPreview.disabled}
                  onClick={() => handleCardClick(cardPreview.card)}
                >
                  <SparkIcon size={16} /> Jogar esta carta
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
