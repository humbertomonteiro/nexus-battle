/**
 * Monochrome dark-medieval icon set (Humberto's request after playing
 * PR #8: colored emoji icons were breaking the dark layout).
 * Every glyph is a single-color stroke drawing in currentColor —
 * aged gold / stone gray by default; color only where it communicates
 * state (element orb glow, HP/mana bars).
 */
import type {
  ArmorSubclass,
  CardType,
  EquipmentSlot,
  NexianCard,
} from "../core/types/CardsTypes";
import type { NexianElement, People } from "../core/types/Types";
import type { SkillCategory } from "../core/types/NexianTypes";

interface IconProps {
  size?: number;
  className?: string;
}

function Base({
  size = 20,
  className,
  children,
}: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

function Base48({
  size = 20,
  className,
  children,
}: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/**
 * Worked medieval slot glyphs (Humberto, Fase 1): one detailed,
 * monochrome drawing per body slot so the piece is identifiable at
 * a glance — helmet with crest and visor, chestplate with pauldrons,
 * a pair of gauntlets, a pair of greaves, sword for the right hand,
 * heater shield for the left. Large in the center of an empty slot,
 * shrunk to its top-left corner once filled (see EquipmentSlots).
 */
export function SlotGlyph({
  slot,
  size,
  className,
}: { slot: EquipmentSlot } & IconProps) {
  switch (slot) {
    case "head": // great helm: crest, brow band, eye slits, nasal, cheeks
      return (
        <Base48 size={size} className={className}>
          <path d="M24 3c1.8 3.4 1.8 6.6 0 9.6C22.2 9.6 22.2 6.4 24 3Z" fill="currentColor" opacity=".28" />
          <path d="M11 41V24a13 13 0 0 1 26 0v17" />
          <path d="M11 41h26" />
          <path d="M10 20.5h28" />
          <path d="M14.5 25.5h6M27.5 25.5h6" strokeWidth="2.8" />
          <path d="M24 20.5V41" />
          <path d="M15 32.5h5M28 32.5h5M15 37h5M28 37h5" opacity=".65" />
          <circle cx="14" cy="17" r="1.1" fill="currentColor" stroke="none" />
          <circle cx="34" cy="17" r="1.1" fill="currentColor" stroke="none" />
          <circle cx="24" cy="15.5" r="1.1" fill="currentColor" stroke="none" />
        </Base48>
      );
    case "chest": // breastplate: pauldrons, neck curve, ridge, faulds
      return (
        <Base48 size={size} className={className}>
          <path d="M17 7 8.5 11 6 19l5 2.5V41h26V21.5L42 19l-2.5-8L31 7a8.5 8.5 0 0 1-14 0Z" />
          <path d="M11 21.5c4.5 2.6 8.8 3.4 13 3.4s8.5-.8 13-3.4" opacity=".7" />
          <path d="M24 15v26" />
          <path d="M11 33h26M11 37.5h26" opacity=".65" />
          <path d="M8.5 11c2.8 2.4 4.6 5.4 5.4 9M39.5 11c-2.8 2.4-4.6 5.4-5.4 9" opacity=".7" />
          <circle cx="17" cy="29" r="1.1" fill="currentColor" stroke="none" />
          <circle cx="31" cy="29" r="1.1" fill="currentColor" stroke="none" />
        </Base48>
      );
    case "arms": // pair of gauntlets: cuffs, knuckle plates, fingers
      return (
        <Base48 size={size} className={className}>
          <path d="M9 42V27l-1.5-9a3 3 0 0 1 5.8-1.4L15 22V11a3 3 0 0 1 6 0v9" />
          <path d="M21 20a3 3 0 0 1 6 0v7c0 8.5-4 15-10.5 15H9" />
          <path d="M8 34h13M9.5 38.5H21" opacity=".65" />
          <path d="M15 22h6M13.2 16.5l1.8 5.5" opacity=".7" />
          <path d="M39 42V27l1.5-9a3 3 0 0 0-5.8-1.4L33 22V11a3 3 0 0 0-6 0v9" opacity=".55" />
          <path d="M27 20a3 3 0 0 0-6 0v7c0 8.5 4 15 10.5 15H39" opacity=".55" />
        </Base48>
      );
    case "legs": // pair of greaves: knee cops, shin plates, sabatons
      return (
        <Base48 size={size} className={className}>
          <path d="M13 5h9v14l1.5 13-1 6H12l-1-6L13 19V5Z" />
          <circle cx="17.5" cy="19" r="3.6" />
          <circle cx="17.5" cy="19" r="1" fill="currentColor" stroke="none" />
          <path d="M13 10h9M12.5 27h10M12 33.5h10.5" opacity=".65" />
          <path d="M11 43h13l3.5 1.8H10.5L11 43Z" />
          <path d="M30 5h8v14l1.3 13-.9 6h-8.8l-.9-6L30 19V5Z" opacity=".55" />
          <circle cx="34" cy="19" r="3.2" opacity=".55" />
          <path d="M28.6 43h11.8l3.1 1.8H28L28.6 43Z" opacity=".55" />
        </Base48>
      );
    case "rightHand": // arming sword: blade, fuller, guard, grip, pommel
      return (
        <Base48 size={size} className={className}>
          <path d="M24 3l3.4 6v19H20.6V9L24 3Z" />
          <path d="M24 9v19" opacity=".65" />
          <path d="M11 31.5c4.3-1.8 8.7-2.7 13-2.7s8.7.9 13 2.7c-4.3 1.9-8.7 2.8-13 2.8s-8.7-.9-13-2.8Z" />
          <path d="M21.8 34.3h4.4v6h-4.4z" />
          <path d="M21.8 36.3h4.4M21.8 38.3h4.4" opacity=".65" />
          <circle cx="24" cy="43.6" r="2.6" />
          <circle cx="24" cy="43.6" r=".9" fill="currentColor" stroke="none" />
        </Base48>
      );
    case "leftHand": // heater shield: double border, boss, cross, rivets
      return (
        <Base48 size={size} className={className}>
          <path d="M24 4 8.5 9v14c0 10 6.4 16.6 15.5 21C33.1 39.6 39.5 33 39.5 23V9L24 4Z" />
          <path d="M24 8.6 12.7 12.2V23c0 8 4.8 13.4 11.3 17 6.5-3.6 11.3-9 11.3-17V12.2L24 8.6Z" opacity=".6" />
          <path d="M24 8.6V40M12.7 20h22.6" opacity=".75" />
          <circle cx="24" cy="20" r="3.4" />
          <circle cx="24" cy="20" r="1.1" fill="currentColor" stroke="none" />
          <circle cx="16" cy="13.5" r="1" fill="currentColor" stroke="none" />
          <circle cx="32" cy="13.5" r="1" fill="currentColor" stroke="none" />
          <circle cx="24" cy="35" r="1" fill="currentColor" stroke="none" />
        </Base48>
      );
  }
}

/** Equipment body-slot glyphs, all monochrome (detailed SlotGlyph). */
export function SlotIcon({
  slot,
  size,
  className,
}: { slot: EquipmentSlot } & IconProps) {
  return <SlotGlyph slot={slot} size={size} className={className} />;
}

const SUBCLASS_SLOT: Record<ArmorSubclass, EquipmentSlot> = {
  helmet: "head",
  chestplate: "chest",
  gauntlets: "arms",
  greaves: "legs",
};

/**
 * Card type symbol (Fase 1): sword for weapon (greatsword when
 * two-handed), shield for shield, the subclass glyph for armor —
 * the symbol identifies type/subclass on the card orb, in filters
 * and in the deck list. Corrupted keeps its type symbol; its own
 * purple color (and skull badge on the card) marks the version.
 */
export function CardTypeIcon({
  card,
  cardType,
  armorSubclass,
  twoHanded,
  size,
  className,
}: {
  card?: NexianCard;
  cardType?: CardType;
  armorSubclass?: ArmorSubclass;
  twoHanded?: boolean;
} & IconProps) {
  const type = card?.cardType ?? cardType ?? "armor";
  const subclass = card?.armorSubclass ?? armorSubclass;
  const bothHands = card?.twoHanded ?? twoHanded;
  if (type === "shield") {
    return <SlotGlyph slot="leftHand" size={size} className={className} />;
  }
  if (type === "armor") {
    return (
      <SlotGlyph
        slot={subclass ? SUBCLASS_SLOT[subclass] : "chest"}
        size={size}
        className={className}
      />
    );
  }
  if (bothHands) {
    // Greatsword: longer blade, wider guard, two-hand grip.
    return (
      <Base48 size={size} className={className}>
        <path d="M24 2.5 27.6 9v17h-7.2V9L24 2.5Z" />
        <path d="M24 9v17" opacity=".65" />
        <path d="M7 29.5c5.7-2.2 11.3-3.3 17-3.3s11.3 1.1 17 3.3c-5.7 2.3-11.3 3.4-17 3.4S12.7 31.8 7 29.5Z" />
        <path d="M21.6 32.9h4.8v8h-4.8z" />
        <path d="M21.6 35.4h4.8M21.6 38h4.8" opacity=".65" />
        <circle cx="24" cy="43.8" r="2.4" />
      </Base48>
    );
  }
  return <SlotGlyph slot="rightHand" size={size} className={className} />;
}

/**
 * Reaction seal (Humberto, 23/12): a worked shield with a lightning
 * bolt at its heart and a counter-arrow sweeping around it — reaction
 * is a symbol on the card, never written text. Shield is the only
 * reactive type for now.
 */
export function ReactionIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M12 2.8 5.2 5.2v5.9c0 4.3 2.9 7.3 6.8 9.4 3.9-2.1 6.8-5.1 6.8-9.4V5.2L12 2.8Z" />
      <path d="M12 5.4 7.6 7v4.1c0 3.2 2 5.5 4.4 7 2.4-1.5 4.4-3.8 4.4-7V7L12 5.4Z" opacity=".55" />
      <path
        d="M13.1 6.2 9.7 12h2.2l-1 4.6 3.6-6h-2.3l.9-4.4Z"
        fill="currentColor"
        stroke="none"
      />
    </Base>
  );
}

