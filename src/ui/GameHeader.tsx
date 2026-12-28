import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Player } from "../core/entities/Player";
import { ECONOMY } from "../core/services/Economy";
import { CoinIcon, EnergyIcon, JewelIcon } from "./icons";
import styles from "./GameHeader.module.css";

export interface BreadcrumbItem {
  label: string;
  /** Volta para esta área; o último item é onde o jogador está. */
  onClick?: () => void;
  to?: string;
}

interface GameHeaderProps {
  player: Player;
  /** Optional screen action, e.g. the training back button. */
  leftAction?: ReactNode;
  /** Onde o jogador está (Humberto, 28/12): Alquimista > Forja. */
  breadcrumb?: BreadcrumbItem[];
}

/**
 * Slim game header (Humberto, 24/12): on every screen except battle,
 * only the user and the three balances. The full progress and the
 * sound/music settings live on the user page, opened by clicking
 * the user.
 */
export default function GameHeader({ player, leftAction, breadcrumb }: GameHeaderProps) {
  const partner = player.activeNexian;
  const economy = player.economy;

  return (
    <header className={styles.header} aria-label="Usuário e saldos">
      <div className={styles.identity}>
        {leftAction}
        <Link
          to="/usuario"
          className={styles.userLink}
          aria-label={`Abrir página do usuário ${player.name}`}
          title="Sua página: progresso e configurações"
        >
          <span className={styles.identityText}>
            <span className={styles.userLabel}>Guerreiro</span>
            <strong className={styles.userName}>{player.name}</strong>
          </span>
          <span className={styles.level}>NÍVEL {partner.level}</span>
        </Link>
      </div>

      {breadcrumb && breadcrumb.length > 0 && (
        <nav className={styles.breadcrumb} aria-label="Onde você está">
          {breadcrumb.map((item, index) => {
            const last = index === breadcrumb.length - 1;
            return (
              <span key={`${item.label}-${index}`} className={styles.crumbWrap}>
                {index > 0 && (
                  <span className={styles.crumbSep} aria-hidden="true">›</span>
                )}
                {last || (!item.onClick && !item.to) ? (
                  <span
                    className={`${styles.crumb} ${last ? styles.crumbActive : ""}`}
                    aria-current={last ? "page" : undefined}
                  >
                    {item.label}
                  </span>
                ) : item.to ? (
                  <Link to={item.to} className={styles.crumb}>{item.label}</Link>
                ) : (
                  <button type="button" className={styles.crumb} onClick={item.onClick}>
                    {item.label}
                  </button>
                )}
              </span>
            );
          })}
        </nav>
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
