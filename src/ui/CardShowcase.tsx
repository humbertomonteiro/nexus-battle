import {
  useEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import Card from "../components/Card";
import GameButton from "./GameButton";
import {
  isCorruptedCard,
  type NexianCard,
} from "../core/types/CardsTypes";
import { armorReactionForCard } from "../core/services/ArmorReaction";
import { biologicalSkillName } from "../core/services/CardCreation";
import {
  BiologicalIdentityIcon,
  DeckIcon,
  HourglassIcon,
  ManaCrystalIcon,
  ScrollIcon,
  StatIcon,
  type StatKind,
} from "./icons";
import {
  ELEMENT_LABELS,
  PASSIVE_LABELS,
  PEOPLE_LABELS,
  RARITY_LABELS,
  SLOT_LABELS,
  biologicalIdentityOf,
  cardTypeLabel,
} from "./labels";
import { createPortal } from "react-dom";
import styles from "./CardShowcase.module.css";

/**
 * Mostrador reutilizável de cards (Humberto, 27/12): o mesmo
 * slide que sobe na batalha serve para escolher card na build
 * (aprimorar hoje, montar deck depois) e para as receitas da
 * forja. Quem chama decide o conteúdo e se há filtros — na
 * batalha não precisa (os slots já filtram); na build os filtros
 * entram pelo slot `filters`. O indicador de custo (mana/HP)
 * aparece sempre no card (Humberto, 27/12). Navegação curta: seta é
 * botão de passagem, não parede ao lado dos cards.
 */
export default function CardShowcase({
  title,
  subtitle,
  ariaLabel,
  closeLabel,
  onClose,
  filters,
  headerExtra,
  empty,
  navPrevLabel = "Cartas anteriores",
  navNextLabel = "Próximas cartas",
  listLabel,
  backdrop = true,
  closeOnOutsidePointer = false,
  placement = "bottom",
  wideGap = false,
  dataAttrs,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  ariaLabel: string;
  closeLabel: string;
  onClose: () => void;
  /** Busca/filtros da build; batalha passa sem (slot filtra). */
  filters?: ReactNode;
  /** Extra do cabeçalho, ex.: cristais de mana na batalha. */
  headerExtra?: ReactNode;
  empty?: ReactNode;
  navPrevLabel?: string;
  navNextLabel?: string;
  listLabel?: string;
  backdrop?: boolean;
  /** Batalha (Humberto, 27/12): sem backdrop para os slots
   * continuarem clicáveis, mas tocar fora fecha — menos em
   * card, slot, detalhe e botão, que têm ação própria. */
  closeOnOutsidePointer?: boolean;
  /** bottom: largura total; aboveStrip: sobre a faixa da batalha;
   * fullScreen: tela inteira acima dos menus (montar deck,
   * 31/12 — faixa do deck no topo, seletor preenchendo o resto;
   * os outros seletores entram um por um depois do playtest). */
  placement?: "bottom" | "aboveStrip" | "fullScreen";
  /** Peça com selo meio fora dos dois lados (relíquia):
   * gap largo para grau/raridade nunca se sobreporem. */
  wideGap?: boolean;
  dataAttrs?: Record<string, string>;
  children: ReactNode;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (!closeOnOutsidePointer) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target || panelRef.current?.contains(target)) return;
      // Card/slot/botão/detalhe têm ação própria: tocar neles
      // não é "tocar fora" (slot refiltra, botão age, detalhe
      // mobile fecha só o detalhe).
      if (
        target.closest(
          'button, a, input, select, textarea, [role="button"], [role="dialog"], [role="menu"], [data-card-press-preview], [data-hover-explanation]',
        )
      )
        return;
      onClose();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () =>
      document.removeEventListener("pointerdown", onPointerDown);
  }, [closeOnOutsidePointer, onClose]);

  const page = (direction: 1 | -1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * Math.max(220, el.clientWidth * 0.8),
      behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)")
        .matches
        ? "auto"
        : "smooth",
    });
  };

  // Portal no body (30/12): o seletor nunca fica atrás dos
  // menus laterais — dentro do centro, o z-index dele ficava
  // preso no empilhamento do centro (e o :has() que subia o
  // centro não segurou no mobile do Humberto).
  return createPortal(
    <>
      {backdrop && (
        <div
          className={styles.backdrop}
          aria-hidden="true"
          onClick={onClose}
        />
      )}
      <section
        ref={panelRef}
        className={`${styles.panel} ${
          placement === "aboveStrip"
            ? styles.aboveStrip
            : placement === "fullScreen"
              ? styles.fullScreen
              : ""
        }`}
        role="dialog"
        aria-label={ariaLabel}
        data-card-showcase=""
        data-showcase-placement={placement}
        {...dataAttrs}
      >
        <div className={styles.head}>
          <strong>{title}</strong>
          {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
          {headerExtra}
          <button
            type="button"
            className={styles.close}
            aria-label={closeLabel}
            onClick={onClose}
          >
            ✕
          </button>
        </div>
        {filters && <div className={styles.filters}>{filters}</div>}
        {empty ? (
          empty
        ) : (
          <div className={styles.body}>
            <button
              type="button"
              className={styles.nav}
              aria-label={navPrevLabel}
              onClick={() => page(-1)}
            >
              ‹
            </button>
            <div className={styles.scroll} ref={scrollRef}>
              <ul
                className={`${styles.track} ${wideGap ? styles.trackWide : ""}`}
                aria-label={listLabel}
              >
                {children}
              </ul>
            </div>
            <button
              type="button"
              className={styles.nav}
              aria-label={navNextLabel}
              onClick={() => page(1)}
            >
              ›
            </button>
          </div>
        )}
      </section>
    </>,
    document.body,
  );
}

