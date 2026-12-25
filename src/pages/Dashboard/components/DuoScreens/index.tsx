import { useState } from "react";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import {
  HUMAN_AMPLIFICATION,
  type HumanStatKey,
} from "../../../../core/entities/Human";
import HumanFigure from "../../../../ui/HumanFigure";
import NexianFigure from "../../../../ui/NexianFigure";
import { ELEMENT_LABELS, PASSIVE_LABELS, PEOPLE_LABELS } from "../../../../ui/labels";
import { GearIcon, HumanIcon, SparkIcon, SwordsIcon, TargetIcon } from "../../../../ui/icons";
import ForgePanel from "./ForgePanel";
import { peoplePassives } from "../../../../data/PeoplePassives";
import { elementalEffectDescription } from "../../../../core/services/ElementalEffects";
import HelpTip from "../../../../ui/HelpTip";
import DeckPanel from "./DeckPanel";
import styles from "./DuoScreens.module.css";

/**
 * Twin screens of the duo (Humberto, 25/12): the home screen
 * keeps the duo together in the center and only offers the two
 * entrances. Each character has its own screen -- character on
 * the left, construction menu on the right, actions in the
 * center. The human builds (relics, forge, points); the nexian
 * fights and evolves (skills, stats, progress).
 */

const HUMAN_STATS: { label: string; key: HumanStatKey }[] = [
  { label: "Precisão", key: "accuracy" },
  { label: "Resistência", key: "resistance" },
  { label: "Crítico", key: "critical" },
];

const NEXIAN_STATS = [
  { label: "HP", key: "hpMax" as const },
  { label: "ATK Físico", key: "physicalAtk" as const },
  { label: "ATK Elemental", key: "elementalAtk" as const },
  { label: "Defesa", key: "def" as const },
  { label: "Velocidade", key: "vel" as const },
  { label: "Resistência", key: "resistance" as const },
  { label: "Crítico", key: "critical" as const },
  { label: "Precisão", key: "accuracy" as const },
];

