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
import { DeckIcon, HourglassIcon, ScrollIcon } from "./icons";
import {
  RARITY_LABELS,
  SLOT_LABELS,
  biologicalIdentityText,
  cardTypeLabel,
} from "./labels";
import styles from "./CardShowcase.module.css";

/**
 * Mostrador reutilizável de cards (Humberto, 27/12): o mesmo
 * slide que sobe na batalha serve para escolher card na build
 * (aprimorar hoje, montar deck depois) e para as receitas da
 * forja. Quem chama decide o conteúdo e se há filtros — na
 * batalha não precisa (os slots já filtram); na build os filtros
 * entram pelo slot `filters` e a mana não aparece (`hideCost`
 * no card/explicação). Navegação curta na vertical: seta é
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
  placement = "bottom",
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
  /** bottom: largura total; aboveStrip: sobre a faixa da batalha. */
  placement?: "bottom" | "aboveStrip";
  dataAttrs?: Record<string, string>;
  children: ReactNode;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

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

  return (
    <>
      {backdrop && (
        <div
          className={styles.backdrop}
          aria-hidden="true"
          onClick={onClose}
        />
      )}
      <section
        className={`${styles.panel} ${
          placement === "aboveStrip" ? styles.aboveStrip : ""
        }`}
        role="dialog"
        aria-label={ariaLabel}
        data-card-showcase=""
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
              <ul className={styles.track} aria-label={listLabel}>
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
    </>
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

/**
 * Uma explicação para as duas leituras do card (Humberto,
 * 27/12): no desktop ela fica ACIMA do card ampliado no hover;
 * no toque mobile, ao lado DIREITO da carta no centro. Na build
 * `hideCost` tira mana/HP do chip — mana é assunto da batalha.
 */
export function CardExplanation({
  card,
  hideCost = false,
  className = "",
}: {
  card: NexianCard;
  hideCost?: boolean;
  className?: string;
}) {
  const identity = biologicalIdentityText(card);
  return (
    <div
      className={`${styles.explanation} ${className}`}
      data-card-explanation={card.name}
    >
      <strong>{card.name}</strong>
      <span className={styles.explanationMeta}>
        {cardTypeLabel(card)}
        {isCorruptedCard(card) ? "" : ` · ${RARITY_LABELS[card.rarity]}`} ·{" "}
        {SLOT_LABELS[card.slot]}
        {card.twoHanded ? " · duas mãos" : ""}
      </span>
      <p>{card.description.replace(/,? por \d+ rounds\.?$/i, ".")}</p>
      {identity && !card.description.includes(identity.slice(0, 24)) && (
        <p className={styles.explanationBio}>{identity}</p>
      )}
      <span className={styles.explanationChips}>
        {!hideCost && (
          <span>
            {isCorruptedCard(card)
              ? `${card.hpCostPercent}% HP`
              : `${card.manaCost} mana`}
          </span>
        )}
        <span>
          <HourglassIcon size={11} /> {card.durationTurns} rounds
        </span>
        {card.reactive && <span>reação</span>}
      </span>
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
  hideCost = false,
}: {
  card: NexianCard;
  left: number;
  width: number;
  disabled?: boolean;
  hideCost?: boolean;
}) {
  return (
    <div
      className={styles.hoverPreview}
      style={{ left, width } as CSSProperties}
      aria-hidden="true"
      data-hover-explanation={card.name}
    >
      <CardExplanation card={card} hideCost={hideCost} />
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
          <Card
            card={card}
            disabled={disabled}
            variant="plain"
            hideCost={hideCost}
          />
        </div>
      </div>
    </div>
  );
}

/** Toque mobile: carta no centro, explicação à direita e as
 * ações de quem chamou (Materializar na batalha, escolher na
 * build) embaixo. */
export function CardTapPreview({
  card,
  hideCost = false,
  disabled = false,
  reason,
  actions,
  onClose,
}: {
  card: NexianCard;
  hideCost?: boolean;
  disabled?: boolean;
  reason?: string | null;
  actions: ReactNode;
  onClose: () => void;
}) {
  return (
    <div className={styles.tapOverlay} onClick={onClose}>
      <div
        className={styles.tapBox}
        role="dialog"
        aria-label={`Detalhes de ${card.name}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.tapStage}>
          <div className={styles.tapCard}>
            <Card card={card} disabled={disabled} hideCost={hideCost} />
          </div>
          <CardExplanation
            card={card}
            hideCost={hideCost}
            className={styles.tapInfo}
          />
        </div>
        {reason && <p className={styles.tapReason}>{reason}</p>}
        <div className={styles.tapActions}>{actions}</div>
      </div>
    </div>
  );
}
