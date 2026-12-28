import { useState } from "react";
import { createPortal } from "react-dom";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import LibraryPanel from "../LibraryPanel";
import HelpTip from "../../../../ui/HelpTip";
import styles from "./InventoryPanel.module.css";
import {
  BagIcon,
  BiologicalIdentityIcon,
  DeckIcon,
  ElementIcon,
  HumanIcon,
  MaterialIcon,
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
  RELIC_GRADE_LABELS,
  RELIC_RARITY_LABELS,
  RELIC_TYPE_LABELS,
  relicDefById,
  relicEffectText,
  relicGrade,
  type OwnedRelic,
} from "../../../../core/services/Relics";

/**
 * Inventory (Humberto, 24-25/12): simple equal squares --
 * icon on top, only the name (Cards / Equipamentos / Nexian /
 * Alquimista). Right below, always a button that forwards to
 * where the thing is used (forge, skills, relics); below it,
 * filters to find things. The center shows only the chosen
 * category. A novice never sees a material they have not
 * discovered; a known item at zero stays visible, dimmed.
 * Long explanations live behind the "?" -- brief subtitles
 * only on screen.
 */

type InventoryCategory = "cards" | "equipment" | "nexian" | "alchemist";

/** Where the use button of each category forwards to. */
export type InventoryUseTarget = "forge" | "nexian-skills" | "relics";

const CATEGORIES: {
  id: InventoryCategory;
  label: string;
  icon: React.ReactNode;
  useLabel: string;
  useTarget: InventoryUseTarget;
}[] = [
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
    icon: <SparkIcon size={24} />,
    useLabel: "Ver Habilidades",
    useTarget: "nexian-skills",
  },
  {
    id: "alchemist",
    label: "Alquimista",
    icon: <HumanIcon size={24} />,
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
}

export default function InventoryPanel({ player, createPlayer, inventoryHost, onUse }: Props) {
  const economy = player.economy;
  const [category, setCategory] = useState<InventoryCategory>("cards");
  const [filterHost, setFilterHost] = useState<HTMLDivElement | null>(null);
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
  // Relics (Fase 5.6): inventory only shows what you have;
  // mounting/sacrificing is on the alchemist screen.
  const relicStacks = (() => {
    const grouped = new Map<string, { defId: string; rarity: string; devOnly: boolean; count: number; equipped: boolean; best: OwnedRelic }>();
    const equippedUids = new Set(
      Object.values(player.relics.equipped).filter(Boolean) as string[]
    );
    for (const relic of player.effectiveRelics) {
      const def = relicDefById(relic.defId);
      if (!def || !matches(def.name)) continue;
      const key = `${relic.defId}-${relic.rarity}-${relic.devOnly ? "dev" : "real"}`;
      const stack = grouped.get(key) ?? {
        defId: relic.defId,
        rarity: relic.rarity,
        devOnly: Boolean(relic.devOnly),
        count: 0,
        equipped: false,
        best: relic,
      };
      stack.count += 1;
      // Copies rolled different values (27/12): the stack
      // shows the best grade copy as its face.
      if (relicGrade(relic) > relicGrade(stack.best)) stack.best = relic;
      if (equippedUids.has(relic.uid)) stack.equipped = true;
      grouped.set(key, stack);
    }
    return [...grouped.values()];
  })();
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
          Alquimista para as Relíquias. Material que você ainda não
          descobriu não aparece; o que já conheceu continua visível
          mesmo zerado, como objetivo.
        </HelpTip>
      </div>
      <p className={styles.menuSummary}>
        {totalMaterials(economy)} materiais · {known.length} tipos{player.devAllCards ? " · DEV" : ""}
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
            <span className={styles.categoryLabel}>{item.label}</span>
          </button>
        ))}
      </div>
      {/* Sempre um botão para encaminhar ao uso (Humberto, 25/12). */}
      <button
        type="button"
        className={styles.useButton}
        onClick={() => onUse?.(activeCategory.useTarget)}
      >
        {activeCategory.useLabel} ›
      </button>
      {/* Abaixo do botão, os filtros para achar: completos nos
          Cards (biblioteca), busca simples nas outras categorias. */}
      {category === "cards" ? (
        <div ref={setFilterHost} />
      ) : (
        <div className={styles.itemFilters}>
          <p className={styles.filterLabel}>Filtros</p>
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
            {essence.length === 0 && vigor.length === 0 && crystals.length === 0 && (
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

        {category === "alchemist" && (
          <div className={styles.alchemistBoard}>
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>Relíquias</h3>
              <p className={styles.sectionDescription}>
                Consulta — montar é no Alquimista
              </p>
              {relicStacks.length > 0 ? (
                <div className={styles.itemGrid}>
                  {relicStacks.map((stack) => {
                    const def = relicDefById(stack.defId)!;
                    const rarity = stack.rarity as keyof typeof RELIC_RARITY_LABELS;
                    return (
                      <div
                        key={`${stack.defId}-${stack.rarity}-${stack.devOnly}`}
                        className={`${styles.item} ${styles[`rarity-${stack.rarity}`] ?? ""}`}
                        title={relicEffectText(stack.best)}
                      >
                        <span className={styles.itemIcon}>
                          <HumanIcon size={28} />
                        </span>
                        <span className={styles.itemText}>
                          <span className={styles.itemName}>
                            {def.name}
                            {stack.count > 1 ? ` ×${stack.count}` : ""}
                          </span>
                          <span className={styles.itemMeta}>
                            {RELIC_TYPE_LABELS[def.type]} ·{" "}
                            {RELIC_RARITY_LABELS[rarity]}
                            {stack.devOnly ? " · DEV" : ""}
                            {stack.equipped ? " · equipada" : ""} · melhor{" "}
                            {RELIC_GRADE_LABELS[relicGrade(stack.best)]}:{" "}
                            {relicEffectText(stack.best)}
                          </span>
                        </span>
                      </div>
                    );
                  })}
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
