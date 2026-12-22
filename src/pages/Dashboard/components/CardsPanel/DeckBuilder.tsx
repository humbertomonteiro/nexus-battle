import { motion } from "framer-motion";
import type { NexianCard } from "../../../../core/types/CardsTypes";
import styles from "./CardsPanel.module.css";

const CARD_ICON: Record<string, string> = {
  rightHand: "⚔️",
  leftHand: "🛡️",
  head: "⛑️",
  chest: "🦺",
  arms: "🧤",
  legs: "🥾",
  protection: "🔰",
};

interface Props {
  deck: NexianCard[];
  saved: boolean;
  onRemove: (card: NexianCard) => void;
  onSave: () => void;
}

export default function DeckBuilder({ deck, saved, onRemove, onSave }: Props) {
  return (
    <div className={styles.deckSection}>
      <h3 className={styles.sectionTitle}>⚔️ DECK ({deck.length})</h3>

      <div className={styles.deckList}>
        {deck.length === 0 ? (
          <p className={styles.deckEmpty}>Selecione cartas da coleção.</p>
        ) : (
          deck.map((card) => (
            <div key={card.name} className={styles.deckItem}>
              <span className={styles.deckItemIcon}>
                {CARD_ICON[card.slot] ?? "🃏"}
              </span>
              <span className={styles.deckItemName}>{card.name}</span>
              <button
                className={styles.deckItemRemove}
                onClick={() => onRemove(card)}
              >
                ✕
              </button>
            </div>
          ))
        )}
      </div>

      <motion.button
        className={`${styles.saveButton} ${saved ? styles.saveButtonSaved : ""}`}
        onClick={onSave}
        disabled={saved}
      >
        {saved ? "✓ SALVO!" : "SALVAR DECK"}
      </motion.button>
    </div>
  );
}
