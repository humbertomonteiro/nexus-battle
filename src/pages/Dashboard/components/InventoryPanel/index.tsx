import type { Player } from "../../../../core/entities/Player";
import styles from "./InventoryPanel.module.css";
import { ElementIcon, BagIcon } from "../../../../ui/icons";
import type { NexianElement } from "../../../../core/types/Types";

/** Item family glyphs — monochrome element line-icons. */
const ITEM_ELEMENT: Record<string, NexianElement> = {
  "Draconic Scale": "fire", "Draconic Essence": "fire", "Draconic Heart": "fire",
  "Wild Root": "forest", "Sylvan Essence": "forest", "Heart of the Grove": "forest",
  "Fairy Dust": "light", "Luminous Orb": "light", "Starheart": "light",
  "Steel Cog": "earth", "Alloy Core": "earth", "Adamantine Frame": "earth",
  "Coral Shard": "water", "Pearl Essence": "water", "Abyssal Gem": "water",
  "Shadow Shard": "darkness", "Void Essence": "darkness", "Demon Heart": "darkness",
  "Chitin Shard": "earth", "Venom Gland": "forest",
  "Mystic Rune": "darkness", "Ancient Essence": "light",
};

function ItemGlyph({ name }: { name: string }) {
  const element = ITEM_ELEMENT[name];
  return element ? <ElementIcon element={element} size={26} /> : <BagIcon size={26} />;
}

interface Props {
  player: Player;
}

export default function InventoryPanel({ player }: Props) {
  return (
    <div className={styles.panel}>
      <h2 className={styles.title}><BagIcon size={18} /> INVENTÁRIO</h2>

      {player.bag.length === 0 ? (
        <div className={styles.empty}>
          <span className={styles.emptyIcon}><BagIcon size={40} /></span>
          <p>Nenhum item no inventário.</p>
          <p className={styles.emptyHint}>Vença batalhas para obter materiais.</p>
        </div>
      ) : (
        <div className={styles.grid}>
          {player.bag.map((item) => (
            <div key={item.name} className={styles.item}>
              <span className={styles.itemIcon}><ItemGlyph name={item.name} /></span>
              <span className={styles.itemName}>{item.name}</span>
              <span className={styles.itemQty}>×{item.quantity}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
