import { useState } from "react";
import { usePlayer } from "../../contexts/PlayerContext";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import styles from "./Dashboard.module.css";
import NexianPanel from "./components/NexianPanel";
import CardsPanel from "./components/CardsPanel";
import InventoryPanel from "./components/InventoryPanel";
import { MAX_DECK_CARDS } from "../../core/entities/Player";
import { SwordsIcon, ScrollIcon, BagIcon, CoinIcon, JewelIcon, EnergyIcon } from "../../ui/icons";
import { ECONOMY, totalMaterials } from "../../core/services/Economy";

type ActivePanel = "nexian" | "inventory" | "cards";

const NAV: { id: ActivePanel; icon: React.ReactNode; label: string }[] = [
  { id: "nexian",    icon: <SwordsIcon size={18} />, label: "MEU NEXIAN" },
  { id: "cards",     icon: <ScrollIcon size={18} />, label: "CARTAS E DECK" },
  { id: "inventory", icon: <BagIcon size={18} />,    label: "INVENTÁRIO" },
];

/**
 * Honest home screen (Humberto, 23/12): only what exists today --
 * training battle, collection/deck, inventory and the player's real
 * progress. No dead game modes, no invented story percentage.
 */
export default function Dashboard() {
  const { player, createPlayer } = usePlayer();
  const [activePanel, setActivePanel] = useState<ActivePanel>("nexian");

  if (!player) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>CARREGANDO PERFIL NEXUS...</div>
      </div>
    );
  }

  const partner = player.activeNexian;
  const economy = player.economy;
  const material = totalMaterials(economy);

  return (
    <div className={styles.container}>
      <div className={styles.backgroundEffects}>
        <div className={styles.particleField} />
      </div>

      <motion.header
        className={styles.header}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6 }}
      >
        <h1 className={styles.title}>NEXUS ARENA</h1>
        <div className={styles.playerInfo}>
          <span className={styles.playerName}>GUERREIRO: {player.name}</span>
          <span className={styles.playerLevel}>NÍVEL: {partner.level}</span>
        </div>
      </motion.header>

      {/* Cards/deck takes the whole width: the right menu steps
          aside so the grid shows more cards (Humberto, 23/12). */}
      <div className={`${styles.layout} ${activePanel === "cards" ? styles.layoutCards : ""}`}>
        {/* Coluna Esquerda */}
        <motion.div
          className={styles.leftPanel}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.5 }}
        >
          <nav className={styles.navigation} aria-label="Áreas do jogo">
            {NAV.map(({ id, icon, label }) => (
              <button
                key={id}
                className={`${styles.navButton} ${activePanel === id ? styles.navButtonActive : ""}`}
                onClick={() => setActivePanel(id)}
                aria-pressed={activePanel === id}
              >
                <span className={styles.navIcon}>{icon}</span>
                {label}
              </button>
            ))}
          </nav>
        </motion.div>

        {/* Centro */}
        <motion.div
          className={styles.centerPanel}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.35, duration: 0.5 }}
        >
          <AnimatePresence mode="wait">
            {activePanel === "cards" ? (
              <motion.div key="cards" className={styles.panelFill}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <CardsPanel player={player} createPlayer={createPlayer} />
              </motion.div>
            ) : activePanel === "inventory" ? (
              <motion.div key="inventory" className={styles.panelFill}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <InventoryPanel player={player} createPlayer={createPlayer} />
              </motion.div>
            ) : (
              <motion.div key="nexian" className={styles.panelFill}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <NexianPanel player={player} createPlayer={createPlayer} />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Coluna Direita: só o que existe — some em Cartas e Deck */}
        {activePanel !== "cards" && (
        <motion.div
          className={styles.rightPanel}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.5 }}
        >
          <div className={styles.actionsSection}>
            <h3 className={styles.actionsTitle}>BATALHA</h3>

            <Link to="/training-battle" className={`${styles.actionButton} ${styles.trainingLink}`}>
              <span className={styles.actionIcon}><SwordsIcon size={30} /></span>
              <span className={styles.actionContent}>
                <span className={styles.actionTitle}>TREINO</span>
                <span className={styles.actionDescription}>
                  Iniciar combate de treino com {partner.name}
                </span>
              </span>
            </Link>
          </div>

          <div className={styles.missionStatus}>
            <h3 className={styles.missionTitle}>SEU PROGRESSO</h3>
            <dl className={styles.progressList}>
              <div className={styles.progressRow}>
                <dt>Parceiro</dt>
                <dd>{partner.name} · Nv. {partner.level} · Est. {partner.stage}</dd>
              </div>
              <div className={styles.progressRow}>
                <dt>Vitórias</dt>
                <dd>{player.battleWins}</dd>
              </div>
              <div className={styles.progressRow}>
                <dt>Cartas na coleção</dt>
                <dd>{player.cardsAcquired.length}</dd>
              </div>
              <div className={styles.progressRow}>
                <dt>Deck de batalha</dt>
                <dd>{player.deckBattle.length}/{MAX_DECK_CARDS} cartas</dd>
              </div>
              <div className={styles.progressRow}>
                <dt><CoinIcon size={13} /> Moedas</dt>
                <dd>{economy.coins}</dd>
              </div>
              <div className={styles.progressRow}>
                <dt><JewelIcon size={13} /> Joias</dt>
                <dd>{economy.jewels}</dd>
              </div>
              <div className={styles.progressRow}>
                <dt><EnergyIcon size={13} /> Energia</dt>
                <dd>{economy.energy}/{ECONOMY.energyMax}</dd>
              </div>
              <div className={styles.progressRow}>
                <dt>Material</dt>
                <dd>{material}</dd>
              </div>
            </dl>
          </div>
        </motion.div>
        )}
      </div>
    </div>
  );
}
