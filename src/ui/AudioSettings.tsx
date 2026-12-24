import { useState } from "react";
import {
  isMusicMuted,
  isSoundMuted,
  playBattleSound,
  setMusicMuted,
  setSoundMuted,
  unlockAudio,
} from "./battleSounds";
import {
  MusicIcon,
  MusicMutedIcon,
  SoundIcon,
  SoundMutedIcon,
} from "./icons";
import styles from "./AudioSettings.module.css";

/**
 * Sound/music settings (Humberto, 24/12): they left the slim header
 * and live on the user page. Battle keeps its own controls in arena.
 */
export default function AudioSettings() {
  const [soundMuted, setSoundMutedState] = useState(() => isSoundMuted());
  const [musicMuted, setMusicMutedState] = useState(() => isMusicMuted());

  return (
    <div className={styles.settings} aria-label="Configurações de som e música">
      <button
        type="button"
        className={styles.settingButton}
        onClick={() => {
          const next = !soundMuted;
          unlockAudio();
          setSoundMuted(next);
          setSoundMutedState(next);
          if (!next) playBattleSound("click");
        }}
        aria-label={soundMuted ? "Ligar o som" : "Desligar o som"}
        aria-pressed={soundMuted}
      >
        <span className={styles.settingIcon}>
          {soundMuted ? <SoundMutedIcon size={22} /> : <SoundIcon size={22} />}
        </span>
        <span className={styles.settingText}>
          <strong>Som</strong>
          <small>{soundMuted ? "Desligado" : "Ligado"}</small>
        </span>
      </button>
      <button
        type="button"
        className={styles.settingButton}
        onClick={() => {
          const next = !musicMuted;
          unlockAudio();
          setMusicMuted(next);
          setMusicMutedState(next);
        }}
        aria-label={musicMuted ? "Ligar a música" : "Desligar a música"}
        aria-pressed={musicMuted}
      >
        <span className={styles.settingIcon}>
          {musicMuted ? <MusicMutedIcon size={22} /> : <MusicIcon size={22} />}
        </span>
        <span className={styles.settingText}>
          <strong>Música</strong>
          <small>{musicMuted ? "Desligada" : "Ligada"}</small>
        </span>
      </button>
    </div>
  );
}