/** Element glyphs — stroke only, tinted by the orb's contained glow. */
export function ElementIcon({
  element,
  size,
  className,
}: { element: NexianElement } & IconProps) {
  switch (element) {
    case "fire":
      return (
        <Base size={size} className={className}>
          <path d="M12 3c1 3.2-2.6 4.6-2.6 7.4a2.8 2.8 0 0 0 5.6 0c0-1-.5-1.9-1.1-2.7 2 1.2 3.1 3.2 3.1 5.5a5 5 0 0 1-10 0C7 8.6 11 6.6 12 3Z" />
        </Base>
      );
    case "water":
      return (
        <Base size={size} className={className}>
          <path d="M12 3.5c3 4.2 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 3-6.8 6-11Z" />
          <path d="M9.5 14.5a2.7 2.7 0 0 0 2 3" />
        </Base>
      );
    case "earth":
      return (
        <Base size={size} className={className}>
          <path d="m3 19 6-11 4 6 3-4 5 9H3Z" />
          <path d="m9 8-1.5 3.5L10 13" />
        </Base>
      );
    case "wind":
      return (
        <Base size={size} className={className}>
          <path d="M3 8h10a3 3 0 1 0-3-3" />
          <path d="M2 12.5h14a3 3 0 1 1-3 3" />
          <path d="M4 17h6" />
        </Base>
      );
    case "light":
      return (
        <Base size={size} className={className}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5 5l2.1 2.1M16.9 16.9 19 19M19 5l-2.1 2.1M7.1 16.9 5 19" />
        </Base>
      );
    case "darkness":
      return (
        <Base size={size} className={className}>
          <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" />
        </Base>
      );
    case "lightning":
      return (
        <Base size={size} className={className}>
          <path d="M13 2.5 5 13.5h5L9.5 21.5 19 10h-5.5L13 2.5Z" />
        </Base>
      );
    case "forest":
      return (
        <Base size={size} className={className}>
          <path d="M5 19C5 11 10 5 20 4c-.6 10-5.5 15-13 15" />
          <path d="M5 19c2.5-5.5 6-9.5 10.5-12" />
        </Base>
      );
    case "ice":
      return (
        <Base size={size} className={className}>
          <path d="M12 2.5v19M4 6.5l16 11M20 6.5l-16 11" />
          <path d="m9 5 3 2.5L15 5M9 19l3-2.5 3 2.5" />
        </Base>
      );
  }
}

