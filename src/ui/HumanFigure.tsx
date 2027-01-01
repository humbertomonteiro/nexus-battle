import { useState } from "react";
import type { HumanGender } from "../core/entities/Human";
import { playerHumanArt } from "./nexianArt";
import styles from "./HumanFigure.module.css";

interface Props {
  gender: HumanGender;
  className?: string;
}

/**
 * The human alchemist standing in the scene (Humberto, 24/12):
 * transparent cutout art like the nexians -- o masculino é o
 * Aren novo, a mesma arte da história (30/12). Until the binary art
 * patch lands, a missing file falls back to a discreet silhouette
 * so the dashboard never shows a broken image.
 */
export default function HumanFigure({ gender, className = "" }: Props) {
  const [missing, setMissing] = useState(false);
  return (
    <div className={`${styles.stage} ${className}`} aria-hidden="true">
      <div className={styles.aura} />
      <div className={styles.ground} />
      {missing ? (
        <svg
          className={styles.silhouette}
          viewBox="0 0 100 200"
          fill="currentColor"
          aria-hidden="true"
        >
          <circle cx="50" cy="26" r="16" />
          <path d="M50 42c14 0 22 8 24 22l6 66-14 4-6-52v62l10 50H58l-8-44-8 44H30l10-50V82l-6 52-14-4 6-66c2-14 10-22 24-22z" />
        </svg>
      ) : (
        <img
          src={playerHumanArt(gender)}
          alt=""
          draggable={false}
          className={styles.figure}
          onError={() => setMissing(true)}
        />
      )}
    </div>
  );
}
