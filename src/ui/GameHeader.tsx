import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Player } from "../core/entities/Player";
import { ECONOMY } from "../core/services/Economy";
import { CoinIcon, EnergyIcon, JewelIcon, ManualIcon } from "./icons";
import { playerHumanArt } from "./nexianArt";
import styles from "./GameHeader.module.css";

interface GameHeaderProps {
  player: Player;
  /** Optional screen action, e.g. the training back button. */
  leftAction?: ReactNode;
  /** Ícone do manual de batalha (31/12): abre o inventário. */
  onManual?: () => void;
  manualHighlight?: boolean;
}

/**
 * Slim game header (Humberto, 24/12): on every screen except battle,
 * only the user and the three balances. The full progress and the
 * sound/music settings live on the user page, opened by clicking
 * the user.
 */
export default function GameHeader({ player, leftAction, onManual, manualHighlight = false }: GameHeaderProps) {
  const [artMissing, setArtMissing] = useState(false);
  const partner = player.activeNexian;
  const economy = player.economy;

  return (
    <header className={styles.header} aria-label="Usuário e saldos">
      <div className={styles.identity}>
        {leftAction}
        <Link
          to="/usuario"
          className={styles.userLink}
          aria-label={`Abrir página do usuário ${player.displayName}`}
          title="Sua página: progresso e configurações"
        >
          {!artMissing && (
            <img
              src={playerHumanArt(player.humanGender ?? "male")}
              alt=""
              aria-hidden="true"
              draggable={false}
              className={styles.warriorArt}
              onError={() => setArtMissing(true)}
            />
          )}
          <span className={styles.identityText}>
            <span className={styles.userLabel}>Guerreiro</span>
            <strong className={styles.userName}>{player.displayName}</strong>
          </span>
          <span className={styles.level}>NÍVEL {partner.level}</span>
        </Link>
      </div>


      {onManual && (
        <button
          type="button"
          className={`${styles.manualButton} ${manualHighlight ? styles.manualHighlight : ""}`}
          onClick={onManual}
          aria-label="Abrir manual de batalha no inventário"
          title="Manual de batalha"
          data-manual-icon=""
        >
          <ManualIcon size={22} />
        </button>
      )}
      <div className={styles.balances} aria-label={player.devAllCards ? "Saldos DEV" : "Saldos"}>
        {player.devAllCards && (
          <span className={styles.balance} title="Saldos de desenvolvimento: não mexem no save real">
            <span className={styles.balanceText}>
              <small>DEV</small>
              <strong>teste</strong>
            </span>
          </span>
        )}
        <span className={styles.balance} title="Joias">
          <JewelIcon size={17} />
          <span className={styles.balanceText}>
            <small>Joias</small>
            <strong>{economy.jewels}</strong>
          </span>
        </span>
        <span className={styles.balance} title="Moedas">
          <CoinIcon size={17} />
          <span className={styles.balanceText}>
            <small>Moedas</small>
            <strong>{economy.coins}</strong>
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
    </header>
  );
}