/**
 * Skill category glyphs (Humberto, 26/12): one monochrome symbol
 * per Guia 3 technique category, beside the skill name on the
 * plaque — clicking shows the category name and the stat it gives,
 * so the plaque itself stays clean. Projection is a projectile,
 * coating a layered body, construction a built blade, field a dome
 * over the ground, propulsion an impulse chevron, manipulation a
 * spiral.
 */
export function SkillCategoryIcon({
  category,
  size,
  className,
}: { category: SkillCategory } & IconProps) {
  switch (category) {
    case "projection":
      return (
        <Base size={size} className={className}>
          <circle cx="16.5" cy="7.5" r="3.4" />
          <path d="M13.8 10.2 5 19M16.2 11.4 10.5 19M12.6 7.8 5.5 12" />
        </Base>
      );
    case "coating":
      return (
        <Base size={size} className={className}>
          <circle cx="12" cy="5.8" r="2.6" />
          <path d="M6.5 21v-5.2a5.5 5.5 0 0 1 11 0V21" />
          <path d="M9.6 21v-3.8a2.4 2.4 0 0 1 4.8 0V21" />
        </Base>
      );
    case "construction":
      return (
        <Base size={size} className={className}>
          <path d="m4 20 1-3.2 9.3-9.3a2.12 2.12 0 0 1 3 0l.2.2a2.12 2.12 0 0 1 0 3L8.2 19 4 20Z" />
          <path d="m7.2 13.2 3.6 3.6" />
          <path d="M19.5 3.5v3M18 5h3" />
        </Base>
      );
    case "field":
      return (
        <Base size={size} className={className}>
          <path d="M4.5 17.5a7.5 7.5 0 0 1 15 0" />
          <ellipse cx="12" cy="17.8" rx="9" ry="2.7" />
          <path d="M12 7.5v4M8.2 9.8l1 3.2M15.8 9.8l-1 3.2" />
        </Base>
      );
    case "propulsion":
      return (
        <Base size={size} className={className}>
          <path d="m5 12.5 7-7 7 7" />
          <path d="m5 19 7-7 7 7" />
        </Base>
      );
    case "manipulation":
      return (
        <Base size={size} className={className}>
          <path d="M12 12.2a1.8 1.8 0 0 1 1.8 1.8 3.8 3.8 0 0 1-3.8 3.8 6.2 6.2 0 0 1-6.2-6.2A8.8 8.8 0 0 1 12 3a8.8 8.8 0 0 1 8.8 8.8" />
        </Base>
      );
  }
}

/**
 * Support action glyphs (Fase 9, Humberto 29/12): one reusable
 * currentColor SVG per support name -- Disparo Elemental,
 * Quebra, Muralha, Restauração, Debuff Elemental, Ritmo,
 * Impulso and Ajuste. Selection, home slot and hidden detail
 * all draw the same glyph; color comes from the caller/tokens.
 */
export type SupportIconKind =
  | "disparo-elemental"
  | "quebra"
  | "muralha"
  | "restauracao"
  | "debuff-elemental"
  | "ritmo"
  | "impulso"
  | "ajuste";

export function SupportIcon({
  kind,
  size,
  className,
}: { kind: SupportIconKind } & IconProps) {
  switch (kind) {
    case "disparo-elemental": // orb shot with elemental trails
      return (
        <Base size={size} className={className}>
          <circle cx="16.8" cy="7.2" r="3.6" />
          <circle cx="16.8" cy="7.2" r="1.1" fill="currentColor" stroke="none" />
          <path d="M13.8 10.2 4.5 19.5M16.4 11.2 9 20M12.4 7.8 4 11.8" />
          <path d="M19.8 3.2v2M18.8 4.2h2" opacity=".7" />
        </Base>
      );
    case "quebra": // cracked armor plate
      return (
        <Base size={size} className={className}>
          <path d="M12 3 5.5 5.5v5.4c0 4.4 2.8 7.4 6.5 9.6 3.7-2.2 6.5-5.2 6.5-9.6V5.5L12 3Z" />
          <path d="m13.8 5.8-2.2 3.4 2.6 2-3 3.2 2 2.6-1.8 2.8" />
          <path d="m11.6 9.2-3 .8M14.2 11.2l2.8-.6M11.2 14.4l-2.6 1.4" opacity=".7" />
        </Base>
      );
    case "muralha": // battlement wall
      return (
        <Base size={size} className={className}>
          <path d="M4 20.5v-11h3.2V6h3.4v3.5h2.8V6h3.4v3.5H20v11" />
          <path d="M4 14.2h16M4 17.4h16" opacity=".65" />
          <path d="M8.6 9.5v4.7M15.4 9.5v4.7M12 14.2v3.2M7.4 17.4v3.1M16.6 17.4v3.1" opacity=".65" />
        </Base>
      );
    case "restauracao": // droplet with cross
      return (
        <Base size={size} className={className}>
          <path d="M12 3.2c2.8 3.7 5.4 7 5.4 10.2a5.4 5.4 0 1 1-10.8 0C6.6 10.2 9.2 6.9 12 3.2Z" />
          <path d="M12 10.2v6M9 13.2h6" />
        </Base>
      );
    case "debuff-elemental": // hex sigil sinking down
      return (
        <Base size={size} className={className}>
          <path d="M12 3.2 18.6 7v7.6L12 18.4 5.4 14.6V7L12 3.2Z" />
          <path d="M12 7.2v6.2M8.9 10.6 12 13.7l3.1-3.1" />
          <path d="M7.5 20.6h9" opacity=".7" />
        </Base>
      );
    case "ritmo": // pulse over ground rings
      return (
        <Base size={size} className={className}>
          <path d="M3.5 12h4l2-5 3.4 9 2.2-4h5.4" />
          <path d="M5 19.2a8.5 2.6 0 0 0 14 0" opacity=".65" />
          <circle cx="12" cy="4.2" r="1" fill="currentColor" stroke="none" />
        </Base>
      );
    case "impulso": // forward chevrons with wind
      return (
        <Base size={size} className={className}>
          <path d="m11 5 6.5 7L11 19M17.5 5 24 12l-6.5 7" transform="translate(-3.5 0)" />
          <path d="M2.8 8.5h5M2.8 15.5h5" opacity=".7" />
        </Base>
      );
    case "ajuste": // tuning sliders
      return (
        <Base size={size} className={className}>
          <path d="M5 6.5h14M5 12h14M5 17.5h14" opacity=".65" />
          <circle cx="9" cy="6.5" r="2.4" />
          <circle cx="15.5" cy="12" r="2.4" />
          <circle cx="7.5" cy="17.5" r="2.4" />
          <circle cx="9" cy="6.5" r=".8" fill="currentColor" stroke="none" />
          <circle cx="15.5" cy="12" r=".8" fill="currentColor" stroke="none" />
          <circle cx="7.5" cy="17.5" r=".8" fill="currentColor" stroke="none" />
        </Base>
      );
  }
}

