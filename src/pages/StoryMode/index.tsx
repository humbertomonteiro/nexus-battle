import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { usePlayer } from "../../contexts/PlayerContext";
import BattleArena from "../BattleArena";
import GameHeader from "../../ui/GameHeader";
import GameButton from "../../ui/GameButton";
import NexianFigure from "../../ui/NexianFigure";
import StoryCharacterFigure from "../../ui/StoryCharacterFigure";
import { humanArt } from "../../ui/nexianArt";
import { setMusicTheme } from "../../ui/battleSounds";
import {
  EnergyIcon,
  ExitIcon,
  LockIcon,
  MapIcon,
  SwordsIcon,
  StarIcon,
} from "../../ui/icons";
import { materialById } from "../../core/services/Economy";
import { emptyRelicState } from "../../core/services/Relics";
import {
  STORY_CHAPTER1,
  STORY_CHAPTER2,
  STORY_CHAPTER3,
  STORY_STAGES,
  STORY_PROLOGUE,
  storyEnergyCost,
  storyOpponent,
  storyPlayerDeck,
  storyCharactersInLine,
  storyStageUnlocked,
  type StoryStageDef,
} from "../../core/services/StoryMode";
import styles from "./StoryMode.module.css";

/**
 * Modo História (Fase 11): mapa do capítulo 1 na Academia das
 * Escamas Eternas. Nó atual dourado, concluída com estrelas,
 * bloqueada cinza com cadeado. Diálogo curto e pulável antes
 * da batalha; primeira vez grátis, repetir custa energia;
 * derrota sem perda.
 */
