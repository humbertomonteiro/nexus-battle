import { useEffect, useMemo } from "react";
import type { Element } from "../core/types/Types";
import NexianFigure from "./NexianFigure";
import styles from "./EvolutionFx.module.css";

/**
 * Evolução permanente em cena (Humberto, 28/12): quem evolui é o
 * nexian do painel esquerdo. Ele vem para a frente da tela, as
 * luzes giram, a arte troca no meio e ele volta para o canto.
 * O clone nasce exatamente sobre a figura da esquerda (rect
 * medido) e retorna para o mesmo rect; a figura real fica oculta
 * durante o voo para não duplicar.
 */
export interface EvolutionFxState {
  fromStage: number;
  toStage: number;
  origin: { left: number; top: number; width: number; height: number };
  key: number;
}

export default function EvolutionFx({
  name,
  element,
  fx,
  onDone,
  flip = false,
  caption,
  durationMs,
  battlePose = false,
}: {
  name: string;
  element: Element;
  fx: EvolutionFxState;
  onDone: () => void;
  flip?: boolean;
  caption?: string;
  durationMs?: number;
  /** Pose larga só no palco da batalha (31/12). */
  battlePose?: boolean;
}) {
  const reduced = useMemo(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    []
  );

  useEffect(() => {
    const timer = window.setTimeout(onDone, durationMs ?? (reduced ? 1900 : 3400));
    return () => window.clearTimeout(timer);
  }, [fx.key, onDone, reduced, durationMs]);

  const { origin } = fx;
  const viewportWidth =
    typeof window === "undefined" ? 1280 : window.innerWidth;
  const viewportHeight =
    typeof window === "undefined" ? 800 : window.innerHeight;
  const targetHeight = Math.min(viewportHeight * 0.86, 720);
  const scale = Math.max(
    1,
    Math.min(2.4, targetHeight / Math.max(origin.height, 1))
  );
  const dx = viewportWidth / 2 - (origin.left + origin.width / 2);
  const dy = viewportHeight * 0.46 - (origin.top + origin.height / 2);

  return (
    <div
      className={styles.overlay}
      role="status"
      aria-label={`${name} evoluindo do estágio ${fx.fromStage} para o ${fx.toStage}`}
      data-evolution-fx={`${fx.fromStage}-${fx.toStage}`}
      style={
        durationMs
          ? ({ "--evolution-fx-duration": `${durationMs}ms` } as React.CSSProperties)
          : undefined
      }
    >
      <div className={styles.veil} aria-hidden="true" />
      <div
        className={styles.traveler}
        style={
          {
            left: origin.left,
            top: origin.top,
            width: origin.width,
            height: origin.height,
            "--fx-dx": `${dx}px`,
            "--fx-dy": `${dy}px`,
            "--fx-scale": scale,
          } as React.CSSProperties
        }
      >
        <div className={styles.lights} aria-hidden="true">
          <span className={styles.rays} />
          <span className={styles.ring} />
          <span className={styles.ringTwo} />
          <span className={styles.glow} />
          {Array.from({ length: 10 }, (_, i) => (
            <span
              key={i}
              className={styles.spark}
              style={{ "--spark": i } as React.CSSProperties}
            />
          ))}
        </div>
        <div className={`${styles.figureLayer} ${styles.figureOld}`}>
          <NexianFigure
            battlePose={battlePose}
            name={name}
            stage={fx.fromStage}
            element={element}
            flip={flip}
            className={styles.figure}
          />
        </div>
        <div className={`${styles.figureLayer} ${styles.figureNew}`}>
          <NexianFigure
            battlePose={battlePose}
            name={name}
            stage={fx.toStage}
            element={element}
            flip={flip}
            className={styles.figure}
          />
        </div>
      </div>
      <p className={styles.caption}>
        {caption ?? `${name} · Estágio ${fx.toStage}`}
      </p>
    </div>
  );
}
