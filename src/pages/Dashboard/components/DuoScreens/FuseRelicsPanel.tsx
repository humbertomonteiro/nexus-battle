import { useEffect, useMemo, useRef, useState } from "react";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import {
  RELIC_GRADE_LABELS,
  RELIC_RARITIES,
  RELIC_RARITY_LABELS,
  RELIC_TYPES,
  RELIC_TYPE_LABELS,
  RELICS,
  relicBandText,
  relicDefById,
  relicEffectText,
  relicGrade,
  sacrificeTerms,
  type OwnedRelic,
  type RelicRarity,
  type RelicType,
} from "../../../../core/services/Relics";
import CardShowcase, { EmptyCardSlot } from "../../../../ui/CardShowcase";
import DecisionPopup from "../../../../ui/DecisionPopup";
import GameButton from "../../../../ui/GameButton";
import { playBattleSound } from "../../../../ui/battleSounds";
import {
  CrownIcon,
  FuseIcon,
  JewelIcon,
  RarityIcon,
  RelicTypeIcon,
} from "../../../../ui/icons";
import styles from "./FuseRelicsPanel.module.css";

/**
 * Fundir relíquias na forja (Humberto, 27/12 noite): relíquia é
 * objeto, não card — por enquanto ícone (imagem sem fundo quando
 * houver arte). Um círculo grande no centro é a principal e o
 * próprio selecionador: clicar sobe o mostrador das receitas com
 * as relíquias. Embaixo, três círculos menores já em tela, mas
 * desativados enquanto a principal estiver vazia; clicar em
 * qualquer um abre o selecionador já filtrado pela raridade
 * da principal (qualquer relíquia da mesma raridade serve,
 * 27/12 noite), escolhe os três e fecha. Cada cópia mostra
 * grau e valores próprios; ao subir, a principal mantém a
 * família e rerola os atributos na nova faixa. O botão só
 * habilita com os três, com a chance acima dele: comum→rara
 * 85%, rara→lendária 50%, lendária→Legado 30% ou garantido com
 * joias. Ao fundir, o objeto brilha carregando; sucesso aumenta
 * o brilho na nova raridade, falha apaga com tremor — com sons
 * de forja. Equipada nunca sacrifica. Risco abre o popup de
 * decisão (com "não mostrar novamente"); garantido não pergunta.
 */

const TYPE_ICONS: Record<RelicType, (size: number) => React.ReactNode> = {
  gauntlet: (size) => <RelicTypeIcon type="gauntlet" size={size} />,
  hammer: (size) => <RelicTypeIcon type="hammer" size={size} />,
  orb: (size) => <RelicTypeIcon type="orb" size={size} />,
};

/** Copies one by one (each rolled its own values), best grade first. */
function sortRelics(relics: OwnedRelic[]): OwnedRelic[] {
  return [...relics].sort((a, b) => {
    const defA = relicDefById(a.defId)!;
    const defB = relicDefById(b.defId)!;
    const typeOrder =
      RELIC_TYPES.indexOf(defA.type) - RELIC_TYPES.indexOf(defB.type);
    if (typeOrder !== 0) return typeOrder;
    const rarityOrder =
      RELIC_RARITIES.indexOf(a.rarity) - RELIC_RARITIES.indexOf(b.rarity);
    if (rarityOrder !== 0) return rarityOrder;
    const nameOrder = defA.name.localeCompare(defB.name, "pt-BR");
    if (nameOrder !== 0) return nameOrder;
    return relicGrade(b) - relicGrade(a);
  });
}

