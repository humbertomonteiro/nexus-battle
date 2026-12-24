/**
 * Monochrome dark-medieval icon set (Humberto's request after playing
 * PR #8: colored emoji icons were breaking the dark layout).
 * Every glyph is a single-color stroke drawing in currentColor —
 * aged gold / stone gray by default; color only where it communicates
 * state (element orb glow, HP/mana bars).
 */
import type { CardFamily, EquipmentSlot } from "../core/types/CardsTypes";
import type { NexianElement } from "../core/types/Types";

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

/** Equipment body-slot glyphs, all monochrome. */
export function SlotIcon({
  slot,
  size,
  className,
}: { slot: EquipmentSlot } & IconProps) {
  switch (slot) {
    case "head": // helmet
      return (
        <Base size={size} className={className}>
          <path d="M5 20v-6a7 7 0 0 1 14 0v6" />
          <path d="M5 20h14" />
          <path d="M12 7v13" />
          <path d="M8.5 13h7" />
        </Base>
      );
    case "chest": // breastplate
      return (
        <Base size={size} className={className}>
          <path d="M7 4 4 7l2 3v10h12V10l2-3-3-3a5 5 0 0 1-10 0Z" />
          <path d="M12 9v11" />
        </Base>
      );
    case "arms": // gauntlet
      return (
        <Base size={size} className={className}>
          <path d="M8 21v-8a2 2 0 0 1 4 0V6a2 2 0 0 1 4 0v3" />
          <path d="M16 9a2 2 0 0 1 4 0v4a7 7 0 0 1-7 7h-1a5 5 0 0 1-4-3" />
          <path d="M8 17h8" />
        </Base>
      );
    case "legs": // greave / boot
      return (
        <Base size={size} className={className}>
          <path d="M9 3v10l-3 4a2 2 0 0 0 1.6 3.2H19v-3h-6V3" />
          <path d="M9 8h4" />
        </Base>
      );
    case "rightHand": // sword
      return (
        <Base size={size} className={className}>
          <path d="M5 19 17 7" />
          <path d="M14 4l6-1-1 6-3 3-5-5 3-3Z" />
          <path d="m13 11 2 2" />
          <path d="M4 16l4 4" />
        </Base>
      );
    case "leftHand": // shield
      return (
        <Base size={size} className={className}>
          <path d="M12 3 5 5.5v6c0 4.4 3 7.4 7 9.5 4-2.1 7-5.1 7-9.5v-6L12 3Z" />
          <path d="M12 7v9" />
        </Base>
      );
  }
}

/** Card-family symbols (Humberto's card reference): one glyph per family. */
export function FamilyIcon({
  family,
  size,
  className,
}: { family: CardFamily } & IconProps) {
  switch (family) {
    case "oneHandWeapon": // single sword
      return (
        <Base size={size} className={className}>
          <path d="M5 19 17 7" />
          <path d="M14 4l6-1-1 6-3 3-5-5 3-3Z" />
          <path d="m13 11 2 2M4 16l4 4" />
        </Base>
      );
    case "twoHandWeapon": // greatsword, wider guard
      return (
        <Base size={size} className={className}>
          <path d="M12 2.5v13" />
          <path d="m9 5 3-2.5L15 5l-1 9h-4L9 5Z" />
          <path d="M5 15.5h14M12 15.5V20M9.5 21.5h5" />
        </Base>
      );
    case "shield":
      return (
        <Base size={size} className={className}>
          <path d="M12 3 5 5.5v6c0 4.4 3 7.4 7 9.5 4-2.1 7-5.1 7-9.5v-6L12 3Z" />
          <path d="M12 7v9M8.5 10h7" />
        </Base>
      );
    case "armor": // breastplate
      return (
        <Base size={size} className={className}>
          <path d="M7 4 4 7l2 3v10h12V10l2-3-3-3a5 5 0 0 1-10 0Z" />
          <path d="M12 9v11M7 14h10" />
        </Base>
      );
    case "movement": // winged boot
      return (
        <Base size={size} className={className}>
          <path d="M9 3v10l-3 4a2 2 0 0 0 1.6 3.2H19v-3h-6V3" />
          <path d="M13 6c2.5-2 5.5-2.5 8-2-1 2.8-3.2 4.5-6 5" />
          <path d="M13 10c2-.8 4-.8 6 0" />
        </Base>
      );
    case "corrupted":
      return <SkullIcon size={size} className={className} />;
  }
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

export function SwordsIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="m4 4 11 11M15 4 4 15" />
      <path d="M13 3l7 1-1 7-2.5-2.5L13 5V3ZM11 3 4 4l1 7 2.5-2.5L11 5V3Z" />
      <path d="m3 17 4 4M21 17l-4 4" />
    </Base>
  );
}

export function HourglassIcon({ size, className }: IconProps) {
  return (
    <Base size={size} className={className}>
      <path d="M6 3h12M6 21h12" />
      <path d="M7.5 3c0 5 4.5 6 4.5 9s-4.5 4-4.5 9M16.5 3c0 5-4.5 6-4.5 9s4.5 4 4.5 9" />
    </Base>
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
