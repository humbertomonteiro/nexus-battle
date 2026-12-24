import { useEffect, useState, type CSSProperties } from "react";
import { useLocation } from "react-router-dom";
import {
  isMusicMuted,
  setMusicMuted,
  setMusicTheme,
  startMusic,
  unlockAudio,
} from "./battleSounds";
import { MusicIcon, MusicMutedIcon } from "./icons";

/**
 * Music (Fase 0): calm medieval theme in menus, tense theme in
 * battle (BattleArena asks for it on mount and returns to calm on
 * leave). Starts only after the first interaction (browser policy).
 * The floating button shows outside battle; the arena carries its
 * own beside the effects button. Mute is remembered and separate
 * from the effects mute.
 */
const buttonStyle: CSSProperties = {
  position: "fixed",
  right: "max(0.75rem, env(safe-area-inset-right))",
  bottom: "max(0.75rem, env(safe-area-inset-bottom))",
  width: 44,
  height: 44,
  display: "grid",
  placeItems: "center",
  cursor: "pointer",
  color: "#d8c9a3",
  background: "linear-gradient(165deg, rgba(24,20,22,.9), rgba(8,6,9,.94))",
  border: "1px solid rgba(217,185,104,.4)",
  clipPath:
    "polygon(9px 0, calc(100% - 9px) 0, 100% 50%, calc(100% - 9px) 100%, 9px 100%, 0 50%)",
  zIndex: 60,
};

export default function MusicController() {
  const { pathname } = useLocation();
  const [muted, setMuted] = useState(() => isMusicMuted());
  const inBattleRoute = pathname === "/training-battle";

  // First interaction anywhere unlocks audio and starts the theme.
  useEffect(() => {
    const unlock = () => {
      unlockAudio();
      startMusic();
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // Menus/collection: calm. Battle arena overrides while mounted.
  useEffect(() => {
    if (!inBattleRoute) setMusicTheme("calm");
  }, [inBattleRoute]);

  if (inBattleRoute) return null;
  return (
    <button
      style={buttonStyle}
      onClick={() => {
        const next = !muted;
        unlockAudio();
        setMusicMuted(next);
        setMuted(next);
      }}
      aria-label={muted ? "Ligar a música" : "Desligar a música"}
      aria-pressed={muted}
      title={muted ? "Música desligada" : "Música ligada"}
    >
      {muted ? <MusicMutedIcon size={18} /> : <MusicIcon size={18} />}
    </button>
  );
}
