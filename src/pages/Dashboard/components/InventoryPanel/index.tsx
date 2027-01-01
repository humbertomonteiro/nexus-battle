import { useState } from "react";
import { createPortal } from "react-dom";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import LibraryPanel from "../LibraryPanel";
import HelpTip from "../../../../ui/HelpTip";
import BattleManual, {
  type BattleManualSectionId,
} from "../../../../ui/BattleManual";
import { RelicPick } from "../../../../ui/RelicDisc";
import styles from "./InventoryPanel.module.css";
import {
  BagIcon,
  BiologicalIdentityIcon,
  DeckIcon,
  ElementIcon,
  ManualIcon,
  MaterialIcon,
  NexianIcon,
  PeopleIcon,
  RelicTypeIcon,
  ScrollIcon,
  SparkIcon,
  VigorIcon,
} from "../../../../ui/icons";
import {
  MATERIALS,
  totalMaterials,
  type MaterialDef,
} from "../../../../core/services/Economy";
import { RARITY_LABELS } from "../../../../ui/labels";
import {
  RELIC_RARITIES,
  RELIC_TYPES,
  relicDefById,
  relicGrade,
} from "../../../../core/services/Relics";

/**
 * Inventory (Humberto, 24-25/12; 28/12): right menu all in
 * rows -- icon + name (Cards / Equipamentos / Nexian /
 * Relíquias) and the button that forwards to where the thing
 * is used (forge, skills, relics). Filters left the right
 * menu: they live on top of the center panel, icon-first
 * (card icon filters in the library, search in the rest).
 * The center shows only the chosen category. A novice never
 * sees a material they have not discovered; a known item at
 * zero stays visible, dimmed. Long explanations live behind
 * the "?" -- brief subtitles only on screen.
 */

type InventoryCategory = "manual" | "cards" | "equipment" | "nexian" | "relics";

/** Where the use button of each category forwards to. */
export type InventoryUseTarget = "forge" | "nexian-skills" | "relics";

const CATEGORIES: {
  id: InventoryCategory;
  label: string;
  icon: React.ReactNode;
  useLabel?: string;
  useTarget?: InventoryUseTarget;
}[] = [
  {
    // Manual é a primeira opção do menu direito (31/12).
    id: "manual",
    label: "Manual",
    icon: <ManualIcon size={24} />,
  },
  {
    id: "cards",
    label: "Cards",
    icon: <DeckIcon size={24} />,
    useLabel: "Ir para a Forja",
    useTarget: "forge",
  },
  {
    id: "equipment",
    label: "Equipamentos",
    icon: <MaterialIcon size={24} />,
    useLabel: "Ir para a Forja",
    useTarget: "forge",
  },
  {
    id: "nexian",
    label: "Nexian",
    icon: <NexianIcon size={24} />,
    useLabel: "Ver Habilidades",
    useTarget: "nexian-skills",
  },
  {
    id: "relics",
    label: "Relíquias",
    icon: <RelicTypeIcon type="gauntlet" size={24} />,
    useLabel: "Ver Relíquias",
    useTarget: "relics",
  },
];

const normalize = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function MaterialGlyph({ material }: { material: MaterialDef }) {
  if (material.family === "crystal" && material.element) {
    return <ElementIcon element={material.element} size={28} />;
  }
  if (material.family === "corrupted")
    return <BiologicalIdentityIcon kind="people" size={28} />;
  if (material.family === "elementalCore") return <SparkIcon size={28} />;
  if (material.family === "scroll") return <ScrollIcon size={28} />;
  if (material.family === "essence") return <SparkIcon size={28} />;
  if (material.family === "vigor") return <VigorIcon size={28} />;
  if (material.family === "relic") return <SparkIcon size={28} />;
  if (material.family === "evolution" && material.people)
    return <PeopleIcon people={material.people} size={28} />;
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
  /** Botão de uso: encaminha para forja/habilidades/relíquias. */
  onUse?: (target: InventoryUseTarget) => void;
  /** Categoria inicial (ícone do manual abre direto no Manual). */
  initialCategory?: InventoryCategory;
  /** Passo do guia do Edran: destaca menu/Manual/seção. */
  manualGuideStep?: number | null;
  onManualGuideCategory?: () => void;
  onManualGuideSection?: (section: BattleManualSectionId) => void;
}