type FusePhase = "charging" | "success" | "fail";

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
  const [selector, setSelector] = useState<"main" | "sacrifices" | null>(
    null
  );
  const [mainUid, setMainUid] = useState<string | null>(null);
  const [sacrificeUids, setSacrificeUids] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<{ title: string; text: string } | null>(
    null
  );
  const [phase, setPhase] = useState<FusePhase | null>(null);
  // Snapshot do que está fundindo: o sacrifício consome as peças
  // na hora (e a principal DEV troca de uid), mas a animação
  // mostra o objeto brilhando até o resultado.
  const [animSnapshot, setAnimSnapshot] = useState<{
    main: OwnedRelic;
    sacrifices: OwnedRelic[];
  } | null>(null);
  // Legado choice: risky without jewels by default, so a
  // guaranteed fuse never spends jewels unasked (27/12).
  const [legacyWithJewels, setLegacyWithJewels] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(
    () => () => {
      timers.current.forEach((timer) => window.clearTimeout(timer));
    },
    []
  );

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
  const fusing = phase !== null;

  const mainChoices = useMemo(
    () => sortRelics(usable.filter((r) => r.rarity === rarityFilter)),
    [usable, rarityFilter]
  );

  const eligibleSacrifices = useMemo(() => {
    if (!main || !mainDef) return [];
    return usable.filter((relic) => {
      const def = relicDefById(relic.defId);
      return (
        // Any relic of the same rarity sacrifices (27/12).
        Boolean(def) &&
        relic.rarity === main.rarity &&
        Boolean(relic.devOnly) === Boolean(main.devOnly) &&
        relic.uid !== main.uid &&
        !equippedUids.has(relic.uid)
      );
    });
  }, [usable, main, mainDef, equippedUids]);
  const sacrificeChoices = useMemo(
    () => sortRelics(eligibleSacrifices),
    [eligibleSacrifices]
  );
  const sacrifices = sacrificeUids
    .map((uid) => byUid.get(uid))
    .filter((r): r is OwnedRelic => !!r);
  const displayMain = animSnapshot?.main ?? main;
  const displayMainDef = displayMain
    ? relicDefById(displayMain.defId)
    : undefined;
  const displaySacrifices = animSnapshot?.sacrifices ?? sacrifices;

  const chooseMain = (relic: OwnedRelic) => {
    setMainUid(relic.uid);
    setSacrificeUids([]);
    setSelector(null);
    setConfirming(false);
    setResult(null);
    setLegacyWithJewels(false);
  };

  const toggleSacrifice = (relic: OwnedRelic) => {
    if (sacrificeUids.includes(relic.uid)) {
      setSacrificeUids(sacrificeUids.filter((uid) => uid !== relic.uid));
    } else {
      if (sacrificeUids.length >= RELICS.sacrificeCount) return;
      const chosen = [...sacrificeUids, relic.uid];
      setSacrificeUids(chosen);
      // Escolheu os três, o selecionador fecha (27/12).
      if (chosen.length >= RELICS.sacrificeCount) setSelector(null);
    }
    setConfirming(false);
  };

  const tryFuse = (dontShowAgain = false) => {
    if (!main || !mainDef || !terms || fusing) return;
    if (dontShowAgain) player.setFuseWarningDisabled(true);
    setAnimSnapshot({ main, sacrifices });
    const outcome = player.sacrificeRelic(
      main.uid,
      sacrificeUids,
      Math.random,
      legacyWithJewels
    );
    setConfirming(false);
    if (!outcome.ok) {
      setAnimSnapshot(null);
      setResult({ title: "Não deu para fundir", text: outcome.reason });
      createPlayer(player.toProps());
      return;
    }
    // O objeto brilha carregando e só então mostra se melhorou
    // (brilho maior) ou falhou (apaga) — com som de forja.
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const chargeMs = reduced ? 300 : 1250;
    const settleMs = reduced ? 350 : 1150;
    setPhase("charging");
    playBattleSound("forgeFuse");
    timers.current.push(
      window.setTimeout(() => {
        setPhase(outcome.success ? "success" : "fail");
        playBattleSound(outcome.success ? "forgeSuccess" : "forgeFail");
      }, chargeMs),
      window.setTimeout(() => {
        setPhase(null);
        setAnimSnapshot(null);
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
      }, chargeMs + settleMs)
    );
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
    !jewelMissing &&
    !fusing;

  const mainRarityClass =
    phase === "success" && terms
      ? styles[`rarity-${terms.next}`]
      : displayMain
        ? styles[`rarity-${displayMain.rarity}`]
        : "";

  const relicPick = (
    relic: OwnedRelic,
    onPick: () => void,
    label: string,
    selected = false
  ) => {
    const def = relicDefById(relic.defId)!;
    const equippedHere = equippedUids.has(relic.uid);
    return (
      <li key={relic.uid} className={styles.pickWrap}>
        <button
          type="button"
          className={`${styles.pick} ${styles[`rarity-${relic.rarity}`]} ${
            selected ? styles.pickActive : ""
          }`}
          aria-label={label}
          aria-pressed={selected}
          onClick={onPick}
        >
          <span className={styles.pickDisc}>{TYPE_ICONS[def.type](34)}</span>
          <span className={styles.pickText}>
            <strong>
              {def.name} · {RELIC_GRADE_LABELS[relicGrade(relic)]}
            </strong>
            <small>
              {RELIC_TYPE_LABELS[def.type]} · {def.variant} ·{" "}
              {RELIC_RARITY_LABELS[relic.rarity]}
              {relic.devOnly ? " · DEV" : ""}
              {equippedHere ? " · equipada" : ""}
            </small>
            <small>{relicEffectText(relic)}</small>
          </span>
          {selected && <span className={styles.pickBadge}>✓</span>}
        </button>
      </li>
    );
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.stage} aria-label="Fundir relíquias">
        <button
          type="button"
          className={`${styles.mainCircle} ${mainRarityClass} ${
            phase === "charging" ? styles.charging : ""
          } ${phase === "success" ? styles.fusedGlow : ""} ${
            phase === "fail" ? styles.fuseFailed : ""
          }`}
          aria-label={
            displayMain && displayMainDef
              ? `Relíquia principal ${displayMainDef.name}. Trocar principal`
              : "Escolher a relíquia principal"
          }
          disabled={fusing}
          onClick={() => setSelector("main")}
        >
          {displayMain && displayMainDef ? (
            <>
              <span className={styles.mainDisc}>
                {TYPE_ICONS[displayMainDef.type](58)}
              </span>
              <strong>
                {displayMainDef.name} ·{" "}
                {RELIC_GRADE_LABELS[relicGrade(displayMain)]}
                {terms?.next === "legacy" && <CrownIcon size={14} />}
              </strong>
              <small className={styles.mainMeta}>
                {RELIC_TYPE_LABELS[displayMainDef.type]} ·{" "}
                {displayMainDef.variant}
                {displayMain.devOnly ? " · DEV" : ""}
                {equippedUids.has(displayMain.uid) ? " · equipada" : ""}
              </small>
              {terms && (
                <small className={styles.mainStep}>
                  <RarityIcon rarity={displayMain.rarity} size={13} />
                  {RELIC_RARITY_LABELS[displayMain.rarity]} →{" "}
                  <RarityIcon rarity={terms.next} size={13} />
                  {RELIC_RARITY_LABELS[terms.next]}
                </small>
              )}
            </>
          ) : (
            <>
              <span className={`${styles.mainDisc} ${styles.discEmpty}`}>
                <FuseIcon size={52} />
              </span>
              <strong>Relíquia principal</strong>
              <small>Toque para escolher quem vai evoluir</small>
            </>
          )}
        </button>

        {main && mainDef && terms && (
          <p className={styles.effectLine}>
            Agora: {relicEffectText(main)} · Depois, rerolando na faixa:{" "}
            {relicBandText(mainDef, terms.next)}
          </p>
        )}

        <div className={styles.sacrificeRow} aria-label="Sacrifícios">
          {Array.from({ length: RELICS.sacrificeCount }, (_, index) => {
            const sacrifice = displaySacrifices[index];
            const def = sacrifice ? relicDefById(sacrifice.defId) : undefined;
            return (
              <button
                key={index}
                type="button"
                className={`${styles.sacrificeCircle} ${
                  sacrifice ? styles[`rarity-${sacrifice.rarity}`] : ""
                } ${fusing && sacrifice ? styles.sacrificeConsuming : ""}`}
                disabled={!main || fusing}
                aria-label={
                  sacrifice && def
                    ? `Sacrifício ${index + 1}: ${def.name}. Trocar sacrifícios`
                    : `Escolher sacrifício ${index + 1}`
                }
                onClick={() => setSelector("sacrifices")}
              >
                {sacrifice && def ? (
                  <>
                    <span className={styles.sacrificeDisc}>
                      {TYPE_ICONS[def.type](34)}
                    </span>
                    <strong>{def.name}</strong>
                    <small>
                      {RELIC_RARITY_LABELS[sacrifice.rarity]} ·{" "}
                      {RELIC_GRADE_LABELS[relicGrade(sacrifice)]}
                      {sacrifice.devOnly ? " · DEV" : ""}
                    </small>
                  </>
                ) : (
                  <>
                    <span
                      className={`${styles.sacrificeDisc} ${styles.discEmpty}`}
                    >
                      <FuseIcon size={30} />
                    </span>
                    <small>sacrifício {index + 1}</small>
                  </>
                )}
              </button>
            );
          })}
        </div>

        <div className={styles.tryBox}>
          {terms ? (
            <>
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
                  Joias insuficientes para garantir o Legado.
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
                    disabled={fusing}
                    onClick={() => setLegacyWithJewels(false)}
                  >
                    Tentar sem joia · {RELICS.legacyChanceWithoutJewels}%
                  </button>
                  <button
                    type="button"
                    className={`${styles.rarityButton} ${legacyWithJewels ? styles.rarityActive : ""}`}
                    aria-pressed={legacyWithJewels}
                    disabled={fusing}
                    onClick={() => setLegacyWithJewels(true)}
                  >
                    <JewelIcon size={15} /> Garantir com{" "}
                    {RELICS.legacyJewelCost} joias · 100%
                  </button>
                </div>
              )}
            </>
          ) : (
            <span className={styles.chanceHint}>
              Comum → rara 85% · rara → lendária 50% · lendária → legado
              30%
            </span>
          )}
          <GameButton variant="primary" disabled={!canTry} onClick={onTry}>
            <FuseIcon size={17} /> Fundir
            {main ? ` (${sacrificeUids.length}/${RELICS.sacrificeCount})` : ""}
          </GameButton>
        </div>
      </div>

      {selector === "main" && (
        <CardShowcase
          title="Relíquia principal"
          subtitle={`${usable.filter((r) => r.rarity !== "legacy").length} relíquias`}
          ariaLabel="Selecionador de relíquia principal"
          closeLabel="Fechar selecionador de relíquias"
          onClose={() => setSelector(null)}
          navPrevLabel="Relíquias anteriores"
          navNextLabel="Próximas relíquias"
          listLabel="Relíquias para evoluir"
          filters={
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
                  aria-label={`Filtrar ${RELIC_RARITY_LABELS[rarity]}`}
                  onClick={() => setRarityFilter(rarity)}
                >
                  <RarityIcon rarity={rarity} size={14} />
                  {RELIC_RARITY_LABELS[rarity]}
                  <span>{usable.filter((r) => r.rarity === rarity).length}</span>
                </button>
              ))}
            </div>
          }
          empty={
            mainChoices.length === 0 ? (
              <EmptyCardSlot
                label={`Sem relíquia ${RELIC_RARITY_LABELS[rarityFilter].toLowerCase()}`}
              />
            ) : undefined
          }
        >
          {mainChoices.map((relic) =>
            relicPick(
              relic,
              () => chooseMain(relic),
              `Escolher ${relicDefById(relic.defId)!.name} ${RELIC_GRADE_LABELS[relicGrade(relic)]} como principal`
            )
          )}
        </CardShowcase>
      )}

      {selector === "sacrifices" && main && mainDef && (
        <CardShowcase
          title="Sacrifícios"
          subtitle={`${sacrificeUids.length}/${RELICS.sacrificeCount} · qualquer relíquia ${RELIC_RARITY_LABELS[main.rarity].toLowerCase()} · equipada não entra`}
          ariaLabel="Selecionador de sacrifícios"
          closeLabel="Fechar selecionador de sacrifícios"
          onClose={() => setSelector(null)}
          navPrevLabel="Sacrifícios anteriores"
          navNextLabel="Próximos sacrifícios"
          listLabel="Relíquias para sacrificar"
          filters={
            <GameButton
              variant="primary"
              small
              onClick={() => setSelector(null)}
            >
              Fechar ({sacrificeUids.length}/{RELICS.sacrificeCount})
            </GameButton>
          }
          empty={
            sacrificeChoices.length === 0 ? (
              <EmptyCardSlot label="Sem relíquia livre" />
            ) : undefined
          }
        >
          {sacrificeChoices.map((relic) =>
            relicPick(
              relic,
              () => toggleSacrifice(relic),
              `${sacrificeUids.includes(relic.uid) ? "Tirar" : "Adicionar"} ${relicDefById(relic.defId)!.name} ${RELIC_GRADE_LABELS[relicGrade(relic)]} dos sacrifícios`,
              sacrificeUids.includes(relic.uid)
            )
          )}
        </CardShowcase>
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
