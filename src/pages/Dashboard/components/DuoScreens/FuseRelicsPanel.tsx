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
  type RelicRarity,
  type RelicType,
} from "../../../../core/services/Relics";
import DecisionPopup from "../../../../ui/DecisionPopup";
import GameButton from "../../../../ui/GameButton";
import {
  CrownIcon,
  FuseIcon,
  GearIcon,
  HumanIcon,
  JewelIcon,
  SparkIcon,
} from "../../../../ui/icons";
import styles from "./FuseRelicsPanel.module.css";

/**
 * Fundir relíquias na forja (Humberto, 27/12): choose button like
 * creation opens the list filtered by the rarity chosen to evolve;
 * picking the main closes it. The three sacrifice slots open a
 * list already filtered to the same family and rarity, select
 * three and close. Main on top, sacrifices below, try button with
 * the success chance above it. Equipped relics never sacrifice.
 * Rules: common->rare 100%, rare->legendary 60% (main kept,
 * sacrifices lost), legendary->Legado player's choice: try
 * without jewels at 40% or guarantee with jewels. Guaranteed
 * fuses never ask; only the risky try opens the decision popup
 * (with "não mostrar novamente"), and the result shows in a
 * popup, not lost at the bottom (27/12).
 */

const TYPE_ICONS: Record<RelicType, React.ReactNode> = {
  gauntlet: <HumanIcon size={24} />,
  hammer: <GearIcon size={24} />,
  orb: <SparkIcon size={24} />,
};

interface RelicStack {
  key: string;
  defId: string;
  rarity: RelicRarity;
  devOnly: boolean;
  relics: OwnedRelic[];
}

function stackRelics(relics: OwnedRelic[]): RelicStack[] {
  const grouped = new Map<string, RelicStack>();
  for (const relic of relics) {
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
    return defA.name.localeCompare(defB.name, "pt-BR");
  });
}

