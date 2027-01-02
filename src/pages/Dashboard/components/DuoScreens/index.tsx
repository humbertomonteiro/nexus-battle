import { useCallback, useRef, useState } from "react";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import HumanFigure from "../../../../ui/HumanFigure";
import NexianFigure from "../../../../ui/NexianFigure";
import { ELEMENT_LABELS, PEOPLE_LABELS } from "../../../../ui/labels";
import {
  DeckIcon,
  LockIcon,
  MapIcon,
  RelicTypeIcon,
  SparkIcon,
  SwordsIcon,
  GradeIcon,
} from "../../../../ui/icons";
import ForgePanel from "./ForgePanel";
import DeckPanel from "./DeckPanel";
import RelicPanel from "./RelicPanel";
import AttributePanel from "./AttributePanel";
import SkillPanel from "./SkillPanel";
import ProgressPanel from "./ProgressPanel";
import EvolutionPanel from "./EvolutionPanel";
import EvolutionFx from "./EvolutionFx";
import type { EvolutionFxState } from "../../../../ui/EvolutionFx";
import styles from "./DuoScreens.module.css";
import { trainingUnlocked } from "../../../../core/services/StoryMode";

/**
 * Twin screens of the duo (Humberto, 25/12): the home screen
 * keeps the duo together in the center, bigger and without
 * name/stats, and its right menu holds only the Battle button
 * (28/12 -- Battle left the left rail). Each character has its
 * own screen -- character on the left, construction menu on
 * the right (no back/switch: the left rail does that), actions
 * in the center. The human builds (relics, forge, decks);
 * points live on the home center panel; the nexian fights and
 * evolves (skills, stats, progress, permanent evolution).
 */

/** Right menu of the home screen: História + Batalha (Fase 11). */
export function DuoAccess({
  player,
  onTraining,
  onStory,
}: {
  player: Player;
  onTraining: () => void;
  onStory: () => void;
}) {
  const partner = player.activeNexian;
  return (
    <section
      className={`${styles.sideMenu} ${styles.homeMenu}`}
      aria-label="Menu do início"
    >
      <button
        type="button"
        onClick={onStory}
        className={`${styles.accessButton} ${styles.trainingLink}`}
      >
        <span className={styles.trainingIcon}>
          <MapIcon size={26} />
        </span>
        <span className={styles.accessBody}>
          <span className={styles.trainingTitle}>HISTÓRIA</span>
          <span className={styles.trainingDesc}>
            Capítulo 1 · Academia das Escamas Eternas
          </span>
        </span>
      </button>
      {/* Treinamento só depois do segundo nó (31/12): antes
          disso o botão nem existe no início. */}
      {trainingUnlocked(player.story) && (
        <button
          type="button"
          onClick={onTraining}
          className={`${styles.accessButton} ${styles.trainingLink}`}
        >
          <span className={styles.trainingIcon}>
            <SwordsIcon size={26} />
          </span>
          <span className={styles.accessBody}>
            <span className={styles.trainingTitle}>BATALHA</span>
            <span className={styles.trainingDesc}>
              Iniciar combate de treino com {partner.name}
            </span>
          </span>
        </button>
      )}
    </section>
  );
}

function SideMenu({
  title,
  options,
  active,
  onSelect,
}: {
  title: string;
  options: { id: string; label: string; icon: React.ReactNode }[];
  active: string;
  onSelect: (id: string) => void;
}) {
  return (
    <nav className={styles.sideMenu} aria-label={title}>
      {/* Sem voltar/trocar (Humberto, 28/12): o rail da
          esquerda já leva a qualquer área. */}
      <h2 className={styles.menuTitle}>{title}</h2>
      {/* {options.map(({ id, label, desc, icon }) => ( */}
      {options.map(({ id, label, icon }) => (
        <button
          key={id}
          type="button"
          className={`${styles.menuButton} ${active === id ? styles.menuButtonActive : ""}`}
          onClick={() => onSelect(id)}
          aria-pressed={active === id}
        >
          <span className={styles.accessIcon}>{icon}</span>
          <span className={styles.accessBody}>
            <span className={styles.accessName}>{label}</span>
          </span>
        </button>
      ))}
    </nav>
  );
}

