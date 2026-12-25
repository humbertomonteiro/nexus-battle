import { useMemo, useState } from "react";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import type { NexianCard } from "../../../../core/types/CardsTypes";
import {
  FORGE_AFFIX_DESCRIPTIONS,
  FORGE_AFFIX_LABELS,
  FORGE_QUALITY_LABELS,
  applyForge,
  canAffordForge,
  forgeCapacityPercent,
  forgeCost,
  forgeEffectLines,
  forgeGainRange,
  forgeProfile,
  nextCapacityLevel,
  type ForgeAffix,
  type ForgeQuality,
} from "../../../../core/services/Forge";
import { cardByName } from "../../../../data/NexianCards";
import Card from "../../../../components/Card";
import CardFilterPopup, {
  compareCardsBySort,
  defaultCardFilters,
  matchesCardFilters,
  type CardFilters,
} from "../../../../ui/CardFilterPopup";
import HelpTip from "../../../../ui/HelpTip";
import CardZoom from "../../../../ui/CardZoom";
import { RARITY_LABELS } from "../../../../ui/labels";
import styles from "./DuoScreens.module.css";

/**
 * Forge I refined (Fase 5, Humberto 25/12): improvement in
 * capacity % with luck inside a guaranteed band, gate 30/70/100
 * by alchemist level, zoom on the card with details beside it, and an animation sized by how good the roll was.
 *
 * Filters (25/12): same popup as deck building and the
 * library -- filter button beside the search, filters off
 * screen until it opens.
 */

interface LastRoll {
  cardName: string;
  gain: number;
  percent: number;
  quality: ForgeQuality;
  key: number;
}

