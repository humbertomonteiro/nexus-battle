import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Card from "../components/Card";
import { isCorruptedCard, type NexianCard } from "../core/types/CardsTypes";
import { BiologicalIdentityIcon } from "./icons";
import { biologicalIdentityOf } from "./labels";
import styles from "./CardZoom.module.css";

/**
 * Standard card zoom (Humberto, 25/12): the inventory/library
 * zoom is the pattern everywhere a card enlarges -- library,
 * forge, deck building. Enlarged card with name, meta and the
 * written effect beside it; extra content (forge percent and
 * affixes, dismantle action) comes as children below the
 * effect, in the same meta voice. Closes on ✕, Escape and
 * backdrop.
 */
export default function CardZoom({
  card,
  heading,
  meta,
  effects,
  onClose,
  children,
}: {
  card: NexianCard;
  heading: string;
  meta?: string;
  effects?: string[];
  onClose: () => void;
  children?: ReactNode;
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
      aria-label={`Carta ${card.name}`}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.box} onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className={styles.close}
          onClick={onClose}
          aria-label="Fechar carta ampliada"
        >
          ✕
        </button>
        <div className={styles.cardWrap}>
          <Card card={card} variant="detail" />
        </div>
        <div className={styles.info}>
          <h3 className={styles.name}>
            {isCorruptedCard(card) && (
              <BiologicalIdentityIcon
                people={biologicalIdentityOf(card).people}
                element={biologicalIdentityOf(card).element}
                kind={biologicalIdentityOf(card).kind}
                size={20}
              />
            )}{" "}
            {heading}
          </h3>
          {meta && <p className={styles.meta}>{meta}</p>}
          {effects && effects.length > 0 && (
            <ul className={styles.effects} aria-label={`Efeito de ${card.name}`}>
              {effects.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
