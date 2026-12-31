import type { CSSProperties } from "react";
import type { SkillGrade, SkillRarity } from "../core/types/NexianTypes";
import styles from "./SkillFx.module.css";
import { SWAP_FX_DURATION, TRAIN_FX_DURATION } from "./skillFxDurations";

/**
 * Animação de habilidade (Humberto, 31/12): trocar e treinar têm
 * efeitos DIFERENTES de propósito.
 * - Troca: explosão radial a partir do orbe na cor da raridade
 *   sorteada — comum simples (flash + poucas faíscas), rara com
 *   anel, lendária com anel duplo e mais partículas, elite com
 *   raios dourados. Quanto maior a raridade, maior o efeito.
 * - Treino: colunas de luz douradas subindo pela placa, mais
 *   colunas e faíscas conforme o grau novo (II < III < IV).
 * Reduced-motion encurta e simplifica, nunca apaga o retorno.
 */

const SWAP_PARTICLES: Record<SkillRarity, number> = {
  common: 6,
  rare: 14,
  legendary: 24,
  elite: 36,
};

export default function SkillFx({
  kind,
  rarity,
  grade,
}: {
  kind: "swap" | "train";
  rarity: SkillRarity;
  grade: SkillGrade;
}) {
  if (kind === "swap") {
    const particles = SWAP_PARTICLES[rarity];
    return (
      <span
        className={`${styles.fx} ${styles.swap}`}
        data-skill-fx="swap"
        data-rarity={rarity}
        aria-hidden="true"
        style={
          { "--fx-duration": `${SWAP_FX_DURATION[rarity]}ms` } as CSSProperties
        }
      >
        <span className={styles.flash} />
        {rarity !== "common" && <span className={styles.ring} />}
        {(rarity === "legendary" || rarity === "elite") && (
          <span className={`${styles.ring} ${styles.ringOuter}`} />
        )}
        {rarity === "elite" && <span className={styles.rays} />}
        {Array.from({ length: particles }, (_, i) => (
          <span
            key={i}
            className={styles.particle}
            data-fx-particle=""
            style={
              {
                "--angle": `${(360 / particles) * i + (i % 3) * 7}deg`,
                "--dist": `${70 + (i % 4) * 26}px`,
                "--delay": `${(i % 5) * 35}ms`,
              } as CSSProperties
            }
          />
        ))}
      </span>
    );
  }

  const pillars = grade + 2;
  const sparks = grade * 6;
  return (
    <span
      className={`${styles.fx} ${styles.train}`}
      data-skill-fx="train"
      data-grade={grade}
      aria-hidden="true"
      style={{ "--fx-duration": `${TRAIN_FX_DURATION}ms` } as CSSProperties}
    >
      <span className={styles.riseGlow} />
      {Array.from({ length: pillars }, (_, i) => (
        <span
          key={`p${i}`}
          className={styles.pillar}
          data-fx-pillar=""
          style={
            {
              "--x": `${((i + 0.5) / pillars) * 100}%`,
              "--delay": `${i * 90}ms`,
            } as CSSProperties
          }
        />
      ))}
      {Array.from({ length: sparks }, (_, i) => (
        <span
          key={`s${i}`}
          className={styles.spark}
          data-fx-particle=""
          style={
            {
              "--x": `${8 + ((i * 37) % 84)}%`,
              "--delay": `${(i % 6) * 110}ms`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}
