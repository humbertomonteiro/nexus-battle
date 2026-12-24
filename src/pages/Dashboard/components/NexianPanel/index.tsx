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
      {/* Slider */}
      <div className={styles.slider}>
        {squad.length > 1 ? (
          <button className={styles.arrow} onClick={prev}>‹</button>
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
          <button className={styles.arrow} onClick={next}>›</button>
        ) : (
          <div className={styles.arrowPlaceholder} />
        )}
      </div>

      {/* Dots */}
      {squad.length > 1 && (
        <div className={styles.dots}>
          {squad.map((_, i) => (
            <button
              key={i}
              className={`${styles.dot} ${i === index ? styles.dotActive : ""}`}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
      )}

      {/* Info */}
      <div className={styles.info}>
        <h2 className={styles.name}>{nexian.name}</h2>

        <div className={styles.tags}>
          <span className={styles.tag} data-type="race">{PEOPLE_LABELS[nexian.people]}</span>
          <span className={styles.tag} data-type="element">{ELEMENT_LABELS[nexian.element]}{nexian.secondaryElement ? ` + ${ELEMENT_LABELS[nexian.secondaryElement]}` : ""}</span>
          <span className={styles.tag} data-type="stage">ESTÁGIO {nexian.stage}</span>
        </div>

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

        {/* Human profile (Fase 3): the stat points belong to the
            HUMAN — it is the human who raises the partner's stats,
            applied in battle as a bonus, not nexian attributes. */}
        <section className={styles.humanSection} aria-label="Perfil do humano">
          <div className={styles.humanHead}>
            <strong>
              Humano · {player.name} · Nv. {nexian.level}
            </strong>
            {humanStats.unspent > 0 && (
              <span className={styles.humanUnspent}>
                {humanStats.unspent} ponto(s) para distribuir
              </span>
            )}
          </div>
          <p className={styles.humanNote}>
            É o humano quem aumenta os stats do parceiro: os pontos
            abaixo são do humano e entram em batalha como bônus.
          </p>
          <div className={styles.humanStats}>
            {HUMAN_STATS.map(({ label, key }) => (
              <div key={key} className={styles.humanStat}>
                <span className={styles.statLabel}>{label}</span>
                <span className={styles.statValue}>+{humanStats[key]}</span>
                <button
                  type="button"
                  className={styles.humanAdd}
                  disabled={humanStats.unspent <= 0}
                  aria-label={`Distribuir 1 ponto do humano em ${label}`}
                  onClick={() => distribute(key)}
                >
                  +
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
