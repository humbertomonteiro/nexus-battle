import type { CSSProperties } from "react";
import type { RelicGrade } from "../core/services/Relics";
import styles from "./RelicGradeFx.module.css";
import { RELIC_GRADE_FX_DURATION } from "./relicGradeFxDurations";

/**
 * Animação de melhorar grau da relíquia (Humberto, 31/12):
 * mesmo padrão do treino de habilidade — colunas de luz
 * douradas subindo pelo círculo, mais colunas e faíscas
 * conforme o grau novo (II < III), anel saindo do disco e
 * anel duplo no grau III. Reduced-motion encurta e
 * simplifica, nunca apaga o retorno.
 */
export default function RelicGradeFx({ grade }: { grade: RelicGrade }) {
  const pillars = grade + 2;
  const sparks = grade * 6;
  return (
    <span
      className={styles.fx}
      data-relic-fx="grade"
      data-grade={grade}
      aria-hidden="true"
      style={
        {
          "--fx-duration": `${RELIC_GRADE_FX_DURATION[grade] ?? 1150}ms`,
        } as CSSProperties
      }
    >
      <span className={styles.riseGlow} />
      <span className={styles.ring} />
      {grade === 3 && <span className={`${styles.ring} ${styles.ringOuter}`} />}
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
