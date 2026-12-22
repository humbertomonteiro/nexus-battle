import { useState } from "react";
import { usePlayer } from "../../contexts/PlayerContext";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import styles from "./Dashboard.module.css";
import NexianPanel from "./components/NexianPanel";
import CardsPanel from "./components/CardsPanel";
import InventoryPanel from "./components/InventoryPanel";
import { SwordsIcon, ScrollIcon, BagIcon, CrownIcon, GearIcon, MapIcon, SlotIcon } from "../../ui/icons";

type ActivePanel = "nexian" | "inventory" | "cards";

const NAV: { id: ActivePanel; icon: React.ReactNode; label: string }[] = [
  { id: "nexian",    icon: <SwordsIcon size={18} />, label: "NEXIANS CONQUISTADOS" },
  { id: "cards",     icon: <ScrollIcon size={18} />, label: "CARDS ADQUIRIDOS" },
  { id: "inventory", icon: <BagIcon size={18} />,    label: "INVENTÁRIO" },
];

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
          <span className={styles.playerLevel}>NÍVEL: {player.activeNexian.level}</span>
        </div>
      </motion.header>

      <div className={styles.layout}>
        {/* Coluna Esquerda */}
        <motion.div
          className={styles.leftPanel}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.5 }}
        >
          <nav className={styles.navigation}>
            {NAV.map(({ id, icon, label }) => (
              <button
                key={id}
                className={`${styles.navButton} ${activePanel === id ? styles.navButtonActive : ""}`}
                onClick={() => setActivePanel(id)}
              >
                <span className={styles.navIcon}>{icon}</span>
                {label}
              </button>
            ))}

            <button className={styles.navButton}>
              <span className={styles.navIcon}><CrownIcon size={18} /></span>
              CONQUISTAS
            </button>

            <button className={styles.navButton}>
              <span className={styles.navIcon}><GearIcon size={18} /></span>
              CONFIGURAÇÕES
            </button>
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
                <InventoryPanel player={player} />
              </motion.div>
            ) : (
              <motion.div key="nexian" className={styles.panelFill}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <NexianPanel player={player} />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Coluna Direita */}
        <motion.div
          className={styles.rightPanel}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.5 }}
        >
          <div className={styles.actionsSection}>
            <h3 className={styles.actionsTitle}>MISSÕES DISPONÍVEIS</h3>

            <button className={styles.actionButton}>
              <span className={styles.actionIcon}><MapIcon size={22} /></span>
              <div className={styles.actionContent}>
                <span className={styles.actionTitle}>MODO HISTÓRIA</span>
                <span className={styles.actionDescription}>Continue sua jornada no universo Nexus</span>
              </div>
              <div className={styles.actionBadge}>NOVO</div>
            </button>

            <button className={styles.actionButton}>
              <Link to="/training-battle">
                <span className={styles.actionIcon}><SlotIcon slot="leftHand" size={22} /></span>
                <div className={styles.actionContent}>
                  <span className={styles.actionTitle}>TREINO</span>
                  <span className={styles.actionDescription}>Fortaleça suas habilidades</span>
                </div>
                <div className={styles.actionBadge}>RECOMENDADO</div>
              </Link>
            </button>

            <button className={styles.actionButton}>
              <span className={styles.actionIcon}><SwordsIcon size={22} /></span>
              <div className={styles.actionContent}>
                <span className={styles.actionTitle}>BATALHA PVP</span>
                <span className={styles.actionDescription}>Enfrente outros comandantes</span>
              </div>
              <div className={styles.actionBadge}>COMPETITIVO</div>
            </button>
          </div>

          <div className={styles.missionStatus}>
            <h3 className={styles.missionTitle}>PROGRESSO ATUAL</h3>
            <div className={styles.missionProgress}>
              <div className={styles.progressBar}>
                <motion.div
                  className={styles.progressFill}
                  initial={{ width: 0 }}
                  animate={{ width: "65%" }}
                  transition={{ delay: 0.8, duration: 1 }}
                />
              </div>
              <span className={styles.progressText}>65% DA HISTÓRIA COMPLETA</span>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
