import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { setMusicTheme, startMusic, unlockAudio } from "./battleSounds";

/**
 * Music lifecycle only. The visible sound/music settings live on
 * the user page outside battle and in BattleArena during battle
 * (Humberto, 24/12), so there is no floating button anymore.
 */
export default function MusicController() {
  const { pathname } = useLocation();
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

  return null;
}
