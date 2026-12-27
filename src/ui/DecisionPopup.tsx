import { useEffect, useState } from "react";
import GameButton from "./GameButton";
import styles from "./DecisionPopup.module.css";

/**
 * Decision popup (Humberto, 27/12): reusable centered box for
 * the moments that really need a decision or a visible result
 * -- not every decision in the game. Optional "não mostrar
 * novamente" checkbox; the caller decides where it applies and
 * persists the choice. Without onCancel it is a result box with
 * a single button.
 */
export default function DecisionPopup({
  title,
  text,
  confirmLabel,
  cancelLabel = "Voltar",
  dontShowAgainLabel,
  onCancel,
  onConfirm,
}: {
  title: string;
  text: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** When set, shows the "não mostrar novamente" checkbox. */
  dontShowAgainLabel?: string;
  onCancel?: () => void;
  onConfirm: (dontShowAgain: boolean) => void;
}) {
  const [dontShowAgain, setDontShowAgain] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") (onCancel ?? (() => onConfirm(false)))();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onCancel]);

  return (
    <div
      className={styles.backdrop}
      onClick={onCancel ?? (() => onConfirm(false))}
    >
      <div
        className={styles.box}
        role="alertdialog"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <p className={styles.title}>{title}</p>
        <p className={styles.text}>{text}</p>
        {dontShowAgainLabel && (
          <label className={styles.dontShow}>
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
            />
            {dontShowAgainLabel}
          </label>
        )}
        <div className={styles.actions}>
          {onCancel && (
            <GameButton variant="ghost" onClick={onCancel}>
              {cancelLabel}
            </GameButton>
          )}
          <GameButton
            variant="primary"
            onClick={() => onConfirm(dontShowAgain)}
          >
            {confirmLabel}
          </GameButton>
        </div>
      </div>
    </div>
  );
}
