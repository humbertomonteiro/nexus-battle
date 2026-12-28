import { useState } from "react";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import HumanFigure from "../../../../ui/HumanFigure";
import NexianFigure from "../../../../ui/NexianFigure";
import { ELEMENT_LABELS, PEOPLE_LABELS } from "../../../../ui/labels";
import { GearIcon, HumanIcon, SparkIcon, SwordsIcon, GradeIcon } from "../../../../ui/icons";
import ForgePanel from "./ForgePanel";
import DeckPanel from "./DeckPanel";
import RelicPanel from "./RelicPanel";
import AttributePanel from "./AttributePanel";
import SkillPanel from "./SkillPanel";
import ProgressPanel from "./ProgressPanel";
import styles from "./DuoScreens.module.css";

/**
 * Twin screens of the duo (Humberto, 25/12): the home screen
 * keeps the duo together in the center and only offers the two
 * entrances. Each character has its own screen -- character on
 * the left, construction menu on the right, actions in the
 * center. The human builds (relics, forge, decks); points live
 * on the home center panel (28/12); the nexian
 * fights and evolves (skills, stats, progress).
 */

/** Right menu of the home screen: the two entrances of the duo. */
export function DuoAccess({
  player,
  onOpen,
  onTraining,
}: {
  player: Player;
  onOpen: (screen: "alchemist" | "nexian") => void;
  onTraining: () => void;
}) {
  const partner = player.activeNexian;
  return (
    <section className={styles.sideMenu} aria-label="A dupla">
      <h2 className={styles.menuTitle}>A Dupla</h2>
      <button type="button" className={styles.accessButton} onClick={() => onOpen("alchemist")}>
        <span className={styles.accessIcon}><HumanIcon size={26} /></span>
        <span className={styles.accessBody}>
          <span className={styles.accessName}>Alquimista</span>
          <span className={styles.accessDesc}>Relíquias · Forja · Decks</span>
        </span>
      </button>
      <button type="button" className={styles.accessButton} onClick={() => onOpen("nexian")}>
        <span className={styles.accessIcon}><SwordsIcon size={26} /></span>
        <span className={styles.accessBody}>
          <span className={styles.accessName}>{partner.name}</span>
          <span className={styles.accessDesc}>Habilidades · Treinamento · Progresso</span>
        </span>
      </button>
      <p className={styles.menuNote}>
        O humano constrói e equipa; o Nexian luta e evolui.
      </p>
      {/* Botao vermelho de Treino por ultimo no menu direito
          (Humberto, 25/12), mantendo o destaque de placa. */}
      <button type="button" onClick={onTraining} className={`${styles.accessButton} ${styles.trainingLink}`}>
        <span className={styles.trainingIcon}><SwordsIcon size={26} /></span>
        <span className={styles.accessBody}>
          <span className={styles.trainingTitle}>TREINO</span>
          <span className={styles.trainingDesc}>
            Iniciar combate de treino com {partner.name}
          </span>
        </span>
      </button>
    </section>
  );
}

function SideMenu({
  title,
  options,
  active,
  onSelect,
  onBack,
  switchLabel,
  onSwitch,
}: {
  title: string;
  options: { id: string; label: string; desc: string; icon: React.ReactNode }[];
  active: string;
  onSelect: (id: string) => void;
  onBack: () => void;
  switchLabel: string;
  onSwitch: () => void;
}) {
  return (
    <nav className={styles.sideMenu} aria-label={title}>
      {/* Voltar + trocar direto para o outro personagem (Humberto, 25/12). */}
      <div className={styles.backRow}>
        <button type="button" className={styles.backButton} onClick={onBack}>
          ‹ Voltar
        </button>
        <button type="button" className={styles.backButton} onClick={onSwitch}>
          {switchLabel} ›
        </button>
      </div>
      <h2 className={styles.menuTitle}>{title}</h2>
      {options.map(({ id, label, desc, icon }) => (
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
            <span className={styles.accessDesc}>{desc}</span>
          </span>
        </button>
      ))}
    </nav>
  );
}

export type AlchemistSection = "relics" | "forge" | "decks";

