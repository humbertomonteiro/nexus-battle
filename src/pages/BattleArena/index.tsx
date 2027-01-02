import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import styles from "./BattleArena.module.css";
import { useBattle } from "../../hooks/useBattle";
import { displayNameWithNickname } from "../../core/services/AlchemistBuilds";
import type { Skill } from "../../core/types/NexianTypes";
import {
  isCorruptedCard,
  type EquipmentSlot,
  type NexianCard,
} from "../../core/types/CardsTypes";
import {
  PEOPLE_LABELS,
  PASSIVE_LABELS,
  RARITY_LABELS,
  SLOT_LABELS,
  ELEMENT_LABELS,
  cardTypeLabel,
} from "../../ui/labels";
import {
  nexianArt,
  handleNexianArtError,
  shouldFlipArt,
  hasCutoutArt,
  nexianPoseScaleVar,
  humanArt,
  playerHumanArt,
} from "../../ui/nexianArt";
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
  PeopleIcon,
  BiologicalIdentityIcon,
  DeckIcon,
  MenuIcon,
  StatIcon,
  ReactionIcon,
  SlotGlyph,
  CoinIcon,
  MaterialIcon,
  SupportIcon,
  StarIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  EyeIcon,
  MapIcon,
  ManualIcon,
  type SupportIconKind,
} from "../../ui/icons";
import NexianFigure from "../../ui/NexianFigure";
import StorySpeech from "../../ui/StorySpeech";
import RewardChest from "../../ui/RewardChest";
import {
  REWARD_CHEST_MIN_ITEMS,
  type RewardChestItem,
} from "../../ui/rewardChestItems";
import StoryCharacterFigure from "../../ui/StoryCharacterFigure";
import EvolutionFx from "../../ui/EvolutionFx";
import { Nexians } from "../../data/NexiansData";
import type { SupportOption } from "../../core/entities/Battle";
import {
  isShieldEffect,
  isWeaponEffect,
} from "../../core/services/CardManager";
import {
  parseBattleLogMessage,
  stripEmoji,
  type BattleLogLine,
} from "../../ui/logText";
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
import {
  getElementMultiplier,
  getWeaknesses,
} from "../../core/utils/elementChart";
import { calcBattleXP } from "../../data/BattleDrops";
import { materialById, rollVictoryEconomy } from "../../core/services/Economy";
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
import CardShowcase, {
  CardHoverPreview,
  CardPressPreview,
  EmptyCardSlot,
} from "../../ui/CardShowcase";
import { usePressPreview } from "../../ui/usePressPreview";
import GameButton from "../../ui/GameButton";
import {
  armorReactionAnalysis,
  armorReactionLabel,
  reactionDetailInitialSlot,
  reactionDetailItems,
  shieldReactionAnalysis,
  shieldReactionLabel,
  type ReactionAnalysis,
  type ReactionDetailSlot,
} from "../../ui/reactionAnalysis";
import BattleManual from "../../ui/BattleManual";
import GradeBadge from "../../ui/GradeBadge";
import { forgeEffectLines } from "../../core/services/Forge";
import { CATEGORY_LABELS } from "../../core/services/Skills";
import { formatStatValue } from "../../core/services/SoftCaps";
import {
  emptyStoryFlags,
  personalizeStoryText,
  storyOutcome,
  storyStars,
  storyCoach,
  type StoryBattleSnapshot,
  type StoryFlags,
  type StoryStageDef,
  storyCastOf,
} from "../../core/services/StoryMode";

/**
 * BattleArena — medieval dark layout from Humberto's reference:
 * gothic castle + blood moon full-screen, duelists face to face,
 * lean corner plates (portrait, name, level, HP/synergy),
 * round/turn order top-center (sem VS, 01/01), hand bottom-left,
 * his skills bottom-right,
 * active effects as origin icons under each plate, mana crystals
 * vertical on the side of each nexian, duelists centered a touch left,
 * tiny leave button bottom-right,
 * synthesized WebAudio sound effects with a remembered mute.
 * Mechanics untouched — presentation and UX only.
 */

const ELEMENT_META: Record<NexianElement, { color: string; label: string }> = {
  fire: { color: "var(--element-fire)", label: "Fogo" },
  water: { color: "var(--element-water)", label: "Água" },
  earth: { color: "var(--element-earth)", label: "Terra" },
  wind: { color: "var(--element-wind)", label: "Vento" },
  light: { color: "var(--element-light)", label: "Luz" },
  darkness: { color: "var(--element-darkness)", label: "Trevas" },
  lightning: { color: "var(--element-lightning)", label: "Raio" },
  forest: { color: "var(--element-forest)", label: "Floresta" },
  ice: { color: "var(--element-ice)", label: "Gelo" },
};

/** Grade lives in the shared circular badge (28/12); the
 *  visible skill name drops the trailing roman numeral. */
function displaySkillName(name: string): string {
  return name.replace(/\s+(I|II|III|IV)$/, "");
}

/**
 * Effect symbol by origin (Fase 1.4, Humberto): element effects carry
 * their element glyph, people passives carry their people's glyph,
 * anything else falls back to the bearer's people — the icon says
 * where the effect came from, the tiny name below says which.
 */
const PASSIVE_PEOPLE: Record<string, People> = {
  ímpeto: "drakony",
  dreno: "nharuk",
  veneno: "kheprid",
  cura: "thalassai",
  instinto: "ferani",
  ilusão: "etheren",
};