export type AlchemistSection = "relics" | "forge" | "decks";

/** Sistema ainda travado na história (Fase 11): cadeado honesto. */
function StoryLocked({ title, hint }: { title: string; hint: string }) {
  return (
    <div className={styles.storyLocked} role="note">
      <span className={styles.storyLockedIcon}>
        <LockIcon size={34} />
      </span>
      <h3 className={styles.storyLockedTitle}>{title}</h3>
      <p className={styles.storyLockedHint}>{hint}</p>
    </div>
  );
}

export function AlchemistScreen({
  player,
  createPlayer,
  initialSection = "relics",
  section: controlledSection,
  onSectionChange,
  storyGuideStep = null,
  storyGuideCardChosen = false,
  onStoryGuideCardChosen,
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
  storyGuideStep?: number | null;
  storyGuideCardChosen?: boolean;
  onStoryGuideCardChosen?: () => void;
  /** Entrada direta vinda do inventário (forja/relíquias). */
  initialSection?: AlchemistSection;
  /** Seção controlada pelo Dashboard (última aba lembrada). */
  section?: AlchemistSection;
  onSectionChange?: (section: AlchemistSection) => void;
}) {
  const [ownSection, setOwnSection] =
    useState<AlchemistSection>(initialSection);
  const section = controlledSection ?? ownSection;
  const setSection = (next: AlchemistSection) => {
    setOwnSection(next);
    onSectionChange?.(next);
  };
  const level = player.activeNexian.level;

  return (
    <>
      <section className={styles.characterPanel} aria-label="Alquimista">
        <div className={styles.characterScene}>
          {player.humanGender && (
            <HumanFigure
              gender={player.humanGender}
              className={styles.characterFigure}
            />
          )}
        </div>
        <h2 className={styles.characterName}>{player.displayName}</h2>
        <p className={styles.characterMeta}>Alquimista · Nv. {level}</p>
        <p className={styles.characterMeta}>
          Parceiro de {player.activeNexian.name}
        </p>
      </section>

      <section
        className={styles.centerContent}
        aria-label="Responsabilidades do alquimista"
      >
        {section === "relics" &&
          (player.storyUnlocked("relics") ? (
            <RelicPanel player={player} createPlayer={createPlayer} />
          ) : (
            <StoryLocked
              title="Relíquias"
              hint="Abre na missão 2 da história, com o professor Edran."
            />
          ))}

        {section === "forge" &&
          (player.storyUnlocked("forgeImprove") ? (
            <ForgePanel
              player={player}
              createPlayer={createPlayer}
              onGoRelics={() => setSection("relics")}
              storyGuideStep={storyGuideStep}
              storyGuideCardChosen={storyGuideCardChosen}
              onStoryGuideCardChosen={onStoryGuideCardChosen}
            />
          ) : (
            <StoryLocked
              title="Forja"
              hint="Abre na missão 2 da história, depois do duelo com Kael."
            />
          ))}

        {section === "decks" &&
          (player.storyUnlocked("deck") ? (
            <DeckPanel player={player} createPlayer={createPlayer} />
          ) : (
            <StoryLocked
              title="Decks"
              hint="Abre na missão 1 da história, depois do treino com Mira."
            />
          ))}
      </section>

      <SideMenu
        title="Alquimista"
        active={section}
        onSelect={(id) => setSection(id as AlchemistSection)}
        options={[
          { id: "relics", label: "Relíquias", icon: <RelicTypeIcon type="gauntlet" size={22} /> },
          { id: "forge", label: "Forja", icon: <RelicTypeIcon type="hammer" size={22} /> },
          { id: "decks", label: "Decks", icon: <DeckIcon size={22} /> },
        ]}
      />
    </>
  );
}

export type NexianSection = "skills" | "stats" | "progress" | "evolution";