export default function FuseRelicsPanel({
  player,
  createPlayer,
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
}) {
  const [rarityFilter, setRarityFilter] = useState<
    Exclude<RelicRarity, "legacy">
  >("common");
  const [mainListOpen, setMainListOpen] = useState(false);
  const [sacrificeListOpen, setSacrificeListOpen] = useState(false);
  const [mainUid, setMainUid] = useState<string | null>(null);
  const [sacrificeUids, setSacrificeUids] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<{ title: string; text: string } | null>(
    null
  );
  // Legado choice: risky without jewels by default, so a
  // guaranteed fuse never spends jewels unasked (27/12).
  const [legacyWithJewels, setLegacyWithJewels] = useState(false);

  const state = player.relics;
  const usable = player.effectiveRelics;
  const equippedUids = useMemo(
    () => new Set(Object.values(state.equipped).filter(Boolean) as string[]),
    [state.equipped]
  );
  const byUid = useMemo(
    () => new Map(usable.map((relic) => [relic.uid, relic])),
    [usable]
  );
  const main = mainUid ? byUid.get(mainUid) : undefined;
  const mainDef = main ? relicDefById(main.defId) : undefined;
  const terms = main ? sacrificeTerms(main.rarity, legacyWithJewels) : null;
  const jewels = player.economy.jewels;
  const jewelMissing =
    terms !== null && terms.jewelCost > 0 && jewels < terms.jewelCost;

  const mainStacks = useMemo(
    () => stackRelics(usable.filter((r) => r.rarity === rarityFilter)),
    [usable, rarityFilter]
  );

  const eligibleSacrifices = useMemo(() => {
    if (!main || !mainDef) return [];
    return usable.filter((relic) => {
      const def = relicDefById(relic.defId);
      return (
        def?.type === mainDef.type &&
        relic.rarity === main.rarity &&
        Boolean(relic.devOnly) === Boolean(main.devOnly) &&
        relic.uid !== main.uid &&
        !equippedUids.has(relic.uid)
      );
    });
  }, [usable, main, mainDef, equippedUids]);
  const sacrificeStacks = useMemo(
    () => stackRelics(eligibleSacrifices),
    [eligibleSacrifices]
  );
  const sacrifices = sacrificeUids
    .map((uid) => byUid.get(uid))
    .filter((r): r is OwnedRelic => !!r);

  const chooseMain = (stack: RelicStack) => {
    const uid =
      stack.relics.find((r) => equippedUids.has(r.uid))?.uid ??
      stack.relics[0].uid;
    setMainUid(uid);
    setSacrificeUids([]);
    setMainListOpen(false);
    setSacrificeListOpen(false);
    setConfirming(false);
    setResult(null);
    setLegacyWithJewels(false);
  };

  const toggleSacrifice = (stack: RelicStack, delta: 1 | -1) => {
    if (delta === 1) {
      if (sacrificeUids.length >= RELICS.sacrificeCount) return;
      const next = stack.relics.find((r) => !sacrificeUids.includes(r.uid));
      if (!next) return;
      setSacrificeUids([...sacrificeUids, next.uid]);
    } else {
      const selected = stack.relics.filter((r) =>
        sacrificeUids.includes(r.uid)
      );
      const last = selected[selected.length - 1];
      if (!last) return;
      setSacrificeUids(sacrificeUids.filter((uid) => uid !== last.uid));
    }
    setConfirming(false);
  };

  const tryFuse = (dontShowAgain = false) => {
    if (!main || !mainDef || !terms) return;
    if (dontShowAgain) player.setFuseWarningDisabled(true);
    const outcome = player.sacrificeRelic(
      main.uid,
      sacrificeUids,
      Math.random,
      legacyWithJewels
    );
    setConfirming(false);
    if (!outcome.ok) {
      setResult({ title: "Não deu para fundir", text: outcome.reason });
      createPlayer(player.toProps());
      return;
    }
    setResult(
      outcome.success
        ? {
            title: "Fusão deu certo!",
            text: `${mainDef.name} fundiu e subiu para ${RELIC_RARITY_LABELS[terms.next]}!`,
          }
        : {
            title: "A fusão falhou",
            text: `${mainDef.name} foi mantida e os sacrifícios se perderam.`,
          }
    );
    setMainUid(null);
    setSacrificeUids([]);
    createPlayer(player.toProps());
  };

  // Guaranteed (100%) never asks; only the risky try opens the
  // decision popup, unless the player turned it off (27/12).
  const onTry = () => {
    if (!terms) return;
    if (terms.chance >= 100 || player.fuseWarningDisabled) tryFuse();
    else setConfirming(true);
  };

  const canTry =
    !!main &&
    !!terms &&
    sacrificeUids.length === RELICS.sacrificeCount &&
    !jewelMissing;

  return (
    <div className={styles.wrap}>
      <div className={styles.topBar}>
        <button
          type="button"
          className={styles.chooseButton}
          aria-expanded={mainListOpen}
          onClick={() => {
            setMainListOpen(!mainListOpen);
            setSacrificeListOpen(false);
          }}
        >
          <FuseIcon size={19} />
          Selecione a relíquia principal
          <span>
            {usable.filter((r) => r.rarity !== "legacy").length} relíquias
          </span>
        </button>
        <span className={styles.summary}>
          {main && mainDef && terms
            ? `${mainDef.name} · ${RELIC_RARITY_LABELS[main.rarity]} → ${RELIC_RARITY_LABELS[terms.next]}`
            : "Escolha quem vai evoluir"}
        </span>
      </div>

      {mainListOpen && (
        <section className={styles.listPanel} aria-label="Lista de relíquias">
          <div
            className={styles.rarityFilters}
            role="group"
            aria-label="Raridade para evoluir"
          >
            {(["common", "rare", "legendary"] as const).map((rarity) => (
              <button
                key={rarity}
                type="button"
                className={`${styles.rarityButton} ${rarityFilter === rarity ? styles.rarityActive : ""}`}
                aria-pressed={rarityFilter === rarity}
                onClick={() => setRarityFilter(rarity)}
              >
                {RELIC_RARITY_LABELS[rarity]}
                <span>
                  {usable.filter((r) => r.rarity === rarity).length}
                </span>
              </button>
            ))}
          </div>
          {mainStacks.length === 0 ? (
            <p className={styles.empty}>
              Nenhuma relíquia {RELIC_RARITY_LABELS[rarityFilter].toLowerCase()}{" "}
              ainda. Relíquias caem na história, em fases específicas de cada
              área.
            </p>
          ) : (
            <ul className={styles.list}>
              {mainStacks.map((stack) => {
                const def = relicDefById(stack.defId)!;
                const equippedHere = stack.relics.some((r) =>
                  equippedUids.has(r.uid)
                );
                return (
                  <li key={stack.key}>
                    <button
                      type="button"
                      className={styles.item}
                      onClick={() => chooseMain(stack)}
                      aria-label={`Escolher ${def.name} como principal`}
                    >
                      <span className={styles.itemIcon}>
                        {TYPE_ICONS[def.type]}
                      </span>
                      <span className={styles.itemText}>
                        <strong>
                          {def.name}
                          {stack.relics.length > 1
                            ? ` ×${stack.relics.length}`
                            : ""}
                        </strong>
                        <small>
                          {RELIC_TYPE_LABELS[def.type]} · {def.variant} ·{" "}
                          {RELIC_RARITY_LABELS[stack.rarity]}
                          {stack.devOnly ? " · DEV" : ""}
                          {equippedHere ? " · equipada" : ""}
                        </small>
                        <small>{relicEffectText(def, stack.rarity)}</small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {main && mainDef && terms && (
        <div className={styles.stage}>
          <div
            className={`${styles.mainCard} ${styles[`rarity-${main.rarity}`]}`}
            aria-label="Relíquia a evoluir"
          >
            <span className={styles.itemIcon}>{TYPE_ICONS[mainDef.type]}</span>
            <span className={styles.itemText}>
              <strong>
                {mainDef.name}
                {terms.next === "legacy" && <CrownIcon size={14} />}
              </strong>
              <small>
                {RELIC_TYPE_LABELS[mainDef.type]} · {mainDef.variant} ·{" "}
                {RELIC_RARITY_LABELS[main.rarity]} →{" "}
                {RELIC_RARITY_LABELS[terms.next]}
                {main.devOnly ? " · DEV" : ""}
                {equippedUids.has(main.uid) ? " · equipada" : ""}
              </small>
              <small>
                Agora: {relicEffectText(mainDef, main.rarity)}
              </small>
              <small>
                Depois: {relicEffectText(mainDef, terms.next)}
              </small>
            </span>
          </div>

          <button
            type="button"
            className={styles.chooseButton}
            aria-expanded={sacrificeListOpen}
            onClick={() => {
              setSacrificeListOpen(!sacrificeListOpen);
              setMainListOpen(false);
            }}
          >
            <FuseIcon size={19} />
            Escolher os sacrifícios
            <span>
              {sacrificeUids.length}/{RELICS.sacrificeCount} · mesma família e
              raridade
            </span>
          </button>

          {sacrificeListOpen && (
            <section
              className={styles.listPanel}
              aria-label="Lista de sacrifícios"
            >
              {sacrificeStacks.length === 0 ? (
                <p className={styles.empty}>
                  Nenhuma relíquia {RELIC_TYPE_LABELS[mainDef.type]}{" "}
                  {RELIC_RARITY_LABELS[main.rarity].toLowerCase()} livre para
                  sacrificar. Equipada não entra.
                </p>
              ) : (
                <ul className={styles.list}>
                  {sacrificeStacks.map((stack) => {
                    const def = relicDefById(stack.defId)!;
                    const selectedHere = stack.relics.filter((r) =>
                      sacrificeUids.includes(r.uid)
                    ).length;
                    return (
                      <li key={stack.key} className={styles.item}>
                        <span className={styles.itemIcon}>
                          {TYPE_ICONS[def.type]}
                        </span>
                        <span className={styles.itemText}>
                          <strong>
                            {def.name}
                            {stack.relics.length > 1
                              ? ` ×${stack.relics.length}`
                              : ""}
                          </strong>
                          <small>
                            {RELIC_TYPE_LABELS[def.type]} · {def.variant} ·{" "}
                            {RELIC_RARITY_LABELS[stack.rarity]}
                            {stack.devOnly ? " · DEV" : ""}
                          </small>
                          <small>{relicEffectText(def, stack.rarity)}</small>
                        </span>
                        <span className={styles.picker}>
                          <GameButton
                            variant="icon"
                            small
                            disabled={selectedHere === 0}
                            onClick={() => toggleSacrifice(stack, -1)}
                            aria-label={`Tirar uma ${def.name} dos sacrifícios`}
                          >
                            −
                          </GameButton>
                          <span aria-label={`${selectedHere} selecionadas`}>
                            {selectedHere}
                          </span>
                          <GameButton
                            variant="icon"
                            small
                            disabled={
                              selectedHere >= stack.relics.length ||
                              sacrificeUids.length >= RELICS.sacrificeCount
                            }
                            onClick={() => toggleSacrifice(stack, 1)}
                            aria-label={`Adicionar uma ${def.name} aos sacrifícios`}
                          >
                            +
                          </GameButton>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <GameButton
                variant="primary"
                small
                onClick={() => setSacrificeListOpen(false)}
              >
                Fechar ({sacrificeUids.length}/{RELICS.sacrificeCount})
              </GameButton>
            </section>
          )}

          <div className={styles.sacrificeSlots} aria-label="Sacrifícios">
            {Array.from({ length: RELICS.sacrificeCount }, (_, index) => {
              const sacrifice = sacrifices[index];
              const def = sacrifice
                ? relicDefById(sacrifice.defId)
                : undefined;
              return (
                <div
                  key={index}
                  className={`${styles.slot} ${sacrifice ? styles.slotFilled : ""}`}
                >
                  {sacrifice && def ? (
                    <>
                      <span className={styles.itemIcon}>
                        {TYPE_ICONS[def.type]}
                      </span>
                      <strong>{def.name}</strong>
                      <small>
                        {RELIC_RARITY_LABELS[sacrifice.rarity]}
                        {sacrifice.devOnly ? " · DEV" : ""}
                      </small>
                    </>
                  ) : (
                    <span className={styles.slotEmpty}>
                      sacrifício {index + 1}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className={styles.tryBox}>
            <span className={styles.chance}>
              Chance de acerto: {terms.chance}%
              {terms.jewelCost > 0 && (
                <>
                  {" · "}
                  <JewelIcon size={15} /> {terms.jewelCost} joias (você tem{" "}
                  {jewels})
                </>
              )}
            </span>
            {jewelMissing && (
              <span className={styles.warning}>
                Joias insuficientes para o Legado.
              </span>
            )}
            {terms.chance < 100 && (
              <span className={styles.warning}>
                Se falhar, a principal fica e os sacrifícios se perdem.
              </span>
            )}
            {terms.next === "legacy" && (
              <div
                className={styles.legacyChoice}
                role="group"
                aria-label="Como tentar o Legado"
              >
                <button
                  type="button"
                  className={`${styles.rarityButton} ${!legacyWithJewels ? styles.rarityActive : ""}`}
                  aria-pressed={!legacyWithJewels}
                  onClick={() => setLegacyWithJewels(false)}
                >
                  Tentar sem joia · {RELICS.legacyChanceWithoutJewels}%
                </button>
                <button
                  type="button"
                  className={`${styles.rarityButton} ${legacyWithJewels ? styles.rarityActive : ""}`}
                  aria-pressed={legacyWithJewels}
                  onClick={() => setLegacyWithJewels(true)}
                >
                  <JewelIcon size={15} /> Garantir com {RELICS.legacyJewelCost}{" "}
                  joias · 100%
                </button>
              </div>
            )}
            <GameButton variant="primary" disabled={!canTry} onClick={onTry}>
              Tentar fundir
            </GameButton>
          </div>
        </div>
      )}

      {confirming && main && mainDef && terms && (
        <DecisionPopup
          title="Tentar a fusão?"
          text={`Fundir ${RELICS.sacrificeCount} relíquias para tentar subir ${mainDef.name} para ${RELIC_RARITY_LABELS[terms.next]}? Chance de acerto: ${terms.chance}%. Se falhar, a principal fica e os sacrifícios se perdem.`}
          confirmLabel="Tentar fundir"
          dontShowAgainLabel="Não mostrar novamente"
          onCancel={() => setConfirming(false)}
          onConfirm={(dontShowAgain) => tryFuse(dontShowAgain)}
        />
      )}

      {result && (
        <DecisionPopup
          title={result.title}
          text={result.text}
          confirmLabel="Entendi"
          onConfirm={() => setResult(null)}
        />
      )}
    </div>
  );
}
