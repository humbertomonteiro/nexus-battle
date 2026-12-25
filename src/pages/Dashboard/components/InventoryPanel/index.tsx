import { useRef, useState } from "react";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import { Nexian } from "../../../../core/entities/Nexian";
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
import { migrateSavedPlayer } from "../../../../core/services/SaveMigration";
import {
  buildSaveFile,
  parseSaveFile,
  saveFileName,
} from "../../../../core/services/SaveFile";
import { RARITY_LABELS } from "../../../../ui/labels";

/**
 * Real inventory (Fase 4): materials grouped by category
 * with rarity and purpose, and save
 * export/import. Monochrome icons, medieval dark.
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
  createPlayer: (props: PlayerProps) => void;
}

export default function InventoryPanel({ player, createPlayer }: Props) {
  const [notice, setNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const economy = player.economy;

  const owned = MATERIALS.filter((m) => (economy.materials[m.id] ?? 0) > 0);

  const exportSave = () => {
    const file = buildSaveFile(
      player.toDTO() as unknown as Record<string, unknown>
    );
    const blob = new Blob([JSON.stringify(file, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = saveFileName(player.name);
    link.click();
    URL.revokeObjectURL(url);
    setNotice("Save exportado. Guarde o arquivo em lugar seguro.");
  };

  const importSave = async (file: File) => {
    const result = parseSaveFile(await file.text());
    if (!result.ok) {
      setNotice(result.error);
      return;
    }
    try {
      const migrated = migrateSavedPlayer(result.player);
      createPlayer({
        ...(migrated as unknown as PlayerProps),
        nexianSquad: migrated.nexianSquad.map((n) => new Nexian(n)),
      });
      setNotice("Save importado com sucesso.");
    } catch {
      setNotice("Save inválido: não foi possível carregar o jogador.");
    }
  };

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

      <div className={styles.bottomBoard}>
      <section className={`${styles.category} ${styles.bottomCategory}`}>
        <h3 className={styles.categoryTitle}>Save</h3>
        <div className={styles.saveActions}>
          <button type="button" className={styles.actionButton} onClick={exportSave}>
            Exportar save
          </button>
          <button
            type="button"
            className={styles.actionButton}
            onClick={() => fileRef.current?.click()}
          >
            Importar save
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            aria-label="Arquivo de save para importar"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void importSave(file);
            }}
          />
        </div>
        {notice && <p className={styles.notice} role="status">{notice}</p>}
      </section>
      </div>
    </div>
  );
}
