import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePlayer } from "../../contexts/PlayerContext";
import { motion, AnimatePresence } from "framer-motion";
import styles from "./Dashboard.module.css";
import NexianPanel from "./components/NexianPanel";
import { DuoAccess, AlchemistScreen, NexianScreen, type AlchemistSection, type NexianSection } from "./components/DuoScreens";
import type { InventoryUseTarget } from "./components/InventoryPanel";
import InventoryPanel from "./components/InventoryPanel";
import { SwordsIcon, BagIcon } from "../../ui/icons";
import GameHeader from "../../ui/GameHeader";
import HumanGenderChoice from "../../ui/HumanGenderChoice";
import type { HumanGender } from "../../core/entities/Human";

type ActivePanel = "home" | "inventory";
/** Twin screens of the duo (Humberto, 25/12). */
type DuoScreen = "home" | "alchemist" | "nexian";

// Left menu of the main page: only Início and Inventário for
// now (Humberto, 25/12). Cards live inside the inventory,
// decks/forge in the alchemist, training on the right.
const NAV: { id: ActivePanel; icon: React.ReactNode; label: string }[] = [
  { id: "home",      icon: <SwordsIcon size={18} />, label: "INÍCIO" },
  { id: "inventory", icon: <BagIcon size={18} />,    label: "INVENTÁRIO" },
];

/**
 * Honest home screen (Humberto, 23/12): only what exists today --
 * training battle, collection/deck, inventory and the player's real
 * progress. No dead game modes, no invented story percentage.
 */
export default function Dashboard() {
  const { player, createPlayer } = usePlayer();
  const navigate = useNavigate();
  const [activePanel, setActivePanel] = useState<ActivePanel>("home");
  const [duoScreen, setDuoScreen] = useState<DuoScreen>("home");
  const [alchemistSection, setAlchemistSection] = useState<AlchemistSection>("relics");
  const [nexianSection, setNexianSection] = useState<NexianSection>("skills");

  const openDuo = (screen: "alchemist" | "nexian") => {
    setAlchemistSection("relics");
    setNexianSection("skills");
    setDuoScreen(screen);
  };

  // Botão de uso do inventário: leva direto ao lugar de usar
  // (forja, habilidades ou relíquias) -- Humberto, 25/12.
  const openFromInventory = (target: InventoryUseTarget) => {
    if (target === "nexian-skills") {
      setNexianSection("skills");
      setDuoScreen("nexian");
    } else {
      setAlchemistSection(target === "relics" ? "relics" : "forge");
      setDuoScreen("alchemist");
    }
  };
  // Host of the inventory category menu, same right column.
  const [inventoryHost, setInventoryHost] = useState<HTMLDivElement | null>(null);

  if (!player) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>CARREGANDO PERFIL NEXUS...</div>
      </div>
    );
  }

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
      <div className={`${styles.layout} ${activePanel === "inventory" && duoScreen === "home" ? styles.layoutInventory : ""}`}>
        {duoScreen === "alchemist" ? (
          <AlchemistScreen
            player={player}
            createPlayer={createPlayer}
            onBack={() => setDuoScreen("home")}
            onSwitch={() => setDuoScreen("nexian")}
            initialSection={alchemistSection}
          />
        ) : duoScreen === "nexian" ? (
          <NexianScreen
            player={player}
            createPlayer={createPlayer}
            onBack={() => setDuoScreen("home")}
            onSwitch={() => setDuoScreen("alchemist")}
            initialSection={nexianSection}
          />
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
        </motion.div>

        {/* Centro */}
        <motion.div
          className={styles.centerPanel}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.35, duration: 0.5 }}
        >
          <AnimatePresence mode="wait">
            {activePanel === "inventory" ? (
              <motion.div key="inventory" className={styles.panelFill}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <InventoryPanel player={player} createPlayer={createPlayer} inventoryHost={inventoryHost} onUse={openFromInventory} />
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

        {/* Direita: menu separado igual ao esquerdo -- entradas
            da dupla e Treino no Início, categorias e filtros
            no Inventário. */}
        {activePanel === "home" && (
          <motion.div
            className={styles.rightColumn}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.45, duration: 0.5 }}
          >
            <DuoAccess player={player} onOpen={openDuo} onTraining={() => navigate("/training-battle")} />
          </motion.div>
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