/**
 * Mostrador sem cards (Humberto, 27/12): em vez de texto longo,
 * um slot de card vazio — forma de card, ícone no centro e
 * rótulo curto embaixo informando que não tem cards aqui.
 */
export function EmptyCardSlot({
  label = "Sem cards aqui",
  icon = "deck",
  onClearFilters,
}: {
  label?: string;
  icon?: "deck" | "scroll";
  /** Vazio por filtro/busca (Humberto, 27/12): avisa que há
   * filtro aplicado e o botão limpa, trazendo os cards de
   * volta. Sem filtro, o slot é só o aviso de vazio. */
  onClearFilters?: () => void;
}) {
  return (
    <div className={styles.emptyWrap}>
      <div
        className={styles.emptySlot}
        role={onClearFilters ? "group" : "img"}
        aria-label={label}
        data-empty-card-slot=""
      >
        <span className={styles.emptyOrb} aria-hidden="true">
          {icon === "scroll" ? (
            <ScrollIcon size={34} />
          ) : (
            <DeckIcon size={34} />
          )}
        </span>
        <span className={styles.emptyLabel}>{label}</span>
        {onClearFilters && (
          <>
            <span className={styles.emptyFilterNote}>Filtro aplicado</span>
            <GameButton
              variant="primary"
              small
              className={styles.emptyClear}
              onClick={onClearFilters}
            >
              Limpar filtros
            </GameButton>
          </>
        )}
      </div>
    </div>
  );
}

const STAT_LABELS: Record<string, string> = {
  physicalAtk: "atk físico",
  elementalAtk: "atk elemental",
  def: "defesa",
  vel: "velocidade",
  critical: "crítico",
  accuracy: "precisão",
  resistance: "resistência",
  hp: "HP",
  hpMax: "HP",
};

function statKind(stat: string): StatKind {
  return (stat === "hp" ? "hpMax" : stat) as StatKind;
}

/**
 * Uma explicação para as duas leituras do card (Humberto,
 * 27/12): no desktop ela fica ACIMA do card ampliado no hover,
 * mais larga que o card; no toque mobile, ao lado DIREITO da
 * carta. Organizada em linhas curtas com ícone + número —
 * custo, duração, um atributo por linha, reação e habilidade
 * biológica — sem parede de texto corrido.
 */
