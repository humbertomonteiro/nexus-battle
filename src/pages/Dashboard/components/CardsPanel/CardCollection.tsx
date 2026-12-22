import Card from "../../../../components/Card";
import type { NexianCard } from "../../../../core/types/CardsTypes";
import styles from "./CardsPanel.module.css";
import { ScrollIcon } from "../../../../ui/icons";

interface Props {
  cards: NexianCard[];
  pendingDeck: NexianCard[];
  onToggle: (card: NexianCard) => void;
}

export default function CardCollection({ cards, pendingDeck, onToggle }: Props) {
  return (
    <div className={styles.collectionWrapper}>
      <h3 className={styles.sectionTitle}><ScrollIcon size={16} /> COLEÇÃO ({cards.length})</h3>
      <div className={styles.scrollArea}>
        <div className={styles.grid}>
          {cards.map((card) => (
            <Card
              key={card.name}
              card={card}
              variant="collection"
              inDeck={pendingDeck.some((c) => c.name === card.name)}
              onClick={() => onToggle(card)}
            />
          ))}
          {cards.length === 0 && (
            <p className={styles.emptyMsg}>Nenhuma carta adquirida ainda.</p>
          )}
        </div>
      </div>
    </div>
  );
}
