import { motion } from "framer-motion";
import type { NexianCard } from "../../../../core/types/CardsTypes";
import { MAX_DECK_CARDS } from "../../../../core/entities/Player";
import styles from "./CardsPanel.module.css";
import { FamilyIcon, SwordsIcon } from "../../../../ui/icons";
import { FAMILY_LABELS } from "../../../../ui/labels";

interface Props {
  deck: NexianCard[];
  saved: boolean;
  notice: string;
  onRemove: (card: NexianCard) => void;
  onSave: () => void;
}

export default function DeckBuilder({ deck, saved, notice, onRemove, onSave }: Props) {
  return (
    <div className={styles.deckSection}>
      <h3 className={styles.sectionTitle}>
        <SwordsIcon size={16} /> DECK ({deck.length}/{MAX_DECK_CARDS})
      </h3>
      {notice && <p className={styles.deckNotice} role="alert">{notice}</p>}

      <div className={styles.deckList}>
        {deck.length === 0 ? (
          <p className={styles.deckEmpty}>Selecione cartas da coleção.</p>
        ) : (
          deck.map((card, index) => (
            <div key={`${card.name}-${index}`} className={styles.deckItem}>
              <span className={styles.deckItemIcon} title={FAMILY_LABELS[card.family]}>
                <FamilyIcon family={card.family} size={18} />
              </span>
              <span className={styles.deckItemName}>{card.name}</span>
              <span
                className={styles.deckItemCost}
                title={
                  card.family === "corrupted"
                    ? `Custo ${card.hpCostPercent}% de HP`
                    : `Custo ${card.manaCost} de mana`
                }
              >
                {card.family === "corrupted"
                  ? `${card.hpCostPercent}% HP`
                  : card.manaCost}
              </span>
              <button
                className={styles.deckItemRemove}
                onClick={() => onRemove(card)}
                aria-label={`Remover ${card.name} do deck`}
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
