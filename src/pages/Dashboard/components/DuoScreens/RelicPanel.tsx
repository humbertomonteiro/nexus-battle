import { useMemo, useState } from "react";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import {
  RELIC_RARITIES,
  RELIC_RARITY_LABELS,
  RELIC_TYPES,
  RELIC_TYPE_LABELS,
  relicDefById,
  relicEffectText,
  type OwnedRelic,
  type RelicType,
} from "../../../../core/services/Relics";
import GameButton from "../../../../ui/GameButton";
import HelpTip from "../../../../ui/HelpTip";
import { CrownIcon, RelicTypeIcon } from "../../../../ui/icons";
import styles from "./RelicPanel.module.css";

/**
 * Relics (Fase 5.6, Humberto 25/12): mount the alchemist build
 * here -- one Manopla, one Martelo, one Orbe. Fusing lives in
 * the forge (27/12); this screen only equips. Inventory only
 * shows what you have. Brief subtitle, long text behind "?".
 */

const TYPE_ICONS: Record<RelicType, React.ReactNode> = {
  gauntlet: <RelicTypeIcon type="gauntlet" size={26} />,
  hammer: <RelicTypeIcon type="hammer" size={26} />,
  orb: <RelicTypeIcon type="orb" size={26} />,
};

const TYPE_SUBTITLES: Record<RelicType, string> = {
  gauntlet: "Sinergia e mana",
  hammer: "Efeito dos cards",
  orb: "Velocidade e habilidades",
};

interface RelicStack {
  key: string;
  defId: string;
  rarity: OwnedRelic["rarity"];
  devOnly: boolean;
  relics: OwnedRelic[];
}

