import type { Player } from "../../../../core/entities/Player";
import styles from "./InventoryPanel.module.css";

const ITEM_ICONS: Record<string, string> = {
  "Draconic Scale": "🐉", "Draconic Essence": "🐉", "Draconic Heart": "🐉",
  "Wild Root": "🌿", "Sylvan Essence": "🌿", "Heart of the Grove": "🌿",
  "Fairy Dust": "✨", "Luminous Orb": "✨", "Starheart": "✨",
  "Steel Cog": "⚙️", "Alloy Core": "⚙️", "Adamantine Frame": "⚙️",
  "Coral Shard": "🐚", "Pearl Essence": "🐚", "Abyssal Gem": "🐚",
  "Shadow Shard": "🌑", "Void Essence": "🌑", "Demon Heart": "🌑",
  "Chitin Shard": "🦂", "Venom Gland": "🦂",
  "Mystic Rune": "🔮", "Ancient Essence": "🔮",
};

function getIcon(name: string) {
  return ITEM_ICONS[name] ?? "📦";
}

interface Props {
  player: Player;
}

export default function InventoryPanel({ player }: Props) {
  return (
    <div className={styles.panel}>
      <h2 className={styles.title}>📦 INVENTÁRIO</h2>

      {player.bag.length === 0 ? (
        <div className={styles.empty}>
          <span className={styles.emptyIcon}>🎒</span>
          <p>Nenhum item no inventário.</p>
          <p className={styles.emptyHint}>Vença batalhas para obter materiais.</p>
        </div>
      ) : (
        <div className={styles.grid}>
          {player.bag.map((item) => (
            <div key={item.name} className={styles.item}>
              <span className={styles.itemIcon}>{getIcon(item.name)}</span>
              <span className={styles.itemName}>{item.name}</span>
              <span className={styles.itemQty}>×{item.quantity}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
