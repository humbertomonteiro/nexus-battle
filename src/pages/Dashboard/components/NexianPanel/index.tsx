import { useState } from "react";
import { motion } from "framer-motion";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import {
  HUMAN_AMPLIFICATION,
  HUMAN_STAT_KEYS,
  HUMAN_STAT_POINT_CAPS,
  HUMAN_STAT_POINT_VALUES,
  type HumanStatKey,
} from "../../../../core/entities/Human";
import HumanFigure from "../../../../ui/HumanFigure";
import styles from "./NexianPanel.module.css";
import NexianFigure from "../../../../ui/NexianFigure";
import { PEOPLE_LABELS, ELEMENT_LABELS, STAT_LABELS } from "../../../../ui/labels";
import { StatIcon, TargetIcon } from "../../../../ui/icons";
import GameButton from "../../../../ui/GameButton";

interface Props {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
}

const STATS = [
  { label: "HP",  key: "hpMax" as const },
  { label: "ATK F", key: "physicalAtk" as const },
  { label: "ATK E", key: "elementalAtk" as const },
  { label: "DEF", key: "def"  as const },
  { label: "VEL", key: "vel"  as const },
  { label: "RES", key: "resistance" as const },
  { label: "CRI", key: "critical" as const },
  { label: "PRE", key: "accuracy" as const },
];

export default function NexianPanel({ player, createPlayer }: Props) {
  const squad = player.nexianSquad;
  const [index, setIndex] = useState(0);
  const [pointsOpen, setPointsOpen] = useState(false);
  const nexian = squad[index];
  const humanStats = player.humanStats;

  const distribute = (key: HumanStatKey) => {
    if (!player.distributeHumanStatPoint(key)) return;
    createPlayer(player.toProps());
  };

  const prev = () => setIndex((i) => (i - 1 + squad.length) % squad.length);
  const next = () => setIndex((i) => (i + 1) % squad.length);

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

      {/* Pontos (Humberto, 28/12): saiu do alquimista; botão no
          canto superior direito do painel central do início,
          menu para distribuir em todos os stats com teto. */}
      <GameButton
        variant={humanStats.unspent > 0 ? "primary" : "ghost"}
        className={styles.pointsButton}
        aria-expanded={pointsOpen}
        onClick={() => setPointsOpen((open) => !open)}
      >
        <TargetIcon size={16} />
        Pontos: {humanStats.unspent}
      </GameButton>
      {pointsOpen && (
        <section className={styles.pointsMenu} aria-label="Distribuir pontos">
          <div className={styles.pointsHead}>
            <strong>Pontos</strong>
            <span>{humanStats.unspent} livre(s)</span>
            <button
              type="button"
              className={styles.pointsClose}
              aria-label="Fechar pontos"
              onClick={() => setPointsOpen(false)}
            >
              ✕
            </button>
          </div>
          <ul className={styles.pointsGrid}>
            {HUMAN_STAT_KEYS.map((key) => {
              const spent = humanStats[key];
              const cap = HUMAN_STAT_POINT_CAPS[key];
              return (
                <li key={key} className={styles.pointRow}>
                  <span className={styles.pointIcon}>
                    <StatIcon stat={key} size={16} />
                  </span>
                  <span className={styles.pointBody}>
                    <span className={styles.pointLabel}>{STAT_LABELS[key]}</span>
                    <span className={styles.pointMeta}>
                      +{spent * HUMAN_STAT_POINT_VALUES[key]} · {spent}/{cap}
                    </span>
                  </span>
                  <GameButton
                    variant="icon"
                    small
                    disabled={humanStats.unspent <= 0 || spent >= cap}
                    aria-label={`Distribuir 1 ponto em ${STAT_LABELS[key]}`}
                    onClick={() => distribute(key)}
                  >
                    +
                  </GameButton>
                </li>
              );
            })}
          </ul>
          <p className={styles.pointsNote}>
            Amplificação: elemental +{HUMAN_AMPLIFICATION.elementalPerCrystal}%/cristal
            (até +{HUMAN_AMPLIFICATION.elementalCap}%) · física +
            {HUMAN_AMPLIFICATION.physicalPerCrystal}%/cristal (até +
            {HUMAN_AMPLIFICATION.physicalCap}%)
          </p>
        </section>
      )}

      {/* Center (Humberto, 24/12): nexian + human together in
          the scene, same background; EXP and stats below. The
          alchemist menu is its own right-hand panel. */}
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