export default function ForgePanel({
  player,
  createPlayer,
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
}) {
  const humanLevel = player.activeNexian.level;
  const economy = player.economy;
  const record = player.cardForge;
  const cap = forgeCapacityPercent(humanLevel);

  const owned = useMemo(() => {
    const byName = new Map<string, NexianCard>();
    for (const card of player.effectiveCards) {
      if (!byName.has(card.name)) byName.set(card.name, card);
    }
    return [...byName.values()];
  }, [player]);

  const [selectedName, setSelectedName] = useState(owned[0]?.name ?? "");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<CardFilters>(() =>
    defaultCardFilters("cost")
  );
  const [notice, setNotice] = useState("");
  const [zoom, setZoom] = useState(false);
  const [lastRoll, setLastRoll] = useState<LastRoll | null>(null);
  const selected = owned.find((c) => c.name === selectedName) ?? owned[0];
  if (!selected) {
    return (
      <div className={styles.centerInner}>
        <h3 className={styles.centerTitle}>Forja</h3>
        <p className={styles.centerNote}>Você ainda não tem cards para forjar.</p>
      </div>
    );
  }

  const state = record[selected.name] ?? {
    percent: 0,
    affixes: [],
    pendingAffixes: 0,
  };
  const atCap = state.percent >= 100;
  const gated = !atCap && state.percent >= cap;
  const range = forgeGainRange(selected, state.percent, humanLevel);
  const cost = atCap ? null : forgeCost(selected, state.percent);
  const affordable = cost ? canAffordForge(economy, cost) : false;
  const profile = forgeProfile(selected);
  const base = cardByName(selected.name) ?? selected;
  const afterMax =
    atCap || gated
      ? selected
      : applyForge(base, {
          percent: state.percent + range.max,
          affixes: state.affixes,
          pendingAffixes: 0,
        });
  const effectNow = forgeEffectLines(selected);
  const effectAfter = forgeEffectLines(afterMax);
  const compare = compareCardsBySort(filters.sort);
  const visible = owned
    .filter((card) => matchesCardFilters(card, filters, search))
    .sort((a, b) => {
      // Owned cards first; DEV-only test cards after them.
      const devGroup = Number(!!a.devOnly) - Number(!!b.devOnly);
      return devGroup !== 0 ? devGroup : compare(a, b);
    });
  const rolling = lastRoll?.cardName === selected.name ? lastRoll : null;

  const forge = () => {
    const result = player.forgeCard(selected.name, humanLevel);
    if (!result.ok) {
      setNotice(result.reason);
      return;
    }
    setLastRoll({
      cardName: selected.name,
      gain: result.gain,
      percent: result.percent,
      quality: result.quality,
      key: Date.now(),
    });
    setNotice(
      result.pendingAffixes > 0
        ? `${FORGE_QUALITY_LABELS[result.quality]}: +${result.gain}% — agora ${result.percent}%. Escolha o afixo ganho.`
        : `${FORGE_QUALITY_LABELS[result.quality]}: +${result.gain}% — ${selected.name} agora está em ${result.percent}%.`
    );
    createPlayer(player.toProps());
  };

  const chooseAffix = (affix: ForgeAffix) => {
    if (!player.chooseForgeAffix(selected.name, affix)) return;
    setNotice(
      `Afixo ${FORGE_AFFIX_LABELS[affix]} gravado em ${selected.name}.`
    );
    createPlayer(player.toProps());
  };

  return (
    <div className={styles.centerInner}>
      <div className={styles.centerTitleRow}>
        <h3 className={styles.centerTitle}>Forja</h3>
        <HelpTip label="Como funciona a forja">
          Melhore um card com material e moeda. Cada forja sobe dentro
          de uma faixa garantida — a sorte decide se foi boa ou
          perfeita, nunca perdida. Seu alquimista (Nv. {humanLevel})
          alcança {cap}%
          {nextCapacityLevel(humanLevel)
            ? `; no nível ${nextCapacityLevel(humanLevel)} o teto sobe`
            : ""}
          . Aos 50% e 100% o card ganha um afixo à sua escolha.
          Lendária e corrompida pedem joias perto do teto; a
          corrompida usa Fragmento Corrompido no lugar do material.
        </HelpTip>
      </div>
      <p className={styles.centerNote}>
        Melhore um card · teto do alquimista {cap}%
      </p>

      <div className={styles.forgeLayout}>
        <div className={styles.forgeListWrap}>
          <div className={styles.forgeSearchRow}>
            <input
              className={styles.forgeSearch}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar…"
              aria-label="Buscar card para forjar"
            />
            <CardFilterPopup
              filters={filters}
              onChange={setFilters}
              defaultSort="cost"
            />
          </div>
          {visible.length === 0 && (
            <p className={styles.forgeEmpty}>
              Nenhum card encontrado. Limpe a busca ou troque o filtro.
            </p>
          )}
          <ul className={styles.forgeList} aria-label="Cards para forjar">
            {visible.map((card) => {
              const percent = record[card.name]?.percent ?? 0;
              return (
                <li key={card.name}>
                  <button
                    type="button"
                    className={`${styles.forgeRow} ${
                      card.name === selected.name ? styles.forgeRowActive : ""
                    }`}
                    aria-pressed={card.name === selected.name}
                    onClick={() => {
                      setSelectedName(card.name);
                      setNotice("");
                    }}
                  >
                    <span className={styles.forgeRowName}>
                      {card.name}
                      {card.devOnly ? " · DEV" : ""}
                    </span>
                    <span className={styles.forgeRowMeta}>
                      {RARITY_LABELS[card.rarity]} · Forja {percent}%
                    </span>
                    <span className={styles.forgeMiniBar}>
                      <span style={{ width: `${percent}%` }} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className={styles.forgeDetail}>
          <div className={styles.forgeStage}>
            <figure className={styles.forgeFigure}>
              <div
                className={`${styles.forgeCardWrap} ${
                  rolling ? styles[`forgeQuality${rolling.quality}`] : ""
                }`}
                key={rolling?.key ?? "still"}
              >
                <Card card={selected} variant="detail" ariaLabel={`Ampliar ${selected.name}`} onClick={() => setZoom(true)} />
                {rolling && (
                  <span className={styles.forgeBurst} aria-hidden="true">
                    {Array.from({ length: 12 }, (_, i) => (
                      <span key={i} style={{ "--i": i } as React.CSSProperties} />
                    ))}
                  </span>
                )}
                {rolling && (
                  <span className={styles.forgeGainBadge}>
                    +{rolling.gain}%
                  </span>
                )}
              </div>
              <figcaption>
                {selected.name} · Forja {state.percent}% — toque para ampliar
              </figcaption>
              {/* Efeito escrito embaixo do card (Humberto, 25/12). */}
              <ul className={styles.forgeEffects} aria-label={`Efeito de ${selected.name}`}>
                {effectNow.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </figure>

            <div className={styles.forgeInfo}>
              <div
                className={styles.forgeBar}
                role="progressbar"
                aria-valuenow={state.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Forja de ${selected.name} em ${state.percent} por cento`}
              >
                <span
                  className={styles.forgeBarFill}
                  style={{ width: `${state.percent}%` }}
                />
                <span
                  className={styles.forgeBarGate}
                  style={{ left: `${cap}%` }}
                  title={`Teto do alquimista: ${cap}%`}
                />
              </div>
              <p className={styles.forgeLine}>
                Capacidade <strong>{state.percent}%</strong> · teto {cap}%
              </p>
              {state.affixes.length > 0 && (
                <p className={styles.forgeLine}>
                  Afixos: {state.affixes.map((a) => FORGE_AFFIX_LABELS[a]).join(", ")}
                </p>
              )}
              <p className={styles.forgeLine}>
                Em 100%: +{profile.mainPoints} no efeito principal
                {profile.percentPush > 0
                  ? ` · +${profile.percentPush}% de empurrão`
                  : ""}
              </p>

              {state.pendingAffixes > 0 ? (
                <fieldset className={styles.forgeAffixes}>
                  <legend>Escolha o afixo ganho</legend>
                  {(Object.keys(FORGE_AFFIX_LABELS) as ForgeAffix[]).map(
                    (option) => (
                      <button
                        key={option}
                        type="button"
                        className={styles.forgeAffixButton}
                        onClick={() => chooseAffix(option)}
                      >
                        <strong>{FORGE_AFFIX_LABELS[option]}</strong> —{" "}
                        {FORGE_AFFIX_DESCRIPTIONS[option]}
                      </button>
                    )
                  )}
                </fieldset>
              ) : atCap ? (
                <p className={styles.forgeLine}>
                  Esse card já está em 100% da forja.
                </p>
              ) : gated ? (
                <p className={styles.forgeLine} role="status">
                  Teto de {cap}% até o nível {humanLevel <= 10 ? 10 : 30}
                </p>
              ) : (
                <>
                  <ul className={styles.forgeEffectsAfter} aria-label="Efeito depois da forja">
                    {effectAfter.map((line, i) => (
                      <li
                        key={line}
                        className={line !== effectNow[i] ? styles.forgeEffectChanged : ""}
                      >
                        {line}
                      </li>
                    ))}
                  </ul>
                  {cost && (
                    <p className={styles.forgeLine}>
                      Custo: {cost.material}× {cost.materialName} (você tem{" "}
                      {economy.materials[cost.materialId] ?? 0}) · {cost.coins}{" "}
                      moedas (você tem {economy.coins})
                      {cost.jewels > 0
                        ? ` · ${cost.jewels} joia(s) (você tem ${economy.jewels})`
                        : ""}
                    </p>
                  )}
                  <div className={styles.forgeAction}>
                    <p className={styles.forgeGainLine}>
                      Ganho: <strong>+{range.min}% a +{range.max}%</strong>{" "}
                      → {state.percent + range.min}%–{state.percent + range.max}%
                    </p>
                    <button
                      type="button"
                      className={styles.forgeButton}
                      disabled={!affordable}
                      onClick={forge}
                    >
                      Forjar
                    </button>
                    {!affordable && (
                      <p className={styles.forgeLine}>
                        Falta material, moeda ou joia
                      </p>
                    )}
                  </div>
                </>
              )}
              {notice && (
                <p className={styles.forgeNotice} role="status">
                  {notice}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {zoom && (
        <CardZoom
          card={selected}
          heading={`${selected.name} · Forja ${state.percent}%`}
          meta={`${RARITY_LABELS[selected.rarity]} · teto do alquimista ${cap}%`}
          effects={effectNow}
          onClose={() => setZoom(false)}
        >
          {state.affixes.length > 0 && (
            <p>
              Afixos: {state.affixes.map((a) => FORGE_AFFIX_LABELS[a]).join(", ")}
            </p>
          )}
          <p>
            Em 100%: +{profile.mainPoints} no efeito principal
            {profile.percentPush > 0
              ? ` · +${profile.percentPush}% de empurrão`
              : ""}
          </p>
        </CardZoom>
      )}
    </div>
  );
}