function effectElement(name: string): NexianElement | null {
  const n = name.toLowerCase();
  if (/burn|queimadura|chama|fogo|erupção|incandescente|solar/.test(n))
    return "fire";
  if (/lentidão|gelo|congel|glacial/.test(n)) return "ice";
  if (/eletrocutado|eletro|atordoante|trovão|tempestade/.test(n))
    return "lightning";
  if (/dreno de sinergia|sombra|abissal|trevas/.test(n)) return "darkness";
  if (/veneno da lâmina|espinhos|seiva|floresta|restauradora/.test(n))
    return "forest";
  if (/pele de terra|pedra|rocha|terra|sismo|tremor|prisão/.test(n))
    return "earth";
  if (/vento|vendaval|rajada|cortante|asas velozes/.test(n)) return "wind";
  if (/purificação|água|maré|jato|maelstrom/.test(n)) return "water";
  if (/luz|clarão|aurora|radiante|celestial|purificadora/.test(n))
    return "light";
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

/** Origem do efeito para cor/ícone claros (Humberto 30/12):
 *  passiva = raça, efeito elemental = elemento. */
function effectOrigin(
  name: string,
  people?: People,
): { people?: People; element?: NexianElement; color: string; label: string } {
  const base = name.toLowerCase().split(":")[0].trim();
  const passivePeople = PASSIVE_PEOPLE[base];
  if (passivePeople)
    return {
      people: passivePeople,
      color: `var(--people-${passivePeople})`,
      label: PEOPLE_LABELS[passivePeople],
    };
  const element = effectElement(name);
  if (element)
    return {
      element,
      color: `var(--element-${element})`,
      label: ELEMENT_LABELS[element],
    };
  if (people)
    return {
      people,
      color: `var(--people-${people})`,
      label: PEOPLE_LABELS[people],
    };
  return { color: "var(--color-gold-300)", label: "Efeito" };
}

/** History line icon by kind (Humberto, 27/12): the shape says what
 *  happened, the name and number say the rest. */
function LogLineIcon({
  line,
  size = 16,
}: {
  line: BattleLogLine;
  size?: number;
}) {
  if (line.element)
    return <ElementIcon element={line.element as NexianElement} size={size} />;
  switch (line.kind) {
    case "damage":
    case "counter":
      return <SwordsIcon size={size} />;
    case "crit":
    case "break":
      return <StatIcon stat="critical" size={size} />;
    case "heal":
      return <StatIcon stat="hpMax" size={size} />;
    case "dodge":
      return <StatIcon stat="vel" size={size} />;
    case "reaction":
      return <ReactionIcon size={size} />;
    case "blocked":
    case "failed":
      return <WarningIcon size={size} />;
    case "removed":
    case "expired":
      return <HourglassIcon size={size} />;
    case "materialize":
      return <DeckIcon size={size} />;
    case "shield":
      return <StatIcon stat="resistance" size={size} />;
    case "fall":
      return <SkullIcon size={size} />;
    case "round":
      return <HourglassIcon size={size} />;
    case "support":
      return <SupportIcon kind="ajuste" size={size} />;
    case "effect":
    case "evolution":
    case "overload":
    case "synergy":
      return <SparkIcon size={size} />;
    default:
      return <ScrollIcon size={size} />;
  }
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
  {
    label: string;
    className: string;
    people?: People;
    element?: NexianElement;
    originLabel: string;
  }
> = {
  impeto: {
    label: "Ímpeto!",
    className: "fxImpeto",
    people: "drakony",
    originLabel: "Drakony",
  },
  dreno: {
    label: "Dreno −1 mana",
    className: "fxDreno",
    people: "nharuk",
    originLabel: "Nharuk",
  },
  veneno: {
    label: "Veneno!",
    className: "fxVeneno",
    people: "kheprid",
    originLabel: "Kheprid",
  },
  instinto: {
    label: "Instinto!",
    className: "fxInstinto",
    people: "ferani",
    originLabel: "Ferani",
  },
  cura: {
    label: "Cura",
    className: "fxCura",
    people: "thalassai",
    originLabel: "Thalassai",
  },
  ilusao: {
    label: "Ilusão!",
    className: "fxIlusao",
    people: "etheren",
    originLabel: "Etheren",
  },
  queimadura: {
    label: "Queimadura!",
    className: "fxQueimadura",
    element: "fire",
    originLabel: "Fogo",
  },
  lentidao: {
    label: "Lentidão!",
    className: "fxLentidao",
    element: "ice",
    originLabel: "Gelo",
  },
  eletrocutado: {
    label: "Eletrocutado!",
    className: "fxEletrocutado",
    element: "lightning",
    originLabel: "Raio",
  },
  drenoSinergia: {
    label: "−sinergia",
    className: "fxDrenoSinergia",
    element: "darkness",
    originLabel: "Trevas",
  },
  purificacao: {
    label: "Purificação!",
    className: "fxPurificacao",
    element: "water",
    originLabel: "Água",
  },
  luzVeloz: {
    label: "Luz Veloz!",
    className: "fxLuzVeloz",
    element: "light",
    originLabel: "Luz",
  },
  ventoOlhos: {
    label: "Vento nos Olhos!",
    className: "fxVentoOlhos",
    element: "wind",
    originLabel: "Vento",
  },
  peleTerra: {
    label: "Pele de Terra!",
    className: "fxPeleTerra",
    element: "earth",
    originLabel: "Terra",
  },
  seivaViva: {
    label: "Seiva Viva",
    className: "fxSeivaViva",
    element: "forest",
    originLabel: "Floresta",
  },
  desgaste: {
    label: "Desgaste! −1 duração",
    className: "fxDesgaste",
    element: "earth",
    originLabel: "Terra",
  },
  interrupcao: {
    label: "Interrupção! Campo −1",
    className: "fxInterrupcao",
    element: "wind",
    originLabel: "Vento",
  },
  tick: { label: "Efeito!", className: "fxTick", originLabel: "Efeito" },
};

/** Active status name -> persistent overlay kind, while it lasts. */
const PERSISTENT_FX: Record<string, EffectAnimationKind> = {
  Ímpeto: "impeto",
  Veneno: "veneno",
  Queimadura: "queimadura",
  Lentidão: "lentidao",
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
  ghostSide = "player1",
  label,
  people,
}: {
  kind: EffectAnimationKind;
  persistent?: boolean;
  /** Nome do efeito (tick/aplicação genérica, 30/12): rótulo e
   *  cor/ícone de origem vêm do nome, explícitos no corpo. */
  label?: string;
  people?: People;
  /** Ilusão: the nexian's own art as the fading double. */
  ghostArt?: string;
  ghostFlip?: boolean;
  ghostSide?: "player1" | "player2";
}) {
  const meta = EFFECT_FX_META[kind];
  const origin = label ? effectOrigin(label, people) : null;
  return (
    <div
      className={`${styles.effectFx} ${styles[meta.className]} ${
        persistent ? styles.effectFxPersistent : ""
      }`}
      style={origin ? ({ "--fxc": origin.color } as CSSProperties) : undefined}
      data-effect-fx={kind}
      data-effect-fx-name={label}
      data-effect-fx-persistent={persistent || undefined}
      aria-hidden="true"
    >
      {/* Instinto (30/12): disco grande com a pata Ferani no
          corpo — dá para saber na hora que o desvio foi dele. */}
      {kind === "instinto" && (
        <i className={styles.fxOriginDisc}>
          <PeopleIcon people="ferani" size={44} />
        </i>
      )}
      {kind === "ilusao" && ghostArt && (
        <img
          src={ghostArt}
          alt=""
          className={`${styles.fxGhost} ${
            ghostSide === "player2" ? styles.fxGhostLeft : ""
          } ${ghostFlip ? styles.nexianImgFlipped : ""}`}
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
      {!persistent && (
        <em className={styles.effectFxLabel}>
          {label ? (
            <EffectGlyph name={label} people={people} size={18} />
          ) : meta.people ? (
            <PeopleIcon people={meta.people} size={18} />
          ) : meta.element ? (
            <ElementIcon element={meta.element} size={18} />
          ) : null}
          {label ? `${label}!` : meta.label}
          <small>{origin?.label ?? meta.originLabel}</small>
        </em>
      )}
    </div>
  );
}

const MAX_MANA_DISPLAY = 10;

interface BattleArenaProps {
  opponent: PlayerProps;
  /** Props do jogador ajustadas p/ a fase (deck filtrado). */
  playerOverride?: PlayerProps;
  /** Modo História (Fase 11): fase, estrelas ao vivo e roteiro. */
  story?: {
    stage: StoryStageDef;
    onNextStage?: () => void;
    /** Repetir fase já concluída: sem tutorial, box normal. */
    replay?: boolean;
    /** Pulou o tutorial: sem explicação nem interrupção. */
    noTutorial?: boolean;
  };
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
  playerOverride,
  story,
  onRematch,
  onChooseOpponent,
  onLeaveBattle,
  difficulty = trainingDifficultyById("normal"),
  player,
}: BattleArenaProps & { player: Player }) {
  const { createPlayer } = usePlayer();

  const playerDTO = useMemo(
    () => playerOverride ?? player,
    [playerOverride, player],
  );

  const {
    battleState,
    startBattle,
    executeAction,
    isBattleActive,
    isAITThinking,
    getAvailableSkills,
    getSkillCooldowns,
    getAvailableCards,
    isBattleOver,
    getWinner,
    resolveReaction,
    forceEnd,
    battleLogs,
    clearLogs,
    lastAction,
  } = useBattle(playerDTO, opponent, {
    synergyCap:
      story?.stage.synergyCap != null && !story.noTutorial
        ? {
            player1: story.stage.synergyCap,
            player2: story.stage.synergyCap,
          }
        : undefined,
    // Fase 1: roteiro do tutorial garantido (31/12).
    tutorialPhase1:
      story?.stage.number === 1 && !story.replay && !story.noTutorial,
    tutorialPhase2:
      story?.stage.number === 2 && !story.replay && !story.noTutorial,
    // Fase 4: sinergia começa em 70 dos dois lados para a
    // evolução temporária aparecer na luta de verdade.
    initialSynergy:
      story?.stage.number === 4
        ? { player1: 70, player2: 70 }
        : undefined,
  });

  const [hitEffect, setHitEffect] = useState<Set<"player1" | "player2">>(
    new Set(),
  );
  const [selectedEffect, setSelectedEffect] = useState<ActiveEffect | null>(
    null,
  );
  /** Slots do oponente sob demanda (30/12): botão minimalista
   *  mostra/esconde fora do turno dele; no turno dele a entrada/
   *  saída automática continua mandando. */
  const [showOpponentSlots, setShowOpponentSlots] = useState(false);
  const [nexEvoDisplay, setNexEvoDisplay] = useState<{
    side: "player1" | "player2";
    nexianName: string;
    oldStage: number;
    newStage: number;
    newSkillName: string;
    caption: string;
    origin: { left: number; top: number; width: number; height: number };
    key: number;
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
  /** Pressionar p/ detalhes (27/12 noite): clicar materializa
   *  direto; detalhe no mobile é só segurando, soltou fechou. */
  /** Ajuste choice on the skill plaques themselves (Fase 10). */
  const [supportChoiceSlot, setSupportChoiceSlot] = useState<number | null>(
    null,
  );
  const cardPress = usePressPreview<{
    card: NexianCard;
    disabled: boolean;
    reason: string | null;
  }>();
  const { setPressItem } = cardPress;
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  /** Hamburger (Humberto, 27/12): exit and sounds live inside it. */
  const [battleMenuOpen, setBattleMenuOpen] = useState(false);
  /** Manual de batalha acessível da arena (31/12). */
  const [manualOpen, setManualOpen] = useState(false);
  const [dropZoom, setDropZoom] = useState(false);
  /** Deck button (Humberto, 27/12): no fixed hand anymore, on any
   *  platform — the deck button bottom-left raises a slide of big
   *  readable cards (hover enlarges with the description), and the
   *  player's equipment slots sit beside it, larger, where the
   *  hand used to rest. */
  const [handDrawerOpen, setHandDrawerOpen] = useState(false);
  /** Slot filter of the card slide (Humberto, 27/12): clicking an
   *  empty slot raises only the cards that fit that slot; the deck
   *  button raises the whole hand (easier with more mana). The
   *  slide rests right above the slots, in front of the nexian,
   *  without covering the other slots — switching slot is one
   *  click. The deck button ALWAYS stays visible (Humberto,
   *  27/12) — clicking it switches to the whole hand, clicking
   *  again closes; the slide closes by itself when an evolution
   *  happens, so the scene is visible. */
  const [drawerSlotFilter, setDrawerSlotFilter] =
    useState<EquipmentSlot | null>(null);
  const openCardSlide = useCallback((slot: EquipmentSlot | null) => {
    setDrawerSlotFilter(slot);
    setHandDrawerOpen(true);
  }, []);
  /** Skill whose effect is expanded in the plate details (24/12):
   *  elemental techniques carry effects that were invisible in
   *  battle — tapping the skill row shows what it does. */
  const [expandedSkill, setExpandedSkill] = useState<string | null>(null);
  const [expandedStat, setExpandedStat] = useState<string | null>(null);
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
  /** After playing, cards slide under the still cursor and would
      instantly reopen the hover preview over the deck slide. */
  const hoverSuppressUntilRef = useRef(0);
  /** Whole-card hover preview, fixed + clamped inside the viewport
   *  (deck-slide cards and filled equipment slots share it). */
  const openHoverCard = useCallback((card: NexianCard, rect: DOMRect) => {
    if (Date.now() < hoverSuppressUntilRef.current) return;
    if (!window.matchMedia?.("(hover: hover) and (pointer: fine)")?.matches)
      return;
    playCardHoverSound();
    const width = Math.min(
      205,
      window.innerWidth - 16,
      (window.innerHeight - 16) * (1011 / 1600),
    );
    const left = Math.min(
      Math.max(rect.left + rect.width / 2 - width / 2, 8),
      window.innerWidth - width - 8,
    );
    setHoverCard({ card, disabled: false, left, width });
  }, []);

  const [rotateHintDismissed, setRotateHintDismissed] = useState(
    () =>
      typeof window !== "undefined" &&
      window.localStorage.getItem("nexus-rotate-hint-dismissed") === "1",
  );
  /** Floating combat feedback: damage/heal numbers + materialize labels. */
  const [floaters, setFloaters] = useState<
    {
      id: number;
      side: "player1" | "player2";
      kind:
        | "damage"
        | "heal"
        | "materialize"
        | "dodge"
        | "critical"
        | "absorbed"
        | "wear"
        | "synergy";
      text: string;
    }[]
  >([]);
  /** Screen shake on heavy hits; slot flash when gear materializes. */
  const [fieldShake, setFieldShake] = useState(false);
  const [hitStop, setHitStop] = useState(false);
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
  /** Reação direta no slot (01/01): clique reage na hora.
   *  Caixinha só para escolher entre vários escudos; o botão
   *  Detalhes mostra a explicação simples de cada reação. */
  const [shieldChoiceOpen, setShieldChoiceOpen] = useState(false);
  /** Carrossel de escudos: dois inteiros e metade do terceiro
   *  visíveis, rolável, com navegação minimalista nas laterais. */
  const shieldChoiceTrackRef = useRef<HTMLDivElement | null>(null);
  const [shieldChoiceScroll, setShieldChoiceScroll] = useState({
    left: false,
    right: true,
  });
  const [reactionDetailsOpen, setReactionDetailsOpen] = useState(false);
  /** Explicação mostrada nos detalhes: uma por vez. Ao abrir,
   *  a primeira reação aberta na ordem dos ícones. */
  const [reactionDetailSelected, setReactionDetailSelected] =
    useState<ReactionDetailSlot | null>(null);
  const [feedLogId, setFeedLogId] = useState<string | null>(null);
  const floaterIdRef = useRef(0);
  // Reduced motion only softens aggressive effects (screen shake).
  // Essential game motion (strike, projectile, flying card, heal)
  // always plays — with Windows animation effects off, the battle
  // must not look frozen (Humberto, 23/12: "não vi animação nenhuma").
  const reducedMotion = useMemo(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches,
    [],
  );
  const [historyOpen, setHistoryOpen] = useState(false);
  /** Aviso de velocidade (30/12): só quando a ordem muda por
   *  velocidade ou no movimento extra — sem valor, acima dos
   *  cards/skills, fechando sozinho. */
  const [speedNotice, setSpeedNotice] = useState<{
    id: number;
    text: string;
  } | null>(null);
  const prevOrderRef = useRef<{
    round: number;
    first: "player1" | "player2";
  } | null>(null);
  const prevExtraKeyRef = useRef<string | null>(null);
  const [rewards, setRewards] = useState<{
    xp: number;
    coins: number;
    drops: { name: string; quantity: number; rarity?: string }[];
    levelsGained: number;
    newLevel: number;
    humanPointsGained: number;
  } | null>(null);
  const [cardDrop, setCardDrop] = useState<NexianCard | null>(null);
  const prevStageRef = useRef<{ player1: number; player2: number } | null>(
    null,
  );
  const historyEndRef = useRef<HTMLDivElement>(null);
  const rewardsApplied = useRef(false);

  // ── Modo História (Fase 11): flags dos objetivos, desfecho
  // roteirizado e recompensa da fase no lugar da de treino.
  const [storyFlags, setStoryFlags] = useState<StoryFlags>(emptyStoryFlags);
  /** Tutorial fase 1: stats olhados antes/depois da arma. */
  const [tutorialStatsBeforeSeen, setTutorialStatsBeforeSeen] =
    useState(false);
  const [tutorialStatsAfterSeen, setTutorialStatsAfterSeen] = useState(false);
  const arenaRef = useRef<HTMLDivElement>(null);
  const [tutorialCutout, setTutorialCutout] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const storyActionSeenRef = useRef(0);
  /** Alvo atual do véu do tutorial (medido após cada render;
   *  o efeito mora antes do retorno de carregamento). */
  const tutorialMeasureRef = useRef<{
    key: string;
    target: string;
    drawerOpen: boolean;
  } | null>(null);
  // Mede após todo render (alvo muda com o passo); só grava
  // estado quando o retângulo muda, sem loop.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const wanted = tutorialMeasureRef.current;
    if (!wanted || wanted.drawerOpen) {
      setTutorialCutout((prev) => (prev === null ? prev : null));
      return;
    }
    const arena = arenaRef.current;
    const target = arena?.querySelector<HTMLElement>(
      `[data-tutorial-target="${wanted.target}"]`,
    );
    if (!arena || !target) return;
    if (
      wanted.target === "detail" &&
      window.innerHeight <= 500 &&
      target.dataset.tutorialScrolled !== wanted.key
    ) {
      target.dataset.tutorialScrolled = wanted.key;
      target
        .querySelector<HTMLElement>('button[aria-label^="ATK F"]')
        ?.scrollIntoView({ block: "center" });
    }
    const a = arena.getBoundingClientRect();
    const r = target.getBoundingClientRect();
    const pad = 6;
    const next = {
      left: Math.max(0, r.left - a.left - pad),
      top: Math.max(0, r.top - a.top - pad),
      width: r.width + pad * 2,
      height: r.height + pad * 2,
    };
    setTutorialCutout((prev) =>
      prev &&
      Math.abs(prev.left - next.left) < 1 &&
      Math.abs(prev.top - next.top) < 1 &&
      Math.abs(prev.width - next.width) < 1 &&
      Math.abs(prev.height - next.height) < 1
        ? prev
        : next,
    );
  });
  useEffect(() => {
    const onResize = () => setTutorialCutout(null);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const [storyResult, setStoryResult] = useState<"completed" | "defeat" | null>(
    null,
  );
  const [storyObjectivesOpen, setStoryObjectivesOpen] = useState(false);
  /** Fim de missão: -1 resumo do desfecho, depois conversa.
   *  Sem resumo (encerramento da missão 1), entra na conversa. */
  const [storyAfterIndex, setStoryAfterIndex] = useState(
    story?.stage.summaryAfter ? -1 : 0,
  );
  /** Fala atual do professor na tela de fase completa (missão 1). */
  const [storyTutorialLine, setStoryTutorialLine] = useState(0);
  const [storyRewardInfo, setStoryRewardInfo] = useState<{
    coins: number;
    xp: number;
    drops: { name: string; quantity: number; rarity?: string }[];
    stars: number;
    newStars: number;
    levelsGained: number;
    relicGranted: boolean;
    cardsGranted: string[];
    firstCompletion: boolean;
    starChest: {
      chapter: number;
      coins: number;
      drops: { name: string; quantity: number; rarity?: string }[];
    } | null;
  } | null>(null);
  /** Baú recolhido: só então o box mostra tutorial/ações. */
  const [chestCollected, setChestCollected] = useState(false);

  useEffect(() => {
    if (!story || !lastAction) return;
    if (storyActionSeenRef.current === lastAction.id) return;
    storyActionSeenRef.current = lastAction.id;
    setStoryFlags((flags) => {
      const next = { ...flags };
      if (lastAction.actor === "player1" && lastAction.kind === "card") {
        next.anyCardMaterialized = true;
        if (lastAction.cardType === "shield") next.shieldMaterialized = true;
        if (lastAction.cardType === "armor") next.armorMaterialized = true;
        if (lastAction.armorSubclass === "chestplate") next.chestMaterialized = true;
        if (lastAction.armorSubclass === "helmet") next.helmetMaterialized = true;
        if (lastAction.armorSubclass === "gauntlets") next.gauntletsMaterialized = true;
        if (lastAction.cardType === "weapon") next.weaponMaterialized = true;
      }
      if (lastAction.actor === "player1" && lastAction.kind === "skill") {
        next.skillUsed = true;
        next.skillsUsed = flags.skillsUsed + 1;
      }
      if (lastAction.kind === "reaction" && lastAction.reactiveCardName) {
        if (lastAction.reactiveArmorSubclass === "chestplate") next.chestReaction = true;
        if (lastAction.reactiveArmorSubclass === "helmet") next.helmetReaction = true;
        if (lastAction.reactiveArmorSubclass === "gauntlets") next.counterReaction = true;
        // Reação do jogador: escudo reativo ou peça de armadura.
        next.anyReaction = true;
        if (lastAction.reactiveCardType === "shield") {
          next.shieldReaction = true;
          // Escudo reativo também é escudo materializado
          // (estrela da fase 1).
          next.shieldMaterialized = true;
          next.anyCardMaterialized = true;
        }
      }
      if (lastAction.evolvedSide === "player1") next.evolved = true;
      return next;
    });
  }, [story, lastAction]);

  const storySnapshot: StoryBattleSnapshot | null = battleState
    ? {
        round: battleState.round,
        playerHpPercent:
          (battleState.player1.activeNexian.stats.hp /
            Math.max(1, battleState.player1.activeNexian.stats.hpMax)) *
          100,
        enemyHpPercent:
          (battleState.player2.activeNexian.stats.hp /
            Math.max(1, battleState.player2.activeNexian.stats.hpMax)) *
          100,
        playerDown: battleState.player1.activeNexian.stats.hp <= 0,
        enemyDown: battleState.player2.activeNexian.stats.hp <= 0,
      }
    : null;

  useEffect(() => {
    if (!story || !storySnapshot || storyResult) return;
    const outcome = storyOutcome(story.stage, storySnapshot, storyFlags, {
      noTutorial: story.noTutorial,
    });
    if (!outcome) return;
    setStoryResult(outcome);
    if (!battleOver) {
      const reason =
        story.stage.endKind === "interrupt"
          ? "Edran interrompeu o treino."
          : story.stage.endKind === "draw"
            ? "Empate: nenhum dos dois cedeu."
            : story.stage.endKind === "flee"
              ? "O fugitivo recuou para as montanhas."
              : story.stage.endKind === "survive"
                ? "Edran parou a lição."
                : "Fase completa.";
      forceEnd(outcome === "defeat" ? "player2" : null, reason);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story, battleState, storyResult, storyFlags]);

  const liveStars =
    story && storySnapshot
      ? storyStars(
          story.stage,
          storySnapshot,
          storyFlags,
          storyResult === "completed",
        )
      : null;

  // Estrela acende ao vivo: sino dourado a cada nova.
  const prevStarsRef = useRef(0);
  useEffect(() => {
    const count = liveStars ? liveStars.filter(Boolean).length : 0;
    if (count > prevStarsRef.current) playBattleSound("star");
    prevStarsRef.current = count;
  }, [liveStars]);

  useEffect(() => {
    if (!story || storyResult !== "completed" || rewardsApplied.current) return;
    rewardsApplied.current = true;
    if (player.devBuildTest) {
      const earned = liveStars ? liveStars.filter(Boolean).length : 1;
      setStoryRewardInfo({
        coins: 0,
        xp: 0,
        drops: [],
        stars: Math.max(1, earned),
        newStars: 0,
        levelsGained: 0,
        relicGranted: false,
        cardsGranted: [],
        firstCompletion: false,
        starChest: null,
      });
      return;
    }
    const earned = liveStars ? liveStars.filter(Boolean).length : 1;
    const { reward, stars, levelsGained, relicGranted, cardsGranted, starChest } =
      player.completeStoryStage(story.stage, Math.max(1, earned));
    player.grantHumanStatPoints(levelsGained);
    setStoryRewardInfo({
      coins: reward.coins,
      xp: reward.xp,
      drops: Object.entries(reward.materials).map(([id, quantity]) => ({
        name: materialById(id)?.name ?? id,
        quantity,
        rarity: materialById(id)?.rarity ?? "common",
      })),
      stars,
      newStars: reward.newStars,
      levelsGained,
      relicGranted,
      cardsGranted,
      firstCompletion: reward.firstCompletion,
      starChest: starChest
        ? {
            chapter: starChest.chapter,
            coins: starChest.coins,
            drops: Object.entries(starChest.materials).map(
              ([id, quantity]) => ({
                name: materialById(id)?.name ?? id,
                quantity,
                rarity: materialById(id)?.rarity ?? "common",
              })
            ),
          }
        : null,
    });
    createPlayer(player.toProps());
    if (levelsGained > 0) setTimeout(() => playBattleSound("levelUp"), 900);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story, storyResult]);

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
          .filter((n): n is string => Boolean(n)),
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
    let gearFlash: { side: "player1" | "player2"; name: string } | null = null;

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
    if (heavyHit) {
      // Hit-stop curto + tremor/flash: o impacto "segura" um
      // instante antes de soltar (reduced motion: só o flash).
      setHitStop(true);
      timers.push(
        setTimeout(() => setHitStop(false), reducedMotion ? 70 : 130),
      );
      if (!reducedMotion) {
        setFieldShake(true);
        timers.push(setTimeout(() => setFieldShake(false), 380));
      }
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
        1900,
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
            : lastAction.kind === "support"
              ? 1650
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
        (e) => e.cardName === cardName,
      );
      const slot = equipped?.slot ?? anim.cardSlot ?? card.slot;
      const slotEl = document.querySelector(
        `[data-slot-side="${side}"][data-slot="${slot}"]`,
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
        const row = document.querySelector(`[data-equipment-side="${side}"]`);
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
      2100,
    );
    void clear;
    return () => clearTimeout(t);
  }, [lastAction]);

  // Defense absorption/wear read in the scene, not only in the log.
  useEffect(() => {
    if (!lastAction?.defenseAbsorbed || lastAction.declared) return;
    const side: "player1" | "player2" =
      lastAction.actor === "player1" ? "player2" : "player1";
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
          ? [
              {
                id: wearId,
                side,
                kind: "wear" as const,
                text: `defesa rachou −${lastAction.defenseWear}t`,
              },
            ]
          : []),
      ]);
    }, 500);
    const clear = setTimeout(
      () =>
        setFloaters((cur) =>
          cur.filter((f) => f.id !== absorbedId && f.id !== wearId),
        ),
      1650,
    );
    void clear;
    return () => clearTimeout(t);
  }, [lastAction]);

  // Sound follows the choreography: what moves, sounds (23/12).
  useEffect(() => {
    if (!lastAction) return;
    // Effect proc sounds land with their field animation (25/12).
    lastAction.effectAnimations?.forEach((e) => playEffectSound(e.kind));
    if (lastAction.kind === "support") {
      // Entrance cue, then the action's own timbre (Fase 10).
      playBattleSound("click");
      if (lastAction.supportTypeId === "muralha")
        playBattleSound("construction");
      else if (lastAction.supportTypeId === "restauracao")
        playBattleSound("heal");
      else if (lastAction.supportTypeId === "quebra")
        playBattleSound("physical");
      else if (lastAction.element && lastAction.element !== "physical")
        playElementSound(lastAction.element, lastAction.grade ?? 1);
      else playBattleSound("defensive");
      if ((lastAction.defenseAbsorbed ?? 0) > 0) playBattleSound("shield");
    } else if (lastAction.kind === "card") {
      // Metal condensing into the slot, timbre by type (Fase 1.2).
      playCardUseSound(
        lastAction.cardType ?? "armor",
        lastAction.cardCorrupted,
      );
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
      if ((lastAction.criticalMultiplier ?? 1) > 1) playBattleSound("critical");
    }
  }, [lastAction]);

  // Result sting when the victory/defeat card lands.
  useEffect(() => {
    if (!showEnd) return;
    if (story && storyResult) {
      playBattleSound(storyResult === "completed" ? "victory" : "defeat");
      return;
    }
    if (!winner) return;
    playBattleSound(
      winner === "player1"
        ? "victory"
        : winner === "player2"
          ? "defeat"
          : "draw",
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

  // Evolution owns the scene (Humberto, 27/12): the card slide
  // closes by itself so the evolution is visible. Two signals —
  // the epic display and the action that evolved a side — so the
  // slide never stays over the evolution (Humberto, 27/12).
  useEffect(() => {
    if (nexEvoDisplay) setHandDrawerOpen(false);
  }, [nexEvoDisplay]);
  useEffect(() => {
    if (lastAction?.kind === "evolution" || lastAction?.evolvedSide)
      setHandDrawerOpen(false);
  }, [lastAction]);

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
    if (pendingReactionKey) {
      setHandDrawerOpen(false);
      // Sem detalhe de card durante a reação (30/12): hover e
      // pressionar fecham; clique no slot reage direto (01/01),
      // Não reagir fica.
      setHoverCard(null);
      setPressItem(null);
    }
  }, [pendingReactionKey, setPressItem]);

  // Escolha de escudo e detalhes fecham quando a janela de
  // reação muda (novo golpe, estágio do elmo ou resolução) —
  // nunca ficam flutuando sobre outra decisão.
  const reactionWindowKey = battleState?.pendingReaction
    ? `${battleState.pendingReaction.id}:${battleState.pendingReaction.stage}`
    : null;
  useEffect(() => {
    setShieldChoiceOpen(false);
    setReactionDetailsOpen(false);
  }, [reactionWindowKey]);

  const updateShieldChoiceScroll = () => {
    const track = shieldChoiceTrackRef.current;
    if (!track) return;
    setShieldChoiceScroll({
      left: track.scrollLeft > 4,
      right: track.scrollLeft + track.clientWidth < track.scrollWidth - 4,
    });
  };
  useEffect(() => {
    if (!shieldChoiceOpen) return;
    const frame = requestAnimationFrame(updateShieldChoiceScroll);
    return () => cancelAnimationFrame(frame);
  }, [shieldChoiceOpen]);

  // Clicar fora fecha a caixinha do escudo e os detalhes;
  // clicar num slot de reação não fecha aqui (ele reage ou
  // abre a escolha de escudo).
  useEffect(() => {
    if (!shieldChoiceOpen && !reactionDetailsOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target?.closest("[data-reaction-panel]") ||
        target?.closest("[data-reaction-slot]") ||
        target?.closest("[data-reaction-details-button]")
      )
        return;
      setShieldChoiceOpen(false);
      setReactionDetailsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShieldChoiceOpen(false);
        setReactionDetailsOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [shieldChoiceOpen, reactionDetailsOpen]);

  // Drawer closes by itself when no available card can still be
  // used (Humberto, 24/12 + 27/12): chaining cards keeps it open
  // while one is playable; spending the last mana closes it.
  // Playable is mana AND HP — a biological card costs 0 mana but
  // pays HP, so without HP for the pact it does not hold the
  // drawer open. Opening with no mana does not bounce shut — he
  // can still read the hand and closes it himself.
  const drawerMana = battleState?.player1.mana ?? null;
  useEffect(() => {
    if (!handDrawerOpen || drawerMana === null || !battleState) {
      drawerHadAffordableRef.current = false;
      return;
    }
    const nexian = battleState.player1.activeNexian;
    const anyAffordable = getAvailableCards("player1").some((card) => {
      const hpCost = card.hpCostPercent
        ? Math.ceil((nexian.stats.hpMax * card.hpCostPercent) / 100)
        : 0;
      return card.manaCost <= drawerMana && nexian.stats.hp > hpCost;
    });
    if (drawerHadAffordableRef.current && !anyAffordable) {
      setHandDrawerOpen(false);
      drawerHadAffordableRef.current = false;
      return;
    }
    drawerHadAffordableRef.current = anyAffordable;
  }, [handDrawerOpen, drawerMana, battleState, getAvailableCards]);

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
    const startDisplay = (
      side: "player1" | "player2",
      oldStage: number,
      caption: string,
    ) => {
      const nexian =
        side === "player1"
          ? battleState.player1.activeNexian
          : battleState.player2.activeNexian;
      const rect = document
        .querySelector<HTMLElement>(`[data-side="${side}"]`)
        ?.getBoundingClientRect();
      setNexEvoDisplay({
        side,
        nexianName: nexian.name,
        oldStage,
        newStage: stages[side],
        newSkillName:
          nexian.skills[nexian.skills.length - 1]?.name ?? "nova técnica",
        caption,
        origin: rect
          ? {
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
            }
          : {
              left: window.innerWidth * (side === "player1" ? 0.15 : 0.55),
              top: window.innerHeight * 0.2,
              width: window.innerWidth * 0.3,
              height: window.innerHeight * 0.6,
            },
        key: Date.now(),
      });
    };
    if (prevStageRef.current) {
      for (const side of ["player1", "player2"] as const) {
        if (stages[side] > prevStageRef.current[side]) {
          const nexian =
            side === "player1"
              ? battleState.player1.activeNexian
              : battleState.player2.activeNexian;
          startDisplay(
            side,
            prevStageRef.current[side],
            `${nexian.name} · Estágio ${["", "I", "II", "III", "IV"][stages[side]] ?? stages[side]}`,
          );
        }
      }
    }
    prevStageRef.current = stages;
  }, [battleState]);

  // Sobrecarga Nex (estágio IV): mesmo palco, sem troca de estágio.
  useEffect(() => {
    if (!battleState || !lastAction?.evolvedSide) return;
    const side = lastAction.evolvedSide;
    const nexian =
      side === "player1"
        ? battleState.player1.activeNexian
        : battleState.player2.activeNexian;
    if (nexian.stage < 4) return;
    if (nexEvoDisplay?.key === lastAction.id) return;
    const rect = document
      .querySelector<HTMLElement>(`[data-side="${side}"]`)
      ?.getBoundingClientRect();
    setNexEvoDisplay({
      side,
      nexianName: nexian.name,
      oldStage: 4,
      newStage: 4,
      newSkillName: "Sobrecarga Nex",
      caption: `${nexian.name} · Sobrecarga Nex`,
      origin: rect
        ? {
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
          }
        : {
            left: window.innerWidth * (side === "player1" ? 0.15 : 0.55),
            top: window.innerHeight * 0.2,
            width: window.innerWidth * 0.3,
            height: window.innerHeight * 0.6,
          },
      key: lastAction.id,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastAction]);

  useEffect(() => {
    if (!nexEvoDisplay) return;
    const side = nexEvoDisplay.side;
    const t = setTimeout(() => {
      setNexEvoDisplay(null);
      setEvoShowcaseSide(side);
    }, 3450);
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

  // Aviso de velocidade (Humberto 30/12): NÃO avisa todo round.
  // Só quando quem abre o round muda E é por velocidade maior:
  // "Ordem alterada: Ignis agora está mais rápido" (sem valor).
  // O fechamento mora em efeito próprio (só depende do aviso):
  // o bug antigo cancelava o timer a cada mudança de estado e o
  // banner ficava a batalha inteira.
  useEffect(() => {
    if (!battleState || battleOver) return;
    const first = battleState.turnQueue[0]?.side;
    if (!first) return;
    const prev = prevOrderRef.current;
    if (prev && prev.round !== battleState.round && prev.first !== first) {
      const starter =
        first === "player1"
          ? battleState.player1.activeNexian
          : battleState.player2.activeNexian;
      const other =
        first === "player1"
          ? battleState.player2.activeNexian
          : battleState.player1.activeNexian;
      if (starter.getEffectiveStat("vel") > other.getEffectiveStat("vel")) {
        setSpeedNotice({
          id: battleState.round * 10 + 1,
          text: `Ordem alterada: ${starter.name} agora está mais rápido`,
        });
      }
    }
    if (!prev || prev.round !== battleState.round)
      prevOrderRef.current = { round: battleState.round, first };
  }, [battleState, battleOver]);

  // Segundo movimento por velocidade superior: mesmo aviso, uma
  // vez ao entrar no turno extra.
  useEffect(() => {
    if (!battleState || battleOver) return;
    const extraKey = battleState.isExtraActionTurn
      ? `${battleState.round}-${battleState.currentTurn}`
      : null;
    if (extraKey && prevExtraKeyRef.current !== extraKey) {
      const nexian =
        battleState.currentTurn === "player1"
          ? battleState.player1.activeNexian
          : battleState.player2.activeNexian;
      setSpeedNotice({
        id: battleState.round * 10 + 2,
        text: `${nexian.name} tem mais um movimento por causa de sua velocidade superior`,
      });
    }
    prevExtraKeyRef.current = extraKey;
  }, [battleState, battleOver]);

  // Fecha sozinho: timer só do aviso, nunca cancelado por
  // mudança de estado da batalha.
  useEffect(() => {
    if (!speedNotice) return;
    const t = setTimeout(() => setSpeedNotice(null), 3200);
    return () => clearTimeout(t);
  }, [speedNotice]);

  // Efeito explícito ao aplicar (Humberto 30/12): sem ícone
  // flutuante permanente sobre o nexian — quando um efeito novo
  // entra no corpo, ele estoura com cor/ícone de origem e nome;
  // depois mora só no ícone abaixo do life. Os procs que já têm
  // animação própria (passiva/elemental) não duplicam.
  const [appliedFx, setAppliedFx] = useState<
    { id: number; side: "player1" | "player2"; name: string }[]
  >([]);
  const prevEffectNamesRef = useRef<Record<
    "player1" | "player2",
    Set<string>
  > | null>(null);
  const appliedFxIdRef = useRef(0);
  useEffect(() => {
    if (!battleState) return;
    const namesOf = (side: "player1" | "player2") =>
      new Set(
        (side === "player1"
          ? battleState.player1
          : battleState.player2
        ).activeNexian.activeEffects
          .filter((e) => !e.slot)
          .map((e) => e.name),
      );
    const current = {
      player1: namesOf("player1"),
      player2: namesOf("player2"),
    };
    const prev = prevEffectNamesRef.current;
    prevEffectNamesRef.current = current;
    if (!prev) return;
    const knownProc =
      /^(Ímpeto|Dreno|Veneno|Instinto|Cura|Ilusão|Queimadura|Lentidão|Eletrocutado|Purificação|Luz Veloz|Vento nos Olhos|Pele de Terra|Seiva Viva)/;
    const fresh: typeof appliedFx = [];
    (["player1", "player2"] as const).forEach((side) => {
      current[side].forEach((name) => {
        if (!prev[side].has(name) && !knownProc.test(name))
          fresh.push({ id: ++appliedFxIdRef.current, side, name });
      });
    });
    if (fresh.length === 0) return;
    const ids = new Set(fresh.map((f) => f.id));
    setAppliedFx((cur) => [...cur.slice(-4), ...fresh]);
    setTimeout(
      () => setAppliedFx((cur) => cur.filter((f) => !ids.has(f.id))),
      1700,
    );
  }, [battleState]);

  // A declared winner closes every combat prompt immediately.
  useEffect(() => {
    if (!battleOver) return;
    setPressItem(null);
    setLeaveConfirmOpen(false);
  }, [battleOver, setPressItem]);

  useEffect(() => {
    if (story || winner !== "player1" || !player || rewardsApplied.current)
      return;
    rewardsApplied.current = true;
    if (player.devBuildTest) return;

    // Training difficulty scales the reward (24/12): lower
    // difficulty, less drop; higher, more.
    const xp = Math.round(
      calcBattleXP(battleState!.round) * difficulty.xpMultiplier,
    );
    // Fase 4 economy: coins every victory; named materials split by
    // difficulty (Fácil common, Elite legendary/fragment).
    const economyReward = rollVictoryEconomy(
      difficulty.id,
      [
        battleState!.player2.activeNexian.element,
        battleState!.player2.activeNexian.secondaryElement,
      ].filter((e): e is NexianElement => Boolean(e)),
      Math.random,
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
      difficulty.cardDropMultiplier,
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

  // Reação no slot (Humberto 30/12): peça equipada brilha no
  // slot dela; escudo reativo (não equipado) brilha na mão livre
  // ou na arma que será descartada -- nunca num escudo equipado,
  // cujo pool já absorve. Dois escudos equipados: sem reação.
  let shieldChoice: {
    slot: "leftHand" | "rightHand";
    occupantName?: string;
    shields: NexianCard[];
  } | null = null;
  const reactionSlotActions: Partial<
    Record<
      EquipmentSlot,
      {
        label: string;
        glyphSlot?: EquipmentSlot;
        analysis: ReactionAnalysis;
        react: () => void;
        /** Vários escudos na mão: clique abre a escolha. */
        shieldChoice?: boolean;
      }
    >
  > = {};
  if (pendingForPlayer && showReaction && !battleOver) {
    const slotBySubclass: Record<string, EquipmentSlot> = {
      helmet: "head",
      chestplate: "chest",
      gauntlets: "arms",
      greaves: "legs",
    };
    // Tutorial missão 2: só a peça da lição reage.
    const tutorialReactionSubclass =
      story?.stage.number === 2
        ? !storyFlags.chestReaction
          ? "chestplate"
          : pendingForPlayer.stage === "annulDodge"
            ? "helmet"
            : "gauntlets"
        : null;
    for (const reaction of pendingForPlayer.armorReactions) {
      if (
        tutorialReactionSubclass &&
        reaction.armorSubclass !== tutorialReactionSubclass
      )
        continue;
      const slot = slotBySubclass[reaction.armorSubclass];
      const equipped = battleState.equipment.player1.find(
        (e) => e.cardName === reaction.cardName,
      );
      const counterAtk = Math.max(
        p1.activeNexian.getEffectiveStat("physicalAtk"),
        p1.activeNexian.getEffectiveStat("elementalAtk"),
      );
      const counterTotal = Math.max(
        1,
        Math.round(
          reaction.counterDamage +
            (counterAtk * reaction.counterPercent) / 100,
        ),
      );
      reactionSlotActions[slot] = {
        label: armorReactionLabel(
          reaction,
          pendingForPlayer.estimatedDamage,
          {
            counterTotal,
            criticalDamage: pendingForPlayer.criticalIncoming
              ? pendingForPlayer.criticalEstimatedDamage
              : undefined,
          },
        ),
        analysis: armorReactionAnalysis(
          reaction,
          pendingForPlayer.estimatedDamage,
          {
            counterTotal,
            remainingTurns: equipped?.remainingTurns,
            criticalDamage: pendingForPlayer.criticalIncoming
              ? pendingForPlayer.criticalEstimatedDamage
              : undefined,
          },
        ),
        react: () =>
          resolveReaction({ type: "armor", cardName: reaction.cardName }),
      };
    }
    const handSlots: ("leftHand" | "rightHand")[] = ["leftHand", "rightHand"];
    const handOccupant = (slot: "leftHand" | "rightHand") =>
      battleState.equipment.player1.find(
        (e) => e.slot === slot || (e.twoHanded && handSlots.includes(slot)),
      );
    const shieldCandidateSlots = [
      ...handSlots.filter((slot) => !handOccupant(slot)),
      ...handSlots.filter((slot) => {
        const occupant = handOccupant(slot);
        return (
          occupant && isWeaponEffect(occupant) && !isShieldEffect(occupant)
        );
      }),
    ].filter((slot, index, all) => all.indexOf(slot) === index);
    // Escudo (01/01): um só na mão reage direto no slot, igual
    // às outras peças; vários abrem a caixinha de escolha com
    // miniatura e pool de cada um, clicando no card escolhido.
    const reactiveShields = tutorialReactionSubclass
      ? []
      : pendingForPlayer.reactiveCards;
    const shieldSlot = shieldCandidateSlots[0];
    if (reactiveShields.length > 0 && shieldSlot) {
      const firstShield = reactiveShields[0];
      reactionSlotActions[shieldSlot] = {
        label:
          reactiveShields.length === 1
            ? shieldReactionLabel(firstShield)
            : "Absorver — escolher escudo",
        glyphSlot: "leftHand",
        analysis:
          reactiveShields.length === 1
            ? shieldReactionAnalysis(
                firstShield,
                pendingForPlayer.estimatedDamage,
                handOccupant(shieldSlot)?.cardName,
                pendingForPlayer.criticalIncoming
                  ? pendingForPlayer.criticalEstimatedDamage
                  : undefined,
              )
            : {
                title: "Absorver — escolher escudo",
                cost: "A mana que sobrou, conforme o escudo escolhido",
                result: `Pools na mão: ${reactiveShields
                  .map((card) => `${card.name} ${card.resistancePool ?? 0}`)
                  .join(", ")}. O pool absorve o dano antes do HP`,
                consequence: handOccupant(shieldSlot)
                  ? `Descarta ${handOccupant(shieldSlot)?.cardName} para o escudo entrar`
                  : "Entra na mão livre",
              },
        shieldChoice: reactiveShields.length > 1,
        react: () =>
          resolveReaction({
            type: "reactive",
            card: firstShield,
            slot: shieldSlot,
          }),
      };
      shieldChoice = {
        slot: shieldSlot,
        occupantName: handOccupant(shieldSlot)?.cardName,
        shields: reactiveShields,
      };
    }
  }
  const reactionBySlot = Object.fromEntries(
    Object.entries(reactionSlotActions).map(([slot, action]) => [
      slot,
      {
        label: action.label,
        glyphSlot: action.glyphSlot,
        selected: Boolean(action.shieldChoice && shieldChoiceOpen),
        ariaLabel: action.shieldChoice
          ? `${action.label}: clique para escolher o escudo pelo pool`
          : `${action.label}: clique para reagir`,
      },
    ]),
  ) as Partial<
    Record<
      EquipmentSlot,
      {
        label: string;
        glyphSlot?: EquipmentSlot;
        selected?: boolean;
        ariaLabel?: string;
      }
    >
  >;
  // Detalhes (01/01): ícones de todas as peças que reagem em
  // cima, na ordem dos slots, e uma explicação por vez abaixo.
  // Reação aberta destacada; ao abrir mostra a primeira aberta
  // na ordem dos ícones. O escudo mora no ícone da mão
  // esquerda mesmo reagindo pela direita.
  const availableReactionDetails: Partial<
    Record<ReactionDetailSlot, ReactionAnalysis>
  > = {};
  for (const [slot, action] of Object.entries(reactionSlotActions)) {
    const detailSlot = (action.glyphSlot ?? slot) as ReactionDetailSlot;
    availableReactionDetails[detailSlot] = action.analysis;
  }
  const reactionDetails = reactionDetailItems(availableReactionDetails);
  const selectedReactionDetail =
    reactionDetails.find((detail) => detail.slot === reactionDetailSelected) ??
    reactionDetails.find((detail) => detail.available) ??
    reactionDetails[0];

  const animating = anim !== null;
  const handleSupportClick = (option: SupportOption) => {
    if (
      battleState.currentTurn !== "player1" ||
      isAITThinking ||
      battleOver ||
      animating ||
      !option.ready
    )
      return;
    setHandDrawerOpen(false);
    if (option.typeId === "ajuste" && option.relatedSkillIds.length > 1) {
      setSupportChoiceSlot(option.slot);
      return;
    }
    setSupportChoiceSlot(null);
    executeAction({
      type: "support",
      player: "player1",
      supportSlot: option.slot,
      targetSkillId: option.relatedSkillIds[0],
    });
  };

  const handleSkillClick = (skill: Skill) => {
    if (battleState.currentTurn !== "player1" || isAITThinking || battleOver)
      return;
    if (supportChoiceSlot !== null) {
      const option = battleState.supports.player1[supportChoiceSlot];
      const skillId = skill.id ?? skill.name;
      setSupportChoiceSlot(null);
      if (option?.relatedSkillIds.includes(skillId)) {
        executeAction({
          type: "support",
          player: "player1",
          supportSlot: supportChoiceSlot,
          targetSkillId: skillId,
        });
      }
      return;
    }
    // Clicar na habilidade fecha o selecionador de cards antes da
    // ação, para a cena ficar livre (Humberto, 27/12).
    setHandDrawerOpen(false);
    executeAction({ type: "skill", player: "player1", skill });
  };

  const handleCardClick = (card: NexianCard) => {
    if (battleState.currentTurn !== "player1" || isAITThinking || battleOver)
      return;
    // Drawer stays open only while another SHOWN card can still be
    // used after paying this one (Humberto, 27/12): mana left for
    // a mana card, HP left for a biological pact. With the slot
    // filter on, a playable card of another slot does not hold
    // the slide open showing only unusable cards. The effect
    // above is the backstop for mana spent outside this click.
    const manaAfter = p1.mana - card.manaCost;
    const hpCostOf = (c: NexianCard) =>
      c.hpCostPercent
        ? Math.ceil((p1.activeNexian.stats.hpMax * c.hpCostPercent) / 100)
        : 0;
    const hpAfter = p1.activeNexian.stats.hp - hpCostOf(card);
    let playedRemoved = false;
    const remaining = getAvailableCards("player1").filter((c) => {
      if (!playedRemoved && c.name === card.name) {
        playedRemoved = true;
        return false;
      }
      return true;
    });
    const shown =
      drawerSlotFilter === null
        ? remaining
        : remaining.filter((c) =>
            drawerSlotFilter === "rightHand" || drawerSlotFilter === "leftHand"
              ? c.slot === "rightHand" || c.slot === "leftHand"
              : c.slot === drawerSlotFilter,
          );
    const anotherPlayable = shown.some(
      (c) => c.manaCost <= manaAfter && hpAfter > hpCostOf(c),
    );
    executeAction({ type: "card", player: "player1", card });
    setPressItem(null);
    // Tutorial fase 1: materializou a arma, o seletor fecha
    // para o passo dos stats aparecer (31/12).
    const tutorialWeaponDone =
      tutorialStep?.id === "weapon" && card.cardType === "weapon";
    const tutorialArmorDone =
      (tutorialStep?.id === "chest" && card.armorSubclass === "chestplate") ||
      (tutorialStep?.id === "helmetGauntlets" &&
        ((card.armorSubclass === "helmet" && storyFlags.gauntletsMaterialized) ||
          (card.armorSubclass === "gauntlets" && storyFlags.helmetMaterialized)));
    if (!anotherPlayable || tutorialWeaponDone || tutorialArmorDone)
      setHandDrawerOpen(false);
  };

  const handleBiologicalClick = (cardName: string) => {
    if (battleState.currentTurn !== "player1" || isAITThinking || battleOver)
      return;
    // Habilidade biológica também fecha o selecionador (27/12).
    setHandDrawerOpen(false);
    executeAction({ type: "biological", player: "player1", cardName });
  };

  const isPlayerTurn =
    battleState.currentTurn === "player1" &&
    !isAITThinking &&
    !battleOver &&
    !pending &&
    !animating;

  // Tutorial em batalha (cap.1): Edran/Tharok em cena, um passo
  // por vez, respeitando mana e turno (revisão 30/12).
  const coachLine =
    story && !story.replay && !story.noTutorial && !battleOver
      ? storyCoach(story.stage, storyFlags, {
          round: battleState.round,
          mana: p1.mana,
          manaCap: battleState.manaCaps.player1,
          isPlayerTurn: battleState.currentTurn === "player1",
          pendingReaction: Boolean(pendingForPlayer),
          pendingStage: pendingForPlayer?.stage,
          statsBeforeSeen: tutorialStatsBeforeSeen,
          statsAfterSeen: tutorialStatsAfterSeen,
          detailOpen: plateDetails === "player1",
          drawerOpen: handDrawerOpen,
        })
      : null;

  // Tutorial fase 1 (31/12): véu escuro sobre a batalha inteira
  // recortando só a área do passo — mede o alvo real na tela e
  // os painéis do véu bloqueiam o resto. No turno do oponente
  // o véu e quem ensina saem de cena; com o seletor aberto o
  // seletor (portal) manda e o véu some.
  const tutorialStep =
    !story?.replay &&
    !story?.noTutorial &&
    (story?.stage.number === 1 || story?.stage.number === 2) &&
    coachLine?.id &&
    coachLine.id !== "opponent"
      ? coachLine
      : null;
  tutorialMeasureRef.current = tutorialStep
    ? {
        key: `${tutorialStep.id}:${tutorialStep.target}`,
        target: tutorialStep.target,
        drawerOpen: handDrawerOpen,
      }
    : null;
  const hpCostOf = (card: NexianCard) =>
    card.hpCostPercent
      ? Math.ceil((p1.activeNexian.stats.hpMax * card.hpCostPercent) / 100)
      : 0;
  const canAfford = (card: NexianCard) =>
    card.manaCost <= p1.mana && p1.activeNexian.stats.hp > hpCostOf(card);
  const reactiveNames = new Set(
    pendingForPlayer?.reactiveCards.map((c) => c.name) ?? [],
  );
  const allCards = [...getAvailableCards("player1")].sort(
    (a, b) =>
      Number(reactiveNames.has(b.name)) - Number(reactiveNames.has(a.name)) ||
      Number(canAfford(b)) - Number(canAfford(a)) ||
      a.manaCost - b.manaCost,
  );
  const slideCards =
    drawerSlotFilter === null
      ? allCards
      : allCards.filter((card) =>
          drawerSlotFilter === "rightHand" || drawerSlotFilter === "leftHand"
            ? card.slot === "rightHand" || card.slot === "leftHand"
            : card.slot === drawerSlotFilter,
        );
  const availableSkillIds = new Set(
    getAvailableSkills("player1").map((s) => s.id ?? s.name),
  );
  const skillCooldowns = getSkillCooldowns("player1");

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
    ? anim.kind === "support"
      ? (anim.supportTarget ?? anim.actor)
      : anim.heal || anim.kind === "card" || anim.kind === "evolution"
        ? anim.actor
        : anim.actor === "player1"
          ? "player2"
          : "player1"
    : null;
  const animSkill = anim?.kind === "skill" || anim?.kind === "reaction";
  const animPhysical = animSkill && anim?.animation === "physical";
  const animProjectile =
    (animSkill && anim?.animation === "projectile" && !anim?.heal) ||
    (anim?.kind === "support" &&
      (anim.supportTypeId === "disparo-elemental" ||
        anim.supportTypeId === "debuff-elemental"));
  const animDefensive = animSkill && anim?.animation === "defensive";
  const animConstruction = animSkill && anim?.animation === "construction";
  const animElemental = animProjectile;
  const animColor =
    anim?.element && anim.element !== "physical"
      ? ELEMENT_META[anim.element].color
      : "var(--color-red-200)";
  const feedMessages = (() => {
    if (!lastLog || feedLogId !== lastLog.id) return [];
    const interesting = lastLog.messages.filter((m) =>
      /dano|curou|defendeu|errou|desviou|ilusão|crítico|escudo|absorv|rach|resistência|materializ|evoluiu|evolução|declarou|passou a vez|caiu|entrou com|Muralha|Restauração|Ritmo|Impulso|Ajuste|Quebra|Debuff/i.test(
        m,
      ),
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
    extra,
  }: {
    label: string;
    value: number;
    max: number;
    fillClass: string;
    text?: string;
    extra?: ReactNode;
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
      {extra}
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
        data-tutorial-target={side === "player1" ? "plate" : undefined}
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
            extra={
              battleState.supports[side][0]?.muralhaShield ||
              battleState.supports[side][1]?.muralhaShield ? (
                <span
                  className={styles.muralhaChip}
                  title="Muralha: vida extra ao lado do HP, separada do escudo de card"
                >
                  <SupportIcon kind="muralha" size={13} />
                  {Math.max(
                    battleState.supports[side][0]?.muralhaShield ?? 0,
                    battleState.supports[side][1]?.muralhaShield ?? 0,
                  )}
                </span>
              ) : undefined
            }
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
   * — people/passive/elements/weakness, split attack/def/vel, the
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
        data-tutorial-target={side === "player1" ? "detail" : undefined}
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
          <span
            className={styles.plateDetailsOrb}
            style={{
              color: ELEMENT_META[nexian.element]?.color,
              borderColor: ELEMENT_META[nexian.element]?.color,
              boxShadow: `0 0 16px color-mix(in srgb, ${ELEMENT_META[nexian.element]?.color} 40%, transparent), inset 0 0 12px color-mix(in srgb, ${ELEMENT_META[nexian.element]?.color} 27%, transparent)`,
            }}
          >
            <PeopleIcon people={nexian.people} size={26} />
          </span>
          <span className={styles.plateDetailsTitle}>
            <strong>{nexian.name}</strong>
            <small>
              Lv. {nexian.level} · Estágio {nexian.stage}
            </small>
          </span>
          <button
            type="button"
            className={styles.plateDetailsClose}
            aria-label="Fechar detalhes"
            onClick={() => setPlateDetails(null)}
          >
            ✕
          </button>
        </div>
        {/* Identity as icon chips (Humberto, 27/12): people, element,
            weakness read by shape, not by sentence. Precision lives
            only in the stats below (Humberto 30/12). */}
        <div className={styles.plateChips}>
          <span className={styles.plateChip}>
            <PeopleIcon people={nexian.people} size={15} />
            {PEOPLE_LABELS[nexian.people]} · {PASSIVE_LABELS[nexian.people]}
          </span>
          <span
            className={styles.plateChip}
            style={{ color: ELEMENT_META[nexian.element]?.color }}
          >
            <ElementIcon element={nexian.element} size={15} />
            {ELEMENT_META[nexian.element]?.label}
            {nexian.secondaryElement
              ? ` + ${ELEMENT_META[nexian.secondaryElement]?.label}`
              : ""}
          </span>
          <span className={styles.plateChip}>
            <WarningIcon size={15} />
            fraqueza:{" "}
            {getWeaknesses(nexian.element)
              .map((w) => ELEMENT_META[w]?.label)
              .join(", ")}
          </span>
          {(active || evolved || synVal >= 100) && (
            <span className={`${styles.plateChip} ${styles.plateChipGold}`}>
              <SparkIcon size={15} />
              {active
                ? "evoluído"
                : evolved
                  ? "evolução usada"
                  : "sinergia cheia"}
            </span>
          )}
        </div>
        <p className={styles.platePassive}>
          <strong>Passiva {PASSIVE_LABELS[nexian.people]}:</strong>{" "}
          {peoplePassives[nexian.people].description}
        </p>
        {/* Stat squares like the dashboard (Humberto, 24/12): the
            amplification and the human bonus read as squares, not
            running text. */}
        <div className={styles.detailStats}>
          {(
            [
              { label: "HP", icon: "hpMax" as const, stat: "hpMax" as const },
              {
                label: "ATK F",
                icon: "physicalAtk" as const,
                stat: "physicalAtk" as const,
              },
              {
                label: "ATK E",
                icon: "elementalAtk" as const,
                stat: "elementalAtk" as const,
              },
              { label: "DEF", icon: "def" as const, stat: "def" as const },
              { label: "VEL", icon: "vel" as const, stat: "vel" as const },
              {
                label: "CRI",
                icon: "critical" as const,
                stat: "critical" as const,
              },
              {
                label: "RES",
                icon: "resistance" as const,
                stat: "resistance" as const,
              },
              {
                label: "PRE",
                icon: "accuracy" as const,
                stat: "accuracy" as const,
              },
            ] as const
          ).map(({ label, icon, stat }) => {
            const breakdown = nexian.statBreakdown(stat);
            const key = `${side}:${stat}`;
            const expanded = expandedStat === key;
            const buffed = breakdown.raw !== breakdown.base;
            return (
              <div key={label} className={styles.detailStatWrap}>
                <button
                  type="button"
                  className={`${styles.detailStat} ${expanded ? styles.detailStatOpen : ""}`}
                  aria-expanded={expanded}
                  aria-label={`${label}: base ${formatStatValue(breakdown.base)}${buffed ? `, buffado ${formatStatValue(breakdown.raw)}` : ""}. Toque para ver quem buffa`}
                  onClick={() => setExpandedStat(expanded ? null : key)}
                >
                  <span className={styles.detailStatIcon} aria-hidden="true">
                    <StatIcon stat={icon} size={19} />
                  </span>
                  <span className={styles.detailStatValue}>
                    {buffed
                      ? `${formatStatValue(breakdown.base)} → ${formatStatValue(breakdown.raw)}`
                      : formatStatValue(breakdown.base)}
                    {breakdown.effective !== breakdown.raw && (
                      <small> ef. {formatStatValue(breakdown.effective)}</small>
                    )}
                  </span>
                  <span className={styles.detailStatLabel}>{label}</span>
                </button>
              </div>
            );
          })}
          <div className={`${styles.detailStat} ${styles.detailStatHuman}`}>
            <span className={styles.detailStatIcon} aria-hidden="true">
              <StatIcon stat="elementalAtk" size={19} />
            </span>
            <span className={styles.detailStatValue}>
              +{amp.elementalPercent}%
            </span>
            <span className={styles.detailStatLabel}>AMP E</span>
          </div>
          <div className={`${styles.detailStat} ${styles.detailStatHuman}`}>
            <span className={styles.detailStatIcon} aria-hidden="true">
              <StatIcon stat="physicalAtk" size={19} />
            </span>
            <span className={styles.detailStatValue}>
              +{amp.physicalPercent}%
            </span>
            <span className={styles.detailStatLabel}>AMP F</span>
          </div>
          {expandedStat?.startsWith(`${side}:`) &&
            (() => {
              const stat = expandedStat.split(":")[1] as Parameters<
                typeof nexian.statBreakdown
              >[0];
              const breakdown = nexian.statBreakdown(stat);
              return (
                <div className={styles.detailStatSources}>
                  {breakdown.sources.length === 0 ? (
                    <span>Sem buff: só a base.</span>
                  ) : (
                    breakdown.sources.map((source) => (
                      <span
                        key={source.label}
                        className={styles.detailStatSource}
                      >
                        <strong>{source.label}</strong>
                        {source.fixed !== 0 && (
                          <em>
                            {source.fixed > 0 ? "+" : ""}
                            {formatStatValue(source.fixed)}
                          </em>
                        )}
                        {source.percent !== 0 && (
                          <em>
                            {source.percent > 0 ? "+" : ""}
                            {formatStatValue(source.percent)}%
                          </em>
                        )}
                      </span>
                    ))
                  )}
                </div>
              );
            })()}
        </div>
        <div className={styles.humanRow}>
          <span className={styles.humanName}>
            <span className={styles.humanOrb}>
              <HumanIcon size={18} />
              {(side === "player1"
                ? playerHumanArt(player.humanGender ?? "male")
                : humanArt(human.name)) && (
                <img
                  src={
                    side === "player1"
                      ? playerHumanArt(player.humanGender ?? "male")
                      : humanArt(human.name)!
                  }
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className={styles.humanOrbArt}
                  onError={(event) => {
                    event.currentTarget.style.display = "none";
                  }}
                />
              )}
            </span>
            <span>
              <strong>
                {displayNameWithNickname(
                  human.name,
                  battleState.builds?.[side]?.nickname
                )}
              </strong> · Lv. {human.level}
              <small>amplificação elemental +{amp.elementalPercent}% </small>
              <small> física +{amp.physicalPercent}%</small>
            </span>
          </span>
        </div>
        {/* Skills live hidden in the details (Fase 1.4 refinement):
            the old toggle sat over the opponent's mana rail, and
            peeking is not important enough to own field space. */}
        <div className={styles.plateSkills}>
          <div className={styles.plateSkillsTitle}>Habilidades</div>
          {nexian.skills.map((skill) => {
            const meta =
              ELEMENT_META[skill.element as NexianElement] ?? ELEMENT_META.fire;
            const attackKind =
              skill.grade === 0 ||
              skill.category === "coating" ||
              skill.category === "propulsion"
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
              <div
                key={skill.id ?? skill.name}
                className={styles.plateSkillItem}
              >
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
                              `section[aria-label="${CSS.escape(label)}"]`,
                            )
                          : null;
                        const eff = panel?.querySelector("[data-skill-effect]");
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
                      boxShadow: `0 0 12px color-mix(in srgb, ${meta.color} 33%, transparent), inset 0 0 10px color-mix(in srgb, ${meta.color} 25%, transparent)`,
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
                  {skill.grade > 0 && (
                    <GradeBadge grade={skill.grade} size="sm" />
                  )}
                  <span className={styles.skillPlaqueBody}>
                    <span className={styles.skillPlaqueName}>
                      {displaySkillName(skill.name)}
                    </span>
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
                  <p
                    className={styles.plateSkillEffect}
                    data-skill-effect={skill.name}
                    onClick={() => setExpandedSkill(null)}
                    title="Toque para fechar"
                  >
                    <strong>Efeito:</strong> {skill.effect.description}
                    {skill.grade > 0 &&
                      elementalEffectShortText(
                        skill.element,
                        skill.elementalChanceBonus ?? 0,
                        skill.rarity === "elite",
                      ) && (
                        <>
                          {" "}
                          {elementalEffectShortText(
                            skill.element,
                            skill.elementalChanceBonus ?? 0,
                            skill.rarity === "elite",
                          )}
                          .{" "}
                          <span onClick={(event) => event.stopPropagation()}>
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
                <stop offset="0%" stopColor="var(--mana-blue-pale)" />
                <stop offset="45%" stopColor="var(--mana-blue-mid)" />
                <stop offset="100%" stopColor="var(--mana-blue-deep)" />
              </linearGradient>
            </defs>
            <path
              d="M12 1.2 21.5 8.2 17.8 22.8 6.2 22.8 2.5 8.2Z"
              fill={`url(#mana-crystal-${idSuffix})`}
              stroke="var(--mana-blue-pale)"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <path
              d="M12 1.2 15.5 22.8M2.5 8.2h19M12 1.2 8.5 22.8"
              fill="none"
            />
          </svg>
        ))}
      </span>
    );
  };

  /** Barra horizontal de mana (30/12): a do jogador mora logo
   *  acima dos slots dele, cristais ~dobro; a do oponente só
   *  aparece junto dos slots dele, horizontal acima deles. */
  const ManaBar = ({
    side,
    className,
  }: {
    side: "player1" | "player2";
    className: string;
  }) => {
    const owner = side === "player1" ? p1 : p2;
    return (
      <div
        className={className}
        role="img"
        aria-label={
          side === "player1"
            ? `Sua mana ${owner.mana} de ${battleState.manaCaps[side]}`
            : `Mana do oponente ${owner.mana} de ${battleState.manaCaps[side]}`
        }
        title={`Mana ${owner.mana}/${battleState.manaCaps[side]}${battleState.manaCaps[side] < MAX_MANA_DISPLAY ? ` · próximo round ${battleState.manaCaps[side] + 1}` : ""}`}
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
            style={
              {
                "--effect-origin": effectOrigin(e.name, nexian.people).color,
              } as CSSProperties
            }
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
              <EffectGlyph name={e.name} people={nexian.people} size={21} />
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
   * Support circles in battle (Fase 10, Humberto 29/12): below the
   * active effects and above the mana, same circles as home --
   * round nexian image, support name beside it, level badge
   * upper-right, cooldown badge lower-right. Click activates;
   * Sem detalhe em batalha (Humberto 30/12): clique ativa.
   * Opponent circles are read-only.
   */
  const SupportRail = ({
    side,
    concealed = false,
  }: {
    side: "player1" | "player2";
    concealed?: boolean;
  }) => {
    const options = battleState.supports[side].filter(
      (option) => option.support,
    );
    if (options.length === 0) return null;
    return (
      <div
        data-support-concealed={concealed || undefined}
        className={`${styles.supportRail} ${
          side === "player1"
            ? styles.supportRailPlayer
            : styles.supportRailOpponent
        } ${concealed ? styles.supportRailConcealed : ""}`}
        aria-label={
          side === "player1" ? "Seus suportes" : "Suportes do oponente"
        }
      >
        {options.map((option) => {
          const support = option.support!;
          const template = Nexians.find(
            (entry) => entry.name === support.nexianName,
          );
          const key = `${side}-${option.slot}`;
          const choosing =
            side === "player1" && supportChoiceSlot === option.slot;
          return (
            <div key={key} className={styles.supportItem}>
              <button
                type="button"
                data-support-side={side}
                data-support-slot={option.slot}
                className={`${styles.supportButton} ${
                  option.ready && side === "player1"
                    ? styles.supportReady
                    : styles.supportWaiting
                } ${choosing ? styles.supportChoosing : ""}`}
                aria-disabled={side !== "player1" || !option.ready}
                aria-label={`${option.name}, ${support.nexianName}, nível ${option.level}, ${
                  option.cooldownLeft > 0
                    ? `recarga ${option.cooldownLeft} round(s)`
                    : option.usedThisTurn
                      ? "já usado neste turno"
                      : side === "player1"
                        ? "pronto. Clique para ativar"
                        : "pronto"
                }`}
                onClick={() => {
                  if (side === "player1") handleSupportClick(option);
                }}
              >
                <span className={styles.supportOrb}>
                  <NexianFigure
                    battlePose
                    name={support.nexianName}
                    stage={template?.stage ?? 1}
                    element={template?.element ?? support.skill.element}
                    flip={side === "player2"}
                    className={styles.supportThumb}
                  />
                  <span className={styles.supportLevelBadge} aria-hidden="true">
                    {option.level}
                  </span>
                  <span
                    className={`${styles.supportCooldownBadge} ${
                      option.cooldownLeft > 0
                        ? styles.supportCooldownActive
                        : ""
                    }`}
                    aria-hidden="true"
                  >
                    <HourglassIcon size={11} />
                    {option.cooldownLeft > 0
                      ? option.cooldownLeft
                      : option.cooldownRounds}
                  </span>
                  <span className={styles.supportTypeBadge} aria-hidden="true">
                    <SupportIcon
                      kind={option.typeId as SupportIconKind}
                      size={15}
                    />
                  </span>
                </span>
                <span className={styles.supportText}>
                  <span className={styles.supportName}>{option.name}</span>
                  <span className={styles.supportSub}>
                    {choosing ? "Escolha a habilidade" : support.nexianName}
                  </span>
                </span>
              </button>
            </div>
          );
        })}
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
        {battleState.builds?.player1 && (
          <div className={styles.buildBar} data-build-bar="">
            <span className={styles.buildNickname}>
              {battleState.builds.player1.nickname} · Grau{" "}
              {["", "I", "II", "III"][battleState.builds.player1.grade]}
            </span>
            {(battleState.buildActions?.player1 ?? []).map((option) => (
              <button
                key={option.id}
                type="button"
                className={styles.buildAction}
                disabled={!option.ready}
                onClick={() =>
                  executeAction({
                    type: "build",
                    player: "player1",
                    buildActionId: option.id,
                  })
                }
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
        {/* Two rows with room for five skills (Humberto, 27/12):
            three nexian techniques + two from biological cards.
            No pass-turn button — the skill ends the turn. */}
        <div
          className={styles.skillBarSkills}
          data-skill-slots={skills.length + biologicalSkills.length}
          style={{
            gridTemplateColumns: `repeat(${Math.max(
              3,
              Math.ceil((skills.length + biologicalSkills.length) / 2),
            )}, minmax(0, 1fr))`,
          }}
        >
          {skills.map((skill) => {
            const meta =
              ELEMENT_META[skill.element as NexianElement] ?? ELEMENT_META.fire;
            const isPhysical = skill.grade === 0;
            const onCooldown = !availableSkillIds.has(skill.id ?? skill.name);
            const ajusteTarget =
              supportChoiceSlot !== null &&
              battleState.supports.player1[
                supportChoiceSlot
              ]?.relatedSkillIds.includes(skill.id ?? skill.name);
            const attackKind =
              skill.grade === 0 ||
              skill.category === "coating" ||
              skill.category === "propulsion"
                ? "físico"
                : "elemental";
            const amp = battleState.amplification.player1;
            const ampPct =
              attackKind === "elemental"
                ? amp.elementalPercent
                : amp.physicalPercent;
            const matchup =
              !isPhysical && !skill.healPercent && !skill.field
                ? getElementMultiplier(
                    skill.element,
                    p2.activeNexian.element,
                    p2.activeNexian.getEffectiveStat("resistance"),
                  )
                : null;
            const detail = skill.healPercent
              ? `Cura ${skill.healPercent}% · amp +${amp.elementalPercent}%`
              : skill.field
                ? `Sem dano · buff de área por ${skill.field.durationRounds} rounds${skill.field.cleanse ? ` · limpa e cura leve ${skill.field.healPercent}%` : ""}`
                : `${skill.damage} dano ${attackKind} · amp +${ampPct}%`;
            return (
              <button
                key={skill.id ?? skill.name}
                className={`${styles.skillPlaque} ${
                  styles[`skillRarity-${skill.rarity}`] ?? ""
                } ${onCooldown && !ajusteTarget ? styles.skillCooldown : ""} ${
                  ajusteTarget ? styles.skillAjusteTarget : ""
                }`}
                onClick={() => handleSkillClick(skill)}
                disabled={!isPlayerTurn || (onCooldown && !ajusteTarget)}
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
                {!isPhysical && <GradeBadge grade={skill.grade} size="sm" />}
                <span className={styles.skillOrbWrap}>
                  <span
                    className={styles.skillOrb}
                    style={{
                      color: meta.color,
                      borderColor: meta.color,
                      boxShadow: `0 0 14px color-mix(in srgb, ${meta.color} 40%, transparent), inset 0 0 12px color-mix(in srgb, ${meta.color} 27%, transparent)`,
                    }}
                  >
                    {isPhysical ? (
                      <SwordsIcon size={30} />
                    ) : (
                      <ElementIcon
                        element={skill.element as NexianElement}
                        size={30}
                      />
                    )}
                  </span>
                  {matchup?.label && (
                    <span
                      className={`${styles.skillEfficacy} ${
                        matchup.multiplier > 1
                          ? styles.skillEfficacyUp
                          : styles.skillEfficacyDown
                      }`}
                      title={`${matchup.label} contra ${p2.activeNexian.name}`}
                      aria-label={`${matchup.label} contra ${p2.activeNexian.name}`}
                    >
                      {matchup.multiplier > 1 ? (
                        <ArrowUpIcon size={13} />
                      ) : (
                        <ArrowDownIcon size={13} />
                      )}
                    </span>
                  )}
                </span>
                <span className={styles.skillPlaqueBody}>
                  <span className={styles.skillPlaqueName}>
                    {isPhysical
                      ? "Golpe físico"
                      : `${skill.category === "physical" || skill.category === "support" ? "Golpe" : CATEGORY_LABELS[skill.category]} de ${ELEMENT_LABELS[skill.element as NexianElement] ?? skill.element}`}
                  </span>
                  <span className={styles.skillPlaqueDetail}>
                    {ajusteTarget
                      ? "-1 cooldown"
                      : skill.healPercent
                        ? `cura ${skill.healPercent}%`
                        : skill.field
                          ? "campo"
                          : attackKind}
                  </span>
                </span>
                <span
                  className={`${styles.skillCooldownOrb} ${
                    onCooldown ? styles.skillCooldownOrbActive : ""
                  }`}
                  title={
                    onCooldown
                      ? `Recarga: faltam ${skillCooldowns[skill.id ?? skill.name] ?? skill.turnCooldown} round(s)`
                      : `Recarga de ${skill.turnCooldown} round(s) após usar`
                  }
                  aria-label={`Recarga ${onCooldown ? (skillCooldowns[skill.id ?? skill.name] ?? skill.turnCooldown) : skill.turnCooldown} rounds`}
                >
                  <HourglassIcon size={13} />
                  <span>
                    {onCooldown
                      ? (skillCooldowns[skill.id ?? skill.name] ??
                        skill.turnCooldown)
                      : skill.turnCooldown}
                  </span>
                </span>
                <span className={styles.skillDamage} aria-hidden="true">
                  {skill.healPercent
                    ? `+${skill.healPercent}%`
                    : skill.field
                      ? "◈"
                      : skill.damage}
                </span>
              </button>
            );
          })}
          {biologicalSkills.map((option) => {
            const meta = option.element
              ? (ELEMENT_META[option.element] ?? ELEMENT_META.fire)
              : null;
            const ready = option.cooldownLeft === 0 && option.affordable;
            const bioMatchup = option.element
              ? getElementMultiplier(
                  option.element,
                  p2.activeNexian.element,
                  p2.activeNexian.getEffectiveStat("resistance"),
                )
              : null;
            const category =
              option.kind === "people"
                ? "raça"
                : option.kind === "element"
                  ? "elemento"
                  : "híbrida";
            return (
              <button
                key={`biological-${option.cardName}`}
                className={`${styles.skillPlaque} ${styles["skillRarity-biological"]} ${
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
                <span className={styles.skillOrbWrap}>
                  <span
                    className={styles.skillOrb}
                    style={
                      meta
                        ? {
                            color: meta.color,
                            borderColor: meta.color,
                            boxShadow: `0 0 14px color-mix(in srgb, ${meta.color} 40%, transparent), inset 0 0 12px color-mix(in srgb, ${meta.color} 27%, transparent)`,
                          }
                        : {
                            color: "var(--rarity-biological-edge)",
                            borderColor: "var(--rarity-biological-edge)",
                            boxShadow:
                              "0 0 14px color-mix(in srgb, var(--rarity-biological-edge) 40%, transparent), inset 0 0 12px color-mix(in srgb, var(--rarity-biological-edge) 27%, transparent)",
                          }
                    }
                  >
                    <BiologicalIdentityIcon
                      people={option.people}
                      element={option.element}
                      kind={option.kind}
                      size={27}
                    />
                  </span>
                  {bioMatchup?.label && (
                    <span
                      className={`${styles.skillEfficacy} ${
                        bioMatchup.multiplier > 1
                          ? styles.skillEfficacyUp
                          : styles.skillEfficacyDown
                      }`}
                      title={`${bioMatchup.label} contra ${p2.activeNexian.name}`}
                      aria-label={`${bioMatchup.label} contra ${p2.activeNexian.name}`}
                    >
                      {bioMatchup.multiplier > 1 ? (
                        <ArrowUpIcon size={13} />
                      ) : (
                        <ArrowDownIcon size={13} />
                      )}
                    </span>
                  )}
                </span>
                <span className={styles.skillPlaqueBody}>
                  <span className={styles.skillPlaqueName}>
                    {option.skillName}
                  </span>
                  <span className={styles.skillPlaqueDetail}>
                    {`${option.hpCost} HP · ${option.effectChance}%`}
                  </span>
                </span>
                <span
                  className={`${styles.skillCooldownOrb} ${
                    option.cooldownLeft > 0 ? styles.skillCooldownOrbActive : ""
                  }`}
                  title={
                    option.cooldownLeft > 0
                      ? `Recarga: faltam ${option.cooldownLeft} round(s)`
                      : `Recarga de ${option.cooldownRounds} round(s) após usar`
                  }
                  aria-label={`Recarga ${option.cooldownLeft > 0 ? option.cooldownLeft : option.cooldownRounds} rounds`}
                >
                  <HourglassIcon size={13} />
                  <span>
                    {option.cooldownLeft > 0
                      ? option.cooldownLeft
                      : option.cooldownRounds}
                  </span>
                </span>
                <span className={styles.skillDamage} aria-hidden="true">
                  {option.damage}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    );
  };

  // Tutorial pós-fase só na primeira conclusão (31/12): repetir
  // a fase não traz tutorial de novo nem box só com o tutorial —
  // opções normais, sem guia flutuando por falta de material.
  const storyTutorialAfter =
    story && storyRewardInfo?.firstCompletion && !story.noTutorial
      ? story.stage.tutorialAfter
      : undefined;
  const rarityRank = (rarity?: string) =>
    rarity === "legendary" || rarity === "legado"
      ? 4
      : rarity === "rare" || rarity === "raro" || rarity === "epic"
        ? 3
        : rarity === "corrupted"
          ? 2
          : 1;
  // Baú (31/12): 3+ itens diferentes; comum -> raro, melhor por
  // último; tutorial/ações só depois do RECOLHER.
  const chestItems: RewardChestItem[] =
    story && storyResult === "completed" && storyRewardInfo
      ? [
          ...(storyRewardInfo.xp > 0
            ? [{ name: `+${storyRewardInfo.xp} EXP`, rank: 0, icon: <SparkIcon size={15} /> }]
            : []),
          ...storyRewardInfo.drops.map((drop) => ({
            name: drop.name,
            quantity: drop.quantity,
            rank: rarityRank(drop.rarity),
            icon: <MaterialIcon size={15} />,
          })),
          ...(storyRewardInfo.relicGranted
            ? [{
                name:
                  story.stage.number === 2
                    ? "Relíquias grau I: Manopla, Martelo e Orbe"
                    : "Martelo de Guerra básico · grau I",
                rank: 3,
                icon: <SparkIcon size={15} />,
              }]
            : []),
          ...storyRewardInfo.cardsGranted.map((name) => ({
            name,
            rank: rarityRank(cardByName(name)?.rarity) + 1,
            icon: <DeckIcon size={15} />,
          })),
          ...(story.stage.unlockLabel && storyRewardInfo.firstCompletion
            ? [{ name: story.stage.unlockLabel, rank: 5, icon: <MapIcon size={15} /> }]
            : []),
          // Baú especial do capítulo (3★ em tudo): o melhor
          // por último, mesmo fechando numa repetição.
          ...(storyRewardInfo.starChest
            ? [
                {
                  name: `Baú do capítulo ${storyRewardInfo.starChest.chapter} · 3★ em tudo`,
                  rank: 6,
                  icon: <StarIcon size={15} filled />,
                },
                {
                  name: `+${storyRewardInfo.starChest.coins} moedas`,
                  rank: 6,
                  icon: <CoinIcon size={15} />,
                },
                ...storyRewardInfo.starChest.drops.map((drop) => ({
                  name: drop.name,
                  quantity: drop.quantity,
                  rank: 6,
                  icon: <MaterialIcon size={15} />,
                })),
              ]
            : []),
        ]
      : !story && winner === "player1" && rewards
        ? [
            { name: `+${rewards.xp} EXP`, rank: 0, icon: <SparkIcon size={15} /> },
            { name: `+${rewards.coins} moedas`, rank: 0, icon: <CoinIcon size={15} /> },
            ...rewards.drops.map((drop) => ({
              name: drop.name,
              quantity: drop.quantity,
              rank: 1,
              icon: <MaterialIcon size={15} />,
            })),
            ...(rewards.levelsGained > 0
              ? [{ name: `Nível ${rewards.newLevel}`, rank: 4, icon: <CrownIcon size={15} /> }]
              : []),
            ...(rewards.humanPointsGained > 0
              ? [{
                  name: `+${rewards.humanPointsGained} ponto${rewards.humanPointsGained > 1 ? "s" : ""} do humano`,
                  rank: 4,
                  icon: <HumanIcon size={15} />,
                }]
              : []),
          ]
        : [];
  // Baú só na primeira vez da missão (31/12) — ou no baú
  // especial de 3 estrelas do capítulo. Repetir paga drop
  // direto, condizente com a dificuldade da fase; vitória de
  // treino também mostra direto, sem baú.
  const showChest =
    Boolean(story) &&
    Boolean(
      storyRewardInfo?.firstCompletion || storyRewardInfo?.starChest
    ) &&
    chestItems.length >= REWARD_CHEST_MIN_ITEMS &&
    !chestCollected;
  const goHomeTab = (tab: "decks" | "forge" | "skills") => {
    try {
      window.localStorage.setItem(
        "nexus-last-tab",
        JSON.stringify({
          panel: "home",
          duo: tab === "skills" ? "nexian" : "alchemist",
          alchemist: tab === "decks" ? "decks" : "forge",
          nexian: "skills",
        })
      );
    } catch { /* sem storage, abre no início */ }
    window.location.assign("/");
  };

  const opponentSlotsVisible =
    !battleOver &&
    (showOpponentSlots ||
      battleState.currentTurn === "player2" ||
      battleState.pendingReaction?.decisionSide === "player2" ||
      anim?.actor === "player2");

  return (
    <div
      ref={arenaRef}
      data-tutorial-step={tutorialStep?.id ?? undefined}
      className={styles.arenaContainer}
      style={
        story
          ? ({
              "--arena-bg": `url(${story.stage.background})`,
            } as React.CSSProperties)
          : undefined
      }
    >
      {/* Estrelas ao vivo da história (Fase 11): acendem quando
          o objetivo completa; tocar mostra os objetivos. */}
      {story && liveStars && (
        <div className={styles.storyStarsHud}>
          <button
            type="button"
            className={styles.storyStarsButton}
            aria-expanded={storyObjectivesOpen}
            aria-label={`Objetivos da fase ${story.stage.number}`}
            onClick={() => setStoryObjectivesOpen((open) => !open)}
          >
            {liveStars.map((earned, i) => (
              <span
                key={i}
                className={earned ? styles.storyStarOn : styles.storyStarOff}
              >
                <StarIcon size={20} filled={earned} />
              </span>
            ))}
          </button>
          {storyObjectivesOpen && (
            <ul className={styles.storyObjectives}>
              {story.stage.starObjectives.map((objective, i) => (
                <li
                  key={objective}
                  className={
                    liveStars[i]
                      ? styles.storyObjectiveDone
                      : styles.storyObjectiveTodo
                  }
                >
                  <StarIcon size={14} filled={liveStars[i]} /> {objective}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {coachLine && !coachLine.id && (
        <div
          className={styles.storyCoach}
          role="status"
          data-story-coach={coachLine.speaker}
          data-coach-target={coachLine.target}
        >
          <p className={styles.storyCoachBubble}>
            <span className={styles.storyCoachStep}>{coachLine.step}</span>
            <strong>{coachLine.speaker}:</strong>{" "}
            {personalizeStoryText(coachLine.text, player.name)}
          </p>
          <StoryCharacterFigure
            name={coachLine.speaker}
            active
            className={styles.storyCoachFigure}
          />
        </div>
      )}
      {/* Tutorial fase 1 (31/12): véu escuro recortando só a
          área do passo; quem ensina grande no lado oposto,
          por cima do véu. Turno do oponente: tudo sai. */}
      {tutorialStep && tutorialCutout && !handDrawerOpen && (
        <div className={styles.tutorialVeil} aria-hidden="true">
          <span
            className={styles.tutorialVeilPanel}
            style={{ left: 0, top: 0, right: 0, height: tutorialCutout.top }}
          />
          <span
            className={styles.tutorialVeilPanel}
            style={{
              left: 0,
              top: tutorialCutout.top + tutorialCutout.height,
              right: 0,
              bottom: 0,
            }}
          />
          <span
            className={styles.tutorialVeilPanel}
            style={{
              left: 0,
              top: tutorialCutout.top,
              width: tutorialCutout.left,
              height: tutorialCutout.height,
            }}
          />
          <span
            className={styles.tutorialVeilPanel}
            style={{
              left: tutorialCutout.left + tutorialCutout.width,
              top: tutorialCutout.top,
              right: 0,
              height: tutorialCutout.height,
            }}
          />
          <span
            className={styles.tutorialCutoutRing}
            style={{
              left: tutorialCutout.left,
              top: tutorialCutout.top,
              width: tutorialCutout.width,
              height: tutorialCutout.height,
            }}
          />
        </div>
      )}
      {tutorialStep && (
        <div
          className={`${styles.tutorialCoach} ${
            tutorialStep.side === "right"
              ? styles.tutorialCoachRight
              : styles.tutorialCoachLeft
          } ${handDrawerOpen ? styles.tutorialCoachDrawer : ""}`}
          role="status"
          data-story-coach={tutorialStep.speaker}
          data-coach-target={tutorialStep.target}
          data-tutorial-coach={tutorialStep.id}
        >
          <div className={styles.tutorialBubble}>
            <span className={styles.storyCoachStep}>{tutorialStep.step}</span>
            <strong>{tutorialStep.speaker}:</strong>{" "}
            {personalizeStoryText(tutorialStep.text, player.name)}
            {tutorialStep.confirmLabel && (
              <button
                type="button"
                className={styles.tutorialConfirm}
                onClick={() => {
                  if (tutorialStep.id === "statsBefore")
                    setTutorialStatsBeforeSeen(true);
                  if (tutorialStep.id === "statsAfter")
                    setTutorialStatsAfterSeen(true);
                  setPlateDetails(null);
                }}
              >
                {tutorialStep.confirmLabel}
              </button>
            )}
          </div>
          {!handDrawerOpen && (
            <StoryCharacterFigure
              name={tutorialStep.speaker}
              active
              flip={tutorialStep.side === "right"}
              className={styles.tutorialFigure}
            />
          )}
        </div>
      )}
      {/* ── Battle end / rewards ─────────────────── */}
      <AnimatePresence>
        {battleOver && showEnd && (
          <motion.div
            className={styles.overlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            <div className={styles.battleEndStage}>
              {story &&
                storyResult === "completed" &&
                storyAfterIndex < story.stage.dialogueAfter.length && (
                  <div
                    className={styles.storyAfterScene}
                    style={{
                      backgroundImage: `linear-gradient(var(--story-after-veil), var(--story-after-veil)), url(${story.stage.background})`,
                    }}
                  >
                    <StorySpeech
                      line={
                        storyAfterIndex >= 0
                          ? story.stage.dialogueAfter[storyAfterIndex]
                          : null
                      }
                      cast={storyCastOf(story.stage.dialogueAfter)}
                      compact
                    />
                    <div className={styles.storyAfterCard}>
                      {storyAfterIndex < 0 && (
                        <p className={styles.storyAfterSummary}>
                          {personalizeStoryText(
                            story.stage.summaryAfter,
                            player.name
                          )}
                        </p>
                      )}
                      <button
                        type="button"
                        className={styles.storyAfterNext}
                        onClick={() =>
                          setStoryAfterIndex((index) => index + 1)
                        }
                      >
                        {storyAfterIndex < 0
                          ? "Ouvir a conversa"
                          : storyAfterIndex >=
                              story.stage.dialogueAfter.length - 1
                            ? "Ver recompensa"
                            : "Continuar"}
                      </button>
                    </div>
                  </div>
                )}
            <motion.div
              className={`${styles.battleEndCard} ${
                winner === "player1"
                  ? styles.battleEndVictory
                  : winner === "player2"
                    ? styles.battleEndDefeat
                    : styles.battleEndDraw
              }`}
              role="dialog"
              aria-modal="true"
              aria-label={
                winner === "player1"
                  ? "Vitória"
                  : winner === "player2"
                    ? "Derrota"
                    : "Empate"
              }
              style={
                story &&
                storyResult === "completed" &&
                storyAfterIndex < story.stage.dialogueAfter.length
                  ? { display: "none" }
                  : undefined
              }
              initial={{ scale: 0.4, y: 80 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 220, damping: 18 }}
            >
              {story ? (
                <>
                  <div
                    className={`${styles.resultIcon} ${
                      storyResult === "completed"
                        ? styles.resultIconVictory
                        : styles.resultIconDefeat
                    }`}
                  >
                    {storyResult === "completed" ? (
                      <StarIcon size={40} filled />
                    ) : (
                      <SkullIcon size={40} />
                    )}
                  </div>
                  <h2
                    className={
                      storyResult === "completed"
                        ? styles.victoryText
                        : styles.defeatText
                    }
                  >
                    {storyResult === "completed"
                      ? "FASE COMPLETA!"
                      : "DERROTA!"}
                  </h2>
                  <p className={styles.resultSub}>
                    Fase {story.stage.number} · {story.stage.title}
                  </p>
                  {storyResult === "completed" && liveStars && (
                    <div
                      className={styles.storyEndStars}
                      aria-label={`${liveStars.filter(Boolean).length} de 3 estrelas`}
                    >
                      {liveStars.map((earned, i) => (
                        <span
                          key={i}
                          className={
                            earned ? styles.storyStarOn : styles.storyStarOff
                          }
                        >
                          <StarIcon size={34} filled={earned} />
                        </span>
                      ))}
                    </div>
                  )}
                  {storyResult === "defeat" && (
                    <div className={styles.defeatTips} data-defeat-tips="">
                      <p className={styles.resultSub}>
                        Você perdeu. Verifique se está usando os melhores
                        cards, aprimore seus equipamentos ou treine suas
                        habilidades.
                      </p>
                      <div className={styles.defeatTipActions}>
                        <GameButton variant="ghost" onClick={() => goHomeTab("decks")}>
                          <DeckIcon size={15} /> Ver deck
                        </GameButton>
                        <GameButton variant="ghost" onClick={() => goHomeTab("forge")}>
                          <MaterialIcon size={15} /> Forja
                        </GameButton>
                        <GameButton variant="ghost" onClick={() => goHomeTab("skills")}>
                          <SparkIcon size={15} /> Habilidades
                        </GameButton>
                      </div>
                    </div>
                  )}
                  {showChest && story ? (
                    <RewardChest
                      items={chestItems}
                      onCollect={() => setChestCollected(true)}
                    />
                  ) : storyRewardInfo && (
                    <div className={styles.rewardSection}>
                      <h3 className={styles.rewardTitle}>RECOMPENSAS</h3>
                      <div className={styles.rewardItems}>
                        {storyRewardInfo.xp > 0 && (
                          <span className={styles.rewardChip}>
                            <SparkIcon size={15} /> +{storyRewardInfo.xp} EXP
                          </span>
                        )}
                        {storyRewardInfo.drops.map((drop) => (
                          <span key={drop.name} className={styles.rewardChip}>
                            <MaterialIcon size={15} /> {drop.name}
                            {drop.quantity > 1 ? ` ×${drop.quantity}` : ""}
                          </span>
                        ))}
                        {storyRewardInfo.relicGranted && (
                          <span className={styles.rewardChip}>
                            <SparkIcon size={15} />{" "}
                            {story.stage.number === 2
                              ? "Relíquias grau I: Manopla, Martelo e Orbe"
                              : "Martelo de Guerra básico · grau I"}
                          </span>
                        )}
                        {storyRewardInfo.cardsGranted.map((name) => (
                          <span key={name} className={styles.rewardChip}>
                            <DeckIcon size={15} /> {name}
                          </span>
                        ))}
                        {story.stage.unlockLabel &&
                          storyRewardInfo.firstCompletion && (
                            <span className={styles.rewardChip}>
                              <MapIcon size={15} /> {story.stage.unlockLabel}
                            </span>
                          )}
                        {storyRewardInfo.starChest && (
                          <span className={styles.rewardChip}>
                            <StarIcon size={15} filled /> Baú do capítulo{" "}
                            {storyRewardInfo.starChest.chapter} · +
                            {storyRewardInfo.starChest.coins} moedas
                            {storyRewardInfo.starChest.drops.map(
                              (drop) =>
                                ` · ${drop.name}${
                                  drop.quantity > 1
                                    ? ` ×${drop.quantity}`
                                    : ""
                                }`
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </>
              ) : winner === "player1" ? (
                <>
                  <div
                    className={`${styles.resultIcon} ${styles.resultIconVictory}`}
                  >
                    <CrownIcon size={40} />
                  </div>
                  <h2 className={styles.victoryText}>VITÓRIA!</h2>
                  <p className={styles.resultSub}>
                    {p1.name} dominou a batalha!
                  </p>
                  {showChest && !story ? (
                    <RewardChest
                      items={chestItems}
                      onCollect={() => setChestCollected(true)}
                    />
                  ) : rewards && (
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
                        <span className={styles.rewardChip} title="Moedas">
                          <CoinIcon size={15} /> +{rewards.coins}
                        </span>
                        {rewards.drops.map((drop) => (
                          <span key={drop.name} className={styles.rewardChip}>
                            <MaterialIcon size={15} /> {drop.name}
                            {drop.quantity > 1 ? ` ×${drop.quantity}` : ""}
                          </span>
                        ))}
                        {rewards.levelsGained > 0 && (
                          <span className={styles.rewardChip}>
                            <CrownIcon size={15} /> Nível {rewards.newLevel}
                          </span>
                        )}
                        {rewards.humanPointsGained > 0 && (
                          <span
                            className={styles.rewardChip}
                            title="Pontos de atributo do humano para distribuir"
                          >
                            <HumanIcon size={15} /> +{rewards.humanPointsGained}{" "}
                            ponto
                            {rewards.humanPointsGained > 1 ? "s" : ""}
                          </span>
                        )}
                      </div>
                    </motion.div>
                  )}
                  {cardDrop && !showChest && (
                    <div className={styles.cardRewardSection}>
                      <h3 className={styles.rewardTitle}>
                        <DeckIcon size={15} /> DROP RARO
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
                        <DeckIcon size={14} /> Coleção · deck máx. 14
                      </p>
                    </div>
                  )}
                </>
              ) : winner === "player2" ? (
                <>
                  <div
                    className={`${styles.resultIcon} ${styles.resultIconDefeat}`}
                  >
                    <SkullIcon size={40} />
                  </div>
                  <h2 className={styles.defeatText}>DERROTA!</h2>
                  <p className={styles.resultSub}>
                    {p2.name} venceu desta vez...
                  </p>
                </>
              ) : (
                <>
                  <div
                    className={`${styles.resultIcon} ${styles.resultIconDraw}`}
                  >
                    <SwordsIcon size={40} />
                  </div>
                  <h2 className={styles.victoryText}>EMPATE!</h2>
                  <p className={styles.resultSub}>Ambos caíram juntos!</p>
                </>
              )}
              {battleState.endReason && (
                <p className={styles.resultSub}>{battleState.endReason}</p>
              )}
              <div className={styles.resultStats}>
                <span title="Round final">
                  <HourglassIcon size={14} /> {battleState.round}
                </span>
              </div>
              {story && storyResult === "completed" && storyTutorialAfter && !showChest && (() => {
                const tutorial = storyTutorialAfter;
                const lines = tutorial.lines ?? [tutorial.text];
                const lineIndex = Math.min(storyTutorialLine, lines.length - 1);
                const lastLine = lineIndex >= lines.length - 1;
                const rewardCard =
                  tutorial.showRewardCard && lastLine
                    ? cardByName(
                        storyRewardInfo?.cardsGranted[0] ??
                          story.stage.rewardCards?.[0] ??
                          "",
                      )
                    : undefined;
                return (
                  <div
                    className={`${styles.storyTutorial} ${tutorial.lines ? styles.storyTutorialScene : ""}`}
                    data-story-tutorial=""
                  >
                    <StoryCharacterFigure
                      name={tutorial.speaker}
                      active
                      className={styles.storyTutorialFigure}
                    />
                    <div className={styles.storyTutorialBody}>
                      <p className={styles.storyTutorialText} data-story-tutorial-line="">
                        <strong>{tutorial.speaker}:</strong>{" "}
                        {personalizeStoryText(lines[lineIndex], player.name)}
                      </p>
                      {!lastLine && (
                        <GameButton
                          variant="primary"
                          onClick={() => setStoryTutorialLine(lineIndex + 1)}
                        >
                          Continuar
                        </GameButton>
                      )}
                    </div>
                    {rewardCard && (
                      <div className={styles.storyTutorialCard} data-story-tutorial-card="">
                        <Card card={rewardCard} variant="collection" />
                      </div>
                    )}
                  </div>
                );
              })()}
              {!showChest && (
              <div className={styles.battleEndActions}>
                {!storyTutorialAfter?.onlyTutorial && (
                <GameButton
                  variant="ghost"
                  onClick={() => setHistoryOpen(true)}
                >
                  <ScrollIcon size={16} /> Histórico
                </GameButton>
                )}
                {story ? (
                  <>
                    {storyResult === "completed" && storyTutorialAfter &&
                      (!storyTutorialAfter.lines ||
                        storyTutorialLine >=
                          storyTutorialAfter.lines.length - 1) && (
                      <GameButton variant="primary" onClick={() => {
                        const kind = storyTutorialAfter.kind;
                        try {
                          window.localStorage.setItem("nexus-last-tab", JSON.stringify({ panel: "home", duo: kind === "skills" ? "nexian" : "alchemist", alchemist: kind === "deck" ? "decks" : kind === "relic" ? "relics" : "forge", nexian: "skills" }));
                          // Guia continua na tela de destino até concluir
                          // (deck: até salvar) — Humberto não viu o tutorial.
                          window.localStorage.setItem("nexus-story-tutorial", JSON.stringify(storyTutorialAfter));
                        } catch { /* sem storage, abre no início */ }
                        window.location.assign("/");
                      }}>
                        {storyTutorialAfter.button}
                      </GameButton>
                    )}
                    {storyResult === "completed" && story.onNextStage && !storyTutorialAfter?.onlyTutorial && (
                      <GameButton
                        variant={storyTutorialAfter ? "ghost" : "primary"}
                        onClick={story.onNextStage}
                      >
                        <MapIcon size={16} /> Próxima fase
                      </GameButton>
                    )}
                    {/* Derrota sempre tem saída, mesmo só-tutorial. */}
                    {(!storyTutorialAfter?.onlyTutorial ||
                      storyResult === "defeat") && (<>
                    <GameButton
                      variant={
                        storyResult === "completed" && story.onNextStage
                          ? "ghost"
                          : "primary"
                      }
                      onClick={onRematch}
                    >
                      <RotateIcon size={16} />{" "}
                      {storyResult === "defeat"
                        ? "Tentar de novo"
                        : "Repetir fase"}
                    </GameButton>
                    <GameButton variant="ghost" onClick={onChooseOpponent}>
                      <MapIcon size={16} /> Mapa
                    </GameButton>
                    </>)}
                  </>
                ) : (
                  <>
                    <GameButton variant="primary" onClick={onRematch}>
                      <RotateIcon size={16} /> Revanche
                    </GameButton>
                    <GameButton variant="ghost" onClick={onChooseOpponent}>
                      <TargetIcon size={16} /> Outro oponente
                    </GameButton>
                  </>
                )}
              </div>
              )}
            </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {manualOpen && <BattleManual onClose={() => setManualOpen(false)} />}

      {/* ── Effect detail: visualizador no design novo (30/12),
          mesmo CardZoom do inventário; efeito sem card usa a
          mesma caixa de popup com ícone de origem grande. ── */}
      {selectedEffect &&
        (() => {
          const card = selectedEffect.cardName
            ? cardByName(selectedEffect.cardName)
            : undefined;
          const origin = effectOrigin(selectedEffect.name);
          const battleInfo = (
            <div className={styles.effectDetailInfo}>
              {(selectedEffect.description ||
                selectedEffect.name.includes(": recarga")) && (
                <p className={styles.effectDetailDesc}>
                  {selectedEffect.description ||
                    `Recarga da passiva ${selectedEffect.name.split(":")[0]} — ela só dispara de novo quando este contador acabar.`}
                </p>
              )}
              <div className={styles.effectDetailChips}>
                <span className={styles.effectDetailChip}>
                  <HourglassIcon size={15} />
                  {selectedEffect.remainingTurns === "all"
                    ? "Permanente"
                    : `${selectedEffect.remainingTurns} turno(s) restante(s)`}
                </span>
                {selectedEffect.resistance !== undefined && (
                  <span className={styles.effectDetailChip}>
                    <StatIcon stat="resistance" size={15} />
                    Defesa {Math.round(selectedEffect.resistance)}/
                    {Math.round(
                      selectedEffect.resistanceMax ?? selectedEffect.resistance,
                    )}
                    {(selectedEffect.defenseWear ?? 0) > 0
                      ? ` · desgaste −${selectedEffect.defenseWear}t`
                      : ""}
                  </span>
                )}
                {selectedEffect.statsChanges.map((change, i) => (
                  <span
                    key={i}
                    className={`${styles.effectDetailChip} ${
                      change.value > 0
                        ? styles.effectDetailPos
                        : styles.effectDetailNeg
                    }`}
                  >
                    {{
                      physicalAtk: "ATK físico",
                      elementalAtk: "ATK elemental",
                      def: "Defesa",
                      vel: "Velocidade",
                      critical: "Crítico",
                      resistance: "Resistência",
                      accuracy: "Precisão",
                      hp: "HP",
                      hpMax: "HP máximo",
                    }[change.stat] ?? change.stat}{" "}
                    {change.value > 0 ? "+" : ""}
                    {change.value}
                    {change.type === "percentage" ? "%" : ""}
                  </span>
                ))}
                {selectedEffect.statsChanges.length === 0 && (
                  <span className={styles.effectDetailChip}>
                    Efeito de status ativo
                  </span>
                )}
              </div>
            </div>
          );
          return card ? (
            <CardZoom
              card={card}
              heading={card.name}
              meta={`${cardTypeLabel(card)} · ${RARITY_LABELS[card.rarity]} · ${SLOT_LABELS[card.slot]}${card.twoHanded ? " · duas mãos" : ""}`}
              effects={forgeEffectLines(card)}
              onClose={() => setSelectedEffect(null)}
            >
              {battleInfo}
            </CardZoom>
          ) : (
            <div
              className={styles.overlay}
              role="dialog"
              aria-modal="true"
              aria-label={selectedEffect.name}
              onClick={() => setSelectedEffect(null)}
            >
              <div
                className={styles.effectDetailCard}
                style={{ "--effect-origin": origin.color } as CSSProperties}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className={styles.boxClose}
                  onClick={() => setSelectedEffect(null)}
                  aria-label="Fechar efeito"
                >
                  ✕
                </button>
                <span className={styles.effectDetailOrb}>
                  <EffectGlyph name={selectedEffect.name} size={42} />
                </span>
                <h3 className={styles.effectDetailName}>
                  {selectedEffect.name}
                </h3>
                <p className={styles.effectDetailOrigin}>{origin.label}</p>
                {battleInfo}
              </div>
            </div>
          );
        })()}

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
              <button
                type="button"
                className={styles.boxClose}
                aria-label="Fechar"
                onClick={() => setLeaveConfirmOpen(false)}
              >
                ✕
              </button>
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
              {/* Sair minimalista no padrão atual (30/12): quem
                  compete é Continuar (principal vivo); sair é
                  ghost pequeno, sem roubar a ação principal. */}
              <div className={styles.battleEndActions}>
                <GameButton
                  variant="primary"
                  onClick={() => setLeaveConfirmOpen(false)}
                >
                  Continuar batalha
                </GameButton>
                <GameButton
                  variant="ghost"
                  small
                  className={styles.leaveConfirmButton}
                  onClick={() => (onLeaveBattle ?? onChooseOpponent)?.()}
                >
                  <ExitIcon size={15} /> Sair da partida
                </GameButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Field ────────────────────────────────── */}
      <div
        className={`${styles.field} ${fieldShake ? styles.fieldShake : ""} ${
          hitStop ? styles.hitStop : ""
        }`}
      >
        {hitStop && (
          <div className={styles.impactScreenFlash} aria-hidden="true" />
        )}
        {/* ── Epic evolution moment (Humberto, 23/12): the field
            darkens around the evolving nexian, aura spirals up, the
            old form burns into light, tension, then the new stage
            bursts out larger with a shockwave and falling embers.
            ~2.4s, input waits only for the animation. ── */}
        {nexEvoDisplay && (
          <EvolutionFx
            battlePose
            key={nexEvoDisplay.key}
            name={nexEvoDisplay.nexianName}
            element={
              (nexEvoDisplay.side === "player1"
                ? p1.activeNexian
                : p2.activeNexian
              ).element
            }
            flip={shouldFlipArt(nexEvoDisplay.nexianName, nexEvoDisplay.side)}
            caption={nexEvoDisplay.caption}
            durationMs={3400}
            fx={{
              fromStage: nexEvoDisplay.oldStage,
              toStage: nexEvoDisplay.newStage,
              origin: nexEvoDisplay.origin,
              key: nexEvoDisplay.key,
            }}
            onDone={() => undefined}
          />
        )}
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
                window.localStorage.setItem("nexus-rotate-hint-dismissed", "1");
                setRotateHintDismissed(true);
              }}
            >
              Continuar assim
            </button>
          </div>
        )}
        <div className={styles.fieldShade} aria-hidden="true" />

        <CornerPlate side="player1" />
        {/* Hamburger floats beside the player's nexian plate, the
            details door (Humberto, 27/12): no float animation, it
            just leaves the bottom strip so the skills own that
            width, and sits next to the plate instead of over the
            stats corner. */}
        <div className={styles.battleMenuFloat}>
          <button
            type="button"
            className={styles.soundButton}
            onClick={() => setManualOpen(true)}
            aria-label="Abrir manual de batalha"
            title="Manual de batalha"
            data-battle-manual-icon=""
          >
            <ManualIcon size={18} />
          </button>
          <button
            type="button"
            className={styles.soundButton}
            onClick={() => setBattleMenuOpen((open) => !open)}
            aria-label="Menu da batalha"
            aria-expanded={battleMenuOpen}
            aria-haspopup="menu"
            title="Menu: sons e sair"
          >
            <MenuIcon size={18} />
          </button>
          {battleMenuOpen && (
            <div
              className={styles.battleMenu}
              role="menu"
              aria-label="Sons e sair"
            >
              <button
                type="button"
                role="menuitem"
                className={styles.battleMenuItem}
                onClick={() => {
                  const next = !soundMuted;
                  setSoundMuted(next);
                  setSoundMutedState(next);
                  if (!next) playBattleSound("click");
                }}
                aria-label={soundMuted ? "Ligar o som" : "Desligar o som"}
                aria-pressed={soundMuted}
              >
                {soundMuted ? (
                  <SoundMutedIcon size={16} />
                ) : (
                  <SoundIcon size={16} />
                )}
                <span>Som</span>
                <span className={styles.battleMenuState}>
                  {soundMuted ? "desligado" : "ligado"}
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                className={styles.battleMenuItem}
                onClick={() => {
                  const next = !musicMuted;
                  unlockAudio();
                  setMusicMuted(next);
                  setMusicMutedState(next);
                }}
                aria-label={musicMuted ? "Ligar a música" : "Desligar a música"}
                aria-pressed={musicMuted}
              >
                {musicMuted ? (
                  <MusicMutedIcon size={16} />
                ) : (
                  <MusicIcon size={16} />
                )}
                <span>Música</span>
                <span className={styles.battleMenuState}>
                  {musicMuted ? "desligada" : "ligada"}
                </span>
              </button>
              {!battleOver && (
                <button
                  type="button"
                  role="menuitem"
                  className={`${styles.battleMenuItem} ${styles.battleMenuLeave}`}
                  onClick={() => {
                    setBattleMenuOpen(false);
                    setLeaveConfirmOpen(true);
                  }}
                  aria-label="Sair da partida"
                >
                  <ExitIcon size={16} />
                  <span>Sair</span>
                </button>
              )}
            </div>
          )}
        </div>
        <CornerPlate side="player2" />
        {/* Histórico à esquerda da placa do inimigo (01/01),
            espelhando manual + menu ao lado da placa do jogador. */}
        <div className={styles.battleHistoryFloat}>
          <button
            type="button"
            className={styles.soundButton}
            onClick={() => setHistoryOpen(true)}
            aria-label="Abrir histórico de batalha"
            title="Histórico de batalha"
            data-battle-history-icon=""
          >
            <ScrollIcon size={18} />
          </button>
        </div>
        {plateDetails && <PlateDetails side={plateDetails} />}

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
                entry.side === "player1" ? p1.activeNexian : p2.activeNexian;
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
                    <img
                      src={nexianArt(nexian.name, nexian.stage)}
                      onError={(e) => handleNexianArtError(e, nexian.name)}
                      alt=""
                      className={styles.turnQueuePortrait}
                    />
                    {nexian.name}
                    <span className={styles.turnQueueVel}>
                      vel {formatStatValue(nexian.getEffectiveStat("vel"))}
                    </span>
                    {entry.extra ? " ×2" : ""}
                  </span>
                </span>
              );
            })}
          </div>
        </div>

        {/* Aviso de velocidade acima dos cards/skills (30/12),
            sem valor e fechando sozinho. */}
        {speedNotice && !battleOver && (
          <div
            key={speedNotice.id}
            className={styles.speedNotice}
            role="status"
          >
            <HourglassIcon size={16} /> {speedNotice.text}
          </div>
        )}

        {/* Duelists face to face: art flipped only when its native
            facing points away from the rival (Storm/Jeneryn/Sylphira
            are born looking left). */}
        {(["player1", "player2"] as const).map((side) => {
          const nexian = side === "player1" ? p1.activeNexian : p2.activeNexian;
          const isHit = side === "player1" ? isHit1 : isHit2;
          return (
            <div
              key={side}
              data-side={side}
              style={{ "--pose-scale": nexianPoseScaleVar(nexian.name) } as CSSProperties}
              data-synergy-glow={battleState.synergyGlow[side]}
              className={`${styles.nexianFigure} ${
                battleState.synergyGlow[side] === 2
                  ? styles.synergyGlowStrong
                  : battleState.synergyGlow[side] === 1
                    ? styles.synergyGlowLight
                    : ""
              } ${
                side === "player1" ? styles.figurePlayer : styles.figureOpponent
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
              } ${anim?.heal && anim.actor === side ? styles.healGlow : ""} ${
                (anim?.kind === "evolution" && anim.actor === side) ||
                anim?.evolvedSide === side
                  ? styles.evoGlow
                  : ""
              } ${evoShowcaseSide === side ? styles.evoShowcase : ""} ${
                hasCutoutArt(nexian.name) && nexian.stage <= 1
                  ? styles.stageYoung
                  : ""
              } ${nexian.stats.hp <= 0 ? styles.figureFallen : ""} ${
                battleState.currentTurn === side && !battleOver
                  ? styles.figureActive
                  : ""
              } ${nexEvoDisplay?.side === side ? styles.figureEvolvingHidden : ""}`}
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
              {/* Sem marcador flutuante de turno sobre o nexian
                  (30/12): a vez lê na placa acesa e na ordem. */}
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
                !anim.declared && (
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
                    label={e.name}
                    people={nexian.people}
                    ghostArt={
                      e.kind === "ilusao"
                        ? nexianArt(nexian.name, nexian.stage)
                        : undefined
                    }
                    ghostFlip={shouldFlipArt(nexian.name, side)}
                    ghostSide={side}
                  />
                ))}
              {anim &&
                anim.actor === side &&
                animPhysical &&
                !anim.declared && (
                  <div
                    key={`slash-${anim.id}`}
                    className={`${styles.slashTrail} ${side === "player1" ? styles.slashTrailRight : styles.slashTrailLeft}`}
                    aria-hidden="true"
                  >
                    <span />
                    <span />
                    <span />
                  </div>
                )}
              {anim && anim.actor === side && animDefensive && (
                <div
                  key={`guard-${anim.id}`}
                  className={styles.guardDome}
                  style={{ "--fx": animColor } as CSSProperties}
                  aria-hidden="true"
                >
                  <span />
                  <span />
                  <span />
                </div>
              )}
              {anim && anim.actor === side && animConstruction && (
                <div
                  key={`construct-${anim.id}`}
                  className={`${styles.constructedWeapon} ${side === "player1" ? styles.constructedWeaponRight : styles.constructedWeaponLeft}`}
                  style={{ "--fx": animColor } as CSSProperties}
                  aria-hidden="true"
                >
                  <SwordsIcon size={54} />
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
              )}
              {anim &&
                animTargetSide === side &&
                (anim.defenseAbsorbed ?? 0) > 0 &&
                !anim.declared && (
                  <div
                    key={`shield-${anim.id}`}
                    className={`${styles.shieldWall} ${(anim.defenseWear ?? 0) > 0 ? styles.shieldWallCracked : ""}`}
                    aria-hidden="true"
                  >
                    <span />
                    <span />
                    <span />
                  </div>
                )}
              {anim &&
                animTargetSide === side &&
                (anim.criticalMultiplier ?? 1) > 1 &&
                !anim.declared &&
                !anim.missed && (
                  <div
                    key={`crit-${anim.id}`}
                    className={styles.criticalFlash}
                    aria-hidden="true"
                  />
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
              {(nexian.activeEffects.some((e) => e.supportShield) ||
                battleState.equipment[side].some(
                  (e) => (e.resistance ?? 0) > 0 && (e.resistanceMax ?? 0) > 0,
                )) && (
                <div className={styles.muralhaDome} aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
              )}
              {/* Sem ícone orbitando sobre a cabeça (30/12): o
                  efeito mora no ícone abaixo do life e aparece
                  explícito ao aplicar e a cada tick. */}
              {appliedFx
                .filter((f) => f.side === side)
                .map((f) => (
                  <EffectFx
                    key={`fx-applied-${f.id}`}
                    kind="tick"
                    label={f.name}
                    people={nexian.people}
                  />
                ))}
              {nexian.stats.hp <= 0 && (
                <div className={styles.koDust} aria-hidden="true">
                  <span />
                  <span />
                  <span />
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
                        initial={{ opacity: 0, y: 14, scale: 0.55 }}
                        animate={{
                          opacity: [0, 1, 1],
                          y: -38,
                          scale:
                            f.kind === "critical"
                              ? [0.55, 1.45, 1.12]
                              : f.kind === "damage" || f.kind === "heal"
                                ? [0.55, 1.3, 1]
                                : 1,
                        }}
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

        {anim?.kind === "support" && anim.supportNexianName && (
          <div
            key={`support-${anim.id}`}
            data-support-entrance={anim.supportTypeId}
            className={`${styles.supportEntrance} ${
              anim.actor === "player1"
                ? styles.supportEntrancePlayer
                : styles.supportEntranceOpponent
            }`}
            style={{ "--fx": animColor } as CSSProperties}
            aria-hidden="true"
          >
            <NexianFigure
              battlePose
              name={anim.supportNexianName}
              stage={
                Nexians.find((entry) => entry.name === anim.supportNexianName)
                  ?.stage ?? 1
              }
              element={
                Nexians.find((entry) => entry.name === anim.supportNexianName)
                  ?.element ?? "fire"
              }
              flip={shouldFlipArt(anim.supportNexianName, anim.actor)}
              className={styles.supportEntranceImg}
            />
            <span className={styles.supportEntranceName}>
              <SupportIcon
                kind={anim.supportTypeId as SupportIconKind}
                size={18}
              />
              {anim.supportName}
            </span>
            <span className={styles.supportEntranceFx}>
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </span>
          </div>
        )}

        <ActiveEffects side="player1" />
        <ActiveEffects side="player2" />
        <SupportRail side="player1" />
        {/* Mobile (30/12): slots do oponente abertos escondem os
            suportes dele, que ficavam no meio dos slots; fechar
            pelo olho (ou sair do turno dele) traz os suportes. */}
        <SupportRail side="player2" concealed={opponentSlotsVisible} />
        <AnimatePresence>
          {opponentSlotsVisible && (
            <motion.div
              key="opponent-slots"
              className={styles.opponentSlotsMotion}
              initial={{ x: 140, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 140, opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 26 }}
            >
              {/* Mana do oponente escondida junto dos slots:
                    horizontal, acima deles, só quando aparecem. */}
              <ManaBar side="player2" className={styles.opponentManaBar} />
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
            </motion.div>
          )}
        </AnimatePresence>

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
            <span className={styles.projectileTrail} aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
            </span>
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

      {/* ── Bottom strip (Humberto, 27/12): deck button bottom-left
          raises the cards big; beside it the player's slots, larger,
          where the fixed hand used to rest; skills on the right. ── */}
      <section
        className={styles.handStrip}
        aria-label="Deck, equipamentos e habilidades"
      >
        <div className={styles.handZone} data-tutorial-target="slots">
          {/* Mana centralizada no espaço acima de deck + slots,
              mesmo tamanho de cristal (Humberto, 30/12). */}
          <ManaBar side="player1" className={styles.playerManaBar} />
          <div className={styles.handZoneRow}>
            <button
              type="button"
              className={`${styles.cardsDrawerButton} ${
                handDrawerOpen ? styles.cardsDrawerButtonOpen : ""
              } ${coachLine?.target === "deck" ? styles.tutorialTarget : ""}`}
              aria-label={
                handDrawerOpen && drawerSlotFilter === null
                  ? `Fechar deck (${allCards.length} cartas na mão)`
                  : `Abrir deck (${allCards.length} cartas na mão)`
              }
              aria-expanded={handDrawerOpen}
              data-tutorial-target="deck"
              onClick={() =>
                handDrawerOpen && drawerSlotFilter === null
                  ? setHandDrawerOpen(false)
                  : openCardSlide(null)
              }
            >
              <DeckIcon size={22} />
              <span>Deck</span>
              <span className={styles.cardsDrawerCount}>{allCards.length}</span>
            </button>
            <EquipmentSlots
              side="player1"
              variant="strip"
              label={`Equipamentos · ${p1.activeNexian.name}`}
              equipment={battleState.equipment.player1}
              recentGearName={
                recentGear?.side === "player1" ? recentGear.name : undefined
              }
              onSelect={setSelectedEffect}
              reactionBySlot={reactionBySlot}
              onReactSlot={(slot) => {
                const action = reactionSlotActions[slot];
                if (!action) return;
                if (action.shieldChoice) {
                  setReactionDetailsOpen(false);
                  setShieldChoiceOpen((current) => !current);
                } else {
                  setShieldChoiceOpen(false);
                  setReactionDetailsOpen(false);
                  action.react();
                }
              }}
              onEmptySlot={openCardSlide}
              onHoverCard={openHoverCard}
              onHoverEnd={() => setHoverCard(null)}
            />
          </div>
        </div>

        <div
          className={`${styles.skillZone} ${coachLine?.target === "skill" ? styles.tutorialTarget : ""}`}
          data-tutorial-target="skill"
        >
          {/* Olho dos slots do oponente (30/12): acima das skills,
              canto direito com margem pequena — apertável, fora
              do campo. */}
          {!battleOver && (
            <button
              type="button"
              className={`${styles.opponentSlotsToggle} ${
                showOpponentSlots ? styles.opponentSlotsToggleOn : ""
              }`}
              aria-pressed={showOpponentSlots}
              aria-label={
                showOpponentSlots
                  ? "Esconder equipamentos do oponente"
                  : "Mostrar equipamentos do oponente"
              }
              title={
                showOpponentSlots
                  ? "Esconder equipamentos do oponente"
                  : "Mostrar equipamentos do oponente"
              }
              onClick={() => setShowOpponentSlots((open) => !open)}
            >
              <EyeIcon size={19} off={!showOpponentSlots} />
            </button>
          )}
          <PlayerSkillBar />
        </div>
      </section>

      {/* ── Card showcase (Humberto, 27/12): o mesmo mostrador
          reutilizável da build, aqui sem filtros — os slots já
          filtram. Descansa acima da faixa, slots clicáveis. ── */}
      {handDrawerOpen && (
        <CardShowcase
          title={
            drawerSlotFilter ? SLOT_LABELS[drawerSlotFilter] : "Suas cartas"
          }
          subtitle="clique p/ materializar · segure p/ detalhes"
          ariaLabel={
            drawerSlotFilter
              ? `Cartas para ${SLOT_LABELS[drawerSlotFilter]}`
              : "Suas cartas"
          }
          closeLabel="Fechar cartas"
          onClose={() => setHandDrawerOpen(false)}
          backdrop={false}
          closeOnOutsidePointer
          placement="aboveStrip"
          dataAttrs={{ "data-slot-filter": drawerSlotFilter ?? "all" }}
          headerExtra={
            <div
              className={styles.cardDrawerMana}
              role="img"
              aria-label={`Sua mana ${p1.mana} de ${battleState.manaCaps.player1}`}
              title={`Mana ${p1.mana}/${battleState.manaCaps.player1}`}
            >
              <ManaCrystalRow side="player1" idSuffix="drawer" />
            </div>
          }
          empty={
            slideCards.length === 0 ? (
              <EmptyCardSlot
                label={
                  drawerSlotFilter
                    ? `Sem carta p/ ${SLOT_LABELS[drawerSlotFilter]}`
                    : "Sem cartas aqui"
                }
              />
            ) : undefined
          }
        >
          {slideCards.map((card, cardIndex) => {
            const noMana = card.manaCost > p1.mana;
            const noHp = p1.activeNexian.stats.hp <= hpCostOf(card);
            const tutorialWeaponOnly =
              tutorialStep?.id === "weapon" && card.cardType !== "weapon";
            const tutorialArmorOnly =
              Boolean(tutorialStep?.allowedArmorSubclasses) &&
              !tutorialStep!.allowedArmorSubclasses!.includes(
                card.armorSubclass ?? "",
              );
            const cardDisabled =
              !isPlayerTurn || noMana || noHp || tutorialWeaponOnly || tutorialArmorOnly;
            const playable = isPlayerTurn && !noMana && !noHp && !tutorialWeaponOnly && !tutorialArmorOnly;
            const reason = tutorialWeaponOnly
              ? "Neste passo, uma arma"
              : tutorialArmorOnly
              ? "Neste passo, só a peça da lição"
              : noHp
              ? `HP insuficiente p/ o pacto (${hpCostOf(card)})`
              : noMana
                ? `Falta mana (${card.manaCost})`
                : !isPlayerTurn
                  ? "Aguarde seu turno"
                  : null;
            return (
              <li key={`${card.name}-${cardIndex}`}>
                <button
                  type="button"
                  data-card-name={card.name}
                  className={`${styles.cardDrawerCard} ${
                    playable ? styles.cardPlayable : ""
                  } ${noMana || noHp ? styles.cardNoMana : ""}`}
                  aria-disabled={cardDisabled}
                  aria-label={`${card.name}, ${isCorruptedCard(card) ? `custo ${card.hpCostPercent}% de HP` : `custo ${card.manaCost} de mana`}${reason ? `. ${reason}` : ""}`}
                  onMouseEnter={(e) =>
                    openHoverCard(card, e.currentTarget.getBoundingClientRect())
                  }
                  onMouseLeave={() => setHoverCard(null)}
                  {...cardPress.pressHandlers({
                    card,
                    disabled: cardDisabled,
                    reason,
                  })}
                  onClick={(e) => {
                    if (cardPress.consumePressClick()) return;
                    const r = e.currentTarget.getBoundingClientRect();
                    pendingFlightStartRef.current = {
                      x: r.left + r.width / 2,
                      y: r.top + r.height / 2,
                    };
                    setHoverCard(null);
                    hoverSuppressUntilRef.current = Date.now() + 900;
                    if (!cardDisabled) handleCardClick(card);
                  }}
                >
                  <Card card={card} disabled={cardDisabled} variant="plain" />
                </button>
              </li>
            );
          })}
        </CardShowcase>
      )}

      {/* ── Reação no slot (30/12): slots brilham; aqui só o
          golpe que vem e o Não reagir, à direita da mana. ── */}
      <AnimatePresence>
        {pendingForPlayer && !battleOver && showReaction && story?.stage.number !== 1 && (
          <motion.div
            className={styles.reactionPassWrap}
            initial={{ opacity: 0, x: -18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            role="dialog"
            aria-label="Janela de reação"
          >
            <span className={styles.reactionIncomingChip}>
              <ReactionIcon size={17} />
              {pendingForPlayer.stage === "annulDodge" ? (
                <>{p2.activeNexian.name} desviou com as perneiras</>
              ) : (
                <>
                  {pendingForPlayer.skill.name} → {p1.activeNexian.name}{" "}
                  <SwordsIcon size={15} /> ~
                  {pendingForPlayer.criticalIncoming
                    ? pendingForPlayer.criticalEstimatedDamage
                    : pendingForPlayer.estimatedDamage}
                  {pendingForPlayer.criticalIncoming && (
                    <span className={styles.reactionCritical}>
                      <WarningIcon size={13} /> Crítico
                    </span>
                  )}
                </>
              )}
            </span>
            <div className={styles.reactionPassActions}>
            {!tutorialStep?.reactionSubclass && tutorialStep?.id !== "reaction" && (
            <button
              type="button"
              className={styles.reactionPassButton}
              title={
                pendingForPlayer.stage === "annulDodge"
                  ? "Deixar desviar"
                  : `Deixar acertar (~${
                      pendingForPlayer.criticalIncoming
                        ? pendingForPlayer.criticalEstimatedDamage
                        : pendingForPlayer.estimatedDamage
                    } de dano)`
              }
              onClick={() => resolveReaction({ type: "pass" })}
            >
              <span aria-hidden="true">✕</span> Não reagir
            </button>
            )}
            <button
              type="button"
              className={styles.reactionDetailsButton}
              data-reaction-details-button="true"
              aria-expanded={reactionDetailsOpen}
              onClick={() => {
                setShieldChoiceOpen(false);
                if (!reactionDetailsOpen) {
                  setReactionDetailSelected(
                    reactionDetailInitialSlot(reactionDetails),
                  );
                }
                setReactionDetailsOpen((current) => !current);
              }}
            >
              Detalhes
            </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Detalhes da reação (01/01): explicação simples de cada
          reação disponível, sem travar a decisão — o slot reage
          direto, isto é só para ler antes se quiser. */}
      <AnimatePresence>
        {pendingForPlayer &&
          !battleOver &&
          showReaction &&
          reactionDetailsOpen &&
          reactionDetails.length > 0 && (
            <motion.div
              className={styles.reactionPanel}
              data-reaction-panel="details"
              initial={{ opacity: 0, x: "-50%", y: 14 }}
              animate={{ opacity: 1, x: "-50%", y: 0 }}
              exit={{ opacity: 0, x: "-50%", y: 14 }}
              transition={{ type: "spring", stiffness: 340, damping: 30 }}
              role="dialog"
              aria-label="Detalhes das reações"
            >
              <button
                type="button"
                className={styles.reactionPanelClose}
                aria-label="Fechar detalhes das reações"
                onClick={() => setReactionDetailsOpen(false)}
              >
                ✕
              </button>
              <strong className={styles.reactionPanelTitle}>
                Detalhes das reações
              </strong>
              <div
                className={styles.reactionDetailIcons}
                role="tablist"
                aria-label="Peças que reagem"
              >
                {reactionDetails.map((detail) => {
                  const selected = detail.slot === selectedReactionDetail.slot;
                  return (
                    <button
                      key={detail.slot}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-label={`Ver reação de ${detail.piece}${
                        detail.available ? " (reação aberta)" : ""
                      }`}
                      title={detail.piece}
                      className={`${styles.reactionDetailIconButton} ${
                        detail.available
                          ? styles.reactionDetailIconButtonOpen
                          : ""
                      } ${
                        selected ? styles.reactionDetailIconButtonSelected : ""
                      }`}
                      data-reaction-detail-slot={detail.slot}
                      data-reaction-available={detail.available || undefined}
                      data-reaction-detail-selected={selected || undefined}
                      onClick={() => setReactionDetailSelected(detail.slot)}
                    >
                      <SlotGlyph slot={detail.slot} size={26} />
                    </button>
                  );
                })}
              </div>
              <div
                className={`${styles.reactionDetailItem} ${
                  selectedReactionDetail.available
                    ? styles.reactionDetailItemOpen
                    : ""
                }`}
                data-reaction-detail-explanation={selectedReactionDetail.slot}
              >
                <div className={styles.reactionDetailHeader}>
                  <span className={styles.reactionDetailHeading}>
                    <strong>{selectedReactionDetail.piece}</strong>
                    <span>
                      {selectedReactionDetail.available
                        ? "Reação aberta"
                        : "Sem reação agora"}
                    </span>
                  </span>
                </div>
                <div className={styles.reactionDetailBody}>
                  <strong>{selectedReactionDetail.analysis.title}</strong>
                  <p>
                    <span>Custo</span>
                    {selectedReactionDetail.analysis.cost}
                  </p>
                  <p>
                    <span>Resultado</span>
                    {selectedReactionDetail.analysis.result}
                  </p>
                  {selectedReactionDetail.analysis.consequence && (
                    <p>
                      <span>Consequência</span>
                      {selectedReactionDetail.analysis.consequence}
                    </p>
                  )}
                </div>
              </div>
            </motion.div>
          )}
      </AnimatePresence>

      {/* Escolha de escudo (01/01): só quando há vários escudos
          na mão — miniatura de cada um com o pool fora do card;
          clicar no card reage com ele. Um só reage direto.
          Com mais de dois, carrossel rolável mostrando dois
          inteiros e metade do terceiro, navegação minimalista. */}
      <AnimatePresence>
        {pendingForPlayer &&
          !battleOver &&
          showReaction &&
          shieldChoiceOpen &&
          shieldChoice &&
          shieldChoice.shields.length > 1 && (
            <motion.div
              className={styles.reactionPanel}
              data-reaction-panel="shield-choice"
              initial={{ opacity: 0, x: "-50%", y: 14 }}
              animate={{ opacity: 1, x: "-50%", y: 0 }}
              exit={{ opacity: 0, x: "-50%", y: 14 }}
              transition={{ type: "spring", stiffness: 340, damping: 30 }}
              role="dialog"
              aria-label="Escolher escudo para reagir"
            >
              <button
                type="button"
                className={styles.reactionPanelClose}
                aria-label="Fechar escolha de escudo"
                onClick={() => setShieldChoiceOpen(false)}
              >
                ✕
              </button>
              <strong className={styles.reactionPanelTitle}>
                Qual escudo vai absorver?
              </strong>
              <div className={styles.shieldChoiceCarousel}>
                {shieldChoice.shields.length > 2 && (
                  <button
                    type="button"
                    className={`${styles.shieldChoiceNav} ${styles.shieldChoiceNavPrev}`}
                    aria-label="Escudos anteriores"
                    disabled={!shieldChoiceScroll.left}
                    onClick={() =>
                      shieldChoiceTrackRef.current?.scrollBy({
                        left:
                          -(shieldChoiceTrackRef.current.clientWidth / 2.5),
                        behavior: reducedMotion ? "auto" : "smooth",
                      })
                    }
                  >
                    ‹
                  </button>
                )}
                <div
                  ref={shieldChoiceTrackRef}
                  className={`${styles.shieldChoiceOptions} ${
                    shieldChoice.shields.length > 2
                      ? styles.shieldChoiceOptionsScrollable
                      : ""
                  }`}
                  data-shield-choice-track="true"
                  onScroll={updateShieldChoiceScroll}
                >
                {shieldChoice.shields.map((card, index) => (
                  <button
                    key={`${card.name}-${index}`}
                    type="button"
                    className={styles.shieldChoiceOption}
                    aria-label={`${card.name}: absorver ${
                      card.resistancePool ?? 0
                    } de dano, custo ${card.manaCost} de mana que sobrou`}
                    onClick={() => {
                      setShieldChoiceOpen(false);
                      resolveReaction({
                        type: "reactive",
                        card,
                        slot: shieldChoice.slot,
                      });
                    }}
                  >
                    <span className={styles.shieldChoicePool}>
                      Pool {card.resistancePool ?? 0}
                    </span>
                    <Card card={card} variant="mini" />
                    <span className={styles.shieldChoiceName}>{card.name}</span>
                    <span className={styles.shieldChoiceCost}>
                      {card.manaCost} de mana que sobrou
                    </span>
                  </button>
                ))}
                </div>
                {shieldChoice.shields.length > 2 && (
                  <button
                    type="button"
                    className={`${styles.shieldChoiceNav} ${styles.shieldChoiceNavNext}`}
                    aria-label="Próximos escudos"
                    disabled={!shieldChoiceScroll.right}
                    onClick={() =>
                      shieldChoiceTrackRef.current?.scrollBy({
                        left: shieldChoiceTrackRef.current.clientWidth / 2.5,
                        behavior: reducedMotion ? "auto" : "smooth",
                      })
                    }
                  >
                    ›
                  </button>
                )}
              </div>
              {shieldChoice.occupantName && (
                <p className={styles.shieldChoiceNote}>
                  O escudo descarta {shieldChoice.occupantName} para entrar.
                </p>
              )}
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

      {/* ── Hover preview: explicação acima do card ampliado ── */}
      {hoverCard && (
        <CardHoverPreview
          card={hoverCard.card}
          left={hoverCard.left}
          width={hoverCard.width}
          disabled={hoverCard.disabled}
        />
      )}

      {/* ── Pressionar p/ detalhes: sem botões, soltar fecha ── */}
      {cardPress.pressItem && (
        <CardPressPreview
          card={cardPress.pressItem.card}
          disabled={cardPress.pressItem.disabled}
          reason={cardPress.pressItem.reason}
        />
      )}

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
                <span>
                  <ScrollIcon size={15} /> Histórico de batalha
                </span>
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
                      <div className={styles.roundDivider}>
                        <HourglassIcon size={12} /> Round {round}
                      </div>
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
                            {log.messages.map((msg, i) => {
                              const line = parseBattleLogMessage(msg);
                              return (
                                <div
                                  key={i}
                                  className={`${styles.logLine} ${styles[`logKind_${line.kind}`] ?? ""}`}
                                >
                                  <span className={styles.logLineIcon}>
                                    <LogLineIcon line={line} />
                                  </span>
                                  <span className={styles.logLineBody}>
                                    <span className={styles.logLineTitle}>
                                      {line.title}
                                    </span>
                                    {line.detail && (
                                      <small className={styles.logLineDetail}>
                                        {line.detail}
                                      </small>
                                    )}
                                  </span>
                                  {line.value && (
                                    <span className={styles.logLineValue}>
                                      {line.value}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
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
