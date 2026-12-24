import { useState } from "react";
import { motion } from "framer-motion";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import type { HumanStatKey } from "../../../../core/entities/Human";
import styles from "./NexianPanel.module.css";
import NexianFigure from "../../../../ui/NexianFigure";
import { PEOPLE_LABELS, ELEMENT_LABELS } from "../../../../ui/labels";

interface Props {
  player: Player;
  createPlayer?: (props: PlayerProps) => void;
}

const HUMAN_STATS: { label: string; key: HumanStatKey }[] = [
  { label: "Precisão", key: "accuracy" },
  { label: "Resistência", key: "resistance" },
  { label: "Crítico", key: "critical" },
];

const STATS = [
  { label: "HP",  key: "hpMax" as const },
  { label: "ATK F", key: "physicalAtk" as const },
  { label: "ATK E", key: "elementalAtk" as const },
  { label: "DEF", key: "def"  as const },
  { label: "VEL", key: "vel"  as const },
  { label: "RES", key: "resistanceElemental" as const },
  { label: "CRI", key: "critical" as const },
  { label: "PRE", key: "accuracy" as const },
];

export default function NexianPanel({ player, createPlayer }: Props) {
  const squad = player.nexianSquad;
  const [index, setIndex] = useState(0);
  const [humanOpen, setHumanOpen] = useState(false);
  const nexian = squad[index];

  const prev = () => setIndex((i) => (i - 1 + squad.length) % squad.length);
  const next = () => setIndex((i) => (i + 1) % squad.length);

  const humanStats = player.humanStats;
  const distribute = (key: HumanStatKey) => {
    if (!player.distributeHumanStatPoint(key)) return;
    createPlayer?.({
      id: player.id,
      name: player.name,
      nexianSquad: player.nexianSquad,
      deckBattle: player.deckBattle,
      mana: player.mana,
      bag: player.bag,
      nexiansAcquired: player.nexiansAcquired,
      cardsAcquired: player.cardsAcquired,
      battleWins: player.battleWins,
      humanLevel: player.humanLevel,
      humanStats: player.humanStats,
    });
  };

  const expNeeded = nexian.level * 50 + 100;
  const expPercent = Math.min(100, (nexian.exp / expNeeded) * 100);

  return (
    <div className={styles.wrapper}>
      {/* Name + people/elements/stage ABOVE the nexian (Humberto,
          24/12); EXP and stat squares stay below. */}
      <header className={styles.head}>
        <h2 className={styles.name}>{nexian.name}</h2>
        <div className={styles.tags}>
          <span className={styles.tag} data-type="race">{PEOPLE_LABELS[nexian.people]}</span>
          <span className={styles.tag} data-type="element">{ELEMENT_LABELS[nexian.element]}{nexian.secondaryElement ? ` + ${ELEMENT_LABELS[nexian.secondaryElement]}` : ""}</span>
          <span className={styles.tag} data-type="stage">ESTÁGIO {nexian.stage}</span>
        </div>
      </header>

      {/* Menu icon: the human points live hidden behind it, opening
          on the right side of the nexian. Badge = unspent points. */}
      <button
        type="button"
        className={styles.humanMenuButton}
        aria-expanded={humanOpen}
        aria-label={
          humanOpen
            ? "Fechar distribuição de pontos do humano"
            : "Abrir distribuição de pontos do humano"
        }
        onClick={() => setHumanOpen((o) => !o)}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
        {humanStats.unspent > 0 && (
          <span className={styles.humanBadge}>{humanStats.unspent}</span>
        )}
      </button>

      {/* Stage: scene background covers the whole central area;
          the nexian stands left, leaving the right side free. */}
      <div className={styles.stage}>
        {squad.length > 1 ? (
          <button className={styles.arrow} onClick={prev} aria-label="Nexian anterior">‹</button>
        ) : (
          <div className={styles.arrowPlaceholder} />
        )}

        <motion.div
          key={nexian.name}
          className={styles.scene}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
        >
          <NexianFigure
            name={nexian.name}
            stage={nexian.stage}
            element={nexian.element}
            className={styles.figure}
          />
        </motion.div>

        {squad.length > 1 ? (
          <button className={styles.arrow} onClick={next} aria-label="Próximo nexian">›</button>
        ) : (
          <div className={styles.arrowPlaceholder} />
        )}

        {/* Human points panel (Fase 3): points belong to the HUMAN.
            Built to receive more human build options later. */}
        {humanOpen && (
          <section className={styles.humanPanel} aria-label="Distribuição de pontos do humano">
            <div className={styles.humanHead}>
              <strong>Humano · {player.name} · Nv. {nexian.level}</strong>
              <button
                type="button"
                className={styles.humanClose}
                aria-label="Fechar"
                onClick={() => setHumanOpen(false)}
              >
                ✕
              </button>
            </div>
            <p className={styles.humanNote}>
              Distribua os pontos de experiência do alquimista para
              upar seu Nexian em batalha.
            </p>
            {humanStats.unspent > 0 ? (
              <p className={styles.humanUnspent}>
                {humanStats.unspent} ponto(s) para distribuir
              </p>
            ) : (
              <p className={styles.humanUnspent}>Sem pontos no momento</p>
            )}
            <ul className={styles.humanStats}>
              {HUMAN_STATS.map(({ label, key }) => (
                <li key={key} className={styles.humanStat}>
                  <span className={styles.humanStatLabel}>{label}</span>
                  <span className={styles.humanStatValue}>+{humanStats[key]}</span>
                  <button
                    type="button"
                    className={styles.humanAdd}
                    disabled={humanStats.unspent <= 0}
                    aria-label={`Distribuir 1 ponto do humano em ${label}`}
                    onClick={() => distribute(key)}
                  >
                    +
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {squad.length > 1 && (
        <div className={styles.dots}>
          {squad.map((_, i) => (
            <button
              key={i}
              className={`${styles.dot} ${i === index ? styles.dotActive : ""}`}
              onClick={() => setIndex(i)}
              aria-label={`Nexian ${i + 1}`}
            />
          ))}
        </div>
      )}

      {/* EXP + stat squares below, well distributed. */}
      <div className={styles.info}>
        <div className={styles.expSection}>
          <div className={styles.expHeader}>
            <span>EXP</span>
            <span className={styles.expValue}>{nexian.exp} / {expNeeded}</span>
          </div>
          <div className={styles.expBar}>
            <motion.div
              className={styles.expFill}
              initial={{ width: 0 }}
              animate={{ width: `${expPercent}%` }}
              transition={{ duration: 0.8 }}
            />
          </div>
        </div>

        <div className={styles.stats}>
          {STATS.map(({ label, key }) => (
            <div key={label} className={styles.stat}>
              <span className={styles.statLabel}>{label}</span>
              <span className={styles.statValue}>{nexian.stats?.[key] ?? "—"}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
