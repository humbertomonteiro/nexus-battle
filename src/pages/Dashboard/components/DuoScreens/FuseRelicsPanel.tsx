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
 * Sucesso não é aviso de texto: mostra a relíquia criada com
 * animação pelo grau, botão para equipar na aba de relíquias e
 * fechar (botão ou clique fora) -- Humberto, 27/12 noite.
 * Layout da relíquia: ícone de raridade no canto superior
 * esquerdo e grau no canto superior direito.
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
  onGoRelics,
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
  /** Leva para a aba de relíquias do alquimista (equipar). */
  onGoRelics?: () => void;
}) {
  const [rarityFilter, setRarityFilter] = useState<
    Exclude<RelicRarity, "legacy">
  >("common");
  const [typeFilter, setTypeFilter] = useState<RelicType | "all">("all");
  const [selector, setSelector] = useState<"main" | "sacrifices" | null>(
    null
  );
  const [mainUid, setMainUid] = useState<string | null>(null);
  const [sacrificeUids, setSacrificeUids] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<{ title: string; text: string } | null>(
    null
  );
  // Relíquia criada na fusão que deu certo: aparece em cena com
  // animação pelo grau, no lugar do aviso de texto (27/12).
  const [created, setCreated] = useState<OwnedRelic | null>(null);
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
    () =>
      sortRelics(
        usable.filter(
          (r) =>
            r.rarity === rarityFilter &&
            (typeFilter === "all" ||
              relicDefById(r.defId)?.type === typeFilter)
        )
      ),
    [usable, rarityFilter, typeFilter]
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
    setCreated(null);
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
        if (outcome.success) {
          // Sem aviso de "deu certo": a relíquia criada aparece.
          setCreated(outcome.relic);
        } else {
          setResult({
            title: "A fusão falhou",
            text: `${mainDef.name} foi mantida e os sacrifícios se perderam.`,
          });
        }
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

  // Layout da relíquia (27/12): raridade no canto superior
  // esquerdo, grau no canto superior direito.
  const cornerBadges = (relic: OwnedRelic, raritySize = 18) => (
    <>
      <span
        className={styles.cornerRarity}
        aria-label={`Raridade ${RELIC_RARITY_LABELS[relic.rarity]}`}
      >
        <RarityIcon rarity={relic.rarity} size={raritySize} />
      </span>
      <span className={styles.cornerGrade}>
        {RELIC_GRADE_LABELS[relicGrade(relic)]}
      </span>
    </>
  );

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
          {cornerBadges(relic)}
          <span className={styles.pickDisc}>{TYPE_ICONS[def.type](34)}</span>
          <span className={styles.pickText}>
            <strong>{def.name}</strong>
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
              {cornerBadges(displayMain, 20)}
              <span className={styles.mainDisc}>
                {TYPE_ICONS[displayMainDef.type](58)}
              </span>
              <strong>
                {displayMainDef.name}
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
              <strong>Selecionar relíquia</strong>
              <small>Fundir para alcançar outro nível</small>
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
                    {cornerBadges(sacrifice, 14)}
                    <span className={styles.sacrificeDisc}>
                      {TYPE_ICONS[def.type](34)}
                    </span>
                    <strong>{def.name}</strong>
                    <small>
                      {RELIC_RARITY_LABELS[sacrifice.rarity]}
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
          <GameButton
            variant="primary"
            className={styles.fuseButton}
            disabled={!canTry}
            onClick={onTry}
          >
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
              className={styles.iconFilters}
              role="group"
              aria-label="Filtrar relíquias"
            >
              {(["common", "rare", "legendary"] as const).map((rarity) => (
                <button
                  key={rarity}
                  type="button"
                  className={`${styles.iconFilter} ${rarityFilter === rarity ? styles.iconFilterActive : ""}`}
                  aria-pressed={rarityFilter === rarity}
                  aria-label={`Filtrar ${RELIC_RARITY_LABELS[rarity]}`}
                  title={RELIC_RARITY_LABELS[rarity]}
                  onClick={() => setRarityFilter(rarity)}
                >
                  <RarityIcon rarity={rarity} size={22} />
                  <span>
                    {usable.filter((r) => r.rarity === rarity).length}
                  </span>
                </button>
              ))}
              <span className={styles.iconFilterDivider} aria-hidden="true" />
              <button
                type="button"
                className={`${styles.iconFilter} ${typeFilter === "all" ? styles.iconFilterActive : ""}`}
                aria-pressed={typeFilter === "all"}
                aria-label="Filtrar todos os tipos"
                title="Todos os tipos"
                onClick={() => setTypeFilter("all")}
              >
                <FuseIcon size={20} />
              </button>
              {RELIC_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  className={`${styles.iconFilter} ${typeFilter === type ? styles.iconFilterActive : ""}`}
                  aria-pressed={typeFilter === type}
                  aria-label={`Filtrar ${RELIC_TYPE_LABELS[type]}`}
                  title={RELIC_TYPE_LABELS[type]}
                  onClick={() => setTypeFilter(type)}
                >
                  {TYPE_ICONS[type](22)}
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

      {created && relicDefById(created.defId) && (
        <div
          className={styles.createdBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label={`Relíquia criada: ${relicDefById(created.defId)!.name}`}
          onClick={() => setCreated(null)}
        >
          <div
            className={`${styles.createdBox} ${styles[`rarity-${created.rarity}`]} ${styles[`createdGrade${relicGrade(created)}`]}`}
            onClick={(event) => event.stopPropagation()}
          >
            {cornerBadges(created, 24)}
            <span className={styles.createdDisc}>
              {TYPE_ICONS[relicDefById(created.defId)!.type](72)}
            </span>
            <strong className={styles.createdName}>
              {relicDefById(created.defId)!.name}
              {created.rarity === "legacy" && <CrownIcon size={16} />}
            </strong>
            <small className={styles.createdMeta}>
              {RELIC_TYPE_LABELS[relicDefById(created.defId)!.type]} ·{" "}
              {relicDefById(created.defId)!.variant} ·{" "}
              {RELIC_RARITY_LABELS[created.rarity]}
              {created.devOnly ? " · DEV" : ""}
            </small>
            <p className={styles.createdEffect}>{relicEffectText(created)}</p>
            <div className={styles.createdActions}>
              <GameButton
                variant="primary"
                onClick={() => {
                  setCreated(null);
                  onGoRelics?.();
                }}
              >
                Equipar
              </GameButton>
              <GameButton variant="ghost" onClick={() => setCreated(null)}>
                Fechar
              </GameButton>
            </div>
          </div>
        </div>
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
