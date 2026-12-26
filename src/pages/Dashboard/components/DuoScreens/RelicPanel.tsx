import { useMemo, useState } from "react";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import {
  RELIC_RARITIES,
  RELIC_RARITY_LABELS,
  RELIC_TYPES,
  RELIC_TYPE_LABELS,
  RELICS,
  relicDefById,
  relicEffectText,
  sacrificeTerms,
  type OwnedRelic,
  type RelicType,
} from "../../../../core/services/Relics";
import GameButton from "../../../../ui/GameButton";
import HelpTip from "../../../../ui/HelpTip";
import { CrownIcon, GearIcon, HumanIcon, SparkIcon } from "../../../../ui/icons";
import styles from "./RelicPanel.module.css";

/**
 * Relics (Fase 5.6, Humberto 25/12): mount the alchemist build
 * here -- one Manopla, one Martelo, one Orbe. Sacrifice 3 of the
 * same type and rarity to raise the main one step; the chance is
 * written before confirming. Inventory only shows what you have.
 * Brief subtitle on screen, long explanation behind the "?".
 */

const TYPE_ICONS: Record<RelicType, React.ReactNode> = {
  gauntlet: <HumanIcon size={26} />,
  hammer: <GearIcon size={26} />,
  orb: <SparkIcon size={26} />,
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
  const [mainUid, setMainUid] = useState<string | null>(null);
  const [sacrificeUids, setSacrificeUids] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const state = player.relics;
  const usable = player.effectiveRelics;
  const equippedUids = new Set(
    Object.values(state.equipped).filter(Boolean) as string[]
  );
  const byUid = useMemo(
    () => new Map(usable.map((relic) => [relic.uid, relic])),
    [usable]
  );
  const main = mainUid ? byUid.get(mainUid) : undefined;
  const mainDef = main ? relicDefById(main.defId) : undefined;
  const terms = main ? sacrificeTerms(main.rarity) : null;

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

  const chooseMain = (stack: RelicStack) => {
    const uid =
      stack.relics.find((r) => equippedUids.has(r.uid))?.uid ??
      stack.relics[0].uid;
    setMainUid(uid);
    setSacrificeUids([]);
    setConfirming(false);
    setMessage(null);
  };

  const eligibleSacrifices = (stack: RelicStack): OwnedRelic[] => {
    if (!main || !mainDef) return [];
    const def = relicDefById(stack.defId)!;
    if (def.type !== mainDef.type || stack.rarity !== main.rarity) return [];
    if (stack.devOnly !== Boolean(main.devOnly)) return [];
    return stack.relics.filter(
      (r) => r.uid !== main.uid && !equippedUids.has(r.uid)
    );
  };

  const toggleSacrifice = (stack: RelicStack, delta: 1 | -1) => {
    const eligible = eligibleSacrifices(stack);
    if (delta === 1) {
      if (sacrificeUids.length >= RELICS.sacrificeCount) return;
      const next = eligible.find((r) => !sacrificeUids.includes(r.uid));
      if (!next) return;
      setSacrificeUids([...sacrificeUids, next.uid]);
    } else {
      const selected = eligible.filter((r) => sacrificeUids.includes(r.uid));
      const last = selected[selected.length - 1];
      if (!last) return;
      setSacrificeUids(sacrificeUids.filter((uid) => uid !== last.uid));
    }
    setConfirming(false);
  };

  const confirmSacrifice = () => {
    if (!main || !mainDef || !terms) return;
    const result = player.sacrificeRelic(main.uid, sacrificeUids);
    setConfirming(false);
    if (!result.ok) {
      setMessage(result.reason);
      return;
    }
    setMessage(
      result.success
        ? `${mainDef.name} subiu para ${RELIC_RARITY_LABELS[terms.next]}!`
        : `O sacrifício falhou: ${mainDef.name} foi mantida e as sacrificadas se perderam.`
    );
    setMainUid(null);
    setSacrificeUids([]);
    refresh();
  };

  return (
    <div className={styles.panel}>
      <div className={styles.titleRow}>
        <h3 className={styles.title}>Relíquias</h3>
        <HelpTip label="Como funcionam as relíquias">
          Monte a build do alquimista: uma Manopla (sinergia e mana),
          um Martelo (efeito dos cards) e um Orbe (velocidade e
          habilidades do nexian). Cada tipo tem variações para builds
          diferentes. Para melhorar, escolha a relíquia principal e
          sacrifique 3 do mesmo tipo e raridade: comum para rara é
          garantido, rara para lendária tem 60% de chance (se falhar, a
          principal fica e as sacrificadas se perdem) e lendária para
          Legado é garantido gastando joias. Relíquias caem só na
          história, em fases específicas de cada área.
          {player.devAllCards
            ? " Com a chave DEV ligada, cópias DEV liberam equipar e sacrificar para teste, sem tocar na coleção real."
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

      {main && mainDef && (
        <div className={styles.sacrificeBox}>
          <strong>
            Sacrifício: {mainDef.name} ({RELIC_RARITY_LABELS[main.rarity]})
          </strong>
          {terms ? (
            <>
              <span>
                Escolha {RELICS.sacrificeCount} relíquias do mesmo tipo e
                raridade abaixo ({sacrificeUids.length}/
                {RELICS.sacrificeCount}). Chance de subir para{" "}
                {RELIC_RARITY_LABELS[terms.next]}: {terms.chance}%
                {terms.jewelCost > 0
                  ? ` · custa ${terms.jewelCost} joias`
                  : ""}
                .
              </span>
              {!confirming ? (
                <div className={styles.sacrificeActions}>
                  <GameButton
                    variant="primary"
                    small
                    disabled={sacrificeUids.length !== RELICS.sacrificeCount}
                    onClick={() => setConfirming(true)}
                  >
                    Sacrificar
                  </GameButton>
                  <GameButton
                    small
                    onClick={() => {
                      setMainUid(null);
                      setSacrificeUids([]);
                    }}
                  >
                    Cancelar
                  </GameButton>
                </div>
              ) : (
                <div
                  className={styles.confirmBox}
                  role="alertdialog"
                  aria-label="Confirmar sacrifício"
                >
                  <span>
                    Deseja realmente sacrificar {RELICS.sacrificeCount}{" "}
                    relíquias para tentar subir {mainDef.name} para{" "}
                    {RELIC_RARITY_LABELS[terms.next]}? Chance:{" "}
                    {terms.chance}%
                    {terms.jewelCost > 0
                      ? `, gastando ${terms.jewelCost} joias`
                      : ""}
                    .
                    {terms.chance < 100
                      ? " Se falhar, a principal é mantida e as sacrificadas se perdem."
                      : ""}
                  </span>
                  <div className={styles.sacrificeActions}>
                    <GameButton
                      variant="primary"
                      small
                      onClick={confirmSacrifice}
                    >
                      Confirmar sacrifício
                    </GameButton>
                    <GameButton small onClick={() => setConfirming(false)}>
                      Voltar
                    </GameButton>
                  </div>
                </div>
              )}
            </>
          ) : (
            <span>Relíquia de Legado já está no topo.</span>
          )}
        </div>
      )}

      {stacks.length === 0 ? (
        <p className={styles.empty}>
          Nenhuma relíquia ainda. Elas caem na história, em fases
          específicas de cada área.
        </p>
      ) : (
        <ul className={styles.list} aria-label="Coleção de relíquias">
          {stacks.map((stack) => {
            const def = relicDefById(stack.defId)!;
            const equippedHere = stack.relics.find((r) =>
              equippedUids.has(r.uid)
            );
            const eligible = eligibleSacrifices(stack);
            const selectedHere = eligible.filter((r) =>
              sacrificeUids.includes(r.uid)
            ).length;
            const isMainStack =
              main !== undefined &&
              stack.relics.some((r) => r.uid === main.uid);
            return (
              <li
                key={stack.key}
                className={`${styles.row} ${styles[`rarity-${stack.rarity}`]} ${
                  isMainStack ? styles.rowMain : ""
                }`}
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
                    {isMainStack ? " · principal" : ""}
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
                  <GameButton
                    small
                    onClick={() => chooseMain(stack)}
                    aria-label={`Escolher ${def.name} como principal do sacrifício`}
                  >
                    Principal
                  </GameButton>
                  {main && eligible.length > 0 && (
                    <span className={styles.sacrificePicker}>
                      <GameButton
                        variant="icon"
                        small
                        disabled={selectedHere === 0}
                        onClick={() => toggleSacrifice(stack, -1)}
                        aria-label={`Tirar uma ${def.name} do sacrifício`}
                      >
                        −
                      </GameButton>
                      <span aria-label={`${selectedHere} para sacrificar`}>
                        {selectedHere}
                      </span>
                      <GameButton
                        variant="icon"
                        small
                        disabled={
                          selectedHere >= eligible.length ||
                          sacrificeUids.length >= RELICS.sacrificeCount
                        }
                        onClick={() => toggleSacrifice(stack, 1)}
                        aria-label={`Adicionar uma ${def.name} ao sacrifício`}
                      >
                        +
                      </GameButton>
                    </span>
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