const GRADES = ["", "I", "II", "III", "IV"];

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
  const unspent = player.humanStats.unspent;
  return (
    <section className={styles.sideMenu} aria-label="A dupla">
      <h2 className={styles.menuTitle}>A Dupla</h2>
      <button type="button" className={styles.accessButton} onClick={() => onOpen("alchemist")}>
        <span className={styles.accessIcon}><HumanIcon size={26} /></span>
        <span className={styles.accessBody}>
          <span className={styles.accessName}>Alquimista</span>
          <span className={styles.accessDesc}>Relíquias · Forja · Decks · Pontos</span>
        </span>
        {unspent > 0 && (
          <span className={styles.badge} aria-label={`${unspent} ponto(s) para distribuir`}>
            {unspent}
          </span>
        )}
      </button>
      <button type="button" className={styles.accessButton} onClick={() => onOpen("nexian")}>
        <span className={styles.accessIcon}><SwordsIcon size={26} /></span>
        <span className={styles.accessBody}>
          <span className={styles.accessName}>{partner.name}</span>
          <span className={styles.accessDesc}>Habilidades · Atributos · Progresso</span>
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

export type AlchemistSection = "relics" | "forge" | "decks" | "points";

export function AlchemistScreen({
  player,
  createPlayer,
  onBack,
  onSwitch,
  initialSection = "points",
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
  onBack: () => void;
  onSwitch: () => void;
  /** Entrada direta vinda do inventário (forja/relíquias). */
  initialSection?: AlchemistSection;
}) {
  const [section, setSection] = useState<AlchemistSection>(initialSection);
  const humanStats = player.humanStats;
  const level = player.activeNexian.level;

  const distribute = (key: HumanStatKey) => {
    if (!player.distributeHumanStatPoint(key)) return;
    createPlayer(player.toProps());
  };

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
        {section === "points" && (
          <div className={styles.centerInner}>
            <h3 className={styles.centerTitle}>Pontos do Alquimista</h3>
            <p className={styles.centerNote}>
              Distribua os pontos de experiência do alquimista para
              upar seu Nexian em batalha.
            </p>
            <p className={styles.unspent}>
              {humanStats.unspent > 0
                ? `${humanStats.unspent} ponto(s) para distribuir`
                : "Sem pontos no momento"}
            </p>
            <ul className={styles.statList}>
              {HUMAN_STATS.map(({ label, key }) => (
                <li key={key} className={styles.statRow}>
                  <span className={styles.statLabel}>{label}</span>
                  <span className={styles.statValue}>+{humanStats[key]}</span>
                  <button
                    type="button"
                    className={styles.addButton}
                    disabled={humanStats.unspent <= 0}
                    aria-label={`Distribuir 1 ponto do humano em ${label}`}
                    onClick={() => distribute(key)}
                  >
                    +
                  </button>
                </li>
              ))}
            </ul>
            <div className={styles.infoBlock}>
              <span className={styles.infoTitle}>Amplificação</span>
              <span>
                Elemental +{HUMAN_AMPLIFICATION.elementalPerCrystal}% por cristal
                (até +{HUMAN_AMPLIFICATION.elementalCap}%)
              </span>
              <span>
                Física +{HUMAN_AMPLIFICATION.physicalPerCrystal}% por cristal
                (até +{HUMAN_AMPLIFICATION.physicalCap}%)
              </span>
            </div>
          </div>
        )}

        {section === "relics" && (
          <div className={styles.centerInner}>
            <h3 className={styles.centerTitle}>Relíquias</h3>
            <p className={styles.centerNote}>
              Monte a build do alquimista com relíquias de precisão,
              crítico, resistência e mais. Os espaços já estão aqui;
              as relíquias chegam numa próxima fase.
            </p>
            <div className={styles.relicSlots}>
              {[0, 1, 2].map((i) => (
                <div key={i} className={styles.relicSlot}>
                  <span className={styles.relicGlyph} aria-hidden="true">✦</span>
                  <span>Espaço {i + 1}</span>
                  <span className={styles.relicEmpty}>vazio</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === "forge" && (
          <ForgePanel player={player} createPlayer={createPlayer} />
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
          { id: "forge", label: "Forja", desc: "Aprimorar cards", icon: <GearIcon size={22} /> },
          { id: "decks", label: "Decks", desc: "Montagem de deck", icon: <SwordsIcon size={22} /> },
          { id: "points", label: "Pontos", desc: "Precisão · Resistência · Crítico", icon: <TargetIcon size={22} /> },
        ]}
      />
    </>
  );
}

export type NexianSection = "skills" | "stats" | "progress";

export function NexianScreen({
  player,
  onBack,
  onSwitch,
  initialSection = "skills",
}: {
  player: Player;
  onBack: () => void;
  onSwitch: () => void;
  /** Entrada direta vinda do inventário (habilidades). */
  initialSection?: NexianSection;
}) {
  const [section, setSection] = useState<NexianSection>(initialSection);
  const nexian = player.activeNexian;
  const expNeeded = nexian.level * 50 + 100;
  const expPercent = Math.min(100, (nexian.exp / expNeeded) * 100);
  const elements = `${ELEMENT_LABELS[nexian.element]}${nexian.secondaryElement ? ` + ${ELEMENT_LABELS[nexian.secondaryElement]}` : ""}`;
  const nextEvolution = nexian.evolutionRequirements.find((r) => r.stage > nexian.stage);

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
          <div className={styles.centerInner}>
            <h3 className={styles.centerTitle}>Habilidades</h3>
            <p className={styles.centerNote}>
              Passiva {PASSIVE_LABELS[nexian.people]} ({PEOPLE_LABELS[nexian.people]}):{" "}
              {peoplePassives[nexian.people].description}
            </p>
            <ul className={styles.skillList}>
              {nexian.skills.map((skill) => (
                <li key={skill.name} className={styles.skillRow}>
                  <span className={styles.skillHead}>
                    <strong>{skill.name}</strong>
                    <span className={styles.skillMeta}>
                      {skill.grade === 0
                        ? "Golpe físico"
                        : `${ELEMENT_LABELS[skill.element]} · Grau ${GRADES[skill.grade]}`}
                      {skill.healPercent
                        ? ` · Cura ${skill.healPercent}%`
                        : ` · ${skill.damage} dano`}
                      {skill.turnCooldown > 0 ? ` · recarga ${skill.turnCooldown}` : ""}
                    </span>
                  </span>
                  <span className={styles.skillEffect}>
                    {skill.effect.description}
                    {skill.grade > 0 && elementalEffectDescription(skill.element)
                      ? ` Elemento: ${elementalEffectDescription(skill.element)}`
                      : ""}
                  </span>
                </li>
              ))}
            </ul>
            {nexian.stage < 3 && (
              <p className={styles.centerNote}>
                Novas técnicas abrem nos próximos estágios de evolução.
              </p>
            )}
          </div>
        )}

        {section === "stats" && (
          <div className={styles.centerInner}>
            <h3 className={styles.centerTitle}>Atributos</h3>
            <div className={styles.statGrid}>
              {NEXIAN_STATS.map(({ label, key }) => (
                <div key={key} className={styles.statSquare}>
                  <span className={styles.statLabel}>{label}</span>
                  <span className={styles.statValue}>{nexian.stats?.[key] ?? "—"}</span>
                </div>
              ))}
            </div>
            <p className={styles.centerNote}>
              Erro final {Math.min(50, Math.max(0, (100 - ((nexian.stats?.accuracy ?? 100) + player.humanStats.accuracy)) * 0.7)).toFixed(1).replace(".", ",")}%
              {" · "}Esquiva {Math.min(50, 0.34 * (nexian.stats?.vel ?? 0) * (1 + nexian.level / 100)).toFixed(1).replace(".", ",")}%
              {" · "}Crítico 1,5× até 50% · Defesa até 50
            </p>
            <p className={styles.centerNote}>
              Precisão, resistência e crítico também recebem os pontos
              distribuídos pelo alquimista.
            </p>
          </div>
        )}

        {section === "progress" && (
          <div className={styles.centerInner}>
            <h3 className={styles.centerTitle}>Progresso</h3>
            <div className={styles.infoBlock}>
              <span className={styles.infoTitle}>Experiência</span>
              <span>Nível {nexian.level} · {nexian.exp} / {expNeeded} EXP</span>
              <span className={styles.expBar}>
                <span className={styles.expFill} style={{ width: `${expPercent}%` }} />
              </span>
            </div>
            <div className={styles.infoBlock}>
              <span className={styles.infoTitle}>Identidade</span>
              <span>
                {PEOPLE_LABELS[nexian.people]} — passiva {PASSIVE_LABELS[nexian.people]}{" "}
                <HelpTip label={`Como funciona a passiva ${PASSIVE_LABELS[nexian.people]}`}>
                  <strong>
                    {PEOPLE_LABELS[nexian.people]} — {PASSIVE_LABELS[nexian.people]}
                  </strong>{" "}
                  {peoplePassives[nexian.people].description}
                </HelpTip>
              </span>
              <span>{peoplePassives[nexian.people].description}</span>
              <span>Elementos: {elements}</span>
              <span>Estágio atual: {nexian.stage}</span>
            </div>
            {nextEvolution ? (
              <div className={styles.infoBlock}>
                <span className={styles.infoTitle}>Próxima evolução</span>
                <span>
                  Estágio {nextEvolution.stage} no nível {nextEvolution.level}
                  {nextEvolution.drop ? ` · pede ${nextEvolution.drop}` : ""}
                </span>
              </div>
            ) : (
              <div className={styles.infoBlock}>
                <span className={styles.infoTitle}>Evolução</span>
                <span>Estágio máximo alcançado.</span>
              </div>
            )}
          </div>
        )}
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
          { id: "stats", label: "Atributos", desc: "Stats do Nexian", icon: <TargetIcon size={22} /> },
          { id: "progress", label: "Progresso", desc: "EXP · Estágio · Evolução", icon: <SwordsIcon size={22} /> },
        ]}
      />
    </>
  );
}
