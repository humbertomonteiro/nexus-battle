import Card from "../../components/Card";
import { cardByName } from "../../data/NexianCards";
import type { NexianCard } from "../../core/types/CardsTypes";
import { isCorruptedCard, type EquipmentSlot } from "../../core/types/CardsTypes";
import type { ActiveEffect } from "../../core/types/EffectTypes";
import { SlotGlyph } from "../../ui/icons";
import { SLOT_LABELS } from "../../ui/labels";
import styles from "./EquipmentSlots.module.css";

/**
 * The six equipment slots on the field (Humberto, Fase 1): helmet,
 * chestplate, gauntlets, greaves, left hand, right hand — on both
 * sides of the arena. Each slot carries a worked monochrome
 * medieval SVG: large in the center while the slot is empty, and
 * still large at the bottom center once filled (Humberto, 27/12:
 * read what is already set at a glance without covering the card
 * image or its central orb), so the subclass/type stays
 * identifiable either way. The glyph is essential information: it
 * never disappears under prefers-reduced-motion (only the shrink
 * transition calms down). A filled slot shows a miniature of the
 * materialized card itself (rarity frame, illustration, type orb —
 * Humberto, 23/12), with the glyph below, the rounds
 * counter, shield resistance/wear and the corrupted purple all
 * still visible. Hovering previews the whole card; tapping opens
 * the detail with the whole card.
 */
const SLOT_ORDER: EquipmentSlot[] = [
  "head",
  "chest",
  "arms",
  "legs",
  "leftHand",
  "rightHand",
];

interface Props {
  side: "player1" | "player2";
  label: string;
  equipment: ActiveEffect[];
  recentGearName?: string;
  onSelect: (item: ActiveEffect) => void;
  /** Empty slot as activator (Humberto, 27/12): clicking an empty
   *  slot raises the card slide filtered to cards that fit it. */
  onEmptySlot?: (slot: EquipmentSlot) => void;
  /** Hover preview of the whole card, fixed + clamped by the arena. */
  onHoverCard?: (card: NexianCard, rect: DOMRect) => void;
  onHoverEnd?: () => void;
  /** "drawer": static compact row inside the card slide;
   *  "strip": the player's larger slots beside the deck button
   *  (Humberto, 27/12), where the fixed hand used to rest. */
  variant?: "field" | "drawer" | "strip";
  /** Reação no slot (Humberto 30/12): slot brilha com o ícone
   *  menor da própria peça e o texto curto com o número
   *  principal; sem detalhe de card durante a reação (sem
   *  "Ver mais", sem hover). Clique reage direto (01/01);
   *  caixinha só para escolher entre vários escudos. */
  reactionBySlot?: Partial<
    Record<
      EquipmentSlot,
      {
        label: string;
        glyphSlot?: EquipmentSlot;
        selected?: boolean;
        ariaLabel?: string;
      }
    >
  >;
  onReactSlot?: (slot: EquipmentSlot) => void;
}