/**
 * People glyphs (Fase 1.4, Humberto): one monochrome symbol per
 * people from the guides, so an active effect reads by its origin —
 * Drakony horned dragon, Nharuk void eye, Kheprid scarab, Thalassai
 * shell wave, Ferani paw, Etheren star. Element effects keep the
 * ElementIcon above; passive effects carry their people's symbol.
 */
/**
 * People heads (Humberto, 30/12): every race reads as a head --
 * Drakony dragon, Ferani wolf, Kheprid alien insect (small eyes,
 * stingers below), Nharuk horned head, Thalassai gills/fin with a
 * drop on the forehead, Etheren elongated head, hollow eyes and
 * smoke horns. One glyph per race, everywhere.
 */
export function PeopleIcon({
  people,
  size,
  className,
}: { people: People } & IconProps) {
  switch (people) {
    case "drakony": // dragon head: horns, crest, snout, fangs
      return (
        <Base size={size} className={className}>
          <path d="M6.5 2.8 9.3 7.6M17.5 2.8 14.7 7.6" />
          <path d="M9.3 7.6c-2 .7-3.1 2.5-2.8 4.7L4.9 16.6l3.5-.5c.8 1.8 2 2.8 3.6 2.8s2.8-1 3.6-2.8l3.5.5-1.6-4.3c.3-2.2-.8-4-2.8-4.7" />
          <path d="M9.3 7.6c.8-.5 1.7-.8 2.7-.8s1.9.3 2.7.8" />
          <circle cx="9.6" cy="12.2" r=".95" fill="currentColor" stroke="none" />
          <circle cx="14.4" cy="12.2" r=".95" fill="currentColor" stroke="none" />
          <path d="m9.9 16.3.8 1.7.8-1.7M12.5 16.3l.8 1.7.8-1.7" />
        </Base>
      );
    case "ferani": // wolf head: pointed ears, long snout, nose
      return (
        <Base size={size} className={className}>
          <path d="M5.8 3.2 8.6 7M18.2 3.2 15.4 7" />
          <path d="M8.6 7c-1.9.9-2.8 2.8-2.4 5l1.1 3.2 2.2 4.6c.5 1 1.4 1.5 2.5 1.5s2-.5 2.5-1.5l2.2-4.6 1.1-3.2c.4-2.2-.5-4.1-2.4-5" />
          <path d="M8.6 7c1-.6 2.2-.9 3.4-.9s2.4.3 3.4.9" />
          <circle cx="9.5" cy="11.6" r=".9" fill="currentColor" stroke="none" />
          <circle cx="14.5" cy="11.6" r=".9" fill="currentColor" stroke="none" />
          <path d="M10.6 17.6h2.8l-1.4 1.7-1.4-1.7Z" fill="currentColor" stroke="none" />
          <path d="M12 19.3v1.2" />
        </Base>
      );
    case "kheprid": // alien insect head: small eyes, stingers below
      return (
        <Base size={size} className={className}>
          <path d="M8.8 5.2C7.6 3.6 6 2.8 4.4 2.8M15.2 5.2c1.2-1.6 2.8-2.4 4.4-2.4" />
          <path d="M12 4.6c3.4 0 5.6 2.4 5.6 5.8 0 2.6-1.4 4.8-3.4 6H10c-2-1.2-3.4-3.4-3.4-6C6.6 7 8.6 4.6 12 4.6Z" />
          <circle cx="9.7" cy="10.4" r=".75" fill="currentColor" stroke="none" />
          <circle cx="14.3" cy="10.4" r=".75" fill="currentColor" stroke="none" />
          <path d="M9.4 13.6c.8.6 1.7.9 2.6.9s1.8-.3 2.6-.9" opacity=".7" />
          <path d="m8.6 16.4-1.8 4M12 16.8v4.4M15.4 16.4l1.8 4" />
        </Base>
      );
    case "nharuk": // horned head: big curved horns, heavy brow
      return (
        <Base size={size} className={className}>
          <path d="M8.6 7.4C5.8 6.8 3.8 4.6 3.6 1.8c2.2.6 4 2.2 5 4.4M15.4 7.4c2.8-.6 4.8-2.8 5-5.6-2.2.6-4 2.2-5 4.4" />
          <path d="M8.6 7.4c-.9 1.4-1.2 3.2-.7 5l1.3 4.2c.5 1.8 1.6 2.8 2.8 2.8s2.3-1 2.8-2.8l1.3-4.2c.5-1.8.2-3.6-.7-5" />
          <path d="M8.6 7.4c1-.6 2.2-.9 3.4-.9s2.4.3 3.4.9" />
          <path d="M8.2 11.2h3M12.8 11.2h3" strokeWidth="2.4" />
          <circle cx="9.7" cy="13.2" r=".85" fill="currentColor" stroke="none" />
          <circle cx="14.3" cy="13.2" r=".85" fill="currentColor" stroke="none" />
          <path d="m10.2 17.8.7 1.5.7-1.5M12.4 17.8l.7 1.5.7-1.5" />
        </Base>
      );
    case "thalassai": // gills/fin head, drop on the forehead
      return (
        <Base size={size} className={className}>
          <path d="M12 2.6c.7 1.5 1.7 2.5 1.7 3.7a1.7 1.7 0 0 1-3.4 0c0-1.2 1-2.2 1.7-3.7Z" />
          <path d="M8.4 8.6C6.4 8.4 4.8 7.2 4 5.4c.2 2.4 1.4 4.4 3.4 5.6M15.6 8.6c2-.2 3.6-1.4 4.4-3.2-.2 2.4-1.4 4.4-3.4 5.6" />
          <path d="M8.4 8.6c-.8 1.6-1 3.6-.4 5.6l1 3.2c.5 1.6 1.6 2.5 3 2.5s2.5-.9 3-2.5l1-3.2c.6-2 .4-4-.4-5.6" />
          <path d="M8.4 8.6c1.1-.7 2.3-1 3.6-1s2.5.3 3.6 1" />
          <path d="M7.6 12.4c.7.5 1.2 1.2 1.4 2M16.4 12.4c-.7.5-1.2 1.2-1.4 2" opacity=".75" />
          <circle cx="10" cy="12.6" r=".85" fill="currentColor" stroke="none" />
          <circle cx="14" cy="12.6" r=".85" fill="currentColor" stroke="none" />
          <path d="M10.4 17.4c1 .6 2.2.6 3.2 0" />
        </Base>
      );
    case "etheren": // elongated head, hollow eyes, smoke horns
      return (
        <Base size={size} className={className}>
          <path d="M9.2 6.4C7.8 5 7.4 3.2 8.2 1.6M14.8 6.4c1.4-1.4 1.8-3.2 1-4.8" opacity=".8" />
          <path d="M12 4.2c2.6 0 4.2 2 4.2 5 0 3.4-1.4 7.4-2.6 10.2-.4.9-1 1.4-1.6 1.4s-1.2-.5-1.6-1.4C9.2 16.6 7.8 12.6 7.8 9.2c0-3 1.6-5 4.2-5Z" />
          <ellipse cx="10.2" cy="11" rx="1.15" ry="1.7" />
          <ellipse cx="13.8" cy="11" rx="1.15" ry="1.7" />
          <path d="M10.8 17.6c.8.4 1.6.4 2.4 0" opacity=".7" />
        </Base>
      );
  }
}

