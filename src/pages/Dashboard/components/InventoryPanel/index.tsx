import type { Player } from "../../../../core/entities/Player";
import styles from "./InventoryPanel.module.css";
import {
  BagIcon,
  ElementIcon,
  MaterialIcon,
  SkullIcon,
  SparkIcon,
} from "../../../../ui/icons";
import {
  MATERIALS,
  totalMaterials,
  type MaterialDef,
} from "../../../../core/services/Economy";
import { RARITY_LABELS } from "../../../../ui/labels";

/**
 * Real inventory (Fase 4): materials grouped by category
 * with rarity and purpose. Monochrome icons, medieval dark.
 * Save export/import moved to the user page (Humberto, 24/12).
 */

const CATEGORIES: { id: string; label: string; families: string[] }[] = [
  { id: "forge", label: "Materiais da forja", families: ["metal", "fiber", "leather"] },
  { id: "corrupted", label: "Corrompido", families: ["corrupted"] },
  { id: "essence", label: "Essência", families: ["essence"] },
  { id: "crystal", label: "Cristais elementais", families: ["crystal"] },
];

function MaterialGlyph({ material }: { material: MaterialDef }) {
  if (material.family === "crystal" && material.element) {
    return <ElementIcon element={material.element} size={26} />;
  }
  if (material.family === "corrupted") return <SkullIcon size={26} />;
  if (material.family === "essence") return <SparkIcon size={26} />;
  return <MaterialIcon size={26} />;
}

interface Props {
  player: Player;
}

export default function InventoryPanel({ player }: Props) {
  const economy = player.economy;

  const owned = MATERIALS.filter((m) => (economy.materials[m.id] ?? 0) > 0);


  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.title}><BagIcon size={18} /> INVENTÁRIO</h2>
        <span className={styles.summary}>
          {totalMaterials(economy)} materiais · {owned.length} tipos
        </span>
      </div>

      {owned.length === 0 ? (
        <div className={styles.empty}>
          <span className={styles.emptyIcon}><BagIcon size={40} /></span>
          <p>Nenhum material ainda.</p>
          <p className={styles.emptyHint}>Vença batalhas para obter materiais.</p>
        </div>
      ) : (
        <div className={styles.materialsBoard}>
          {CATEGORIES.map((category) => {
            const items = owned.filter((m) => category.families.includes(m.family));
            if (items.length === 0) return null;
            return (
              <section
                key={category.id}
                className={`${styles.category} ${styles[`category-${category.id}`]}`}
              >
                <h3 className={styles.categoryTitle}>{category.label}</h3>
                <div className={styles.grid}>
                  {items.map((material) => (
                    <div
                      key={material.id}
                      className={`${styles.item} ${styles[`rarity-${material.rarity}`]}`}
                    >
                      <span className={styles.itemIcon}>
                        <MaterialGlyph material={material} />
                      </span>
                      <span className={styles.itemName}>{material.name}</span>
                      <span className={styles.itemRarity}>
                        {RARITY_LABELS[material.rarity]}
                      </span>
                      <span className={styles.itemPurpose}>{material.purpose}</span>
                      <span className={styles.itemQty}>
                        ×{economy.materials[material.id]}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

    </div>
  );
}
