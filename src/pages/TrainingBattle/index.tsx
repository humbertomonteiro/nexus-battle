import { usePlayer } from "../../contexts/PlayerContext";
import { Nexians } from "../../data/NexiansData";
import { motion, AnimatePresence } from "framer-motion";
import { useMemo, useState, type ReactNode } from "react";
import BattleArena from "../BattleArena";
import styles from "./TrainingBattle.module.css";
import NexianFigure from "../../ui/NexianFigure";
import { shouldFlipArt } from "../../ui/nexianArt";
import type { PlayerProps } from "../../core/entities/Player";
import { Nexian } from "../../core/entities/Nexian";
import {
  calcOpponentLevel,
  difficultyFor,
  opponentDeckForLevel,
  scaleNexianToLevel,
} from "../../core/services/OpponentScaling";
import { PEOPLE_LABELS, ELEMENT_LABELS } from "../../ui/labels";
import {
  TRAINING_DIFFICULTIES,
  TRAINING_DIFFICULTY_STORAGE_KEY,
  expectedReward,
  opponentLevelForDifficulty,
  trainingDifficultyById,
  type TrainingDifficultyId,
} from "../../core/services/TrainingDifficulty";
import type { NexianProps } from "../../core/types/NexianTypes";
import { trainingOpponentSupportSquad } from "../../core/services/SupportSquad";
import {
  amberTemplate,
  fugitiveTemplate,
  storyTrainingNexianNames,
  tharokTemplate,
  trainingUnlocked,
} from "../../core/services/StoryMode";

/** Difficulty stat scaling on top of the level (felt even at Lv.1). */
function applyStatMultiplier(
  base: NexianProps,
  multiplier: number
): NexianProps {
  if (multiplier === 1) return base;
  const scale = (v: number) => Math.max(1, Math.round(v * multiplier));
  const hpMax = scale(base.stats.hpMax);
  return {
    ...base,
    stats: {
      ...base.stats,
      hp: hpMax,
      hpMax,
      physicalAtk: scale(base.stats.physicalAtk),
      elementalAtk: scale(base.stats.elementalAtk),
      def: scale(base.stats.def),
      vel: scale(base.stats.vel),
    },
  };
}
import { balancedHumanStatPoints } from "../../core/entities/Human";
import { Link } from "react-router-dom";
import { ExitIcon } from "../../ui/icons";
import GameHeader from "../../ui/GameHeader";


type ChoiceNexian = Pick<
  NexianProps,
  "name" | "people" | "element" | "stage" | "stats" | "skills"
> & { level?: number };

