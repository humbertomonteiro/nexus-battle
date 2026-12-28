import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePlayer } from "../../contexts/PlayerContext";
import { motion, AnimatePresence } from "framer-motion";
import styles from "./Dashboard.module.css";
import NexianPanel from "./components/NexianPanel";
import { DuoAccess, AlchemistScreen, NexianScreen, type AlchemistSection, type NexianSection } from "./components/DuoScreens";
import type { InventoryUseTarget } from "./components/InventoryPanel";
import InventoryPanel from "./components/InventoryPanel";
import GameHeader, { type BreadcrumbItem } from "../../ui/GameHeader";
import GameNav from "../../ui/GameNav";
import { GAME_AREAS, type GameArea } from "../../ui/gameAreas";
import HumanGenderChoice from "../../ui/HumanGenderChoice";
import type { HumanGender } from "../../core/entities/Human";

type ActivePanel = "home" | "inventory";
/** Twin screens of the duo (Humberto, 25/12). */
type DuoScreen = "home" | "alchemist" | "nexian";

// Navegação fixa (Humberto, 28/12): rail à esquerda sempre
// igual -- Início, Batalha, Alquimista, Nexian, Inventário.
// O centro troca o conteúdo, a direita é o contexto, o
// breadcrumb mora no header, atalhos 1-5 e a última aba
// fica lembrada ao reabrir (batalha não: reabrir é no jogo).
const LAST_TAB_KEY = "nexus-last-tab";

interface LastTab {
  panel: ActivePanel;
  duo: DuoScreen;
  alchemist: AlchemistSection;
  nexian: NexianSection;
}

function readLastTab(): LastTab {
  const fallback: LastTab = {
    panel: "home",
    duo: "home",
    alchemist: "relics",
    nexian: "skills",
  };
  try {
    const raw = window.localStorage.getItem(LAST_TAB_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<LastTab>;
    return {
      panel: parsed.panel === "inventory" ? "inventory" : "home",
      duo:
        parsed.duo === "alchemist" || parsed.duo === "nexian"
          ? parsed.duo
          : "home",
      alchemist:
        parsed.alchemist === "forge" || parsed.alchemist === "decks"
          ? parsed.alchemist
          : "relics",
      nexian:
        parsed.nexian === "stats" || parsed.nexian === "progress"
          ? parsed.nexian
          : "skills",
    };
  } catch {
    return fallback;
  }
}

const ALCHEMIST_LABELS: Record<AlchemistSection, string> = {
  relics: "Relíquias",
  forge: "Forja",
  decks: "Decks",
};

const NEXIAN_LABELS: Record<NexianSection, string> = {
  skills: "Habilidades",
  stats: "Treinamento",
  progress: "Progresso",
};

/**
 * Honest home screen (Humberto, 23/12): only what exists today --
 * training battle, collection/deck, inventory and the player's real
 * progress. No dead game modes, no invented story percentage.
 */
export default function Dashboard() {
  const { player, createPlayer } = usePlayer();
  const navigate = useNavigate();
  const [lastTab] = useState<LastTab>(readLastTab);
  const [activePanel, setActivePanel] = useState<ActivePanel>(lastTab.panel);
  const [duoScreen, setDuoScreen] = useState<DuoScreen>(lastTab.duo);
  const [alchemistSection, setAlchemistSection] = useState<AlchemistSection>(lastTab.alchemist);
  const [nexianSection, setNexianSection] = useState<NexianSection>(lastTab.nexian);

  // Última aba lembrada: área e seção de onde o jogador saiu.
  useEffect(() => {
    try {
      window.localStorage.setItem(
        LAST_TAB_KEY,
        JSON.stringify({
          panel: activePanel,
          duo: duoScreen,
          alchemist: alchemistSection,
          nexian: nexianSection,
        } satisfies LastTab)
      );
    } catch {
      // Sem storage, o jogo abre no início -- nada quebra.
    }
  }, [activePanel, duoScreen, alchemistSection, nexianSection]);

  const openDuo = (screen: "alchemist" | "nexian") => {
    setDuoScreen(screen);
  };

  const area: GameArea =
    duoScreen === "alchemist"
      ? "alchemist"
      : duoScreen === "nexian"
        ? "nexian"
        : activePanel === "inventory"
          ? "inventory"
          : "home";

  const goArea = (next: GameArea) => {
    if (next === "battle") {
      navigate("/training-battle");
      return;
    }
    if (next === "alchemist" || next === "nexian") {
      setDuoScreen(next);
      return;
    }
    setDuoScreen("home");
    setActivePanel(next);
  };

  // Atalhos 1-5 (desktop): mesma ordem do rail, sem roubar
  // tecla de quem está digitando numa busca/campo.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const item = GAME_AREAS.find((entry) => entry.shortcut === event.key);
      if (item) goArea(item.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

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

  const breadcrumb: BreadcrumbItem[] =
    duoScreen === "alchemist"
      ? [
          { label: "Início", onClick: () => goArea("home") },
          { label: "Alquimista" },
          { label: ALCHEMIST_LABELS[alchemistSection] },
        ]
      : duoScreen === "nexian"
        ? [
            { label: "Início", onClick: () => goArea("home") },
            { label: player.activeNexian.name },
            { label: NEXIAN_LABELS[nexianSection] },
          ]
        : activePanel === "inventory"
          ? [
              { label: "Início", onClick: () => goArea("home") },
              { label: "Inventário" },
            ]
          : [{ label: "Início" }];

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
        <GameHeader player={player} breadcrumb={breadcrumb} />
      </motion.div>

      {/* Three parts (Humberto, 24/12): left menu as it is,
          center, right menu separated like the left, same width.
          Twin screens (25/12): home keeps the duo together with
          the two entrances on the right; each character screen
          puts the character on the left, actions in the center
          and the construction menu on the right. */}
      <div className={styles.shell}>
        <GameNav active={area} onSelect={goArea} />
      <div className={`${styles.layout} ${duoScreen !== "home" ? styles.layoutDuo : styles.layoutHome} ${activePanel === "inventory" && duoScreen === "home" ? styles.layoutInventory : ""}`}>
        {duoScreen === "alchemist" ? (
          <AlchemistScreen
            player={player}
            createPlayer={createPlayer}
            onBack={() => setDuoScreen("home")}
            onSwitch={() => setDuoScreen("nexian")}
            initialSection={alchemistSection}
            section={alchemistSection}
            onSectionChange={setAlchemistSection}
          />
        ) : duoScreen === "nexian" ? (
          <NexianScreen
            player={player}
            createPlayer={createPlayer}
            onBack={() => setDuoScreen("home")}
            onSwitch={() => setDuoScreen("alchemist")}
            initialSection={nexianSection}
            section={nexianSection}
            onSectionChange={setNexianSection}
          />
        ) : (
        <>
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
