import { useState } from "react";
import { motion } from "framer-motion";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import {
  HUMAN_AMPLIFICATION,
  type HumanStatKey,
} from "../../../../core/entities/Human";
import HumanFigure from "../../../../ui/HumanFigure";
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
  const nexian = squad[index];

  const prev = () => setIndex((i) => (i - 1 + squad.length) % squad.length);
  const next = () => setIndex((i) => (i + 1) % squad.length);

  const humanStats = player.humanStats;
  const distribute = (key: HumanStatKey) => {
    if (!player.distributeHumanStatPoint(key)) return;
    createPlayer?.(player.toProps());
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
          <div className={styles.duo}>
            <NexianFigure
              name={nexian.name}
              stage={nexian.stage}
              element={nexian.element}
              className={`${styles.figure} ${styles[`stage${Math.min(3, nexian.stage)}`]}`}
            />
            {player.humanGender && (
              <HumanFigure gender={player.humanGender} className={styles.humanFigure} />
            )}
          </div>
        </motion.div>

        {squad.length > 1 ? (
          <button className={styles.arrow} onClick={next} aria-label="Próximo nexian">›</button>
        ) : (
          <div className={styles.arrowPlaceholder} />
        )}

        {/* Alchemist panel (Humberto, 24/12): fixed on the whole
            right side -- points, amplification and artifact slots.
            The old menu icon is gone. */}
        <section className={styles.humanPanel} aria-label="Painel do alquimista">
          <div className={styles.humanHead}>
            <strong>Alquimista · {player.name}</strong>
            <span className={styles.humanLevel}>Nv. {nexian.level}</span>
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
          <div className={styles.amplification}>
            <span className={styles.amplificationTitle}>Amplificação</span>
            <span>
              Elemental +{HUMAN_AMPLIFICATION.elementalPerCrystal}% por cristal
              (até +{HUMAN_AMPLIFICATION.elementalCap}%)
            </span>
            <span>
              Física +{HUMAN_AMPLIFICATION.physicalPerCrystal}% por cristal
              (até +{HUMAN_AMPLIFICATION.physicalCap}%)
            </span>
          </div>
          <div className={styles.artifacts}>
            <span className={styles.amplificationTitle}>Artefatos</span>
            <div className={styles.artifactSlots}>
              {[0, 1, 2].map((i) => (
                <span key={i} className={styles.artifactSlot} aria-label={`Espaço de artefato ${i + 1} vazio`}>
                  ✦
                </span>
              ))}
            </div>
          </div>
        </section>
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
