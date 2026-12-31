import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { usePlayer } from "../../contexts/PlayerContext";
import BattleArena from "../BattleArena";
import GameHeader from "../../ui/GameHeader";
import GameButton from "../../ui/GameButton";
import NexianFigure from "../../ui/NexianFigure";
import StorySpeech from "../../ui/StorySpeech";
import { humanArt } from "../../ui/nexianArt";
import { setMusicTheme } from "../../ui/battleSounds";
import {
  EnergyIcon,
  ExitIcon,
  LockIcon,
  MapIcon,
  SwordsIcon,
  StarIcon,
  ArrowDownIcon,
  ArrowUpIcon,
} from "../../ui/icons";
import { materialById } from "../../core/services/Economy";
import { emptyRelicState } from "../../core/services/Relics";
import {
  STORY_CHAPTER1,
  STORY_CHAPTER2,
  STORY_CHAPTER3,
  STORY_CHAPTER4,
  STORY_STAGES,
  STORY_PROLOGUE,
  storyEnergyCost,
  storyOpponent,
  storyPlayerDeck,
  personalizeStoryText,
  storyCastOf,
  storyStageComingSoon,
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
  const [searchParams] = useSearchParams();
  const autoStageRef = useRef(false);
  const [selected, setSelected] = useState<StoryStageDef>(() => {
    const firstOpen =
      STORY_STAGES.find(
        (stage) =>
          !storyStageComingSoon(stage) &&
          !(player?.story.completed ?? []).includes(stage.id)
      ) ?? STORY_STAGES[4];
    return firstOpen;
  });
  const [phase, setPhase] = useState<
    "prologue" | "map" | "dialogue" | "battle"
  >(() => (player && !player.story.prologueSeen ? "prologue" : "map"));
  const [prologueIndex, setPrologueIndex] = useState(0);
  // Passo dentro da cena: resumo, descida, falas, brilho e
  // fechamento são caixas separadas (suspense Humberto 30/12).
  const [prologueStep, setPrologueStep] = useState(0);
  const [dialogueIndex, setDialogueIndex] = useState(-1);
  const [battleKey, setBattleKey] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [objectivesOpen, setObjectivesOpen] = useState(false);
  const detailRef = useRef<HTMLElement | null>(null);
  const playerLoadedRef = useRef(false);

  // O save carrega depois do primeiro render: sem isto, jogo novo
  // caía direto no mapa e pulava o prólogo cânone.
  useEffect(() => {
    if (!player || playerLoadedRef.current) return;
    playerLoadedRef.current = true;
    const firstOpen =
      STORY_STAGES.find(
        (stage) =>
          !storyStageComingSoon(stage) &&
          !player.story.completed.includes(stage.id)
      ) ?? STORY_STAGES[4];
    setSelected(firstOpen);
    if (!player.story.prologueSeen) setPhase("prologue");
  }, [player]);

  // Música da história: calma no mapa/prólogo, tensão no
  // diálogo e no suspense do ritual (chamado e vínculo).
  useEffect(() => {
    if (phase === "dialogue") setMusicTheme("tension");
    else if (phase === "prologue") {
      const screen = STORY_PROLOGUE[prologueIndex];
      setMusicTheme(
        screen.ignisArrival || screen.glowName ? "tension" : "story"
      );
    } else if (phase === "map") setMusicTheme("story");
  }, [phase, prologueIndex]);

  useEffect(() => {
    setObjectivesOpen(false);
    if (detailRef.current) detailRef.current.scrollTop = 0;
  }, [selected.id]);

  const opponent = useMemo(
    () => storyOpponent(selected),
    // battleKey força oponente novo na repetição.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selected, battleKey]
  );

  const payEnergy = (stage: StoryStageDef): boolean => {
    if (!player) return false;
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
    if (!player || !storyStageUnlocked(player.story, stage)) return;
    setNotice(null);
    if (!payEnergy(stage)) return;
    setSelected(stage);
    setDialogueIndex(-1);
    // Sem tutorial (31/12): missão sem explicação — entra
    // direto na batalha, sem diálogo nem interrupção.
    setPhase(player.story.tutorialSkipped ? "battle" : "dialogue");
  };

  // Tutorial 1 direto para a fase 2 (?fase=2): entra no
  // diálogo sem clicar no mapa (Humberto, 31/12). Só uma vez
  // e só se a fase estiver liberada.
  useEffect(() => {
    if (!player || autoStageRef.current) return;
    const wanted = Number(searchParams.get("fase"));
    if (!Number.isInteger(wanted) || wanted < 1) return;
    const stage = STORY_STAGES.find((entry) => entry.number === wanted);
    if (!stage || !storyStageUnlocked(player.story, stage)) return;
    autoStageRef.current = true;
    startStage(stage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player, searchParams]);

  if (!player) {
    return <div className={styles.loading}>CARREGANDO HISTÓRIA...</div>;
  }

  const story = player.story;
  const selectedUnlocked = storyStageUnlocked(story, selected);
  const selectedStars = story.stars[selected.id] ?? 0;
  const energyCost = storyEnergyCost(story, selected);

  const repeatStage = () => {
    setNotice(null);
    if (!payEnergy(selected)) return;
    setBattleKey((key) => key + 1);
    setPhase("battle");
  };

  const following = STORY_STAGES[selected.number] ?? null;
  const nextStage =
    following && !storyStageComingSoon(following) ? following : null;

  const finishPrologue = () => {
    player.markPrologueSeen();
    createPlayer(player.toProps());
    setPhase("map");
  };

  if (phase === "prologue") {
    const screen = STORY_PROLOGUE[prologueIndex];
    // Caixas separadas por tempo da cena (suspense 30/12):
    // resumo -> descida do Ignis -> falas -> brilho do Aren ->
    // resumo de fechamento. Quadro só de diálogo entra na fala.
    type PrologueBeat =
      | { kind: "summary" | "arrival" | "glow" | "closing"; text: string }
      | { kind: "line"; line: (typeof screen.dialogue)[number] };
    const beats: PrologueBeat[] = [
      ...(screen.text
        ? [{ kind: "summary" as const, text: screen.text }]
        : []),
      ...(screen.arrivalText
        ? [{ kind: "arrival" as const, text: screen.arrivalText }]
        : []),
      ...screen.dialogue.map((line) => ({ kind: "line" as const, line })),
      ...(screen.glowText
        ? [{ kind: "glow" as const, text: screen.glowText }]
        : []),
      ...(screen.closingText
        ? [{ kind: "closing" as const, text: screen.closingText }]
        : []),
    ];
    const beat = beats[Math.min(prologueStep, beats.length - 1)];
    const line = beat.kind === "line" ? beat.line : null;
    // Suspense: no resumo do chamado a cena escurece, só a
    // Pedra brilha e o Ignis ainda não entrou em tela.
    const suspense = Boolean(screen.ignisArrival) && beat.kind === "summary";
    const cast = suspense
      ? screen.characters.filter((name) => name !== "Ignis")
      : screen.characters;
    const lastScene = prologueIndex >= STORY_PROLOGUE.length - 1;
    const last = lastScene && prologueStep >= beats.length - 1;
    return (
      <div
        className={styles.prologue}
        style={{
          backgroundImage: `url(${screen.background}), url(/assets/historia/arena-academia.webp)`,
        }}
      >
        <div
          className={`${styles.prologueShade} ${
            suspense ? styles.prologueShadeSuspense : ""
          }`}
        />
        {suspense && <div className={styles.stoneGlow} aria-hidden="true" />}
        <div className={styles.prologueStage}>
          <StorySpeech
            key={screen.title}
            line={line}
            cast={cast}
            arrivalName={
              screen.ignisArrival && beat.kind !== "summary"
                ? "Ignis"
                : undefined
            }
            glowName={
              screen.glowName &&
              (beat.kind === "glow" || beat.kind === "closing")
                ? screen.glowName
                : undefined
            }
          />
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
          {beat.kind !== "line" && (
            <p
              className={styles.prologueText}
              data-prologue-beat={beat.kind}
            >
              {personalizeStoryText(beat.text, player.name)}
            </p>
          )}
          <div className={styles.dialogueActions}>
            <GameButton variant="ghost" onClick={finishPrologue}>
              Pular introdução
            </GameButton>
            <GameButton
              variant="primary"
              onClick={() => {
                if (last) finishPrologue();
                else if (prologueStep < beats.length - 1)
                  setPrologueStep((step) => step + 1);
                else {
                  setPrologueStep(0);
                  setPrologueIndex((index) => index + 1);
                }
              }}
            >
              {last ? "Começar capítulo 1" : "Continuar"}
            </GameButton>
          </div>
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
          deckBattle: player.story.tutorialSkipped
            ? props.deckBattle
            : storyPlayerDeck(selected, props.deckBattle),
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
          replay: player.story.completed.includes(selected.id),
          noTutorial: player.story.tutorialSkipped,
        }}
        onRematch={repeatStage}
        onChooseOpponent={() => setPhase("map")}
        onLeaveBattle={() => setPhase("map")}
      />
    );
  }

  const dialogue = selected.dialogueBefore;
  const line =
    dialogueIndex >= 0
      ? dialogue[Math.min(dialogueIndex, dialogue.length - 1)]
      : null;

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
            { chapter: 4, stages: STORY_CHAPTER4, sub: "O renegado" },
          ].map(({ chapter, stages, sub }) => {
            const comingSoon = stages.every(storyStageComingSoon);
            return (
            <div key={chapter}>
              <h1 className={styles.chapterTitle}>
                <MapIcon size={22} /> Capítulo {chapter}
              </h1>
              <p className={styles.chapterSub}>
                {comingSoon ? (
                  "Em breve"
                ) : (
                  <>
                    {sub} · ★{" "}
                    {stages.reduce(
                      (total, stage) => total + (story.stars[stage.id] ?? 0),
                      0
                    )}
                    /{stages.length * 3}
                    {story.starChestsClaimed.includes(chapter)
                      ? " · baú do capítulo ganho"
                      : " · 3★ em tudo ganha o baú do capítulo"}
                  </>
                )}
              </p>
              <div className={styles.path}>
                {stages.map((stage) => {
                  const unlocked = storyStageUnlocked(story, stage);
                  const soon = storyStageComingSoon(stage);
                  const stars = story.stars[stage.id] ?? 0;
                  const done = story.completed.includes(stage.id);
                  const isCurrent = unlocked && !done;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      disabled={!unlocked}
                      aria-pressed={selected.id === stage.id}
                      aria-label={`Fase ${stage.number}: ${
                        soon ? "Em breve" : stage.title
                      }${unlocked ? "" : " (bloqueada)"}`}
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
                      <span className={styles.nodeTitle}>
                        {soon ? "Em breve" : stage.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            );
          })}

          <button
              type="button"
              className={styles.prologueReplay}
              onClick={() => {
                setPrologueIndex(0);
                setPrologueStep(0);
                setPhase("prologue");
              }}
            >
            Rever introdução
          </button>
          {!player.storyUnlocked("support") && (
            <p className={styles.supportNote}>
              <LockIcon size={14} /> Suporte: nível 10 + capítulo 2 (Amber)
            </p>
          )}
        </section>

        <motion.section
          ref={detailRef}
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

          <button
            type="button"
            className={styles.starsToggle}
            aria-expanded={objectivesOpen}
            aria-label="Ver o que fazer para ganhar as três estrelas"
            onClick={() => setObjectivesOpen((open) => !open)}
          >
            {[0, 1, 2].map((i) => (
              <span key={i} className={i < selectedStars ? styles.starOn : styles.starOff}>
                <StarIcon size={18} filled={i < selectedStars} />
              </span>
            ))}
            {objectivesOpen ? <ArrowUpIcon size={16} /> : <ArrowDownIcon size={16} />}
          </button>
          {objectivesOpen && (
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
          )}

          <div className={styles.rewards}>
            {Object.entries(selected.materials).map(([id, quantity]) => (
              <span key={id} className={styles.rewardChip}>
                {materialById(id)?.name ?? id}
                {quantity > 1 ? ` ×${quantity}` : ""}
              </span>
            ))}
            {(selected.rewardCards ?? []).map((name) => (
              <span key={name} className={styles.rewardChip}>{name}</span>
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

          <div className={styles.startWrap}>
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
                <LockIcon size={17} />{" "}
                {storyStageComingSoon(selected) ? "Em breve" : "Bloqueada"}
              </>
            )}
          </GameButton>
          </div>
        </motion.section>
      </main>

      {phase === "dialogue" && (
        <div
          className={styles.dialogueOverlay}
          role="dialog"
          aria-modal="true"
          aria-label={`Diálogo da fase ${selected.number}`}
          style={{
            backgroundImage: `linear-gradient(180deg, transparent 20%, rgba(0,0,0,0.72)), url(${selected.background}), url(/assets/historia/arena-academia.webp)`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <div className={styles.dialogueStage}>
            <StorySpeech line={line} cast={storyCastOf(dialogue)} />
            <motion.div
              className={styles.dialogueCard}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
            {dialogueIndex < 0 && (
              <>
                <h2 className={styles.dialogueTitle}>
                  Fase {selected.number} · {selected.title}
                </h2>
                <p className={styles.dialogueSummary}>
                  {personalizeStoryText(selected.summaryBefore, player.name)}
                </p>
              </>
            )}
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
                ) : dialogueIndex < 0 ? (
                  "Ouvir a conversa"
                ) : (
                  "Continuar"
                )}
              </GameButton>
            </div>
            </motion.div>
          </div>
        </div>
      )}
    </div>
  );
}
