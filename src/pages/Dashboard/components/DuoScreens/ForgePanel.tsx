import { useMemo, useState } from "react";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import type { NexianCard } from "../../../../core/types/CardsTypes";
import {
  FORGE_AFFIX_DESCRIPTIONS,
  FORGE_AFFIX_LABELS,
  applyForge,
  canAffordForge,
  forgeCapacity,
  forgeCost,
  forgeSteps,
  isAffixStep,
  nextCapacityLevel,
  type ForgeAffix,
} from "../../../../core/services/Forge";
import { cardByName } from "../../../../data/NexianCards";
import Card from "../../../../components/Card";
import { RARITY_LABELS } from "../../../../ui/labels";
import styles from "./DuoScreens.module.css";

/**
 * Forge I (Fase 5): choose an owned card, see before/after with
 * the deterministic cost, confirm. Capacity gate and missing
 * resources are stated honestly, never a dead button.
 */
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

  const owned = useMemo(() => {
    const byName = new Map<string, NexianCard>();
    for (const card of player.cardsAcquired) {
      if (!byName.has(card.name)) byName.set(card.name, card);
    }
    return [...byName.values()];
  }, [player]);

  const [selectedName, setSelectedName] = useState(owned[0]?.name ?? "");
  const [affix, setAffix] = useState<ForgeAffix | undefined>(undefined);
  const [notice, setNotice] = useState("");

  const selected = owned.find((c) => c.name === selectedName) ?? owned[0];
  if (!selected) {
    return (
      <div className={styles.centerInner}>
        <h3 className={styles.centerTitle}>Forja</h3>
        <p className={styles.centerNote}>Você ainda não tem cards para forjar.</p>
      </div>
    );
  }

  const state = record[selected.name] ?? { level: 0, affixes: [] };
  const steps = forgeSteps(selected);
  const capacity = forgeCapacity(selected, humanLevel);
  const next = state.level + 1;
  const atCap = state.level >= steps;
  const gated = !atCap && next > capacity;
  const cost = atCap ? null : forgeCost(selected, state.level);
  const affordable = cost ? canAffordForge(economy, cost) : false;
  const needsAffix = !atCap && isAffixStep(selected, next);
  const base = cardByName(selected.name) ?? selected;
  const after = atCap || gated
    ? selected
    : applyForge(base, {
        level: next,
        affixes: needsAffix && affix ? [...state.affixes, affix] : state.affixes,
      });

  const forge = () => {
    const result = player.forgeCard(selected.name, humanLevel, affix);
    if (!result.ok) {
      setNotice(result.reason);
      return;
    }
    setAffix(undefined);
    setNotice(
      `${selected.name} forjada: agora é +${result.level} (forja ${result.level}/${steps}).`
    );
    createPlayer(player.toProps());
  };

  return (
    <div className={styles.centerInner}>
      <h3 className={styles.centerTitle}>Forja</h3>
      <p className={styles.centerNote}>
        Melhore um card com material e moeda. Seu alquimista (Nv.{" "}
        {humanLevel}) alcança {capacity}/{steps} da capacidade deste
        card
        {nextCapacityLevel(humanLevel)
          ? `; no nível ${nextCapacityLevel(humanLevel)} o teto sobe.`
          : "."}
      </p>

      <div className={styles.forgeLayout}>
        <ul className={styles.forgeList} aria-label="Cards para forjar">
          {owned.map((card) => {
            const level = record[card.name]?.level ?? 0;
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
                    setAffix(undefined);
                    setNotice("");
                  }}
                >
                  <span className={styles.forgeRowName}>{card.name}</span>
                  <span className={styles.forgeRowMeta}>
                    {RARITY_LABELS[card.rarity]} · Forja {level}/
                    {forgeSteps(card)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className={styles.forgeDetail}>
          <div className={styles.forgeCards}>
            <figure className={styles.forgeFigure}>
              <Card card={selected} variant="plain" />
              <figcaption>
                Agora · Forja {state.level}/{steps}
              </figcaption>
            </figure>
            <span className={styles.forgeArrow} aria-hidden="true">›</span>
            <figure className={styles.forgeFigure}>
              <Card card={after} variant="plain" />
              <figcaption>
                {atCap
                  ? "Teto alcançado"
                  : gated
                    ? "Portão do alquimista"
                    : `Depois · Forja ${next}/${steps}`}
              </figcaption>
            </figure>
          </div>

          {state.affixes.length > 0 && (
            <p className={styles.forgeLine}>
              Afixos: {state.affixes.map((a) => FORGE_AFFIX_LABELS[a]).join(", ")}
            </p>
          )}

          {atCap ? (
            <p className={styles.forgeLine}>
              Esse card já está no teto da forja.
            </p>
          ) : gated ? (
            <p className={styles.forgeLine} role="status">
              Seu alquimista alcança {capacity}/{steps} até o nível{" "}
              {humanLevel <= 10 ? 10 : 30}. Suba de nível para forjar
              mais fundo.
            </p>
          ) : (
            <>
              {needsAffix && (
                <fieldset className={styles.forgeAffixes}>
                  <legend>Escolha o afixo do +{next}</legend>
                  {(Object.keys(FORGE_AFFIX_LABELS) as ForgeAffix[]).map(
                    (option) => (
                      <label key={option} className={styles.forgeAffix}>
                        <input
                          type="radio"
                          name="forge-affix"
                          checked={affix === option}
                          onChange={() => setAffix(option)}
                        />
                        <span>
                          <strong>{FORGE_AFFIX_LABELS[option]}</strong> —{" "}
                          {FORGE_AFFIX_DESCRIPTIONS[option]}
                        </span>
                      </label>
                    )
                  )}
                </fieldset>
              )}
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
              <button
                type="button"
                className={styles.forgeButton}
                disabled={!affordable || (needsAffix && !affix)}
                onClick={forge}
              >
                Forjar para +{next}
              </button>
              {!affordable && (
                <p className={styles.forgeLine}>
                  Falta material, moeda ou joia — vença treinos para
                  juntar.
                </p>
              )}
              {needsAffix && !affix && (
                <p className={styles.forgeLine}>
                  Escolha um afixo para liberar a forja.
                </p>
              )}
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
  );
}