export function SwordsIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="m4 4 11 11M15 4 4 15" />
      <path d="M13 3l7 1-1 7-2.5-2.5L13 5V3ZM11 3 4 4l1 7 2.5-2.5L11 5V3Z" />
      <path d="m3 17 4 4M21 17l-4 4" />
    </Base>
  );
}

/** Swap: two opposite arrows (trocar habilidade, 26/12). */
export function SwapIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M4 8h13M14 5l3 3-3 3" />
      <path d="M20 16H7M10 13l-3 3 3 3" />
    </Base>
  );
}

/** Turn/duration hourglass (27/12): sand filled in, tinted burnt
 *  yellow by the caller via currentColor. */
export function HourglassIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M6 3h12M6 21h12" />
      <path d="M7.5 3c0 5 4.5 6 4.5 9s-4.5 4-4.5 9M16.5 3c0 5-4.5 6-4.5 9s4.5 4 4.5 9" />
      <path
        d="M9.2 5.6h5.6c-.5 2.4-1.7 3.6-2.8 4.4-1.1-.8-2.3-2-2.8-4.4Z"
        fill="currentColor"
        stroke="none"
        opacity=".85"
      />
      <path
        d="M8.6 19.4c.7-2.6 1.9-4 3.4-4.9 1.5.9 2.7 2.3 3.4 4.9H8.6Z"
        fill="currentColor"
        stroke="none"
        opacity=".85"
      />
    </Base>
  );
}

/** Mana crystal (27/12): faceted blue crystal, the mana symbol
 *  everywhere — card cost, battle rail, costs in boxes. */
export function ManaCrystalIcon({ size, className }: IconProps) {
  return (
    <svg
      width={size ?? 20}
      height={size ?? 20}
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 1.8 18.6 7.2 20.4 14 12 22.2 3.6 14 5.4 7.2 12 1.8Z"
        fill="var(--mana-blue-fill)"
        stroke="var(--mana-blue-light)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M12 1.8 9.4 8.6 12 22.2 14.6 8.6 12 1.8Z"
        fill="var(--mana-blue-mid)"
        opacity=".85"
      />
      <path
        d="M5.4 7.2h13.2M9.4 8.6 3.6 14M14.6 8.6l5.8 5.4"
        fill="none"
        stroke="var(--mana-blue-pale)"
        strokeWidth=".9"
        opacity=".8"
      />
    </svg>
  );
}

/** Biological mark (27/12): double helix, replaces the DNA emoji. */
export function BiologicalIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9" />
      <path d="M8.8 6.2h6.4M8.8 17.8h6.4M10 12h4" />
    </Base>
  );
}

/** Grade: four rising steps (grau da habilidade, 26/12). */
export function GradeIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M3 20h4.5v-4H12v-4h4.5V8H21" />
      <path d="M3 20v-4M21 8V4" />
    </Base>
  );
}

