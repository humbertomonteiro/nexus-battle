import { useState, useEffect } from "react";
import type { Player } from "../../../../core/entities/Player";
import type { PlayerProps } from "../../../../core/entities/Player";
import { MAX_DECK_CARDS } from "../../../../core/entities/Player";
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
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setDeck([...player.deckBattle].slice(0, MAX_DECK_CARDS));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player.id]);

  const toggle = (card: NexianCard) => {
    setSaved(false);
    setDeck((prev) => {
      const inDeck = prev.filter((c) => c.name === card.name).length;
      const owned = player.cardsAcquired.filter(
        (c) => c.name === card.name
      ).length;
      if (inDeck >= owned) {
        setNotice("");
        return prev.filter((c) => c.name !== card.name);
      }
      if (prev.length >= MAX_DECK_CARDS) {
        setNotice(
          `Deck cheio: no máximo ${MAX_DECK_CARDS} cartas. Remova uma para adicionar outra.`
        );
        return prev;
      }
      setNotice("");
      return [...prev, card];
    });
  };

  const removeOne = (card: NexianCard) => {
    setSaved(false);
    setNotice("");
    setDeck((prev) => {
      const index = prev.map((c) => c.name).lastIndexOf(card.name);
      return index === -1 ? prev : prev.filter((_, i) => i !== index);
    });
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
        battleWins: player.battleWins,
        humanLevel: player.humanLevel,
      });
      setSaved(true);
      setNotice("");
      setTimeout(() => setSaved(false), 2000);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Deck inválido.");
    }
  };

  return (
    <div className={styles.panel}>
      <CardCollection
        cards={player.cardsAcquired}
        pendingDeck={deck}
        onToggle={toggle}
      />
      <DeckBuilder
        deck={deck}
        saved={saved}
        notice={notice}
        onRemove={removeOne}
        onSave={save}
      />
    </div>
  );
}