function ChoiceDetails({
  id,
  nexian,
  stats,
  extra,
}: {
  id: string;
  nexian: ChoiceNexian;
  stats: NexianProps["stats"];
  extra?: ReactNode;
}) {
  const rows = [
    ["HP", stats.hpMax, stats.hpMax],
    ["ATK FÍSICO", stats.physicalAtk, stats.physicalAtk],
    ["ATK ELEMENTAL", stats.elementalAtk, stats.elementalAtk],
    ["DEF", stats.def, stats.def],
    ["VEL", stats.vel, stats.vel],
    ["CRIT", `${stats.critical}%`, stats.critical],
  ] as const;
  return (
    <div id={id} className={styles.detailsPanel} tabIndex={0}>
      {extra}
      <div className={styles.statsGrid}>
        {rows.map(([label, value, width]) => (
          <div key={label} className={styles.statItem}>
            <span className={styles.statLabel}>{label}</span>
            <span className={styles.statValue}>{value}</span>
            <div className={styles.statBar}>
              <div
                className={styles.statFill}
                style={{ width: `${Math.min(100, Math.max(0, width))}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className={styles.skillsSection}>
        <h4 className={styles.skillsTitle}>HABILIDADES</h4>
        <div className={styles.skillsList}>
          {nexian.skills.map((skill) => (
            <div key={skill.name} className={styles.skillItem}>
              <div className={styles.skillHeader}>
                <span className={styles.skillName}>{skill.name}</span>
                <span className={styles.skillDamage}>{skill.damage}</span>
              </div>
              <p className={styles.skillDescription}>
                {skill.effect.description || "Habilidade de combate"}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ChoicePanel({
  title,
  nexian,
  stats,
  level,
  flip,
  detailsOpen,
  onToggleDetails,
  detailsExtra,
  stageChildren,
  figureKey,
  animateFigure = false,
}: {
  title: string;
  nexian: ChoiceNexian;
  stats: NexianProps["stats"];
  level: number;
  flip: boolean;
  detailsOpen: boolean;
  onToggleDetails: () => void;
  detailsExtra?: ReactNode;
  stageChildren?: ReactNode;
  figureKey?: string | number;
  animateFigure?: boolean;
}) {
  const detailsId = `choice-details-${title.toLowerCase().replace(/\s+/g, "-")}`;
  const figure = (
    <NexianFigure
      name={nexian.name}
      stage={nexian.stage}
      element={nexian.element}
      flip={flip}
      className={styles.figure}
    />
  );
  return (
    <>
      <h2 className={styles.columnTitle}>{title}</h2>
      <div className={styles.characterStage}>
        {animateFigure ? (
          <AnimatePresence mode="wait">
            <motion.div
              key={figureKey}
              className={styles.characterFigureMotion}
              initial={{ opacity: 0, x: 36 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -36 }}
              transition={{ duration: 0.25 }}
            >
              {figure}
            </motion.div>
          </AnimatePresence>
        ) : (
          figure
        )}
        {stageChildren}
      </div>
      <div className={styles.identity}>
        <div className={styles.identityMain}>
          <h3 className={styles.nexianName}>{nexian.name}</h3>
          <span className={styles.levelLine}>Nv. {level}</span>
        </div>
        <div className={styles.nexianMeta}>
          <span className={styles.metaTag} data-type="race">
            {PEOPLE_LABELS[nexian.people]}
          </span>
          <span
            className={styles.metaTag}
            data-type="element"
            data-element={nexian.element}
          >
            {ELEMENT_LABELS[nexian.element]}
          </span>
        </div>
      </div>
      <button
        type="button"
        className={styles.detailsButton}
        aria-expanded={detailsOpen}
        aria-controls={detailsId}
        onClick={onToggleDetails}
      >
        {detailsOpen ? "Ocultar detalhes" : "Detalhes"}
        <span aria-hidden="true">{detailsOpen ? "⌃" : "⌄"}</span>
      </button>
      {detailsOpen && (
        <ChoiceDetails
          id={detailsId}
          nexian={nexian}
          stats={stats}
          extra={detailsExtra}
        />
      )}
    </>
  );
}

export default function TrainingBattle() {
  const { player } = usePlayer();
  const [selectedOpponentIndex, setSelectedOpponentIndex] = useState(0);
  const [isBattleStarting, setIsBattleStarting] = useState(false);
  const [battleStarted, setBattleStarted] = useState(false);
  const [battleKey, setBattleKey] = useState(0);
  const [showPlayerDetails, setShowPlayerDetails] = useState(false);
  const [showOpponentDetails, setShowOpponentDetails] = useState(false);
  // Training difficulty (24/12): lower = weaker opponent, less drop.
  // The last choice persists between sessions.
  const [difficultyId, setDifficultyId] = useState<TrainingDifficultyId>(
    () =>
      trainingDifficultyById(
        window.localStorage.getItem(TRAINING_DIFFICULTY_STORAGE_KEY)
      ).id
  );
  const trainingDifficulty = trainingDifficultyById(difficultyId);
  const chooseDifficulty = (id: TrainingDifficultyId) => {
    setDifficultyId(id);
    window.localStorage.setItem(TRAINING_DIFFICULTY_STORAGE_KEY, id);
  };

  const handleRematch = () => setBattleKey((prev) => prev + 1);

  const handleChooseOpponent = () => setBattleStarted(false);

  // Hooks sempre antes de qualquer retorno condicional (o jogador carrega
  // async do localStorage; retornar antes do useMemo quebrava a tela).
  // Só personagens já apresentados na história (31/12):
  // Amber/Tharok/Drakony têm template próprio da história.
  const storyTemplates: Record<string, NexianProps> = {
    Amber: amberTemplate(),
    Tharok: tharokTemplate(),
    "Drakony Fugitivo": fugitiveTemplate(),
  };
  const availableOpponents = player
    ? storyTrainingNexianNames(player.story)
        .map(
          (name) =>
            storyTemplates[name] ??
            Nexians.find((nexian) => nexian.name === name)
        )
        .filter(
          (nexian): nexian is NexianProps =>
            Boolean(nexian) && nexian!.name !== player.nexianSquad[0].name
        )
    : [];
  const selectedOpponent =
    availableOpponents[selectedOpponentIndex % Math.max(1, availableOpponents.length)];
  const playerLevel = player?.mainNexian.level ?? 0;
  const baseOpponentLevel = calcOpponentLevel(
    playerLevel,
    player?.battleWins ?? 0
  );
  const opponentLevel = opponentLevelForDifficulty(
    baseOpponentLevel,
    trainingDifficulty
  );
  const difficulty = difficultyFor(opponentLevel, playerLevel);
  const scaledOpponent = selectedOpponent
    ? applyStatMultiplier(
        scaleNexianToLevel(selectedOpponent, opponentLevel, {
          elite: trainingDifficulty.id === "elite",
        }),
        trainingDifficulty.statMultiplier
      )
    : null;
  const reward = expectedReward(trainingDifficulty);

  const handleNextOpponent = () => {
    setSelectedOpponentIndex((prev) =>
      prev === availableOpponents.length - 1 ? 0 : prev + 1
    );
  };

  const handlePrevOpponent = () => {
    setSelectedOpponentIndex((prev) =>
      prev === 0 ? availableOpponents.length - 1 : prev - 1
    );
  };

  const handleStartBattle = () => {
    if (!selectedOpponent) return;

    setIsBattleStarting(true);
    setTimeout(() => {
      console.log("Iniciando batalha contra:", selectedOpponent.name);
      setIsBattleStarting(false);
      setBattleStarted(true); // Inicia a batalha
    }, 1000);
  };

  // Oponente memoizado: recriar o objeto a cada render reiniciava a batalha
  // (startBattle dependia da identidade dos props). battleKey força um
  // oponente novo na revanche.
  const opponentData: PlayerProps | null = useMemo(() => {
    if (!selectedOpponent) return null;
    const scaled = applyStatMultiplier(
      scaleNexianToLevel(selectedOpponent, opponentLevel, {
        elite: trainingDifficulty.id === "elite",
      }),
      trainingDifficulty.statMultiplier
    );
    const deck = opponentDeckForLevel(opponentLevel);
    return {
      id: crypto.randomUUID(),
      bag: [],
      mana: 1,
      name: selectedOpponent.name,
      nexianSquad: [new Nexian(scaled)],
      nexiansAcquired: [scaled],
      cardsAcquired: deck,
      deckBattle: deck,
      battleWins: 0,
      // Opponent human with the equivalent balanced distribution.
      humanStats: balancedHumanStatPoints(opponentLevel),
      // Training enemy mirrors the player's support squad (Fase
      // 10): no player support, no enemy support.
      supportSquad: trainingOpponentSupportSquad(
        player?.supportSquad ?? [null, null],
        selectedOpponent.name
      ),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedOpponent, battleKey, opponentLevel, trainingDifficulty, player]);

  if (!player) {
    return (
      <div className={styles.container}>
        <Link to="/" className={styles.backButton}>
          <ExitIcon size={18} /> Voltar
        </Link>
        <div className={styles.loading}>CARREGANDO DADOS DE TREINO...</div>
      </div>
    );
  }

  // Treinamento libera no segundo nó (31/12).
  if (!trainingUnlocked(player.story) || availableOpponents.length === 0) {
    return (
      <div className={styles.container}>
        <Link to="/" className={styles.backButton}>
          <ExitIcon size={18} /> Voltar
        </Link>
        <div className={styles.loading}>
          O treinamento abre depois da segunda missão da história.
        </div>
      </div>
    );
  }

  // Se a batalha começou, mostra o BattleScene
  if (battleStarted && opponentData) {
    return (
      <BattleArena
        key={battleKey}
        opponent={opponentData}
        difficulty={trainingDifficulty}
        onRematch={handleRematch}
        onChooseOpponent={handleChooseOpponent}
        onLeaveBattle={handleChooseOpponent}
      />
    );
  }

  // Tela normal de seleção de oponente
  return (
    <div className={styles.container}>
      {/* Efeitos de Background */}
      <div className={styles.backgroundEffects}>
        <div className={styles.battleArena}></div>
        <div className={styles.energyField}></div>
      </div>

      {/* Game header on opponent choice; BattleArena has none. */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <GameHeader
          player={player}
          leftAction={(
            <Link
              to="/"
              className={`${styles.backButton} ${styles.headerBackButton}`}
              aria-label="Voltar para a tela principal"
            >
              <ExitIcon size={18} /> Voltar
            </Link>
          )}
        />
      </motion.div>

      <div className={styles.battleLayout}>
        {/* Coluna Esquerda - Nexian do Jogador */}
        <motion.div
          className={styles.playerColumn}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.15, duration: 0.5 }}
        >
          <div
            className={styles.playerCard}
            data-details-open={showPlayerDetails ? "true" : "false"}
          >
            <ChoicePanel
              title="SEU NEXIAN"
              nexian={player.activeNexian}
              stats={player.activeNexian.stats}
              level={player.activeNexian.level}
              flip={shouldFlipArt(player.activeNexian.name, "player1")}
              detailsOpen={showPlayerDetails}
              onToggleDetails={() => setShowPlayerDetails((open) => !open)}
            />
          </div>
        </motion.div>

        {/* Centro - Área de Batalha */}
        <motion.div
          className={styles.centerArena}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.6 }}
        >
          <div className={styles.arenaDisplay}>
            {/* VS Badge */}
            <div className={styles.vsBadge}>
              <span className={styles.vsText}>VS</span>
            </div>

            {/* Dificuldade do treino (24/12): menor, menos drop */}
            <div
              className={styles.difficultySelector}
              role="radiogroup"
              aria-label="Dificuldade do treino"
            >
              <div className={styles.difficultySelectorTitle}>
                Dificuldade
              </div>
              <div className={styles.difficultyOptions}>
                {TRAINING_DIFFICULTIES.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={option.id === difficultyId}
                    data-difficulty={option.id}
                    className={`${styles.difficultyOption} ${
                      option.id === difficultyId
                        ? styles.difficultyOptionActive
                        : ""
                    }`}
                    onClick={() => chooseDifficulty(option.id)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <div className={styles.difficultyReward}>
                Oponente Lv. {opponentLevel} · recompensa esperada: ~
                {reward.xp} EXP · {reward.coins} moedas · material {reward.materialChance}%
                {reward.materialQuantity > 1
                  ? ` ×${reward.materialQuantity}`
                  : ""}{" "}
                · card {reward.cardChance}%
              </div>
            </div>

            {/* Botão de Iniciar Batalha */}
            <motion.button
              className={styles.battleButton}
              onClick={handleStartBattle}
              disabled={isBattleStarting}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6, duration: 0.5 }}
            >
              {isBattleStarting ? (
                <div className={styles.loadingBattle}>
                  <div className={styles.spinner}></div>
                  INICIANDO BATALHA...
                </div>
              ) : (
                <>
                  <span className={styles.buttonGlow}></span>
                  <span className={styles.buttonText}>INICIAR TREINO</span>
                  <span className={styles.buttonPulse}></span>
                </>
              )}
            </motion.button>

            {/* Dica */}
            <motion.div
              className={styles.tip}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1 }}
            >
              <strong>Dica:</strong> Treine contra diferentes elementos para
              descobrir vantagens!
            </motion.div>
          </div>
        </motion.div>

        {/* Coluna Direita - Nexian Inimigo */}
        <motion.div
          className={styles.opponentColumn}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6 }}
        >
          <div
            className={styles.opponentCard}
            data-details-open={showOpponentDetails ? "true" : "false"}
          >
            <ChoicePanel
              title="OPONENTE"
              nexian={selectedOpponent}
              stats={(scaledOpponent ?? selectedOpponent).stats}
              level={opponentLevel}
              flip={shouldFlipArt(selectedOpponent.name, "player2")}
              detailsOpen={showOpponentDetails}
              onToggleDetails={() => setShowOpponentDetails((open) => !open)}
              animateFigure
              figureKey={selectedOpponentIndex}
              detailsExtra={(
                <div className={styles.difficultyBadge}>
                  <span className={styles.difficultyLabel}>
                    NÍVEL {opponentLevel} · DIFICULDADE:
                  </span>
                  <span
                    className={styles.difficultyValue}
                    data-difficulty={difficulty}
                  >
                    {difficulty === "hard"
                      ? "ALTA"
                      : difficulty === "medium"
                      ? "MÉDIA"
                      : "BAIXA"}
                  </span>
                </div>
              )}
              stageChildren={(
                <>
                  <button
                    type="button"
                    onClick={handlePrevOpponent}
                    className={`${styles.navButton} ${styles.sideNavButton} ${styles.sideNavPrev}`}
                    aria-label="Oponente anterior"
                  >
                    ‹
                  </button>
                  <div className={styles.opponentCounter}>
                    <span className={styles.counterText}>
                      {selectedOpponentIndex + 1} / {availableOpponents.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleNextOpponent}
                    className={`${styles.navButton} ${styles.sideNavButton} ${styles.sideNavNext}`}
                    aria-label="Próximo oponente"
                  >
                    ›
                  </button>
                </>
              )}
            />
          </div>
        </motion.div>
      </div>
    </div>
  );
}