/** Deck: stacked cards, never the scroll (Humberto, 27/12). */
export function DeckIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M8.5 5.5 17 3.8a1.6 1.6 0 0 1 1.9 1.2l1.6 8.2a1.6 1.6 0 0 1-1.2 1.9l-2.3.4" />
      <rect x="4" y="7" width="11.5" height="14" rx="1.8" transform="rotate(-7 9.75 14)" />
      <path d="m9.8 10.6 1.9 3-1.9 3-1.9-3 1.9-3Z" />
    </Base>
  );
}

/** Hamburger menu: exit and sounds live inside it (27/12). */
export function MenuIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M4 6.5h16M4 12h16M4 17.5h16" />
    </Base>
  );
}

/** Nexian identity is the Drakony head (Humberto, 30/12). */
export function NexianIcon({ size, className }: IconProps) {
  return <PeopleIcon people="drakony" size={size} className={className} />;
}

/** Generic element orb: elemento identity before an element is chosen. */
export function ElementGlyphIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <circle cx="12" cy="12" r="8.2" />
      <path d="m12 7 3.2 5L12 17l-3.2-5L12 7Z" />
    </Base>
  );
}

/**
 * Biological identity glyph, everywhere (Humberto, 27/12): people
 * icon for raça, element icon for elemento, both side by side when
 * híbrida — never a skull. Without a chosen people/element (recipe
 * scroll, fragment) the generic nexian/element glyph stands in.
 */
export function BiologicalIdentityIcon({
  people,
  element,
  kind,
  size = 20,
  className,
}: {
  people?: People | null;
  element?: NexianElement | null;
  kind?: "people" | "element" | "hybrid" | null;
} & IconProps) {
  const showPeople = Boolean(people) || kind === "people" || kind === "hybrid";
  const showElement = Boolean(element) || kind === "element" || kind === "hybrid";
  if (!showPeople && !showElement) return <BiologicalIcon size={size} className={className} />;
  const each = showPeople && showElement ? Math.round(size * 0.82) : size;
  return (
    <span
      className={className}
      style={{ display: "inline-flex", alignItems: "center", gap: 1 }}
      aria-hidden="true"
    >
      {showPeople &&
        (people ? <PeopleIcon people={people} size={each} /> : <NexianIcon size={each} />)}
      {showElement &&
        (element ? <ElementIcon element={element} size={each} /> : <ElementGlyphIcon size={each} />)}
    </span>
  );
}

export function ScrollIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M7 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9" />
      <path d="M7 4a2 2 0 0 0-2 2v1h4V4" />
      <path d="M9 20a2 2 0 0 1-2-2v-1h4v3" />
      <path d="M11 9h5M11 13h5" />
    </Base>
  );
}

/** Manual de batalha (31/12): livro aberto com marcador. */
export function ManualIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M12 6c-1.7-1.5-4-2.2-7-2.2v14c3 0 5.3.7 7 2.2 1.7-1.5 4-2.2 7-2.2v-14c-3 0-5.3.7-7 2.2Z" />
      <path d="M12 6v14" />
      <path d="M8 8.2c1.2.1 2.2.4 3 .9M16 8.2c-1.2.1-2.2.4-3 .9M8 12c1.2.1 2.2.4 3 .9M16 12c-1.2.1-2.2.4-3 .9" opacity=".7" />
      <path d="m17.5 3.8.7 3.4 1.8-1.4.4 3" />
    </Base>
  );
}

export function TargetIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </Base>
  );
}

export function SparkIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M12 3l1.8 5.7L19.5 10l-5.7 1.8L12 17.5l-1.8-5.7L4.5 10l5.7-1.3L12 3Z" />
      <path d="M18.5 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
    </Base>
  );
}

export function CrownIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="m3.5 18-1-10 5.5 4L12 5l4 7 5.5-4-1 10h-17Z" />
      <path d="M4 21h16" />
    </Base>
  );
}

export function SkullIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M12 3a7.5 7.5 0 0 0-7.5 7.5c0 3 1.7 5 4 6.2V20h7v-3.3c2.3-1.2 4-3.2 4-6.2A7.5 7.5 0 0 0 12 3Z" />
      <circle cx="9" cy="11" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="15" cy="11" r="1.3" fill="currentColor" stroke="none" />
      <path d="M10.5 20v-2.5M13.5 20v-2.5" />
    </Base>
  );
}

export function HumanIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <circle cx="12" cy="7.5" r="3.5" />
      <path d="M5 21c.8-3.8 3.4-5.5 7-5.5s6.2 1.7 7 5.5" />
    </Base>
  );
}

export function WarningIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M12 4 2.8 20h18.4L12 4Z" />
      <path d="M12 10v4.5" />
      <circle cx="12" cy="17.2" r=".9" fill="currentColor" stroke="none" />
    </Base>
  );
}

export function GearIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" />
    </Base>
  );
}

export function BagIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M6 8h12l-1 12.5a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 20.5L6 8Z" />
      <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
      <path d="M6 12.5h12" />
    </Base>
  );
}

export function MapIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z" />
      <path d="M9 4v14M15 6v14" />
    </Base>
  );
}

/** Estrela de fase da história (Fase 11): cheia ou vazia. */
export function StarIcon({
  size,
  className,
  filled = false,
}: IconProps & { filled?: boolean }) {
  return (
    <svg
      width={size ?? 20}
      height={size ?? 20}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 3.2l2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.9-5.4 2.9 1-6L3.3 9.6l6-.9L12 3.2Z" />
    </svg>
  );
}

/** Cadeado de sistema ainda travado na história (Fase 11). */
export function LockIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <rect x="5" y="10.5" width="14" height="9.5" rx="1.5" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
      <circle cx="12" cy="15.2" r="1.4" />
    </Base>
  );
}

export function ExitIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13A1.5 1.5 0 0 1 18.5 20H14" />
      <path d="M3.5 12h11M11 7.5 15.5 12 11 16.5" />
    </Base>
  );
}

export function RotateIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <rect x="7" y="3.5" width="10" height="17" rx="2" />
      <path d="M4.5 8.5A8 8 0 0 1 12 4M19.5 15.5A8 8 0 0 1 12 20" />
      <path d="M4.2 4.8v3.8h3.8M19.8 19.2v-3.8h-3.8" />
    </Base>
  );
}

