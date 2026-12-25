import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Card from "../components/Card";
import type { NexianCard } from "../core/types/CardsTypes";
import styles from "./CardZoom.module.css";

/**
 * Reusable card zoom (Humberto, 25/12): enlarged card with the
 * details BESIDE it, not below. Side-by-side on desktop and on
 * mobile landscape; only a narrow portrait stacks details under
 * the card. Any screen can reuse it: pass the card, a heading
 * and the detail content as children.
 */
export default function CardZoom({
  card,
  heading,
  onClose,
  children,
}: {
  card: NexianCard;
  heading: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={`Card ${card.name} ampliado`}
      onClick={onClose}
    >
      <div className={styles.box} onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className={styles.close}
          onClick={onClose}
          aria-label="Fechar card ampliado"
        >
          ✕
        </button>
        <div className={styles.cardWrap}>
          <Card card={card} variant="detail" />
        </div>
        <div className={styles.details}>
          <h3 className={styles.heading}>{heading}</h3>
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
