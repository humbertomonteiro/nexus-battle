import { useState } from "react";
import { usePlayer } from "../../contexts/PlayerContext";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import styles from "./Dashboard.module.css";
import NexianPanel from "./components/NexianPanel";
import { DuoAccess, AlchemistScreen, NexianScreen } from "./components/DuoScreens";
import CardsPanel from "./components/CardsPanel";
import InventoryPanel from "./components/InventoryPanel";
import { SwordsIcon, ScrollIcon, BagIcon } from "../../ui/icons";
import GameHeader from "../../ui/GameHeader";
import HumanGenderChoice from "../../ui/HumanGenderChoice";
import type { HumanGender } from "../../core/entities/Human";

type ActivePanel = "nexian" | "inventory" | "cards";
/** Twin screens of the duo (Humberto, 25/12). */
type DuoScreen = "home" | "alchemist" | "nexian";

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
  const [duoScreen, setDuoScreen] = useState<DuoScreen>("home");
  // Host of the "Seu deck" right menu: CardsPanel owns the deck
  // state and portals the menu into this column (Humberto, 24/12).
  const [deckHost, setDeckHost] = useState<HTMLDivElement | null>(null);
  // Host of the inventory category menu, same right column.
  const [inventoryHost, setInventoryHost] = useState<HTMLDivElement | null>(null);

  if (!player) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>CARREGANDO PERFIL NEXUS...</div>
      </div>
    );
  }

  const partner = player.activeNexian;

  // Old save without an alchemist appearance: choose once, persist.
  const chooseGender = (gender: HumanGender) => {
    player.setHumanGender(gender);
    createPlayer(player.toProps());
  };

  return (
    <div className={styles.container}>
      <div className={styles.backgroundEffects}>
        <div className={styles.particleField} />
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6 }}
      >
        <GameHeader player={player} />
      </motion.div>

      {/* Three parts (Humberto, 24/12): left menu as it is,
          center, right menu separated like the left, same width.
          Twin screens (25/12): home keeps the duo together with
          the two entrances on the right; each character screen
          puts the character on the left, actions in the center
          and the construction menu on the right. */}
      <div className={`${styles.layout} ${activePanel === "cards" && duoScreen === "home" ? styles.layoutDeck : ""} ${activePanel === "inventory" && duoScreen === "home" ? styles.layoutInventory : ""}`}>
        {duoScreen === "alchemist" ? (
          <AlchemistScreen
            player={player}
            createPlayer={createPlayer}
            onBack={() => setDuoScreen("home")}
          />
        ) : duoScreen === "nexian" ? (
          <NexianScreen player={player} onBack={() => setDuoScreen("home")} />
        ) : (
        <>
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
          {/* Botao vermelho de Treino por ultimo no menu
              (Humberto, 24/12), mantendo o destaque de placa. */}
          <Link to="/training-battle" className={`${styles.actionButton} ${styles.trainingLink}`}>
            <span className={styles.actionIcon}><SwordsIcon size={30} /></span>
            <span className={styles.actionContent}>
              <span className={styles.actionTitle}>TREINO</span>
              <span className={styles.actionDescription}>
                Iniciar combate de treino com {partner.name}
              </span>
            </span>
          </Link>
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
                <CardsPanel player={player} createPlayer={createPlayer} deckHost={deckHost} />
              </motion.div>
            ) : activePanel === "inventory" ? (
              <motion.div key="inventory" className={styles.panelFill}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <InventoryPanel player={player} inventoryHost={inventoryHost} />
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

        {/* Direita: menu separado igual ao esquerdo -- entradas
            da dupla no Meu Nexian, "Seu deck" nas Cartas (portal),
            categorias no Inventário. */}
        {activePanel === "nexian" && (
          <motion.div
            className={styles.rightColumn}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.45, duration: 0.5 }}
          >
            <DuoAccess player={player} onOpen={setDuoScreen} />
          </motion.div>
        )}
        {activePanel === "cards" && (
          // Plain div: a motion ref re-attaches every render and
          // the callback setState loops (maximum update depth).
          <div ref={setDeckHost} className={styles.rightColumn} />
        )}
        {activePanel === "inventory" && (
          <div ref={setInventoryHost} className={styles.rightColumn} />
        )}
        </>
        )}
      </div>

      {!player.humanGender && (
        <div className={styles.genderOverlay} role="dialog" aria-modal="true" aria-label="Escolher a aparência do alquimista">
          <div className={styles.genderCard}>
            <h2 className={styles.genderTitle}>Seu alquimista</h2>
            <p className={styles.genderNote}>
              Escolha a aparência do humano que luta ao lado do seu Nexian.
            </p>
            <HumanGenderChoice onChoose={chooseGender} />
          </div>
        </div>
      )}
    </div>
  );
}