export default function EquipmentSlots({
  side,
  label,
  equipment,
  recentGearName,
  onSelect,
  onEmptySlot,
  onHoverCard,
  onHoverEnd,
  variant = "field",
  reactionBySlot,
  onReactSlot,
}: Props) {
  return (
    <div
      className={`${styles.fieldSlots} ${
        side === "player1" ? styles.fieldSlotsPlayer : styles.fieldSlotsOpponent
      } ${variant === "drawer" ? styles.fieldSlotsDrawer : ""} ${
        variant === "strip" ? styles.fieldSlotsStrip : ""
      }`}
      data-equipment-side={side}
      aria-label={
        side === "player1"
          ? "Slots de equipamento do seu personagem"
          : "Slots de equipamento do oponente"
      }
    >
      <span className={styles.fieldSlotsLabel}>{label}</span>
      <div className={styles.equipmentSlots}>
        {SLOT_ORDER.map((slot) => {
          const item = equipment.find(
            (e) =>
              e.slot === slot ||
              (e.twoHanded && (slot === "rightHand" || slot === "leftHand"))
          );
          const counter =
            item?.remainingTurns === "all" ? "∞" : item?.remainingTurns;
          const card = item?.cardName ? cardByName(item.cardName) : undefined;
          const corrupted = card ? isCorruptedCard(card) : false;
          const reaction = reactionBySlot?.[slot];
          return (
            <div key={slot} className={styles.equipmentSlotWrap}>
            <button
              key={slot}
              data-slot={slot}
              data-slot-side={side}
              data-reaction-slot={reaction ? slot : undefined}
              aria-pressed={reaction ? Boolean(reaction.selected) : undefined}
              data-filled={item ? "true" : "false"}
              className={`${styles.equipmentSlot} ${
                item ? styles.equipmentSlotFilled : styles.equipmentSlotEmpty
              } ${corrupted ? styles.equipmentSlotCorrupted : ""} ${
                item && recentGearName === item.cardName
                  ? styles.slotFlash
                  : ""
              } ${reaction ? styles.equipmentSlotReaction : ""} ${
                reaction?.selected ? styles.equipmentSlotReactionSelected : ""
              }`}
              onClick={() =>
                reaction && onReactSlot
                  ? onReactSlot(slot)
                  : item
                    ? onSelect(item)
                    : onEmptySlot?.(slot)
              }
              onMouseEnter={(e) => {
                if (!reaction && card && onHoverCard) {
                  onHoverCard(card, e.currentTarget.getBoundingClientRect());
                }
              }}
              onMouseLeave={() => onHoverEnd?.()}
              disabled={!item && !onEmptySlot && !reaction}
              title={
                item
                  ? undefined
                  : onEmptySlot
                    ? `${SLOT_LABELS[slot]} vazio — ver cartas`
                    : `${SLOT_LABELS[slot]} vazio`
              }
              aria-label={
                reaction
                  ? (reaction.ariaLabel ?? `${reaction.label}: clique para reagir`)
                  : item
                    ? `${item.cardName} em ${SLOT_LABELS[slot]}, ${counter} rounds restantes`
                    : onEmptySlot
                      ? `${SLOT_LABELS[slot]} vazio, ver cartas deste slot`
                      : `${SLOT_LABELS[slot]} vazio`
              }
            >
              <span
                className={styles.equipmentSlotGlyph}
                data-glyph-position={item ? "bottom-center" : "center"}
                aria-hidden="true"
              >
                <SlotGlyph slot={slot} size={40} />
              </span>
              {item && card ? (
                <span
                  className={styles.equipmentSlotMiniature}
                  data-slot-miniature={item.cardName}
                  aria-hidden="true"
                >
                  <Card card={card} variant="mini" />
                </span>
              ) : (
                <span className={styles.equipmentSlotName}>
                  {item ? item.cardName : SLOT_LABELS[slot]}
                </span>
              )}
              {reaction && (
                <span className={styles.slotReactionOverlay} aria-hidden="true">
                  <span className={styles.slotReactionOrb}>
                    <SlotGlyph slot={reaction.glyphSlot ?? slot} size={22} />
                  </span>
                  <span className={styles.slotReactionLabel}>
                    {reaction.label}
                  </span>
                </span>
              )}
              {item && (
                <span
                  className={`${styles.equipmentCounter} ${
                    counter === 1 ? styles.equipmentCounterLast : ""
                  }`}
                >
                  {counter}
                </span>
              )}
              {item?.resistance !== undefined && item.resistance > 0 && (
                <span
                  className={`${styles.equipmentResistance} ${
                    (item.defenseWear ?? 0) > 0
                      ? styles.equipmentResistanceWorn
                      : ""
                  }`}
                >
                  <SlotGlyph slot="leftHand" size={11} />{" "}
                  {Math.round(item.resistance)}/
                  {Math.round(item.resistanceMax ?? item.resistance)}
                  {(item.defenseWear ?? 0) > 0
                    ? ` rachado −${item.defenseWear}t`
                    : ""}
                </span>
              )}
            </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
