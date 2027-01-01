import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePlayer } from "../../contexts/PlayerContext";
import { motion, AnimatePresence } from "framer-motion";
import styles from "./Dashboard.module.css";
import NexianPanel from "./components/NexianPanel";
import { DuoAccess, AlchemistScreen, NexianScreen, type AlchemistSection, type NexianSection } from "./components/DuoScreens";
import type { InventoryUseTarget } from "./components/InventoryPanel";
import InventoryPanel from "./components/InventoryPanel";
import GameHeader from "../../ui/GameHeader";
import GameNav from "../../ui/GameNav";
import { GAME_AREAS, type GameArea } from "../../ui/gameAreas";
import HumanGenderChoice from "../../ui/HumanGenderChoice";
import StoryManualGuide from "../../ui/StoryManualGuide";
import StoryForgeGuide from "../../ui/StoryForgeGuide";
import StorySkillGuide from "../../ui/StorySkillGuide";
import StoryPointsGuide from "../../ui/StoryPointsGuide";
import { relicGrade } from "../../core/services/Relics";
import type { BattleManualSectionId } from "../../ui/BattleManual";
import type { HumanGender } from "../../core/entities/Human";

type ActivePanel = "home" | "inventory";
/** Twin screens of the duo (Humberto, 25/12). */
type DuoScreen = "home" | "alchemist" | "nexian";

