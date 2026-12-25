import { useState } from "react";
import { createPortal } from "react-dom";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import LibraryPanel from "../LibraryPanel";
import styles from "./InventoryPanel.module.css";
import {
  BagIcon,
  ElementIcon,
  HumanIcon,
  MaterialIcon,
  ScrollIcon,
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
 * Inventory by doors (Humberto, 24-25/12): Cards (the library,
 * filters in the right menu, silhouette for unobtained) plus
 * Forjar equipamento / Itens do Nexian / Itens do Alquimista.
 * The center shows only the chosen category. A novice never
 * sees a material they have not discovered; a known item at
 * zero stays visible, dimmed, as a goal.
 */

type InventoryCategory = "cards" | "forge" | "nexian" | "alchemist";

const CATEGORIES: {
  id: InventoryCategory;
  label: string;
  hint: string;
  icon: React.ReactNode;
}[] = [
  {
    id: "cards",
    label: "Cards",
    hint: "Biblioteca: todos os cards",
    icon: <ScrollIcon size={20} />,
  },
  {
    id: "forge",
    label: "Forjar equipamento",
    hint: "Melhorar e criar equipamentos",
    icon: <MaterialIcon size={20} />,
  },
  {
    id: "nexian",
    label: "Itens do Nexian",
    hint: "Essência e cristais elementais",
    icon: <SparkIcon size={20} />,
  },
  {
    id: "alchemist",
    label: "Itens do Alquimista",
    hint: "Relíquias do humano",
    icon: <HumanIcon size={20} />,
  },
];

function MaterialGlyph({ material }: { material: MaterialDef }) {
  if (material.family === "crystal" && material.element) {
    return <ElementIcon element={material.element} size={28} />;
  }
  if (material.family === "corrupted") return <SkullIcon size={28} />;
  if (material.family === "essence") return <SparkIcon size={28} />;
  return <MaterialIcon size={28} />;
}

interface Props {
  player: Player;
  createPlayer?: (props: PlayerProps) => void;
  /**
   * Right-column host in the dashboard layout: the category menu
   * portals there, same width as the left menu. Without a host
   * (tests) the menu renders inline above the center.
   */
  inventoryHost?: HTMLElement | null;
}

export default function InventoryPanel({ player, createPlayer, inventoryHost }: Props) {
  const economy = player.economy;
  const [category, setCategory] = useState<InventoryCategory>("cards");
  const [filterHost, setFilterHost] = useState<HTMLDivElement | null>(null);

  const seen = new Set(economy.seenMaterialIds);
  const known = MATERIALS.filter(
    (material) => seen.has(material.id) || (economy.materials[material.id] ?? 0) > 0
  );
  const quantity = (material: MaterialDef) => economy.materials[material.id] ?? 0;

  const weaponShield = known.filter((m) => m.family === "metal");
  const armor = known.filter((m) => m.family === "fiber" || m.family === "leather");
  const corrupted = known.filter((m) => m.family === "corrupted");
  const essence = known.filter((m) => m.family === "essence");
  const crystals = known.filter((m) => m.family === "crystal");

  const renderItem = (material: MaterialDef, featured = false) => {
    const qty = quantity(material);
    return (
      <div
        key={material.id}
        className={`${styles.item} ${featured ? styles.itemFeatured : ""} ${
          styles[`rarity-${material.rarity}`]
        } ${qty === 0 ? styles.itemKnownEmpty : ""}`}
        aria-label={`${material.name}: ${qty}`}
        title={material.purpose}
      >
        <span className={styles.itemIcon}>
          <MaterialGlyph material={material} />
        </span>
        <span className={styles.itemText}>
          <span className={styles.itemName}>{material.name}</span>
          <span className={styles.itemMeta}>
            {RARITY_LABELS[material.rarity]}
            {featured ? ` · ${material.purpose}` : ""}
          </span>
        </span>
        <span className={styles.itemQty}>×{qty}</span>
      </div>
    );
  };

  const renderSection = (
    title: string,
    description: string,
    items: MaterialDef[],
    className = ""
  ) => (
    <section className={`${styles.section} ${className}`}>
      <h3 className={styles.sectionTitle}>{title}</h3>
      <p className={styles.sectionDescription}>{description}</p>
      {items.length > 0 ? (
        <div className={styles.itemGrid}>{items.map((item) => renderItem(item))}</div>
      ) : (
        <p className={styles.sectionEmpty}>
          Nenhum material conhecido ainda. Vença batalhas para descobrir.
        </p>
      )}
    </section>
  );

  const menu = (
    <nav className={styles.categoryMenu} aria-label="Categorias do inventário">
      <h2 className={styles.menuTitle}>
        <BagIcon size={18} /> INVENTÁRIO
      </h2>
      <p className={styles.menuSummary}>
        {totalMaterials(economy)} materiais · {known.length} tipos conhecidos{player.devAllCards ? " · saldos DEV" : ""}
      </p>
      <div className={styles.categoryButtons}>
        {CATEGORIES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`${styles.categoryButton} ${
              category === item.id ? styles.categoryButtonActive : ""
            }`}
            onClick={() => setCategory(item.id)}
            aria-pressed={category === item.id}
          >
            <span className={styles.categoryIcon}>{item.icon}</span>
            <span className={styles.categoryText}>
              <span className={styles.categoryLabel}>{item.label}</span>
              <span className={styles.categoryHint}>{item.hint}</span>
            </span>
          </button>
        ))}
      </div>
      {/* Library filters live in this right menu, under the
          categories, when Cards is chosen (Humberto, 25/12). */}
      {category === "cards" && <div ref={setFilterHost} />}
    </nav>
  );

  return (
    <div className={styles.panel}>
      {inventoryHost ? createPortal(menu, inventoryHost) : menu}

      <div className={styles.content}>
        {category === "cards" && (
          <LibraryPanel
            player={player}
            createPlayer={createPlayer ?? (() => undefined)}
            filterHost={filterHost}
            embeddedFilters
          />
        )}
        {category === "forge" && (
          <div className={styles.forgeGrid}>
            {renderSection(
              "Forjar arma e escudo",
              "Materiais para melhorar e criar armas e escudos",
              weaponShield
            )}
            {renderSection(
              "Forjar armadura",
              "Elmo, peitoral, manoplas e perneiras. Materiais para melhorar e criar peças de armadura",
              armor
            )}
            {corrupted.length > 0 &&
              renderSection(
                "Fragmento Corrompido",
                "Cria cards corrompidos",
                corrupted,
                styles.sectionWide
              )}
          </div>
        )}

        {category === "nexian" && (
          <div className={styles.nexianBoard}>
            {essence.length > 0 && (
              <section className={styles.section}>
                <h3 className={styles.sectionTitle}>Essência Elemental</h3>
                <p className={styles.sectionDescription}>
                  Melhora uma habilidade elemental do nexian
                </p>
                <div className={styles.featuredGrid}>
                  {essence.map((item) => renderItem(item, true))}
                </div>
              </section>
            )}
            {crystals.length > 0 && (
              <section className={styles.section}>
                <h3 className={styles.sectionTitle}>Cristais elementais</h3>
                <p className={styles.sectionDescription}>
                  Trocam uma habilidade por outra do mesmo elemento
                </p>
                <div className={styles.crystalGrid}>
                  {crystals.map((item) => renderItem(item))}
                </div>
              </section>
            )}
            {essence.length === 0 && crystals.length === 0 && (
              <div className={styles.empty}>
                <span className={styles.emptyIcon}>
                  <SparkIcon size={40} />
                </span>
                <p>Nenhum item do nexian conhecido ainda.</p>
                <p className={styles.emptyHint}>
                  Vença batalhas para descobrir essência e cristais.
                </p>
              </div>
            )}
          </div>
        )}

        {category === "alchemist" && (
          <div className={styles.alchemistBoard}>
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>Relíquias do Alquimista</h3>
              <p className={styles.sectionDescription}>
                As relíquias que o alquimista já tem. Montar a build é na tela do alquimista
              </p>
              {economy.artifacts.length > 0 ? (
                <div className={styles.itemGrid}>
                  {economy.artifacts.map((artifact) => (
                    <div
                      key={artifact.id}
                      className={`${styles.item} ${styles[`rarity-${artifact.rarity}`]}`}
                    >
                      <span className={styles.itemIcon}>
                        <HumanIcon size={28} />
                      </span>
                      <span className={styles.itemText}>
                        <span className={styles.itemName}>{artifact.name}</span>
                        <span className={styles.itemMeta}>
                          {RARITY_LABELS[artifact.rarity]}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className={styles.sectionEmpty}>
                  Nenhuma relíquia ainda.
                </p>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
