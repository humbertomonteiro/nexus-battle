import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { Player } from "../../../../core/entities/Player";
import type { PlayerProps } from "../../../../core/entities/Player";
import { MAX_DECK_CARDS } from "../../../../core/entities/Player";
import {
  isCorruptedCard,
  type NexianCard,
} from "../../../../core/types/CardsTypes";
import { cardTypeLabel, RARITY_LABELS, SLOT_LABELS } from "../../../../ui/labels";
import Card from "../../../../components/Card";
import CardCollection from "./CardCollection";
import DeckBuilder from "./DeckBuilder";
import styles from "./CardsPanel.module.css";
import { MaterialIcon, MinusIcon, PlusIcon, ReactionIcon } from "../../../../ui/icons";
import { materialById } from "../../../../core/services/Economy";

interface Props {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
  /**
   * Right-column host in the dashboard layout: the "Seu deck" menu
   * portals there, same width as the left menu (Humberto, 24/12).
   * Without a host (tests) the menu renders inline.
   */
  deckHost?: HTMLElement | null;
}

/**
 * Collection + deck building, rebuilt for clarity (Humberto, 23/12):
 * tap a card to see it big, explicit +/- buttons to add/remove copies,
 * deck always visible beside (desktop) or above (mobile) the grid.
 * Save format unchanged -- the existing collection/deck stay valid.
 */