/** Sound on: horn + waves (monochrome, like the rest of the set). */
export function SoundIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M4 9.5v5h3.5L13 19V5L7.5 9.5H4Z" />
      <path d="M16 9.2a4 4 0 0 1 0 5.6M18.4 6.8a7.4 7.4 0 0 1 0 10.4" />
    </Base>
  );
}

/** Sound muted: horn + cross. */
export function SoundMutedIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M4 9.5v5h3.5L13 19V5L7.5 9.5H4Z" />
      <path d="m16.5 9.5 5 5M21.5 9.5l-5 5" />
    </Base>
  );
}

/** Music on: lute note (monochrome, like the rest of the set). */
export function MusicIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M9 18.5V6l10-2v11.5" />
      <circle cx="6.5" cy="18.5" r="2.5" />
      <circle cx="16.5" cy="15.5" r="2.5" />
    </Base>
  );
}

/** Music muted: note + cross. */
export function MusicMutedIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M9 18.5V6l10-2v11.5" />
      <circle cx="6.5" cy="18.5" r="2.5" />
      <circle cx="16.5" cy="15.5" r="2.5" />
      <path d="m3 3 18 18" />
    </Base>
  );
}

/** Filter funnel, monochrome (quick filters live in a popup). */
export function FilterIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M4 5h16l-6.2 7.2V19l-3.6 1.8v-8.6L4 5Z" />
    </Base>
  );
}

export function PlusIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M12 5v14M5 12h14" />
    </Base>
  );
}

export function MinusIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M5 12h14" />
    </Base>
  );
}

/** Coin: stamped circle with inner ring (Fase 4 economy). */
export function CoinIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="5" />
      <path d="M12 8.5v7M10 10.2c.6-.7 3.4-.7 4 0M10 13.8c.6.7 3.4.7 4 0" />
    </Base>
  );
}

/** Jewel: cut gem, only for things that give a lot of power. */
export function JewelIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M7 4h10l3.5 5L12 20 3.5 9 7 4Z" />
      <path d="M3.5 9h17M12 20 8.5 9l2-5M12 20l3.5-11-2-5" />
    </Base>
  );
}

/** Energy bolt for playing/farming. */
export function EnergyIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M13 2.5 5 13.5h5L9.5 21.5 19 10h-5.5L13 2.5Z" />
    </Base>
  );
}

/** Forge material: ore chunk / ingot. */
export function MaterialIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M4 16.5 7.5 8 13 5l6 4.5L20.5 16.5 15 20H8L4 16.5Z" />
      <path d="M7.5 8 12 12l7-2.5M12 12v8" />
    </Base>
  );
}

/** Dismantle: hammer breaking a card into material (icon only). */
export function DismantleIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="m13.5 4.5 6 6-2.8 2.8-6-6z" />
      <path d="m11.8 8.8-7 7a1.8 1.8 0 0 0 2.6 2.6l7-7" />
      <path d="M4 21h7" />
    </Base>
  );
}

/**
 * Stat glyphs (Humberto, 26/12): one monochrome symbol per
 * trainable stat on the Treinamento piles — heart for HP, sword
 * for physical attack, orb for elemental attack, shield for
 * defense, wind lines for speed, target for accuracy, burst for
 * critical, layered arcs for resistance.
 */
export type StatKind =
  | "hpMax"
  | "physicalAtk"
  | "elementalAtk"
  | "def"
  | "vel"
  | "resistance"
  | "critical"
  | "accuracy";

export function StatIcon({
  stat,
  size,
  className,
}: { stat: StatKind } & IconProps) {
  switch (stat) {
    case "hpMax":
      return (
        <Base size={size} className={className}>
          <path d="M12 20.5C6 16.5 3.5 13.2 3.5 9.6A4.6 4.6 0 0 1 12 6a4.6 4.6 0 0 1 8.5 3.6c0 3.6-2.5 6.9-8.5 10.9Z" />
        </Base>
      );
    case "physicalAtk":
      return (
        <Base size={size} className={className}>
          <path d="M5 19 15.5 8.5" />
          <path d="M14 4.5 19.5 4l-.5 5.5-2.8-2.8L14 4.5Z" />
          <path d="m6.5 14.5 3 3M4 20l2.5-.5L6 17 4 20Z" />
        </Base>
      );
    case "elementalAtk":
      return (
        <Base size={size} className={className}>
          <circle cx="12" cy="12" r="5.2" />
          <path d="m12 8.8 1.8 3.2L12 15.2 10.2 12 12 8.8Z" fill="currentColor" opacity=".35" />
          <path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8" />
        </Base>
      );
    case "def":
      return (
        <Base size={size} className={className}>
          <path d="M12 3 5.5 5.5v5.6c0 4.3 2.8 7.3 6.5 9.4 3.7-2.1 6.5-5.1 6.5-9.4V5.5L12 3Z" />
          <path d="M12 6.2v11.6M8.4 9.5h7.2" opacity=".65" />
        </Base>
      );
    case "vel":
      return (
        <Base size={size} className={className}>
          <path d="M3 7.5h9.5a2.8 2.8 0 1 0-2.8-2.8" />
          <path d="M2.5 12h13.5a2.8 2.8 0 1 1-2.8 2.8" />
          <path d="M4 16.8h6.5" />
        </Base>
      );
    case "resistance":
      return (
        <Base size={size} className={className}>
          <path d="M12 3.5 19 7v5c0 4.2-3 7.2-7 8.8C8 19.2 5 16.2 5 12V7l7-3.5Z" />
          <path d="M12 7 15.8 8.9V12c0 2.5-1.6 4.3-3.8 5.3C9.8 16.3 8.2 14.5 8.2 12V8.9L12 7Z" opacity=".65" />
          <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
        </Base>
      );
    case "critical":
      return (
        <Base size={size} className={className}>
          <path d="M12 2.8 14 9l6.2-2-4.6 4.6 4.6 4.6L14 14.2l-2 6.2-2-6.2-6.2 2 4.6-4.6L3.8 7 10 9l2-6.2Z" />
          <circle cx="12" cy="11.6" r="1.2" fill="currentColor" stroke="none" />
        </Base>
      );
    case "accuracy":
      return (
        <Base size={size} className={className}>
          <circle cx="12" cy="12" r="8.2" />
          <circle cx="12" cy="12" r="4.4" />
          <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
          <path d="M12 1.8v3M12 19.2v3M1.8 12h3M19.2 12h3" />
        </Base>
      );
  }
}

