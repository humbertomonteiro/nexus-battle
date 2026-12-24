import { useState, type ReactNode } from "react";
import { MAX_DECK_CARDS, type Player } from "../core/entities/Player";
import { ECONOMY, totalMaterials } from "../core/services/Economy";
import {
  isMusicMuted,
  isSoundMuted,
  playBattleSound,
  setMusicMuted,
  setSoundMuted,
  unlockAudio,
} from "./battleSounds";
import {
  CoinIcon,
  EnergyIcon,
  JewelIcon,
  MusicIcon,
  MusicMutedIcon,
  SoundIcon,
  SoundMutedIcon,
} from "./icons";
import styles from "./GameHeader.module.css";

interface GameHeaderProps {
  player: Player;
  /** Optional screen action, e.g. the training back button. */
  leftAction?: ReactNode;
  /** Optional short context, e.g. "Treino". */
  contextLabel?: string;
}

/**
 * Game header (Humberto, 24/12): on every screen except battle, the
 * user replaces the game title. Identity and the old right-menu
 * progress live on the left, coins/jewels/energy across the top, and
 * sound/music settings on the right.
 */
export default function GameHeader({
  player,
  leftAction,
  contextLabel,
}: GameHeaderProps) {
  const [soundMuted, setSoundMutedState] = useState(() => isSoundMuted());
  const [musicMuted, setMusicMutedState] = useState(() => isMusicMuted());
  const partner = player.activeNexian;
  const economy = player.economy;

  const progress = [
    {
      label: "Parceiro",
      value: `${partner.name} · Nv. ${partner.level} · Est. ${partner.stage}`,
    },
    { label: "Vitórias", value: String(player.battleWins) },
    { label: "Cartas", value: String(player.cardsAcquired.length) },
    {
      label: "Deck",
      value: `${player.deckBattle.length}/${MAX_DECK_CARDS}`,
    },
    { label: "Material", value: String(totalMaterials(economy)) },
  ];

  return (
    <header className={styles.header} aria-label="Progresso e saldos do jogador">
      <div className={styles.identity}>
        {leftAction}
        <div className={styles.identityText}>
          <span className={styles.userLabel}>Guerreiro</span>
          <strong className={styles.userName}>{player.name}</strong>
          {contextLabel && (
            <span className={styles.contextLabel}>{contextLabel}</span>
          )}
        </div>
        <span className={styles.level}>NÍVEL {partner.level}</span>
      </div>

      <dl className={styles.progress} aria-label="Seu progresso">
        {progress.map((item) => (
          <div key={item.label} className={styles.progressItem}>
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>

      <div className={styles.balances} aria-label="Saldos">
        <span className={styles.balance} title="Moedas">
          <CoinIcon size={17} />
          <span className={styles.balanceText}>
            <small>Moedas</small>
            <strong>{economy.coins}</strong>
          </span>
        </span>
        <span className={styles.balance} title="Joias">
          <JewelIcon size={17} />
          <span className={styles.balanceText}>
            <small>Joias</small>
            <strong>{economy.jewels}</strong>
          </span>
        </span>
        <span className={styles.balance} title="Energia">
          <EnergyIcon size={17} />
          <span className={styles.balanceText}>
            <small>Energia</small>
            <strong>
              {economy.energy}/{ECONOMY.energyMax}
            </strong>
          </span>
        </span>
      </div>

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
          title={soundMuted ? "Som desligado" : "Som ligado"}
        >
          {soundMuted ? <SoundMutedIcon size={18} /> : <SoundIcon size={18} />}
          <span>Som</span>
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
          title={musicMuted ? "Música desligada" : "Música ligada"}
        >
          {musicMuted ? <MusicMutedIcon size={18} /> : <MusicIcon size={18} />}
          <span>Música</span>
        </button>
      </div>
    </header>
  );
}