export function NexianScreen({
  player,
  createPlayer,
  initialSection = "skills",
  section: controlledSection,
  onSectionChange,
  storySkillGuideStep = null,
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
  storySkillGuideStep?: number | null;
  /** Entrada direta vinda do inventário (habilidades). */
  initialSection?: NexianSection;
  /** Seção controlada pelo Dashboard (última aba lembrada). */
  section?: NexianSection;
  onSectionChange?: (section: NexianSection) => void;
}) {
  const [ownSection, setOwnSection] = useState<NexianSection>(initialSection);
  const section = controlledSection ?? ownSection;
  const setSection = (next: NexianSection) => {
    setOwnSection(next);
    onSectionChange?.(next);
  };
  const nexian = player.activeNexian;
  const elements = `${ELEMENT_LABELS[nexian.element]}${nexian.secondaryElement ? ` + ${ELEMENT_LABELS[nexian.secondaryElement]}` : ""}`;
  const characterFigureRef = useRef<HTMLDivElement>(null);
  const [evolutionFx, setEvolutionFx] = useState<EvolutionFxState | null>(
    null
  );
  const startEvolutionFx = useCallback(
    (fromStage: number, toStage: number) => {
      const rect = characterFigureRef.current?.getBoundingClientRect();
      if (!rect) return;
      setEvolutionFx({
        fromStage,
        toStage,
        origin: {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        },
        key: Date.now(),
      });
    },
    []
  );
  const finishEvolutionFx = useCallback(() => setEvolutionFx(null), []);

  return (
    <>
      <section
        className={`${styles.characterPanel} ${styles.nexianCharacterPanel}`}
        aria-label={nexian.name}
        data-nexian-side-stage={nexian.stage}
      >
        <div className={styles.characterScene}>
          <div
            ref={characterFigureRef}
            className={`${styles.characterFigureWrap} ${styles.nexianFigureWrap} ${
              styles[`nexianSideStage${Math.min(4, Math.max(1, nexian.stage))}`]
            } ${evolutionFx ? styles.characterFigureHidden : ""}`}
            data-evolving={evolutionFx ? "true" : undefined}
          >
            <NexianFigure
              name={nexian.name}
              stage={nexian.stage}
              element={nexian.element}
              className={styles.characterFigure}
            />
          </div>
        </div>
        <h2 className={styles.characterName}>{nexian.name}</h2>
        <p className={styles.characterMeta}>
          {PEOPLE_LABELS[nexian.people]} · {elements}
        </p>
        <p className={styles.characterMeta}>
          Estágio {nexian.stage} · Nv. {nexian.level}
        </p>
      </section>

      <section
        className={styles.centerContent}
        aria-label={`Construção de ${nexian.name}`}
      >
        {section === "skills" && (
          <SkillPanel player={player} createPlayer={createPlayer} storyGuideStep={storySkillGuideStep} />
        )}

        {section === "stats" && (
          <AttributePanel player={player} createPlayer={createPlayer} />
        )}

        {section === "progress" && <ProgressPanel player={player} />}

        {section === "evolution" && (
          <EvolutionPanel
            player={player}
            createPlayer={createPlayer}
            onEvolutionFx={startEvolutionFx}
          />
        )}
      </section>

      <SideMenu
        title={nexian.name}
        active={section}
        onSelect={(id) => setSection(id as NexianSection)}
        options={[
          {
            id: "skills",
            label: "Habilidades",
            icon: <SparkIcon size={22} />,
          },
          {
            id: "stats",
            label: "Treinar",
            icon: <GradeIcon size={22} />,
          },
          {
            id: "progress",
            label: "Progresso",
            icon: <SwordsIcon size={22} />,
          },
          {
            id: "evolution",
            label: "Evolução",
            icon: <SparkIcon size={22} />,
          },
        ]}
      />

      {evolutionFx && (
        <EvolutionFx
          key={evolutionFx.key}
          name={nexian.name}
          element={nexian.element}
          fx={evolutionFx}
          onDone={finishEvolutionFx}
        />
      )}
    </>
  );
}