export default function InventoryPanel({ player, createPlayer, inventoryHost, onUse, initialCategory = "cards", manualGuideStep = null, onManualGuideCategory, onManualGuideSection }: Props) {
  const economy = player.economy;
  const [category, setCategory] = useState<InventoryCategory>(initialCategory);
  const [search, setSearch] = useState("");

  const seen = new Set(economy.seenMaterialIds);
  const known = MATERIALS.filter(
    (material) => seen.has(material.id) || (economy.materials[material.id] ?? 0) > 0
  );
  const quantity = (material: MaterialDef) => economy.materials[material.id] ?? 0;

  const term = normalize(search.trim());
  const matches = (name: string) => term === "" || normalize(name).includes(term);
  const found = known.filter((material) => matches(material.name));
  const weaponShield = found.filter((m) => m.family === "metal");
  const armor = found.filter((m) => m.family === "fiber" || m.family === "leather");
  const corrupted = found.filter(
    (m) => m.family === "corrupted" || m.family === "elementalCore"
  );
  const scrolls = found.filter((m) => m.family === "scroll");
  const essence = found.filter((m) => m.family === "essence");
  const vigor = found.filter((m) => m.family === "vigor");
  const crystals = found.filter((m) => m.family === "crystal");
  // Fase 8: Drakony evolution items live with the nexian items;
  // using them is Nexian > Evolução, here is only consultation.
  const evolutionItems = found.filter((m) => m.family === "evolution");
  // Relics (28/12): inventory only shows what you have, each
  // copy in the same round appearance as the selector --
  // mounting, improving grade and annexing is on the
  // alchemist screen. Fragmento de Relíquia lives here too.
  const relicFragments = found.filter((m) => m.family === "relic");
  const equippedRelicUids = new Set(
    Object.values(player.relics.equipped).filter(Boolean) as string[]
  );
  const annexedRelicUids = new Set(
    Object.values(player.relics.annexed).flat().filter(Boolean) as string[]
  );
  const relicCopies = player.effectiveRelics
    .filter((relic) => {
      const def = relicDefById(relic.defId);
      return def && matches(def.name);
    })
    .sort((a, b) => {
      const defA = relicDefById(a.defId)!;
      const defB = relicDefById(b.defId)!;
      const typeOrder =
        RELIC_TYPES.indexOf(defA.type) - RELIC_TYPES.indexOf(defB.type);
      if (typeOrder !== 0) return typeOrder;
      const rarityOrder =
        RELIC_RARITIES.indexOf(b.rarity) - RELIC_RARITIES.indexOf(a.rarity);
      if (rarityOrder !== 0) return rarityOrder;
      const nameOrder = defA.name.localeCompare(defB.name, "pt-BR");
      if (nameOrder !== 0) return nameOrder;
      return relicGrade(b) - relicGrade(a);
    });
  const activeCategory = CATEGORIES.find((item) => item.id === category) ?? CATEGORIES[0];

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
          {term
            ? "Nada encontrado com esse nome."
            : "Nenhum material conhecido ainda."}
        </p>
      )}
    </section>
  );

  const menu = (
    <nav className={styles.categoryMenu} aria-label="Categorias do inventário">
      <div className={styles.menuTitleRow}>
        <h2 className={styles.menuTitle}>
          <BagIcon size={18} /> INVENTÁRIO
        </h2>
        <HelpTip label="Como funciona o inventário" align="right">
          Aqui é só consulta: veja o que você já tem. O botão abaixo
          das categorias leva ao lugar de usar — Cards e Equipamentos
          vão para a Forja do alquimista, Nexian para as Habilidades e
          Relíquias para a aba de relíquias do alquimista. Material que você ainda não
          descobriu não aparece; o que já conheceu continua visível
          mesmo zerado, como objetivo.
        </HelpTip>
      </div>
      <p className={styles.menuSummary}>
        {totalMaterials(economy)} materiais · {known.length} tipos{player.devAllCards ? " · DEV" : ""}
      </p>
      <div
        className={`${styles.categoryButtons} ${
          manualGuideStep === 2 ? styles.guideHighlight : ""
        }`}
        data-inventory-categories=""
      >
        {CATEGORIES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`${styles.categoryButton} ${
              category === item.id ? styles.categoryButtonActive : ""
            } ${
              item.id === "manual" && manualGuideStep === 3
                ? styles.guideHighlight
                : ""
            }`}
            data-inventory-category={item.id}
            onClick={() => {
              setCategory(item.id);
              if (item.id === "manual") onManualGuideCategory?.();
            }}
            aria-pressed={category === item.id}
          >
            <span className={styles.categoryIcon}>{item.icon}</span>
            <span className={styles.categoryLabel}>{item.label}</span>
          </button>
        ))}
      </div>
      {/* Sempre um botão para encaminhar ao uso (Humberto, 25/12). */}
      {activeCategory.useTarget && (
        <button
          type="button"
          className={styles.useButton}
          onClick={() => onUse?.(activeCategory.useTarget!)}
        >
          {activeCategory.useLabel} ›
        </button>
      )}
    </nav>
  );

  return (
    <div className={styles.panel}>
      {inventoryHost ? createPortal(menu, inventoryHost) : menu}

      <div className={styles.content}>
        {category !== "cards" && category !== "manual" && (
          <div className={styles.filterBar} role="search" aria-label="Filtros do inventário">
            <input
              className={styles.searchInput}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar pelo nome…"
              aria-label="Buscar item pelo nome"
            />
          </div>
        )}
        {category === "manual" && (
          <BattleManual
            highlightSection={
              manualGuideStep === 5 ? "equipamentos" : null
            }
            onSectionChange={onManualGuideSection}
          />
        )}
        {category === "cards" && (
          <LibraryPanel
            player={player}
            createPlayer={createPlayer ?? (() => undefined)}
          />
        )}
        {category === "equipment" && (
          <div className={styles.forgeGrid}>
            {renderSection("Armas e escudos", "Melhorar e criar", weaponShield)}
            {renderSection(
              "Armadura",
              "Elmo · peitoral · manoplas · perneiras",
              armor
            )}
            {corrupted.length > 0 &&
              renderSection(
                "Materiais biológicos",
                "Raça: fragmento · elemento: núcleo · híbrida: os dois",
                corrupted,
                styles.sectionWide
              )}
            {scrolls.length > 0 &&
              renderSection(
                "Pergaminhos de Forja",
                "Receitas para criar cards",
                scrolls,
                styles.sectionWide
              )}
          </div>
        )}

        {category === "nexian" && (
          <div className={styles.nexianBoard}>
            {(essence.length > 0 || vigor.length > 0) && (
              <section className={styles.section}>
                <h3 className={styles.sectionTitle}>
                  Essência Elemental e Cristal de Vigor
                </h3>
                <p className={styles.sectionDescription}>
                  Habilidade e treinamento de atributos
                </p>
                <div className={styles.featuredGrid}>
                  {[...essence, ...vigor].map((item) => renderItem(item, true))}
                </div>
              </section>
            )}
            {crystals.length > 0 && (
              <section className={styles.section}>
                <h3 className={styles.sectionTitle}>Cristais elementais</h3>
                <p className={styles.sectionDescription}>
                  Troca habilidade do mesmo elemento
                </p>
                <div className={styles.crystalGrid}>
                  {crystals.map((item) => renderItem(item))}
                </div>
              </section>
            )}
            {evolutionItems.length > 0 && (
              <section className={styles.section}>
                <h3 className={styles.sectionTitle}>Evolução do Ignis</h3>
                <p className={styles.sectionDescription}>
                  Escama, essência e coração de Drakony — usar é em
                  Nexian › Evolução
                </p>
                <div className={styles.featuredGrid}>
                  {evolutionItems.map((item) => renderItem(item, true))}
                </div>
              </section>
            )}
            {essence.length === 0 && vigor.length === 0 && crystals.length === 0 && evolutionItems.length === 0 && (
              <div className={styles.empty}>
                <span className={styles.emptyIcon}>
                  <SparkIcon size={40} />
                </span>
                <p>
                  {term
                    ? "Nada encontrado com esse nome."
                    : "Nenhum item conhecido ainda."}
                </p>
              </div>
            )}
          </div>
        )}

        {category === "relics" && (
          <div className={styles.alchemistBoard}>
            {relicFragments.length > 0 && (
              <section className={styles.section}>
                <h3 className={styles.sectionTitle}>Fragmento de Relíquia</h3>
                <p className={styles.sectionDescription}>
                  Melhora o grau, junto de moedas
                </p>
                <div className={styles.featuredGrid}>
                  {relicFragments.map((item) => renderItem(item, true))}
                </div>
              </section>
            )}
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>Relíquias</h3>
              <p className={styles.sectionDescription}>
                Consulta — montar, melhorar e anexar é no Alquimista
              </p>
              {relicCopies.length > 0 ? (
                <div className={styles.relicGrid}>
                  {relicCopies.map((relic) => (
                    <RelicPick
                      key={relic.uid}
                      relic={relic}
                      meta={
                        equippedRelicUids.has(relic.uid)
                          ? "equipada"
                          : annexedRelicUids.has(relic.uid)
                            ? "anexada"
                            : undefined
                      }
                    />
                  ))}
                </div>
              ) : (
                <p className={styles.sectionEmpty}>
                  {term && player.effectiveRelics.length > 0
                    ? "Nada encontrado com esse nome."
                    : "Nenhuma relíquia ainda."}
                </p>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