export function CardExplanation({
  card,
  className = "",
  style,
}: {
  card: NexianCard;
  className?: string;
  style?: CSSProperties;
}) {
  const corrupted = isCorruptedCard(card);
  const identity = biologicalIdentityOf(card);
  const skill = card.modifiers?.biologicalSkill;
  const m = card.modifiers;
  const reaction = armorReactionForCard(card);
  const extraLines: string[] = [];
  if (m?.elementBoost)
    extraLines.push(
      `Habilidades de ${m.elementBoost.elements
        .map((e) => ELEMENT_LABELS[e])
        .join("/")} +${m.elementBoost.percent}%`,
    );
  if (m?.elementalPowerPercent != null)
    extraLines.push(`Técnicas elementais +${m.elementalPowerPercent}%`);
  if (m?.healPowerPercent != null)
    extraLines.push(`Curas elementais +${m.healPowerPercent}%`);
  if (m?.executeBonus)
    extraLines.push(
      `+${m.executeBonus.percent}% de dano em inimigo abaixo de ${m.executeBonus.hpThresholdPercent}% HP`,
    );
  if (m?.humanAmplificationBonusPercent != null)
    extraLines.push(
      `Amplificação do humano +${m.humanAmplificationBonusPercent}%`,
    );
  if (m?.onHit)
    extraLines.push(`Ao acertar, ${m.onHit.chance}%: ${m.onHit.description}`);
  return (
    <div
      className={`${styles.explanation} ${className}`}
      style={style}
      data-card-explanation={card.name}
    >
      <strong>{card.name}</strong>
      <span className={styles.explanationMeta}>
        {cardTypeLabel(card)}
        {corrupted ? "" : ` · ${RARITY_LABELS[card.rarity]}`} ·{" "}
        {SLOT_LABELS[card.slot]}
        {card.twoHanded ? " · duas mãos" : ""}
      </span>
      <span className={styles.explanationChips}>
        <span>
          {corrupted ? (
            <>
              <StatIcon stat="hpMax" size={12} /> {card.hpCostPercent}% HP
            </>
          ) : (
            <>
              <ManaCrystalIcon size={12} /> {card.manaCost} mana
            </>
          )}
        </span>
        <span>
          <HourglassIcon size={11} /> {card.durationTurns} rounds
        </span>
        {card.reactive && <span>reação</span>}
      </span>
      {(card.statsChanges.length > 0 || card.resistancePool != null) && (
        <ul className={styles.explanationStats}>
          {card.resistancePool != null && (
            <li>
              <StatIcon stat="resistance" size={14} />
              <b>{card.resistancePool}</b>
              <span>resistência do escudo</span>
            </li>
          )}
          {card.statsChanges.map((change, i) => (
            <li key={`${change.stat}-${change.type}-${i}`}>
              <StatIcon stat={statKind(change.stat)} size={14} />
              <b className={change.value < 0 ? styles.explanationNeg : ""}>
                {change.value > 0 ? "+" : ""}
                {change.value}
                {change.type === "percentage" ? "%" : ""}
              </b>
              <span>{STAT_LABELS[change.stat] ?? change.stat}</span>
            </li>
          ))}
        </ul>
      )}
      {extraLines.map((line) => (
        <p key={line} className={styles.explanationLine}>
          {line}
        </p>
      ))}
      {reaction && (
        <p className={styles.explanationLine}>{reaction.label}</p>
      )}
      {reaction?.help && (
        <p className={styles.explanationLine}>{reaction.help}</p>
      )}
      {corrupted && (
        <div className={styles.explanationBio}>
          <span className={styles.explanationBioHead}>
            <BiologicalIdentityIcon
              people={identity.people}
              element={identity.element}
              kind={identity.kind}
              size={16}
            />
            {identity.kind === "hybrid"
              ? "Biológica híbrida"
              : identity.kind === "people"
                ? "Biológica de raça"
                : "Biológica de elemento"}
            {identity.people ? ` · ${PEOPLE_LABELS[identity.people]}` : ""}
            {identity.element
              ? ` · ${ELEMENT_LABELS[identity.element]}`
              : ""}
          </span>
          {skill && (
            <ul className={styles.explanationStats}>
              <li>
                <span>Habilidade</span>
                <b>
                  {biologicalSkillName(
                    skill.kind,
                    skill.people ?? identity.people,
                    skill.element ?? identity.element,
                  )}
                </b>
              </li>
              <li>
                <span>Dano</span>
                <b>{skill.damage}</b>
              </li>
              <li>
                <HourglassIcon size={12} />
                <span>cooldown</span>
                <b>{skill.cooldownRounds}</b>
              </li>
              <li>
                <span>Efeito</span>
                <b>{skill.effectChance}%</b>
                <span>
                  {skill.kind === "people"
                    ? PASSIVE_LABELS[skill.people ?? identity.people!]
                    : skill.kind === "element"
                      ? ELEMENT_LABELS[skill.element ?? identity.element!]
                      : `${PASSIVE_LABELS[skill.people ?? identity.people!]} + ${
                          ELEMENT_LABELS[skill.element ?? identity.element!]
                        }`}
                </span>
              </li>
              <li>
                <StatIcon stat="hpMax" size={12} />
                <span>usar paga</span>
                <b>{skill.hpCostPercent}% HP</b>
              </li>
            </ul>
          )}
          <p className={styles.explanationLine}>
            Mesma raça/elemento do parceiro paga HP extra.
          </p>
        </div>
      )}
    </div>
  );
}

