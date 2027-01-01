import { useEffect, useMemo, useState } from "react";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import {
  RELIC_GRADE_LABELS,
  RELIC_RARITIES,
  RELIC_RARITY_LABELS,
  RELIC_TYPES,
  RELIC_TYPE_LABELS,
  RELICS,
  relicAnnexSlots,
  relicDefById,
  relicEffectText,
  relicGrade,
  relicGradeCost,
  type OwnedRelic,
  type RelicGrade,
  type RelicRarity,
  type RelicType,
} from "../../../../core/services/Relics";
import CardShowcase, { EmptyCardSlot } from "../../../../ui/CardShowcase";
import GameButton from "../../../../ui/GameButton";
import GradeBadge from "../../../../ui/GradeBadge";
import HelpTip from "../../../../ui/HelpTip";
import { RelicCornerBadges, RelicDisc, RelicPick } from "../../../../ui/RelicDisc";
import RelicGradeFx from "../../../../ui/RelicGradeFx";
import { RELIC_GRADE_FX_DURATION } from "../../../../ui/relicGradeFxDurations";
import {
  CoinIcon,
  CrownIcon,
  GradeIcon,
  MaterialIcon,
  RarityIcon,
  RelicTypeIcon,
} from "../../../../ui/icons";
import styles from "./RelicPanel.module.css";

/**
 * Relíquias do alquimista (Humberto, 28/12): três slots
 * redondos iguais ao principal do Fundir -- Manopla, Martelo
 * e Orbe -- e cada círculo é o próprio selecionador, já
 * filtrado pelo slot, escolhendo só uma. Sem lista embaixo:
 * a coleção mora no inventário. Melhorar grau usa Fragmento
 * de Relíquia + moedas no botão Melhorar. Legado equipada
 * abre slots de anexo pelo grau (II um, III dois): só outra
 * Legado da mesma categoria anexa (outra família
 * pode, 28/12), a 50% / 25% do efeito.
 */

const TYPE_SUBTITLES: Record<RelicType, string> = {
  gauntlet: "Sinergia e mana",
  hammer: "Efeito dos cards",
  orb: "Ataque elemental ou físico",
};

type Selector =
  | { kind: "main"; type: RelicType }
  | { kind: "annex"; type: RelicType; slot: number };

function sortRelics(relics: OwnedRelic[]): OwnedRelic[] {
  return [...relics].sort((a, b) => {
    const rarityOrder =
      RELIC_RARITIES.indexOf(b.rarity) - RELIC_RARITIES.indexOf(a.rarity);
    if (rarityOrder !== 0) return rarityOrder;
    const nameOrder = relicDefById(a.defId)!.name.localeCompare(
      relicDefById(b.defId)!.name,
      "pt-BR"
    );
    if (nameOrder !== 0) return nameOrder;
    return relicGrade(b) - relicGrade(a);
  });
}

