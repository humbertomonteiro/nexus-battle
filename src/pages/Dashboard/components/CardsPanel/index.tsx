import { useState, useEffect } from "react";
import type { Player } from "../../../../core/entities/Player";
import type { PlayerProps } from "../../../../core/entities/Player";
import type { NexianCard } from "../../../../core/types/CardsTypes";
import CardCollection from "./CardCollection";
import DeckBuilder from "./DeckBuilder";
import styles from "./CardsPanel.module.css";

interface Props {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
}

export default function CardsPanel({ player, createPlayer }: Props) {
  const [deck, setDeck] = useState<NexianCard[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDeck([...player.deckBattle]);
  }, [player.id]);

  const toggle = (card: NexianCard) => {
    setDeck((prev) =>
      prev.some((c) => c.name === card.name)
        ? prev.filter((c) => c.name !== card.name)
        : [...prev, card]
    );
    setSaved(false);
  };

  const save = () => {
    try {
      player.updateDeckBattle(deck);
      createPlayer({
        id: player.id,
        name: player.name,
        nexianSquad: player.nexianSquad,
        deckBattle: player.deckBattle,
        mana: player.mana,
        bag: player.bag,
        nexiansAcquired: player.nexiansAcquired,
        cardsAcquired: player.cardsAcquired,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      // deck inválido
    }
  };

  return (
    <div className={styles.panel}>
      <CardCollection cards={player.cardsAcquired} pendingDeck={deck} onToggle={toggle} />
      <DeckBuilder deck={deck} saved={saved} onRemove={toggle} onSave={save} />
    </div>
  );
}