// Navegação fixa (Humberto, 28/12): rail à esquerda sempre
// igual -- Início, Alquimista, Nexian, Inventário; Batalha
// mora no menu da direita do início. O centro troca o
// conteúdo, a direita é o contexto sem voltar/trocar, o
// atalhos 1-4 e a última aba
// fica lembrada ao reabrir.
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
        parsed.nexian === "stats" ||
        parsed.nexian === "progress" ||
        parsed.nexian === "evolution"
          ? parsed.nexian
          : "skills",
    };
  } catch {
    return fallback;
  }
}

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

  const area: GameArea =
    duoScreen === "alchemist"
      ? "alchemist"
      : duoScreen === "nexian"
        ? "nexian"
        : activePanel === "inventory"
          ? "inventory"
          : "home";

  const goArea = (next: GameArea) => {
    if (next === "alchemist" || next === "nexian") {
      setDuoScreen(next);
      return;
    }
    setDuoScreen("home");
    setActivePanel(next);
  };

  // Atalhos 1-4 (desktop): mesma ordem do rail, sem roubar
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
  // Guia do manual (31/12): salvar o deck na missão 1 grava
  // {kind:"manual", step} e dispara o evento; o passo mora no
  // storage para sobreviver a recarregar a página.
  const readManualGuide = (): number | null => {
    try {
      const raw = window.localStorage.getItem("nexus-story-tutorial");
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed?.kind === "manual" && typeof parsed.step === "number"
        ? parsed.step
        : null;
    } catch {
      return null;
    }
  };
  const [manualGuideStep, setManualGuideStep] = useState<number | null>(
    readManualGuide,
  );
  const [inventoryInitialCategory, setInventoryInitialCategory] = useState<
    "manual" | "cards"
  >("cards");
  useEffect(() => {
    const onGuide = () => setManualGuideStep(readManualGuide());
    window.addEventListener("nexus-story-manual-guide", onGuide);
    return () => window.removeEventListener("nexus-story-manual-guide", onGuide);
  }, []);
  const advanceManualGuide = (step: number | null) => {
    setManualGuideStep(step);
    try {
      if (step === null) {
        window.localStorage.removeItem("nexus-story-tutorial");
      } else {
        window.localStorage.setItem(
          "nexus-story-tutorial",
          JSON.stringify({ kind: "manual", step }),
        );
      }
    } catch { /* sem storage, guia só nesta sessão */ }
  };
  // Guia pós-missão 2 (31/12): aprimorar até 30% -> sinergia
  // -> relíquias equipar/evoluir. Passo no storage; avanço
  // pelo estado real (card 30%, 3 equipadas, uma grau III).
  const readForgeGuide = (): number | null => {
    try {
      const raw = window.localStorage.getItem("nexus-story-tutorial");
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed?.kind === "forge-relic" && typeof parsed.step === "number")
        return parsed.step;
      if (parsed?.kind === "forge-improve" && parsed.relicChain) return 0;
      return null;
    } catch {
      return null;
    }
  };
  const [forgeGuideStep, setForgeGuideStep] = useState<number | null>(
    readForgeGuide,
  );
  // Passo 0 do guia: card do deck escolhido troca o diálogo
  // (canto superior) e o destaque para o botão Aprimorar.
  const [forgeGuideCardChosen, setForgeGuideCardChosen] = useState(false);
  const advanceForgeGuide = (step: number | null) => {
    setForgeGuideStep(step);
    try {
      if (step === null) {
        window.localStorage.removeItem("nexus-story-tutorial");
      } else {
        window.localStorage.setItem(
          "nexus-story-tutorial",
          JSON.stringify({ kind: "forge-relic", step }),
        );
      }
    } catch { /* sem storage, guia só nesta sessão */ }
  };
  useEffect(() => {
    if (forgeGuideStep === null || !player) return;
    const deckForged = player.decks.some((deck) =>
      deck.resolved.some((card) => (card.forge?.percent ?? 0) >= 30),
    );
    const equippedCount = Object.values(player.relics.equipped).filter(
      Boolean,
    ).length;
    const gradeThree = player.relics.owned.some(
      (relic) => relicGrade(relic) >= 3,
    );
    if (forgeGuideStep === 0 && deckForged) advanceForgeGuide(1);
    else if (forgeGuideStep === 3 && equippedCount >= 3) advanceForgeGuide(4);
    else if (forgeGuideStep === 4 && gradeThree) advanceForgeGuide(5);
  }, [forgeGuideStep, player]);
  // Guia pós-missão 3 (31/12): trocar uma habilidade ->
  // treinar até o grau II. Passo e assinatura do kit no
  // storage; o avanço é pelo estado real (kit mudou na troca,
  // grau subiu no treino).
  const readSkillGuide = (): { step: number; baseline: string | null } | null => {
    try {
      const raw = window.localStorage.getItem("nexus-story-tutorial");
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed?.kind === "skills" && typeof parsed.step === "number")
        return { step: parsed.step, baseline: parsed.baseline ?? null };
      if (parsed?.kind === "skills") return { step: 0, baseline: null };
      return null;
    } catch {
      return null;
    }
  };
  const [skillGuide, setSkillGuide] = useState(readSkillGuide);
  const advanceSkillGuide = (next: { step: number; baseline: string | null } | null) => {
    setSkillGuide(next);
    try {
      if (next === null) window.localStorage.removeItem("nexus-story-tutorial");
      else window.localStorage.setItem("nexus-story-tutorial", JSON.stringify({ kind: "skills", ...next }));
    } catch { /* sem storage, guia só nesta sessão */ }
  };
  useEffect(() => {
    if (!skillGuide || !player) return;
    const slots = player.activeNexian.effectiveSkillKit?.slots ?? [];
    const signature = slots.map((s) => `${s.element}/${s.category}/${s.stat ?? ""}/${s.rarity}`).join("|");
    const grades = slots.map((s) => s.grade).join(",");
    if (skillGuide.step === 0 && !skillGuide.baseline) {
      // Baseline do kit: o passo só avança trocando de verdade.
      advanceSkillGuide({ step: 0, baseline: signature });
    } else if (
      skillGuide.step === 0 &&
      skillGuide.baseline &&
      signature !== skillGuide.baseline
    )
      // Trocou: agora o baseline é dos graus, para o treino
      // só avançar com grau subindo de verdade.
      advanceSkillGuide({ step: 1, baseline: grades });
    else if (
      skillGuide.step === 1 &&
      skillGuide.baseline &&
      slots.some(
        (s, i) =>
          s.grade >= 2 &&
          s.grade > Number(skillGuide.baseline!.split(",")[i] ?? 1)
      )
    )
      advanceSkillGuide({ step: 2, baseline: signature });
  }, [skillGuide, player]);
  const openManual = () => {
    setDuoScreen("home");
    setActivePanel("inventory");
    if (manualGuideStep === 1) {
      // Clique guiado: abre o inventário (cards), Edran explica.
      setInventoryInitialCategory("cards");
      advanceManualGuide(2);
    } else {
      setInventoryInitialCategory("manual");
    }
  };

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
        <GameHeader
          player={player}
          onManual={openManual}
          manualHighlight={manualGuideStep === 1}
        />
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
            initialSection={alchemistSection}
            section={alchemistSection}
            onSectionChange={setAlchemistSection}
            storyGuideStep={forgeGuideStep}
            storyGuideCardChosen={forgeGuideCardChosen}
            onStoryGuideCardChosen={() => setForgeGuideCardChosen(true)}
          />
        ) : duoScreen === "nexian" ? (
          <NexianScreen
            player={player}
            createPlayer={createPlayer}
            initialSection={nexianSection}
            section={nexianSection}
            onSectionChange={setNexianSection}
            storySkillGuideStep={skillGuide?.step ?? null}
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
                <InventoryPanel
                  key={inventoryInitialCategory}
                  player={player}
                  createPlayer={createPlayer}
                  inventoryHost={inventoryHost}
                  onUse={openFromInventory}
                  initialCategory={inventoryInitialCategory}
                  manualGuideStep={manualGuideStep}
                  onManualGuideCategory={() => {
                    if (manualGuideStep === 3) advanceManualGuide(4);
                  }}
                  onManualGuideSection={(section: BattleManualSectionId) => {
                    if (manualGuideStep === 5 && section === "equipamentos") {
                      advanceManualGuide(null);
                      // Tutorial 1 direto para a fase 2, sem
                      // clicar no mapa (Humberto, 31/12).
                      navigate("/historia?fase=2");
                    }
                  }}
                />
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

        {/* Direita: contexto sem voltar/trocar -- no Início só
            o botão de Batalha; no Inventário, as categorias
            em linhas (filtros moram no topo do centro). */}
        {activePanel === "home" && (
          <motion.div
            className={styles.rightColumn}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.45, duration: 0.5 }}
          >
            <DuoAccess
              player={player}
              onTraining={() => navigate("/training-battle")}
              onStory={() => navigate("/historia")}
            />
          </motion.div>
        )}
        {activePanel === "inventory" && (
          <div ref={setInventoryHost} className={styles.rightColumn} />
        )}
        </>
        )}
      </div>
      </div>

      {forgeGuideStep !== null && (
        <StoryForgeGuide
          step={forgeGuideStep}
          cardChosen={forgeGuideCardChosen}
          onContinue={() => advanceForgeGuide(forgeGuideStep + 1)}
          onGoRelics={() => {
            setAlchemistSection("relics");
            setDuoScreen("alchemist");
            advanceForgeGuide(3);
          }}
          onGoStory={() => {
            advanceForgeGuide(null);
            navigate("/historia");
          }}
          onClose={() => advanceForgeGuide(null)}
        />
      )}

      {skillGuide !== null && (
        <StorySkillGuide
          step={skillGuide.step}
          onGoStory={() => {
            advanceSkillGuide(null);
            navigate("/historia");
          }}
          onClose={() => advanceSkillGuide(null)}
        />
      )}

      {manualGuideStep !== null && (
        <StoryManualGuide
          step={manualGuideStep}
          onContinue={() => advanceManualGuide(manualGuideStep + 1)}
        />
      )}

      {/* Primeira ida ao início com tutorial (31/12): Edran
          explica os pontos ganhos ao subir de nível. */}
      {!player.story.tutorialSkipped &&
        !player.story.homePointsGuideSeen &&
        duoScreen === "home" &&
        activePanel === "home" &&
        manualGuideStep === null &&
        forgeGuideStep === null &&
        skillGuide === null && (
          <StoryPointsGuide
            playerName={player.name}
            onDone={() => {
              player.markHomePointsGuideSeen();
              createPlayer(player.toProps());
            }}
          />
        )}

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