export default function CardsPanel({ player, createPlayer, deckHost }: Props) {
  const [deck, setDeck] = useState<NexianCard[]>(() =>
    [...player.deckBattle].slice(0, MAX_DECK_CARDS)
  );
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState<NexianCard | null>(null);
  const [forgedWarning, setForgedWarning] = useState("");

  const ownedCount = (name: string) =>
    player.cardsAcquired.filter((c) => c.name === name).length;
  const inDeckCount = (name: string) =>
    deck.filter((c) => c.name === name).length;

  const dirty = useMemo(() => {
    const savedNames = [...player.deckBattle].map((c) => c.name).sort();
    const deckNames = deck.map((c) => c.name).sort();
    return savedNames.join("|") !== deckNames.join("|");
  }, [deck, player.deckBattle]);

  const addOne = (card: NexianCard) => {
    if (inDeckCount(card.name) >= ownedCount(card.name)) {
      setNotice(`Você só tem ${ownedCount(card.name)} cópia(s) de ${card.name}.`);
      return;
    }
    if (deck.length >= MAX_DECK_CARDS) {
      setNotice(
        `Deck cheio (${MAX_DECK_CARDS}/${MAX_DECK_CARDS}). Remova uma carta para adicionar outra.`
      );
      return;
    }
    setSaved(false);
    setNotice("");
    setDeck((prev) => [...prev, card]);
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
      createPlayer(player.toProps());
      setSaved(true);
      setNotice("");
      setTimeout(() => setSaved(false), 2500);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Deck inválido.");
    }
  };

  // Spare copies beyond the deck (pending or saved) can dismantle
  // into material -- moved here from the inventory (Humberto, 24/12),
  // beside the duplicate itself. Last copy/deck copies never go.
  const spareCount = (name: string) =>
    ownedCount(name) -
    Math.max(
      1,
      inDeckCount(name),
      player.deckBattle.filter((c) => c.name === name).length
    );

  const dismantle = (card: NexianCard) => {
    // Forged duplicate (Fase 5): dismantling returns only the base
    // material, never the forge cost -- warn once before doing it.
    const forgeLevel = player.cardForge[card.name]?.level ?? 0;
    if (forgeLevel > 0 && forgedWarning !== card.name) {
      setForgedWarning(card.name);
      setNotice(
        `${card.name} tem forja +${forgeLevel}: desmontar devolve só o material base, sem o custo da forja. Toque de novo para confirmar.`
      );
      return;
    }
    setForgedWarning("");
    const gained = player.dismantleDuplicate(card.name);
    if (!gained) {
      setNotice(`Sem cópia sobrando de ${card.name} para desmontar.`);
      return;
    }
    createPlayer(player.toProps());
    setNotice(
      `${card.name} desmontada: +${gained.quantity} ${materialById(gained.materialId)?.name ?? gained.materialId}.`
    );
  };

  const previewInDeck = preview ? inDeckCount(preview.name) : 0;
  const previewOwned = preview ? ownedCount(preview.name) : 0;

  const deckMenu = (
    <DeckBuilder
      deck={deck}
      saved={saved}
      dirty={dirty}
      notice={notice}
      onRemove={removeOne}
      onPreview={setPreview}
      onSave={save}
    />
  );

  return (
    <div className={styles.panel}>
      {deckHost ? createPortal(deckMenu, deckHost) : deckMenu}
      <CardCollection
        cards={player.cardsAcquired}
        pendingDeck={deck}
        deckFull={deck.length >= MAX_DECK_CARDS}
        onAdd={addOne}
        onRemove={removeOne}
        onPreview={setPreview}
        spareCount={spareCount}
        onDismantle={dismantle}
      />

      {/* Portal: a transformed ancestor would become the fixed
          backdrop's containing block and push the details off-screen
          on mobile landscape (Fase 1.2). */}
      {preview &&
        createPortal(
        <div
          className={styles.previewBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label={`Carta ${preview.name}`}
          onClick={() => setPreview(null)}
        >
          <div className={styles.previewBox} onClick={(e) => e.stopPropagation()}>
            <button
              className={styles.previewClose}
              onClick={() => setPreview(null)}
              aria-label="Fechar carta ampliada"
            >
              ✕
            </button>
            <div className={styles.previewCardWrap}>
              <Card card={preview} variant="detail" inDeck={previewInDeck > 0} />
            </div>
            <div className={styles.previewInfo}>
              <h3 className={styles.previewName}>{preview.name}</h3>
              <p className={styles.previewMeta}>
                {cardTypeLabel(preview)} · {RARITY_LABELS[preview.rarity]} ·{" "}
                {SLOT_LABELS[preview.slot]}
                {preview.twoHanded ? " · duas mãos" : ""}
                {preview.reactive ? (
                  <span
                    className={styles.previewReaction}
                    title="Carta de reação — pode ser usada no turno do oponente"
                    aria-label="Carta de reação"
                    role="img"
                  >
                    <ReactionIcon size={18} />
                  </span>
                ) : (
                  ""
                )}
              </p>
              <p className={styles.previewMeta}>
                {isCorruptedCard(preview)
                  ? `Custa ${preview.hpCostPercent}% do HP do parceiro`
                  : `Custa ${preview.manaCost} de mana`}{" "}
                · dura {preview.durationTurns} rounds
              </p>
              <p className={styles.previewDesc}>{preview.description}</p>
              <p className={styles.previewCopies}>
                No deck: {previewInDeck} de {previewOwned} cópia(s) que você tem
              </p>
              <div className={styles.previewActions}>
                <button
                  className={styles.removeBtn}
                  onClick={() => removeOne(preview)}
                  disabled={previewInDeck === 0}
                  aria-label={`Tirar ${preview.name} do deck`}
                  title="Tirar do deck"
                >
                  <MinusIcon size={22} />
                </button>
                <button
                  className={styles.addBtn}
                  onClick={() => addOne(preview)}
                  disabled={
                    previewInDeck >= previewOwned || deck.length >= MAX_DECK_CARDS
                  }
                  aria-label={`Pôr ${preview.name} no deck`}
                  title="Pôr no deck"
                >
                  <PlusIcon size={22} />
                </button>
                {spareCount(preview.name) > 0 && (
                  <button
                    className={styles.dismantleBtn}
                    onClick={() => dismantle(preview)}
                    aria-label={`Desmontar 1 cópia duplicada de ${preview.name}`}
                    title="Desmontar cópia duplicada (vira material)"
                  >
                    <MaterialIcon size={20} /> Desmontar
                  </button>
                )}
              </div>
              {notice && (
                <p className={styles.deckNotice} role="alert">{notice}</p>
              )}
            </div>
          </div>
        </div>,
        document.body
        )}
    </div>
  );
}
