import { useRef, useState } from "react";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import { Nexian } from "../../../../core/entities/Nexian";
import styles from "./InventoryPanel.module.css";
import {
  BagIcon,
  CoinIcon,
  ElementIcon,
  EnergyIcon,
  JewelIcon,
  MaterialIcon,
  SkullIcon,
  SparkIcon,
} from "../../../../ui/icons";
import {
  ECONOMY,
  MATERIALS,
  materialById,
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
 * Real inventory (Fase 4): balances, materials grouped by category
 * with rarity and purpose, duplicate dismantling, and save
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

  // Duplicate copies beyond deck use can dismantle into material.
  const counts = new Map<string, number>();
  for (const card of player.cardsAcquired) {
    counts.set(card.name, (counts.get(card.name) ?? 0) + 1);
  }
  const inDeck = new Map<string, number>();
  for (const card of player.deckBattle) {
    inDeck.set(card.name, (inDeck.get(card.name) ?? 0) + 1);
  }
  const duplicates = [...counts.entries()]
    .filter(([name, qty]) => qty > Math.max(1, inDeck.get(name) ?? 0))
    .map(([name, qty]) => ({
      name,
      spare: qty - Math.max(1, inDeck.get(name) ?? 0),
    }));

  const dismantle = (name: string) => {
    const gained = player.dismantleDuplicate(name);
    if (!gained) {
      setNotice(`Sem cópia sobrando de ${name} para desmontar.`);
      return;
    }
    createPlayer(player.toProps());
    setNotice(
      `${name} desmontada: +${gained.quantity} ${materialById(gained.materialId)?.name ?? gained.materialId}.`
    );
  };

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
      <h2 className={styles.title}><BagIcon size={18} /> INVENTÁRIO</h2>

      <div className={styles.balances} aria-label="Saldos">
        <span className={styles.balance}><CoinIcon size={16} /> {economy.coins} moedas</span>
        <span className={styles.balance}><JewelIcon size={16} /> {economy.jewels} joias</span>
        <span className={styles.balance}>
          <EnergyIcon size={16} /> {economy.energy}/{ECONOMY.energyMax} energia
        </span>
      </div>
      <p className={styles.hint}>
        Moeda gasta no jogo todo · joia só no que dá muito poder ·
        energia recarrega com o tempo para jogar e farmar.
      </p>

      {owned.length === 0 ? (
        <div className={styles.empty}>
          <span className={styles.emptyIcon}><BagIcon size={40} /></span>
          <p>Nenhum material ainda.</p>
          <p className={styles.emptyHint}>Vença batalhas para obter materiais.</p>
        </div>
      ) : (
        CATEGORIES.map((category) => {
          const items = owned.filter((m) => category.families.includes(m.family));
          if (items.length === 0) return null;
          return (
            <section key={category.id} className={styles.category}>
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
        })
      )}

      {duplicates.length > 0 && (
        <section className={styles.category}>
          <h3 className={styles.categoryTitle}>Cards duplicados</h3>
          <p className={styles.hint}>
            Desmontar vira material da família do card. A última cópia e
            as do deck nunca desmontam.
          </p>
          {duplicates.map(({ name, spare }) => (
            <div key={name} className={styles.duplicateRow}>
              <span>{name} · {spare} sobrando</span>
              <button
                type="button"
                className={styles.actionButton}
                onClick={() => dismantle(name)}
              >
                Desmontar 1
              </button>
            </div>
          ))}
        </section>
      )}

      <section className={styles.category}>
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
  );
}
