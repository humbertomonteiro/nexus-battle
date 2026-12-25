import { useEffect } from "react";
import GameButton from "./GameButton";
import HelpTip from "./HelpTip";
import styles from "./DismantleConfirm.module.css";

/**
 * Dismantle confirm notice (Humberto, 25/12): the dismantle
 * action is icon-only, so tapping it opens this notice --
 * "Deseja realmente desmontar esse card?" with a "?" beside it
 * explaining what dismantling is, for a player who does not
 * know yet. Shared by deck building and the inventory library:
 * one standard everywhere.
 */
export default function DismantleConfirm({
  cardName,
  onCancel,
  onConfirm,
}: {
  cardName: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className={styles.backdrop} onClick={onCancel}>
      <div
        className={styles.box}
        role="alertdialog"
        aria-label={`Desmontar ${cardName}`}
        onClick={(e) => e.stopPropagation()}
      >
        <p className={styles.text}>
          Deseja realmente desmontar esse card?
          <HelpTip label="O que é desmontar">
            Desmontar transforma uma cópia sobrando do card em material
            de forja. A última cópia e as cópias que estão nos decks
            nunca desmontam. Se o card tem forja, devolve só o material
            base, sem o custo da forja.
          </HelpTip>
        </p>
        <p className={styles.card}>{cardName}</p>
        <div className={styles.actions}>
          <GameButton variant="ghost" onClick={onCancel}>
            Cancelar
          </GameButton>
          <GameButton variant="primary" onClick={onConfirm}>
            Desmontar
          </GameButton>
        </div>
      </div>
    </div>
  );
}
