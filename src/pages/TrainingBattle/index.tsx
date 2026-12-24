import { usePlayer } from "../../contexts/PlayerContext";
import { Nexians } from "../../data/NexiansData";
import { motion, AnimatePresence } from "framer-motion";
import { useMemo, useState } from "react";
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

export default function TrainingBattle() {
  const { player } = usePlayer();
  const [selectedOpponentIndex, setSelectedOpponentIndex] = useState(0);
  const [isBattleStarting, setIsBattleStarting] = useState(false);
  const [battleStarted, setBattleStarted] = useState(false);
  const [battleKey, setBattleKey] = useState(0);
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
  const availableOpponents = player
    ? Nexians.filter((nexian) => nexian.name !== player.nexianSquad[0].name)
    : [];
  const selectedOpponent = availableOpponents[selectedOpponentIndex];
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
        scaleNexianToLevel(selectedOpponent, opponentLevel),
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
      scaleNexianToLevel(selectedOpponent, opponentLevel),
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
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedOpponent, battleKey, opponentLevel, trainingDifficulty]);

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
          contextLabel="Modo treino"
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
          <div className={styles.playerCard}>
            <h2 className={styles.columnTitle}>SEU NEXIAN</h2>

            <div className={styles.scrollContent}>
              <div className={styles.nexianDisplay}>
                <NexianFigure
                  name={player.activeNexian.name}
                  stage={player.activeNexian.stage}
                  element={player.activeNexian.element}
                  flip={shouldFlipArt(player.activeNexian.name, "player1")}
                  className={styles.figure}
                />

                <div className={styles.nexianInfo}>
                  <h3 className={styles.nexianName}>
                    {player.activeNexian.name}
                  </h3>

                  <div className={styles.nexianMeta}>
                    <span className={styles.metaTag} data-type="race">
                      {PEOPLE_LABELS[player.activeNexian.people]}
                    </span>
                    <span
                      className={styles.metaTag}
                      data-type="element"
                      data-element={player.activeNexian.element}
                    >
                      {ELEMENT_LABELS[player.activeNexian.element]}
                    </span>
                  </div>

                  {/* Estatísticas */}
                  <div className={styles.statsGrid}>
                    <div className={styles.statItem}>
                      <span className={styles.statLabel}>HP</span>
                      <div className={styles.statBar}>
                        <div
                          className={styles.statFill}
                          style={{
                            width: `${
                              (player.activeNexian.stats.hpMax / 100) * 100
                            }%`,
                          }}
                        ></div>
                      </div>
                      <span className={styles.statValue}>
                        {player.activeNexian.stats.hpMax}
                      </span>
                    </div>

                    <div className={styles.statItem}>
                      <span className={styles.statLabel}>ATK FÍSICO</span>
                      <div className={styles.statBar}>
                        <div
                          className={styles.statFill}
                          style={{
                            width: `${
                              (player.activeNexian.stats.physicalAtk / 100) * 100
                            }%`,
                          }}
                        ></div>
                      </div>
                      <span className={styles.statValue}>
                        {player.activeNexian.stats.physicalAtk}
                      </span>
                    </div>

                    <div className={styles.statItem}>
                      <span className={styles.statLabel}>ATK ELEMENTAL</span>
                      <div className={styles.statBar}>
                        <div
                          className={styles.statFill}
                          style={{
                            width: `${
                              (player.activeNexian.stats.elementalAtk / 100) * 100
                            }%`,
                          }}
                        ></div>
                      </div>
                      <span className={styles.statValue}>
                        {player.activeNexian.stats.elementalAtk}
                      </span>
                    </div>

                    <div className={styles.statItem}>
                      <span className={styles.statLabel}>DEF</span>
                      <div className={styles.statBar}>
                        <div
                          className={styles.statFill}
                          style={{
                            width: `${
                              (player.activeNexian.stats.def / 100) * 100
                            }%`,
                          }}
                        ></div>
                      </div>
                      <span className={styles.statValue}>
                        {player.activeNexian.stats.def}
                      </span>
                    </div>

                    <div className={styles.statItem}>
                      <span className={styles.statLabel}>VEL</span>
                      <div className={styles.statBar}>
                        <div
                          className={styles.statFill}
                          style={{
                            width: `${
                              (player.activeNexian.stats.vel / 100) * 100
                            }%`,
                          }}
                        ></div>
                      </div>
                      <span className={styles.statValue}>
                        {player.activeNexian.stats.vel}
                      </span>
                    </div>

                    <div className={styles.statItem}>
                      <span className={styles.statLabel}>CRIT</span>
                      <div className={styles.statBar}>
                        <div
                          className={styles.statFill}
                          style={{
                            width: `${player.activeNexian.stats.critical}%`,
                          }}
                        ></div>
                      </div>
                      <span className={styles.statValue}>
                        {player.activeNexian.stats.critical}%
                      </span>
                    </div>
                  </div>

                  {/* Habilidades */}
                  <div className={styles.skillsSection}>
                    <h4 className={styles.skillsTitle}>HABILIDADES</h4>
                    <div className={styles.skillsList}>
                      {player.activeNexian.skills.map((skill) => (
                        <div key={skill.name} className={styles.skillItem}>
                          <div className={styles.skillHeader}>
                            <span className={styles.skillName}>
                              {skill.name}
                            </span>
                            <span className={styles.skillDamage}>
                              {skill.damage}
                            </span>
                          </div>
                          <p className={styles.skillDescription}>
                            {skill.effect.description ||
                              "Habilidade de combate"}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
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
          <div className={styles.opponentCard}>
            <h2 className={styles.columnTitle}>OPONENTE</h2>

            {/* Navegação do Oponente */}
            <div className={styles.opponentNavigation}>
              <motion.button
                onClick={handlePrevOpponent}
                className={styles.navButton}
              >
                ‹
              </motion.button>

              <div className={styles.opponentCounter}>
                <span className={styles.counterText}>
                  {selectedOpponentIndex + 1} / {availableOpponents.length}
                </span>
              </div>

              <motion.button
                onClick={handleNextOpponent}
                className={styles.navButton}
              >
                ›
              </motion.button>
            </div>

            <div className={styles.scrollContent}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedOpponentIndex}
                  className={styles.nexianDisplay}
                  initial={{ opacity: 0, x: 50 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -50 }}
                  transition={{ duration: 0.3 }}
                >
                  <NexianFigure
                    name={selectedOpponent.name}
                    stage={selectedOpponent.stage}
                    element={selectedOpponent.element}
                    flip={shouldFlipArt(selectedOpponent.name, "player2")}
                    className={styles.figure}
                  />

                  <div className={styles.nexianInfo}>
                    <h3 className={styles.nexianName}>
                      {selectedOpponent.name}
                    </h3>

                    <div className={styles.nexianMeta}>
                      <span className={styles.metaTag} data-type="race">
                        {PEOPLE_LABELS[selectedOpponent.people]}
                      </span>
                      <span
                        className={styles.metaTag}
                        data-type="element"
                        data-element={selectedOpponent.element}
                      >
                        {ELEMENT_LABELS[selectedOpponent.element]}
                      </span>
                    </div>

                    {/* Dificuldade */}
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

                    {/* Estatísticas */}
                    <div className={styles.statsGrid}>
                      <div className={styles.statItem}>
                        <span className={styles.statLabel}>HP</span>
                        <div className={styles.statBar}>
                          <div
                            className={styles.statFill}
                            style={{
                              width: `${
                                ((scaledOpponent ?? selectedOpponent).stats.hpMax / 100) * 100
                              }%`,
                            }}
                          ></div>
                        </div>
                        <span className={styles.statValue}>
                          {(scaledOpponent ?? selectedOpponent).stats.hpMax}
                        </span>
                      </div>

                      <div className={styles.statItem}>
                        <span className={styles.statLabel}>ATK FÍSICO</span>
                        <div className={styles.statBar}>
                          <div
                            className={styles.statFill}
                            style={{
                              width: `${
                                ((scaledOpponent ?? selectedOpponent).stats.physicalAtk / 100) * 100
                              }%`,
                            }}
                          ></div>
                        </div>
                        <span className={styles.statValue}>
                          {(scaledOpponent ?? selectedOpponent).stats.physicalAtk}
                        </span>
                      </div>

                      <div className={styles.statItem}>
                        <span className={styles.statLabel}>ATK ELEMENTAL</span>
                        <div className={styles.statBar}>
                          <div
                            className={styles.statFill}
                            style={{
                              width: `${
                                ((scaledOpponent ?? selectedOpponent).stats.elementalAtk / 100) * 100
                              }%`,
                            }}
                          ></div>
                        </div>
                        <span className={styles.statValue}>
                          {(scaledOpponent ?? selectedOpponent).stats.elementalAtk}
                        </span>
                      </div>

                      <div className={styles.statItem}>
                        <span className={styles.statLabel}>DEF</span>
                        <div className={styles.statBar}>
                          <div
                            className={styles.statFill}
                            style={{
                              width: `${
                                ((scaledOpponent ?? selectedOpponent).stats.def / 100) * 100
                              }%`,
                            }}
                          ></div>
                        </div>
                        <span className={styles.statValue}>
                          {(scaledOpponent ?? selectedOpponent).stats.def}
                        </span>
                      </div>

                      <div className={styles.statItem}>
                        <span className={styles.statLabel}>VEL</span>
                        <div className={styles.statBar}>
                          <div
                            className={styles.statFill}
                            style={{
                              width: `${
                                ((scaledOpponent ?? selectedOpponent).stats.vel / 100) * 100
                              }%`,
                            }}
                          ></div>
                        </div>
                        <span className={styles.statValue}>
                          {(scaledOpponent ?? selectedOpponent).stats.vel}
                        </span>
                      </div>

                      <div className={styles.statItem}>
                        <span className={styles.statLabel}>CRIT</span>
                        <div className={styles.statBar}>
                          <div
                            className={styles.statFill}
                            style={{
                              width: `${(scaledOpponent ?? selectedOpponent).stats.critical}%`,
                            }}
                          ></div>
                        </div>
                        <span className={styles.statValue}>
                          {(scaledOpponent ?? selectedOpponent).stats.critical}%
                        </span>
                      </div>
                    </div>

                    {/* Habilidades */}
                    <div className={styles.skillsSection}>
                      <h4 className={styles.skillsTitle}>HABILIDADES</h4>
                      <div className={styles.skillsList}>
                        {selectedOpponent.skills.map((skill) => (
                          <div key={skill.name} className={styles.skillItem}>
                            <div className={styles.skillHeader}>
                              <span className={styles.skillName}>
                                {skill.name}
                              </span>
                              <span className={styles.skillDamage}>
                                {skill.damage}
                              </span>
                            </div>
                            <p className={styles.skillDescription}>
                              {skill.effect.description ||
                                "Habilidade de combate"}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