export function AlchemistScreen({
  player,
  createPlayer,
  onBack,
  onSwitch,
  initialSection = "relics",
  section: controlledSection,
  onSectionChange,
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
  onBack: () => void;
  onSwitch: () => void;
  /** Entrada direta vinda do inventário (forja/relíquias). */
  initialSection?: AlchemistSection;
  /** Seção controlada pelo Dashboard (breadcrumb/última aba). */
  section?: AlchemistSection;
  onSectionChange?: (section: AlchemistSection) => void;
}) {
  const [ownSection, setOwnSection] = useState<AlchemistSection>(initialSection);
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
            <HumanFigure gender={player.humanGender} className={styles.characterFigure} />
          )}
        </div>
        <h2 className={styles.characterName}>{player.name}</h2>
        <p className={styles.characterMeta}>Alquimista · Nv. {level}</p>
        <p className={styles.characterMeta}>
          Parceiro de {player.activeNexian.name}
        </p>
      </section>

      <section className={styles.centerContent} aria-label="Responsabilidades do alquimista">
        {section === "relics" && (
          <RelicPanel player={player} createPlayer={createPlayer} />
        )}

        {section === "forge" && (
          <ForgePanel player={player} createPlayer={createPlayer} onGoRelics={() => setSection("relics")} />
        )}

        {section === "decks" && (
          <DeckPanel player={player} createPlayer={createPlayer} />
        )}
      </section>

      <SideMenu
        title="Alquimista"
        active={section}
        onSelect={(id) => setSection(id as AlchemistSection)}
        onBack={onBack}
        switchLabel={player.activeNexian.name}
        onSwitch={onSwitch}
        options={[
          { id: "relics", label: "Relíquias", desc: "Build do humano", icon: <SparkIcon size={22} /> },
          { id: "forge", label: "Forja", desc: "Aprimorar, construir, fundir", icon: <GearIcon size={22} /> },
          { id: "decks", label: "Decks", desc: "Montagem de deck", icon: <SwordsIcon size={22} /> },
        ]}
      />
    </>
  );
}

export type NexianSection = "skills" | "stats" | "progress";

export function NexianScreen({
  player,
  createPlayer,
  onBack,
  onSwitch,
  initialSection = "skills",
  section: controlledSection,
  onSectionChange,
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
  onBack: () => void;
  onSwitch: () => void;
  /** Entrada direta vinda do inventário (habilidades). */
  initialSection?: NexianSection;
  /** Seção controlada pelo Dashboard (breadcrumb/última aba). */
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

  return (
    <>
      <section className={styles.characterPanel} aria-label={nexian.name}>
        <div className={styles.characterScene}>
          <NexianFigure
            name={nexian.name}
            stage={nexian.stage}
            element={nexian.element}
            className={styles.characterFigure}
          />
        </div>
        <h2 className={styles.characterName}>{nexian.name}</h2>
        <p className={styles.characterMeta}>
          {PEOPLE_LABELS[nexian.people]} · {elements}
        </p>
        <p className={styles.characterMeta}>
          Estágio {nexian.stage} · Nv. {nexian.level}
        </p>
      </section>

      <section className={styles.centerContent} aria-label={`Construção de ${nexian.name}`}>
        {section === "skills" && (
          <SkillPanel player={player} createPlayer={createPlayer} />
        )}

        {section === "stats" && (
          <AttributePanel player={player} createPlayer={createPlayer} />
        )}

        {section === "progress" && <ProgressPanel player={player} />}
      </section>

      <SideMenu
        title={nexian.name}
        active={section}
        onSelect={(id) => setSection(id as NexianSection)}
        onBack={onBack}
        switchLabel="Alquimista"
        onSwitch={onSwitch}
        options={[
          { id: "skills", label: "Habilidades", desc: "Técnicas em batalha", icon: <SparkIcon size={22} /> },
          { id: "stats", label: "Treinamento", desc: "Break de 30% · Cadeados", icon: <GradeIcon size={22} /> },
          { id: "progress", label: "Progresso", desc: "Base · Build · Final", icon: <SwordsIcon size={22} /> },
        ]}
      />
    </>
  );
}
