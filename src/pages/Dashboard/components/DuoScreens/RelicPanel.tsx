import { useMemo, useState } from "react";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import {
  RELIC_GRADE_LABELS,
  RELIC_RARITIES,
  RELIC_RARITY_LABELS,
  RELIC_TYPES,
  RELIC_TYPE_LABELS,
  relicDefById,
  relicEffectText,
  relicGrade,
  type RelicType,
} from "../../../../core/services/Relics";
import GameButton from "../../../../ui/GameButton";
import HelpTip from "../../../../ui/HelpTip";
import { CrownIcon, RelicTypeIcon } from "../../../../ui/icons";
import styles from "./RelicPanel.module.css";

/**
 * Relics (Fase 5.6, Humberto 25/12): mount the alchemist build
 * here -- one Manopla, one Martelo, one Orbe. Each copy rolled
 * its own attributes and grade (27/12 night), so copies list
 * one by one. Fusing lives in the forge; this screen only
 * equips (the affix also lands here later -- a relic never
 * drops with one). Inventory only shows what you have. Brief
 * subtitle, long text behind "?".
 */

const TYPE_ICONS: Record<RelicType, React.ReactNode> = {
  gauntlet: <RelicTypeIcon type="gauntlet" size={26} />,
  hammer: <RelicTypeIcon type="hammer" size={26} />,
  orb: <RelicTypeIcon type="orb" size={26} />,
};

const TYPE_SUBTITLES: Record<RelicType, string> = {
  gauntlet: "Sinergia e mana",
  hammer: "Efeito dos cards",
  orb: "Ataque elemental ou físico",
};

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

  // Each copy rolled its own attributes (27/12), so the
  // collection lists relics one by one, best grade first
  // inside family/rarity -- choosing which copy to equip
  // (and which to sacrifice in the forge) is the build.
  const collection = useMemo(
    () =>
      [...usable].sort((a, b) => {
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
      }),
    [usable],
  );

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
          Monte a build do alquimista: uma Manopla (sinergia; a do Fluxo,
          da rara para frente, também dá mana), um Martelo (efeito dos
          cards) e um Orbe (ataque elemental ou físico do nexian). Cada
          relíquia rola os próprios atributos: Grau I, II ou III conforme
          onde o valor caiu na faixa da raridade. Para evoluir uma
          relíquia, use Fundir na forja do alquimista, sacrificando
          qualquer três da mesma raridade. Relíquias caem só na história,
          em fases específicas de cada área.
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
                    {RELIC_RARITY_LABELS[relic.rarity]} ·{" "}
                    {RELIC_GRADE_LABELS[relicGrade(relic)]}
                    {relic.devOnly ? " · DEV" : ""}
                  </span>
                  <span className={styles.slotEffect}>
                    {relicEffectText(relic)}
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

      {collection.length === 0 ? (
        <p className={styles.empty}>
          Nenhuma relíquia ainda. Elas caem na história, em fases específicas de
          cada área.
        </p>
      ) : (
        <ul className={styles.list} aria-label="Coleção de relíquias">
          {collection.map((relic) => {
            const def = relicDefById(relic.defId)!;
            const equippedHere = equippedUids.has(relic.uid);
            return (
              <li
                key={relic.uid}
                className={`${styles.row} ${styles[`rarity-${relic.rarity}`]}`}
              >
                <span className={styles.rowIcon}>{TYPE_ICONS[def.type]}</span>
                <span className={styles.rowBody}>
                  <strong className={styles.rowName}>
                    {def.name}
                    {relic.rarity === "legacy" && <CrownIcon size={14} />}
                  </strong>
                  <span className={styles.rowMeta}>
                    {RELIC_TYPE_LABELS[def.type]} · {def.variant} ·{" "}
                    {RELIC_RARITY_LABELS[relic.rarity]} ·{" "}
                    {RELIC_GRADE_LABELS[relicGrade(relic)]}
                    {relic.devOnly ? " · DEV" : ""}
                    {equippedHere ? " · equipada" : ""}
                  </span>
                  <span className={styles.rowEffect}>
                    {relicEffectText(relic)}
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
                      onClick={() => equip(def.type, relic.uid)}
                      aria-label={`Equipar ${def.name} ${RELIC_GRADE_LABELS[relicGrade(relic)]}`}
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
