import { useEffect, useRef, useState } from "react";
import {
  sortChestItems,
  type RewardChestItem,
} from "./rewardChestItems";
import GameButton from "./GameButton";
import { playBattleSound } from "./battleSounds";
import styles from "./RewardChest.module.css";

/**
 * Baú de recompensas (Humberto, 31/12): recompensa com 3 ou
 * mais itens diferentes vira cerimônia — toque abre, os itens
 * saem um por um do mais comum para o mais raro (o melhor por
 * último) e só depois do RECOLHER o box mostra o próximo
 * passo. Toque durante a sequência pula para a grade completa.
 * A recompensa já entrou no inventário antes da animação:
 * fechar no meio não perde nem duplica nada.
 */
export default function RewardChest({
  items,
  onCollect,
}: {
  items: RewardChestItem[];
  onCollect: () => void;
}) {
  const sorted = sortChestItems(items);
  const [open, setOpen] = useState(false);
  const [revealed, setRevealed] = useState(0);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    },
    []
  );

  const skip = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    setRevealed(sorted.length);
  };

  const openChest = () => {
    if (open) {
      skip();
      return;
    }
    setOpen(true);
    playBattleSound("forgeSuccess");
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setRevealed(sorted.length);
      return;
    }
    // Sequência inteira em no máximo ~3,6s, mesmo com muitos itens.
    const step = Math.max(120, Math.min(450, 3600 / sorted.length));
    let count = 0;
    timerRef.current = window.setInterval(() => {
      count += 1;
      setRevealed(count);
      if (sorted[count - 1]?.rank >= 3) playBattleSound("star");
      if (count >= sorted.length && timerRef.current) {
        window.clearInterval(timerRef.current);
      }
    }, step);
  };

  const done = open && revealed >= sorted.length;
  return (
    <div className={styles.chestWrap} data-reward-chest={open ? "open" : "closed"}>
      <button
        type="button"
        className={`${styles.chest} ${open ? styles.chestOpen : ""}`}
        aria-label={open ? "Mostrar todas as recompensas" : "Abrir o baú de recompensas"}
        onClick={openChest}
      >
        <span className={styles.lid} aria-hidden="true" />
        <span className={styles.glow} aria-hidden="true" />
        <span className={styles.body} aria-hidden="true">
          <span className={styles.lock} />
        </span>
      </button>
      {!open && <p className={styles.hint}>Toque para abrir</p>}
      {open && (
        <div className={styles.grid} aria-label="Recompensas do baú">
          {sorted.slice(0, revealed).map((item, index) => (
            <span
              key={`${item.name}-${index}`}
              className={`${styles.item} ${item.rank >= 3 ? styles.itemRare : ""}`}
              data-chest-item={item.name}
            >
              {item.icon}
              <span className={styles.itemName}>
                {item.name}
                {item.quantity && item.quantity > 1
                  ? ` ×${item.quantity}`
                  : ""}
              </span>
            </span>
          ))}
        </div>
      )}
      {done && (
        <GameButton variant="primary" onClick={onCollect}>
          Recolher
        </GameButton>
      )}
    </div>
  );
}