export default function RelicPanel({
  player,
  createPlayer,
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
}) {
  const [message, setMessage] = useState<string | null>(null);

  const state = player.relics;
  const usable = player.effectiveRelics;
  const equippedUids = new Set(
    Object.values(state.equipped).filter(Boolean) as string[],
  );
  const byUid = useMemo(
    () => new Map(usable.map((relic) => [relic.uid, relic])),
    [usable],
  );

  const stacks = useMemo(() => {
    const grouped = new Map<string, RelicStack>();
    for (const relic of usable) {
      const key = `${relic.defId}-${relic.rarity}-${relic.devOnly ? "dev" : "real"}`;
      const stack = grouped.get(key) ?? {
        key,
        defId: relic.defId,
        rarity: relic.rarity,
        devOnly: Boolean(relic.devOnly),
        relics: [],
      };
      stack.relics.push(relic);
      grouped.set(key, stack);
    }
    return [...grouped.values()].sort((a, b) => {
      const defA = relicDefById(a.defId)!;
      const defB = relicDefById(b.defId)!;
      const typeOrder =
        RELIC_TYPES.indexOf(defA.type) - RELIC_TYPES.indexOf(defB.type);
      if (typeOrder !== 0) return typeOrder;
      const rarityOrder =
        RELIC_RARITIES.indexOf(a.rarity) - RELIC_RARITIES.indexOf(b.rarity);
      if (rarityOrder !== 0) return rarityOrder;
      return defA.name.localeCompare(defB.name);
    });
  }, [usable]);

  const refresh = () => createPlayer(player.toProps());

  const equip = (type: RelicType, uid: string | null) => {
    if (!player.equipRelic(type, uid)) return;
    setMessage(null);
    refresh();
  };

  return (
    <div className={styles.panel}>
      <div className={styles.titleRow}>
        <h3 className={styles.title}>Relíquias</h3>
        <HelpTip label="Como funcionam as relíquias">
          Monte a build do alquimista: uma Manopla (sinergia e mana), um Martelo
          (efeito dos cards) e um Orbe (velocidade e habilidades do nexian).
          Cada tipo tem variações para builds diferentes. Para evoluir uma
          relíquia, use Fundir relíquias na forja do alquimista. Relíquias
          caem só na história, em
          fases específicas de cada área.
          {player.devAllCards
            ? " Com a chave DEV ligada, cópias DEV liberam equipar e fundir para teste, sem tocar na coleção real."
            : ""}
        </HelpTip>
        {player.devAllCards && <span className={styles.devBadge}>DEV</span>}
      </div>
      <p className={styles.subtitle}>
        Manopla · Martelo · Orbe — a build do alquimista
      </p>

      <div className={styles.slots} aria-label="Relíquias equipadas">
        {RELIC_TYPES.map((type) => {
          const uid = state.equipped[type];
          const relic = uid ? byUid.get(uid) : undefined;
          const def = relic ? relicDefById(relic.defId) : undefined;
          return (
            <div
              key={type}
              className={`${styles.slot} ${relic ? styles[`rarity-${relic.rarity}`] : ""}`}
            >
              <span className={styles.slotIcon}>{TYPE_ICONS[type]}</span>
              <span className={styles.slotType}>{RELIC_TYPE_LABELS[type]}</span>
              <span className={styles.slotSub}>{TYPE_SUBTITLES[type]}</span>
              {relic && def ? (
                <>
                  <strong className={styles.slotName}>
                    {def.name}
                    {relic.rarity === "legacy" && <CrownIcon size={14} />}
                  </strong>
                  <span className={styles.slotMeta}>
                    {RELIC_RARITY_LABELS[relic.rarity]}
                    {relic.devOnly ? " · DEV" : ""}
                  </span>
                  <span className={styles.slotEffect}>
                    {relicEffectText(def, relic.rarity)}
                  </span>
                  <GameButton
                    small
                    onClick={() => equip(type, null)}
                    aria-label={`Desequipar ${def.name}`}
                  >
                    Desequipar
                  </GameButton>
                </>
              ) : (
                <span className={styles.slotEmpty}>vazio</span>
              )}
            </div>
          );
        })}
      </div>

      {message && (
        <p className={styles.message} role="status">
          {message}
        </p>
      )}

      {stacks.length === 0 ? (
        <p className={styles.empty}>
          Nenhuma relíquia ainda. Elas caem na história, em fases específicas de
          cada área.
        </p>
      ) : (
        <ul className={styles.list} aria-label="Coleção de relíquias">
          {stacks.map((stack) => {
            const def = relicDefById(stack.defId)!;
            const equippedHere = stack.relics.find((r) =>
              equippedUids.has(r.uid),
            );
            return (
              <li
                key={stack.key}
                className={`${styles.row} ${styles[`rarity-${stack.rarity}`]}`}
              >
                <span className={styles.rowIcon}>{TYPE_ICONS[def.type]}</span>
                <span className={styles.rowBody}>
                  <strong className={styles.rowName}>
                    {def.name}
                    {stack.rarity === "legacy" && <CrownIcon size={14} />}
                    {stack.relics.length > 1 && (
                      <span className={styles.rowCount}>
                        {" "}
                        ×{stack.relics.length}
                      </span>
                    )}
                  </strong>
                  <span className={styles.rowMeta}>
                    {RELIC_TYPE_LABELS[def.type]} · {def.variant} ·{" "}
                    {RELIC_RARITY_LABELS[stack.rarity]}
                    {stack.devOnly ? " · DEV" : ""}
                    {equippedHere ? " · equipada" : ""}
                  </span>
                  <span className={styles.rowEffect}>
                    {relicEffectText(def, stack.rarity)}
                  </span>
                </span>
                <span className={styles.rowActions}>
                  {equippedHere ? (
                    <GameButton
                      small
                      onClick={() => equip(def.type, null)}
                      aria-label={`Desequipar ${def.name}`}
                    >
                      Desequipar
                    </GameButton>
                  ) : (
                    <GameButton
                      small
                      variant="gold"
                      onClick={() => equip(def.type, stack.relics[0].uid)}
                      aria-label={`Equipar ${def.name}`}
                    >
                      Equipar
                    </GameButton>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