/** Vigor crystal: training shard for nexian attributes. */
export function VigorIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M12 2.5 17 8l-2.2 12.5h-5.6L7 8 12 2.5Z" />
      <path d="M7 8h10M12 2.5 10.4 8l1.6 12.5L13.6 8 12 2.5" />
    </Base>
  );
}

/** Forge hammer: improve a card (Humberto, 26/12). */
export function HammerIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M13.5 3.5c2.8-.6 5.6.7 7 3.2l-2.6 1.5c-.9-1.5-2.4-2.3-4-2.1L13.5 3.5Z" />
      <path d="M13.9 6.1 5.2 14.8c-.8.8-.8 2 0 2.8l1.4 1.4c.8.8 2 .8 2.8 0l8.7-8.7" />
      <path d="M4 20.5h7" opacity=".65" />
    </Base>
  );
}

/** New card with a plus: create a card in the forge. */
export function CreateCardIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M12 8v8M8 12h8" />
    </Base>
  );
}

/** Relic type symbol (Humberto, 27/12 noite): gauntlet, hammer
 * and orb as objects — relics are not cards, icon until art. */
export function RelicTypeIcon({
  type,
  size,
  className,
}: { type: "gauntlet" | "hammer" | "orb" } & IconProps) {
  if (type === "hammer") {
    return (
      <Base size={size} className={className}>
        <path d="M13.2 3.2h6.4v5.2h-6.4z" />
        <path d="M13.2 4.6 9.4 6.4l1.2 2.4 2.6-1.2" />
        <path d="M15.6 8.4 7.2 17.6c-.7.8-.7 2 .1 2.7.8.7 2 .6 2.7-.2l6.8-7.4" />
        <path d="M4.5 21h6" opacity=".65" />
      </Base>
    );
  }
  if (type === "orb") {
    return (
      <Base size={size} className={className}>
        <circle cx="12" cy="11" r="7.5" />
        <path d="M12 6.2l1.3 3.4 3.5.4-2.7 2.2.9 3.4-3-2-3 2 .9-3.4-2.7-2.2 3.5-.4L12 6.2Z" />
        <path d="M8.5 21h7M10 18.8h4" opacity=".8" />
      </Base>
    );
  }
  return (
    <Base size={size} className={className}>
      <path d="M8.5 11.5V6.8a1.7 1.7 0 0 1 3.4 0V5.6a1.7 1.7 0 0 1 3.4 0v1a1.7 1.7 0 0 1 3.4 0v5.2c0 3.4-2.2 5.7-5.4 5.7-2 0-3.4-.8-4.8-2.6L6.4 12c-.6-.8-.4-1.9.4-2.4.7-.4 1.6-.1 1.7.7v1.2Z" />
      <path d="M8.8 17.5h9.4v3.3H8.8z" />
    </Base>
  );
}

/** Two gems fusing into one: fuse relics in the forge. */
export function FuseIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M7 3.5 10 7 7 12 4 7 7 3.5Z" />
      <path d="M17 3.5 20 7l-3 5-3-5 3-3.5Z" />
      <path d="M12 12.5 15.5 16 12 21.5 8.5 16 12 12.5Z" />
    </Base>
  );
}

/* Rarity bands (27/12): common gray, rare dark blue, legendary
   dark purple, legacy/elite old gold on top, biological dark
   green. Gem fill is the readable edge tone of the dark band. */
const RARITY_COLORS: Record<string, string> = {
  common: "var(--rarity-common-edge)",
  rare: "var(--rarity-rare-edge)",
  legendary: "var(--rarity-legendary-edge)",
  legacy: "var(--rarity-legacy-edge)",
  elite: "var(--rarity-elite-edge)",
  corrupted: "var(--rarity-biological-edge)",
  biological: "var(--rarity-biological-edge)",
};

/** Rarity gem in the rarity color (same bands as the card frame). */
export function RarityIcon({
  rarity,
  size = 14,
  className,
}: { rarity: string } & IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={RARITY_COLORS[rarity] ?? "var(--color-text-dim)"}
      stroke="color-mix(in srgb, var(--color-black) 55%, transparent)"
      strokeWidth="1.2"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 2.8 19 9l-7 12.2L5 9l7-6.2Z" />
      <path d="M5 9h14M12 2.8 8.8 9 12 21.2 15.2 9 12 2.8" fill="none" stroke="color-mix(in srgb, var(--color-black) 35%, transparent)" />
    </svg>
  );
}

/** Eficácia elemental na placa da skill (Humberto 30/12):
 *  seta pra cima = super eficaz, pra baixo = pouco eficaz. */
export function ArrowUpIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M12 20V5" strokeWidth="2.6" />
      <path d="m5.5 11.5 6.5-7 6.5 7" strokeWidth="2.6" />
    </Base>
  );
}

/** Olho minimalista: mostrar/esconder os slots do oponente sob
 *  demanda (Humberto 30/12); riscado quando escondidos. */
export function EyeIcon({
  size,
  className,
  off = false,
}: IconProps & { off?: boolean }) {
  return (
    <Base size={size} className={className}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3.2" />
      {off && <path d="m4 20 16-16" strokeWidth="2.2" />}
    </Base>
  );
}

export function ArrowDownIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M12 4v15" strokeWidth="2.6" />
      <path d="m5.5 12.5 6.5 7 6.5-7" strokeWidth="2.6" />
    </Base>
  );
}