export default function RelicPanel({
  player,
  createPlayer,
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const [selector, setSelector] = useState<Selector | null>(null);
  const [rarityFilter, setRarityFilter] = useState<RelicRarity | "all">("all");
  // Animação de grau (31/12): mesmo padrão do treino de
  // habilidade, colunas douradas conforme o grau novo.
  const [gradeFx, setGradeFx] = useState<{
    uid: string;
    grade: RelicGrade;
    nonce: number;
  } | null>(null);
  useEffect(() => {
    if (!gradeFx) return;
    const ms = RELIC_GRADE_FX_DURATION[gradeFx.grade] ?? 1150;
    const timer = setTimeout(() => setGradeFx(null), ms + 80);
    return () => clearTimeout(timer);
  }, [gradeFx]);

  const state = player.relics;
  const usable = player.effectiveRelics;
  const byUid = useMemo(
    () => new Map(usable.map((relic) => [relic.uid, relic])),
    [usable]
  );
  const annexedUids = useMemo(
    () =>
      new Set(
        Object.values(state.annexed).flat().filter(Boolean) as string[]
      ),
    [state.annexed]
  );
  const equippedUids = useMemo(
    () => new Set(Object.values(state.equipped).filter(Boolean) as string[]),
    [state.equipped]
  );
  const fragments = player.economy.materials[RELICS.gradeMaterialId] ?? 0;
  const coins = player.economy.coins;

  const refresh = () => createPlayer(player.toProps());

  const openSelector = (next: Selector) => {
    setRarityFilter("all");
    setSelector(next);
  };

  const chooseMain = (type: RelicType, relic: OwnedRelic) => {
    if (!player.equipRelic(type, relic.uid)) return;
    setMessage(null);
    setSelector(null);
    refresh();
  };

  const clearMain = (type: RelicType) => {
    if (!player.equipRelic(type, null)) return;
    setMessage(null);
    setSelector(null);
    refresh();
  };

  const chooseAnnex = (type: RelicType, slot: number, relic: OwnedRelic) => {
    if (!player.annexRelic(type, slot, relic.uid)) return;
    setMessage(null);
    setSelector(null);
    refresh();
  };

  const clearAnnex = (type: RelicType, slot: number) => {
    if (!player.annexRelic(type, slot, null)) return;
    setMessage(null);
    setSelector(null);
    refresh();
  };

  const improve = (relic: OwnedRelic) => {
    const result = player.improveRelicGrade(relic.uid);
    if (!result.ok) {
      setMessage(result.reason);
      return;
    }
    setGradeFx({
      uid: result.relic.uid,
      grade: relicGrade(result.relic),
      nonce: Date.now(),
    });
    setMessage(
      `${relicDefById(result.relic.defId)!.name} subiu para ${RELIC_GRADE_LABELS[relicGrade(result.relic)]}.`
    );
    refresh();
  };

  const mainChoices = (type: RelicType) =>
    sortRelics(
      usable.filter((relic) => {
        const def = relicDefById(relic.defId);
        return (
          def?.type === type &&
          (rarityFilter === "all" || relic.rarity === rarityFilter) &&
          // Anexada não vira principal sem sair do anexo.
          (!annexedUids.has(relic.uid) || state.equipped[type] === relic.uid)
        );
      })
    );

  const annexChoices = (type: RelicType, slot: number) => {
    const mainUid = state.equipped[type];
    const main = mainUid ? byUid.get(mainUid) : undefined;
    if (!main) return [];
    return sortRelics(
      usable.filter(
        (relic) =>
          relic.rarity === "legacy" &&
          relicDefById(relic.defId)?.type === type &&
          Boolean(relic.devOnly) === Boolean(main.devOnly) &&
          !equippedUids.has(relic.uid) &&
          (!annexedUids.has(relic.uid) ||
            state.annexed[type][slot] === relic.uid)
      )
    );
  };

  const selectorChoices = selector
    ? selector.kind === "main"
      ? mainChoices(selector.type)
      : annexChoices(selector.type, selector.slot)
    : [];
  const selectorMain =
    selector?.kind === "annex"
      ? byUid.get(state.equipped[selector.type] ?? "")
      : undefined;

  return (
    <div className={styles.panel}>
      <div className={styles.titleRow}>
        <h3 className={styles.title}>Relíquias</h3>
        <HelpTip label="Como funcionam as relíquias">
          Toque num círculo para escolher a relíquia daquele slot: Manopla
          (sinergia; a do Fluxo, da rara para frente, também dá mana),
          Martelo (efeito dos cards) e Orbe (ataque elemental ou físico).
          Cada cópia rola os próprios atributos, Grau I, II ou III.
          Melhorar grau custa Fragmento de Relíquia + moedas e sobe os
          valores dentro da faixa, sem rerolar. Legado equipada abre anexo
          pelo grau: Grau II um espaço, Grau III dois -- só outra Legado da
          mesma categoria anexa (outra família pode), valendo 50% no primeiro
          espaço e 25% no
          segundo. Para evoluir a raridade, use Fundir na forja. Relíquias
          e fragmentos caem na história, em fases específicas.
          {player.devAllCards
            ? " Com a chave DEV ligada, cópias e saldos DEV liberam testar sem tocar na coleção real."
            : ""}
        </HelpTip>
        {player.devAllCards && <span className={styles.devBadge}>DEV</span>}
        <span className={styles.balances} aria-label="Saldos para melhorar grau">
          <span>
            <MaterialIcon size={15} /> {fragments}
          </span>
          <span>
            <CoinIcon size={15} /> {coins}
          </span>
        </span>
      </div>
      <p className={styles.subtitle}>
        Toque no círculo para escolher · Legado Grau II/III abre anexo
      </p>

      <div className={styles.slots} aria-label="Relíquias equipadas">
        {RELIC_TYPES.map((type) => {
          const uid = state.equipped[type];
          const relic = uid ? byUid.get(uid) : undefined;
          const def = relic ? relicDefById(relic.defId) : undefined;
          const cost = relic ? relicGradeCost(relic) : null;
          const canImprove =
            !!cost && fragments >= cost.fragments && coins >= cost.coins;
          const annexSlots = relicAnnexSlots(relic);
          return (
            <div key={type} className={styles.slotColumn}>
              <button
                type="button"
                className={`${styles.mainCircle} ${
                  relic ? styles[`rarity-${relic.rarity}`] : ""
                }`}
                aria-label={
                  relic && def
                    ? `${RELIC_TYPE_LABELS[type]} equipada: ${def.name}. Trocar ${RELIC_TYPE_LABELS[type]}`
                    : `Escolher ${RELIC_TYPE_LABELS[type]}`
                }
                onClick={() => openSelector({ kind: "main", type })}
              >
                {relic && def ? (
                  <>
                    {gradeFx?.uid === relic.uid && (
                      <RelicGradeFx key={gradeFx.nonce} grade={gradeFx.grade} />
                    )}
                    <RelicCornerBadges relic={relic} shape="circle" />
                    <span className={styles.discWrap}>
                      <RelicDisc relic={relic} size="main" />
                    </span>
                    <strong>
                      {def.name}
                      {relic.rarity === "legacy" && <CrownIcon size={14} />}
                    </strong>
                    <small className={styles.mainMeta}>
                      {RELIC_TYPE_LABELS[type]} · {def.variant}
                      {relic.devOnly ? " · DEV" : ""}
                    </small>
                    <small className={styles.mainEffect}>
                      {relicEffectText(relic)}
                    </small>
                  </>
                ) : (
                  <>
                    <span className={`${styles.emptyDisc}`}>
                      <RelicTypeIcon type={type} size={52} />
                    </span>
                    <strong>Selecionar {RELIC_TYPE_LABELS[type]}</strong>
                    <small>{TYPE_SUBTITLES[type]}</small>
                  </>
                )}
              </button>

              {relic?.rarity === "legacy" ? (
                <div
                  className={styles.annexRow}
                  aria-label={`Anexos da ${def?.name}`}
                >
                  {[0, 1].map((slot) => {
                    const annexUid = state.annexed[type][slot];
                    const annex = annexUid ? byUid.get(annexUid) : undefined;
                    const annexDef = annex
                      ? relicDefById(annex.defId)
                      : undefined;
                    const unlocked = annexSlots > slot;
                    const share = slot === 0 ? "50%" : "25%";
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={!unlocked}
                        className={`${styles.annexCircle} ${
                          annex ? styles[`rarity-${annex.rarity}`] : ""
                        } ${unlocked ? "" : styles.annexLocked}`}
                        aria-label={
                          !unlocked
                            ? `Anexo ${slot + 1} abre no Grau ${slot === 0 ? "II" : "III"}`
                            : annex && annexDef
                              ? `Anexo ${slot + 1}: ${annexDef.name} a ${share}. Trocar anexo`
                              : `Escolher anexo ${slot + 1} Legado da mesma categoria a ${share}`
                        }
                        onClick={() =>
                          openSelector({ kind: "annex", type, slot })
                        }
                      >
                        {annex && annexDef ? (
                          <>
                            <RelicCornerBadges
                              relic={annex}
                              small
                              shape="circle"
                            />
                            <span className={styles.annexDiscWrap}>
                              <RelicDisc relic={annex} size="small" />
                            </span>
                            <strong>{share}</strong>
                          </>
                        ) : (
                          <>
                            {!unlocked && (
                              <GradeBadge
                                grade={slot === 0 ? 2 : 3}
                                size="sm"
                                shape="circle"
                              />
                            )}
                            <span className={styles.annexEmptyDisc}>
                              <RelicTypeIcon type={type} size={28} />
                            </span>
                            <strong>
                              {unlocked ? `Anexar ${share}` : "Anexo"}
                            </strong>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className={styles.annexSpacer} aria-hidden="true" />
              )}

              {relic && def && (
                <div className={styles.slotActions}>
                  {cost ? (
                    <>
                      <span className={styles.costLine}>
                        <MaterialIcon size={14} /> {cost.fragments}
                        <CoinIcon size={14} /> {cost.coins}
                        <span className={styles.costHave}>
                          você tem {fragments} · {coins}
                        </span>
                      </span>
                      <GameButton
                        variant="primary"
                        small
                        className={styles.improveButton}
                        disabled={!canImprove}
                        aria-label={`Melhorar grau de ${def.name} para ${RELIC_GRADE_LABELS[cost.nextGrade]}`}
                        onClick={() => improve(relic)}
                      >
                        <GradeIcon size={15} /> Melhorar grau
                      </GameButton>
                    </>
                  ) : (
                    <span className={styles.maxGrade}>
                      <GradeIcon size={15} /> Grau máximo
                    </span>
                  )}
                </div>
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

      {selector && (
        <CardShowcase
          wideGap
          title={
            selector.kind === "main"
              ? RELIC_TYPE_LABELS[selector.type]
              : `Anexo ${selector.slot + 1} · ${selector.slot === 0 ? "50%" : "25%"}`
          }
          subtitle={
            selector.kind === "main"
              ? `${selectorChoices.length} relíquias · toque para equipar`
              : `Legado · mesma categoria${selectorMain ? ` de ${relicDefById(selectorMain.defId)!.name}` : ""}`
          }
          ariaLabel={
            selector.kind === "main"
              ? `Selecionador de ${RELIC_TYPE_LABELS[selector.type]}`
              : `Selecionador de anexo ${selector.slot + 1}`
          }
          closeLabel="Fechar selecionador de relíquias"
          onClose={() => setSelector(null)}
          navPrevLabel="Relíquias anteriores"
          navNextLabel="Próximas relíquias"
          listLabel="Relíquias para escolher"
          filters={
            <div className={styles.selectorTools}>
              {selector.kind === "main" && (
                <div
                  className={styles.iconFilters}
                  role="group"
                  aria-label="Filtrar raridade"
                >
                  <button
                    type="button"
                    className={`${styles.iconFilter} ${rarityFilter === "all" ? styles.iconFilterActive : ""}`}
                    aria-pressed={rarityFilter === "all"}
                    aria-label="Filtrar todas as raridades"
                    title="Todas as raridades"
                    onClick={() => setRarityFilter("all")}
                  >
                    <GradeIcon size={20} />
                  </button>
                  {RELIC_RARITIES.map((rarity) => (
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
                        {
                          usable.filter(
                            (r) =>
                              relicDefById(r.defId)?.type === selector.type &&
                              r.rarity === rarity &&
                              !annexedUids.has(r.uid)
                          ).length
                        }
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {selector.kind === "main" && state.equipped[selector.type] && (
                <GameButton
                  variant="ghost"
                  small
                  onClick={() => clearMain(selector.type)}
                >
                  Desequipar
                </GameButton>
              )}
              {selector.kind === "annex" &&
                state.annexed[selector.type][selector.slot] && (
                  <GameButton
                    variant="ghost"
                    small
                    onClick={() => clearAnnex(selector.type, selector.slot)}
                  >
                    Tirar anexo
                  </GameButton>
                )}
            </div>
          }
          empty={
            selectorChoices.length === 0 ? (
              <EmptyCardSlot
                label={
                  selector.kind === "main"
                    ? `Sem ${RELIC_TYPE_LABELS[selector.type].toLowerCase()} aqui`
                    : "Sem Legado da família"
                }
              />
            ) : undefined
          }
        >
          {selectorChoices.map((relic) => {
            const def = relicDefById(relic.defId)!;
            const selected =
              selector.kind === "main"
                ? state.equipped[selector.type] === relic.uid
                : state.annexed[selector.type][selector.slot] === relic.uid;
            return (
              <li key={relic.uid} className={styles.pickWrap}>
                <RelicPick
                  relic={relic}
                  selected={selected}
                  meta={
                    equippedUids.has(relic.uid) && !selected
                      ? "equipada"
                      : undefined
                  }
                  label={
                    selector.kind === "main"
                      ? `Equipar ${def.name} ${RELIC_GRADE_LABELS[relicGrade(relic)]}`
                      : `Anexar ${def.name} ${RELIC_GRADE_LABELS[relicGrade(relic)]} a ${selector.slot === 0 ? "50%" : "25%"}`
                  }
                  onClick={() =>
                    selector.kind === "main"
                      ? chooseMain(selector.type, relic)
                      : chooseAnnex(selector.type, selector.slot, relic)
                  }
                />
              </li>
            );
          })}
        </CardShowcase>
      )}
    </div>
  );
}
