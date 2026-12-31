import type { Element } from "../core/types/Types";
import {
  hasCutoutArt,
  nexianArt,
  nexianPoseScaleVar,
  nexianPoseWide,
  handleNexianArtError,
} from "./nexianArt";
import styles from "./NexianFigure.module.css";

interface Props {
  name: string;
  stage?: number;
  element: Element;
  /** Mirror the figure so rivals face each other. */
  flip?: boolean;
  /** Extra class from the screen for sizing/placement. */
  className?: string;
  /**
   * Escala da pose larga (Drakony deitado) só no palco da
   * batalha (Humberto, 31/12): em diálogo, menu da missão e
   * resto do game ele volta ao tamanho que estava.
   */
  battlePose?: boolean;
}

/**
 * A nexian standing in the scene instead of framed in a box
 * (Humberto, 23/12: "como são imagens sem bg podemos ajustar para o
 * design ficar melhor").
 *
 * Cutout art (transparent WebP, Ignis so far) stands free on the
 * ground with an element aura behind and a contact shadow below.
 * Painted JPG portraits get a soft radial mask so their rectangular
 * edges dissolve into the medieval-dark scene until their own
 * cutout art exists.
 */
export default function NexianFigure({
  name,
  stage = 1,
  element,
  flip = false,
  className = "",
  battlePose = false,
}: Props) {
  const cutout = hasCutoutArt(name);
  const wide = battlePose && nexianPoseWide(name);
  return (
    <div
      className={`${styles.stage} ${className}`}
      data-element={element}
      data-cutout={cutout ? "true" : "false"}
      data-pose={wide ? "wide" : "tall"}
      style={
        {
          "--pose-scale": wide ? nexianPoseScaleVar(name) : "1",
        } as React.CSSProperties
      }
    >
      <div className={styles.aura} aria-hidden="true" />
      <div className={styles.ground} aria-hidden="true" />
      <img
        src={nexianArt(name, stage)}
        onError={(e) => handleNexianArtError(e, name)}
        alt={name}
        draggable={false}
        className={`${styles.figure} ${cutout ? styles.cutout : styles.painted} ${
          flip ? styles.flip : ""
        }`}
      />
    </div>
  );
}
