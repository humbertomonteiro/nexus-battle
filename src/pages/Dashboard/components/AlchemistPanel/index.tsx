import type { Player, PlayerProps } from "../../../../core/entities/Player";
import {
  HUMAN_AMPLIFICATION,
  type HumanStatKey,
} from "../../../../core/entities/Human";
import styles from "./AlchemistPanel.module.css";

interface Props {
  player: Player;
  createPlayer?: (props: PlayerProps) => void;
}

const HUMAN_STATS: { label: string; key: HumanStatKey }[] = [
  { label: "Precisão", key: "accuracy" },
  { label: "Resistência", key: "resistance" },
  { label: "Crítico", key: "critical" },
];

/**
 * Alchemist menu (Humberto, 24/12): its own right-hand panel,
 * separated like the left menu -- the center keeps only the duo
 * in the scene, EXP and the nexian stat squares. Points belong
 * to the human; artifact slots wait for Fase 6.5.
 */
export default function AlchemistPanel({ player, createPlayer }: Props) {
  const humanStats = player.humanStats;
  const level = player.activeNexian.level;

  const distribute = (key: HumanStatKey) => {
    if (!player.distributeHumanStatPoint(key)) return;
    createPlayer?.(player.toProps());
  };

  return (
    <section className={styles.panel} aria-label="Menu do alquimista">
      <div className={styles.head}>
        <strong>Alquimista · {player.name}</strong>
        <span className={styles.level}>Nv. {level}</span>
      </div>
      <p className={styles.note}>
        Distribua os pontos de experiência do alquimista para
        upar seu Nexian em batalha.
      </p>
      {humanStats.unspent > 0 ? (
        <p className={styles.unspent}>
          {humanStats.unspent} ponto(s) para distribuir
        </p>
      ) : (
        <p className={styles.unspent}>Sem pontos no momento</p>
      )}
      <ul className={styles.stats}>
        {HUMAN_STATS.map(({ label, key }) => (
          <li key={key} className={styles.stat}>
            <span className={styles.statLabel}>{label}</span>
            <span className={styles.statValue}>+{humanStats[key]}</span>
            <button
              type="button"
              className={styles.add}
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
        <span className={styles.sectionTitle}>Amplificação</span>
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
        <span className={styles.sectionTitle}>Artefatos</span>
        <div className={styles.artifactSlots}>
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={styles.artifactSlot}
              aria-label={`Espaço de artefato ${i + 1} vazio`}
            >
              ✦
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