export default function StoryMode() {
  const { player, createPlayer } = usePlayer();
  const [selected, setSelected] = useState<StoryStageDef>(() => {
    const firstOpen =
      STORY_STAGES.find(
        (stage) => !(player?.story.completed ?? []).includes(stage.id)
      ) ?? STORY_STAGES[STORY_STAGES.length - 1];
    return firstOpen;
  });
  const [phase, setPhase] = useState<
    "prologue" | "map" | "dialogue" | "battle"
  >(() => (player && !player.story.prologueSeen ? "prologue" : "map"));
  const [prologueIndex, setPrologueIndex] = useState(0);
  const [prologueLine, setPrologueLine] = useState(0);
  const [dialogueIndex, setDialogueIndex] = useState(0);
  const [battleKey, setBattleKey] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const playerLoadedRef = useRef(false);

  // O save carrega depois do primeiro render: sem isto, jogo novo
  // caía direto no mapa e pulava o prólogo cânone.
  useEffect(() => {
    if (!player || playerLoadedRef.current) return;
    playerLoadedRef.current = true;
    const firstOpen =
      STORY_STAGES.find(
        (stage) => !player.story.completed.includes(stage.id)
      ) ?? STORY_STAGES[STORY_STAGES.length - 1];
    setSelected(firstOpen);
    if (!player.story.prologueSeen) setPhase("prologue");
  }, [player]);

  // Música da história: calma no mapa/prólogo, tensão no diálogo.
  useEffect(() => {
    if (phase === "prologue" || phase === "map") setMusicTheme("story");
    else if (phase === "dialogue") setMusicTheme("tension");
  }, [phase]);

  const opponent = useMemo(
    () => storyOpponent(selected),
    // battleKey força oponente novo na repetição.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selected, battleKey]
  );

  if (!player) {
    return <div className={styles.loading}>CARREGANDO HISTÓRIA...</div>;
  }

  const story = player.story;
  const selectedUnlocked = storyStageUnlocked(story, selected);
  const selectedStars = story.stars[selected.id] ?? 0;
  const energyCost = storyEnergyCost(story, selected);

  const payEnergy = (stage: StoryStageDef): boolean => {
    const cost = storyEnergyCost(player.story, stage);
    if (cost === 0) return true;
    if (!player.spendEnergy(cost)) {
      setNotice(
        `Energia insuficiente: repetir custa ${cost}. Ela volta com o tempo.`
      );
      setPhase("map");
      return false;
    }
    createPlayer(player.toProps());
    return true;
  };

  const startStage = (stage: StoryStageDef) => {
    if (!storyStageUnlocked(player.story, stage)) return;
    setNotice(null);
    if (!payEnergy(stage)) return;
    setSelected(stage);
    setDialogueIndex(0);
    setPhase("dialogue");
  };

  const repeatStage = () => {
    setNotice(null);
    if (!payEnergy(selected)) return;
    setBattleKey((key) => key + 1);
    setPhase("battle");
  };

  const nextStage = STORY_STAGES[selected.number] ?? null;

  const finishPrologue = () => {
    player.markPrologueSeen();
    createPlayer(player.toProps());
    setPhase("map");
  };

  if (phase === "prologue") {
    const screen = STORY_PROLOGUE[prologueIndex];
    const line = screen.dialogue[Math.min(prologueLine, screen.dialogue.length - 1)];
    const lastScene = prologueIndex >= STORY_PROLOGUE.length - 1;
    const lastLine = prologueLine >= screen.dialogue.length - 1;
    const last = lastScene && lastLine;
    return (
      <div
        className={styles.prologue}
        style={{ backgroundImage: `url(${screen.background})` }}
      >
        <div className={styles.prologueShade} />
        <div className={styles.prologueCast} aria-label="Personagens em cena">
          {screen.characters.map((name, i) => (
            <StoryCharacterFigure
              key={name}
              name={name}
              active={line?.speaker === name}
              flip={i % 2 === 1}
              className={styles.prologueCharacter}
            />
          ))}
        </div>
        <div className={styles.prologueCard}>
          <div className={styles.prologueDots} aria-hidden="true">
            {STORY_PROLOGUE.map((item, i) => (
              <span
                key={item.title}
                className={
                  i === prologueIndex
                    ? styles.prologueDotActive
                    : styles.prologueDot
                }
              />
            ))}
          </div>
          <h2 className={styles.prologueTitle}>{screen.title}</h2>
          <p className={styles.prologueText}>{screen.text}</p>
          {line && (
            <p className={styles.prologueSpeech}>
              <strong>{line.speaker}:</strong> “{line.text}”
            </p>
          )}
          <div className={styles.dialogueActions}>
            <GameButton variant="ghost" onClick={finishPrologue}>
              Pular prólogo
            </GameButton>
            <GameButton
              variant="primary"
              onClick={() => {
                if (last) finishPrologue();
                else if (!lastLine) setPrologueLine((index) => index + 1);
                else {
                  setPrologueLine(0);
                  setPrologueIndex((index) => index + 1);
                }
              }}
            >
              {last ? "Começar capítulo 1" : "Continuar"}
            </GameButton>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "battle") {
    const props = player.toProps();
    return (
      <BattleArena
        key={`${selected.id}-${battleKey}`}
        opponent={opponent}
        playerOverride={{
          ...props,
          deckBattle: storyPlayerDeck(selected, props.deckBattle),
          // Suporte e relíquia só entram quando a história abre.
          supportSquad: player.storyUnlocked("support")
            ? player.storyUnlocked("supportSecond")
              ? props.supportSquad
              : [props.supportSquad?.[0] ?? null, null]
            : [null, null],
          relics: player.storyUnlocked("relics")
            ? props.relics
            : emptyRelicState(),
        }}
        story={{
          stage: selected,
          onNextStage: nextStage ? () => startStage(nextStage) : undefined,
        }}
        onRematch={repeatStage}
        onChooseOpponent={() => setPhase("map")}
        onLeaveBattle={() => setPhase("map")}
      />
    );
  }

  const dialogue = selected.dialogueBefore;
  const line = dialogue[Math.min(dialogueIndex, dialogue.length - 1)];

  return (
    <div className={styles.container}>
      <GameHeader
        player={player}
        leftAction={
          <Link to="/" className={styles.backButton} aria-label="Voltar">
            <ExitIcon size={18} /> Voltar
          </Link>
        }
      />

      <main className={styles.layout}>
        <section className={styles.mapPanel} aria-label="Mapa da história">
          {[
            { chapter: 1, stages: STORY_CHAPTER1, sub: "Academia das Escamas Eternas" },
            { chapter: 2, stages: STORY_CHAPTER2, sub: "Prova da Academia" },
            { chapter: 3, stages: STORY_CHAPTER3, sub: "Rastro do informante" },
          ].map(({ chapter, stages, sub }) => (
            <div key={chapter}>
              <h1 className={styles.chapterTitle}>
                <MapIcon size={22} /> Capítulo {chapter}
              </h1>
              <p className={styles.chapterSub}>{sub}</p>
              <div className={styles.path}>
                {stages.map((stage) => {
                  const unlocked = storyStageUnlocked(story, stage);
                  const stars = story.stars[stage.id] ?? 0;
                  const done = story.completed.includes(stage.id);
                  const isCurrent = unlocked && !done;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      disabled={!unlocked}
                      aria-pressed={selected.id === stage.id}
                      aria-label={`Fase ${stage.number}: ${stage.title}${
                        unlocked ? "" : " (bloqueada)"
                      }`}
                      className={`${styles.node} ${
                        selected.id === stage.id ? styles.nodeSelected : ""
                      } ${isCurrent ? styles.nodeCurrent : ""} ${
                        done ? styles.nodeDone : ""
                      } ${!unlocked ? styles.nodeLocked : ""}`}
                      onClick={() => {
                        setSelected(stage);
                        setNotice(null);
                      }}
                    >
                      <span className={styles.nodeCircle}>
                        {unlocked ? stage.number : <LockIcon size={20} />}
                      </span>
                      <span className={styles.nodeStars}>
                        {[0, 1, 2].map((i) => (
                          <span
                            key={i}
                            className={
                              i < stars ? styles.starOn : styles.starOff
                            }
                          >
                            <StarIcon size={14} filled={i < stars} />
                          </span>
                        ))}
                      </span>
                      <span className={styles.nodeTitle}>{stage.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <button
              type="button"
              className={styles.prologueReplay}
              onClick={() => {
                setPrologueIndex(0);
                setPrologueLine(0);
                setPhase("prologue");
              }}
            >
            Rever prólogo
          </button>
          {!player.storyUnlocked("support") && (
            <p className={styles.supportNote}>
              <LockIcon size={14} /> Suporte: nível 10 + capítulo 2 (Amber)
            </p>
          )}
        </section>

        <motion.section
          key={selected.id}
          className={styles.detailPanel}
          aria-label={`Fase ${selected.number}`}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div className={styles.detailFigure}>
            {humanArt(selected.humanName) && (
              <img
                src={humanArt(selected.humanName)!}
                alt={selected.humanName ?? ""}
                draggable={false}
                className={styles.humanFigure}
              />
            )}
            <NexianFigure
              name={selected.nexianName}
              stage={selected.opponentStage}
              element={opponent.nexianSquad[0].element}
              flip
              className={styles.figure}
            />
          </div>
          <h2 className={styles.stageTitle}>
            Fase {selected.number} · {selected.title}
          </h2>
          <p className={styles.stageOpponent}>
            {selected.humanName
              ? `${selected.humanName} + ${selected.nexianName}`
              : `${selected.nexianName} (sem parceiro)`}{" "}
            · Nv. {selected.opponentLevel} · Estágio{" "}
            {selected.opponentStage}
          </p>

          <ul className={styles.objectives}>
            {selected.starObjectives.map((objective, i) => (
              <li
                key={objective}
                className={
                  i < selectedStars ? styles.objectiveDone : styles.objectiveTodo
                }
              >
                <StarIcon size={15} filled={i < selectedStars} /> {objective}
              </li>
            ))}
          </ul>

          <div className={styles.rewards}>
            {Object.entries(selected.materials).map(([id, quantity]) => (
              <span key={id} className={styles.rewardChip}>
                {materialById(id)?.name ?? id}
                {quantity > 1 ? ` ×${quantity}` : ""}
              </span>
            ))}
            {selected.unlockLabel && (
              <span className={styles.rewardChip}>{selected.unlockLabel}</span>
            )}
          </div>

          {notice && <p className={styles.notice}>{notice}</p>}
          {energyCost > 0 && (
            <p className={styles.energyNote}>
              <EnergyIcon size={15} /> Repetir custa {energyCost} de energia
            </p>
          )}

          <GameButton
            variant="primary"
            disabled={!selectedUnlocked}
            onClick={() => startStage(selected)}
          >
            {selectedUnlocked ? (
              <>
                <SwordsIcon size={17} />{" "}
                {story.completed.includes(selected.id)
                  ? "Repetir fase"
                  : "Jogar fase"}
              </>
            ) : (
              <>
                <LockIcon size={17} /> Bloqueada
              </>
            )}
          </GameButton>
        </motion.section>
      </main>

      {phase === "dialogue" && line && (
        <div
          className={styles.dialogueOverlay}
          role="dialog"
          aria-modal="true"
          aria-label={`Diálogo da fase ${selected.number}`}
        >
          <motion.div
            className={styles.dialogueCard}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className={styles.dialogueCast} aria-label="Personagens em cena">
              {storyCharactersInLine(line).map((name, i) => (
                <StoryCharacterFigure
                  key={name}
                  name={name}
                  active={name === line.speaker}
                  flip={i % 2 === 1}
                  className={styles.dialogueCharacter}
                />
              ))}
            </div>
            <p className={styles.dialogueSpeaker}>{line.speaker}</p>
            <p className={styles.dialogueText}>{line.text}</p>
            <div className={styles.dialogueActions}>
              <GameButton
                variant="ghost"
                onClick={() => setPhase("battle")}
              >
                Pular
              </GameButton>
              <GameButton
                variant="primary"
                onClick={() => {
                  if (dialogueIndex >= dialogue.length - 1)
                    setPhase("battle");
                  else setDialogueIndex((index) => index + 1);
                }}
              >
                {dialogueIndex >= dialogue.length - 1 ? (
                  <>
                    <SwordsIcon size={16} /> Lutar
                  </>
                ) : (
                  "Continuar"
                )}
              </GameButton>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