/** Hover desktop: explicação acima do card ampliado, fixo e
 * preso na viewport para o overflow do mostrador não comer. */
export function CardHoverPreview({
  card,
  left,
  width,
  disabled = false,
}: {
  card: NexianCard;
  left: number;
  width: number;
  disabled?: boolean;
}) {
  // Detalhe mais largo que o card (Humberto, 27/12), centrado
  // nele e preso dentro da viewport nas bordas.
  const viewport =
    typeof window !== "undefined" ? window.innerWidth : width + 16;
  const detailWidth = Math.min(340, viewport - 16);
  const detailLeft = Math.min(
    Math.max(left + width / 2 - detailWidth / 2, 8),
    Math.max(8, viewport - detailWidth - 8),
  );
  // Portal no body como o seletor: dentro do centro, o hover
  // ficava atrás do seletor em portal (30/12).
  return createPortal(
    <div
      className={styles.hoverPreview}
      style={{ left, width } as CSSProperties}
      aria-hidden="true"
      data-hover-explanation={card.name}
    >
      <CardExplanation
        card={card}
        style={{ width: detailWidth, marginLeft: detailLeft - left }}
      />
      <div
        className={styles.hoverArt}
        style={{ height: width * (1600 / 1011) }}
      >
        <div
          style={{
            transform: `scale(${width / 140})`,
            transformOrigin: "top left",
          }}
        >
          <Card card={card} disabled={disabled} variant="plain" />
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Caixa do pressionar: fundo escuro sem capturar o toque —
 * quem fecha é soltar o dedo, não clicar fora. */
export function PressPreviewOverlay({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  // Portal no body como o seletor (30/12): pressionar mostrava
  // o detalhe ATRÁS do seletor em portal — parecia removido.
  return createPortal(
    <div
      className={styles.pressOverlay}
      data-card-press-preview=""
      role="dialog"
      aria-label={label}
    >
      {children}
    </div>,
    document.body,
  );
}

/** Pressionar um card: carta no centro, explicação à direita,
 * sem botões — selecionar é no clique, detalhe é só aqui. */
export function CardPressPreview({
  card,
  disabled = false,
  reason,
}: {
  card: NexianCard;
  disabled?: boolean;
  reason?: string | null;
}) {
  return (
    <PressPreviewOverlay label={`Detalhes de ${card.name}`}>
      <div className={styles.pressBox}>
        <div className={styles.pressStage}>
          <div className={styles.pressCard}>
            <Card card={card} disabled={disabled} />
          </div>
          <CardExplanation card={card} className={styles.pressInfo} />
        </div>
        {reason && <p className={styles.pressReason}>{reason}</p>}
      </div>
    </PressPreviewOverlay>
  );
}
