import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Nexians } from "../../data/NexiansData";
import type { Skill } from "../../core/types/NexianTypes";
import type { PlayerProps } from "../../core/entities/Player";
import styles from "./CreatePlayer.module.css";
import { SparkIcon } from "../../ui/icons";
import NexianFigure from "../../ui/NexianFigure";
import HumanGenderChoice from "../../ui/HumanGenderChoice";
import type { HumanGender } from "../../core/entities/Human";
import { Nexian } from "../../core/entities/Nexian";
import { starterCards } from "../../data/NexianCards";
import {
  newStoryState,
  skippedTutorialStoryState,
} from "../../core/services/StoryMode";
import { PEOPLE_LABELS, ELEMENT_LABELS, PASSIVE_LABELS } from "../../ui/labels";

export default function CreatePlayer({
  onCreatePlayer,
}: {
  onCreatePlayer: (player: PlayerProps) => void;
}) {
  const [name, setName] = useState("");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [error, setError] = useState("");
  const [humanGender, setHumanGender] = useState<HumanGender | undefined>(undefined);
  const navigate = useNavigate();

  const selectedNexian = Nexians[currentIndex];

  const handleNext = () => setCurrentIndex((i) => (i + 1) % Nexians.length);
  const handlePrev = () => setCurrentIndex((i) => (i - 1 + Nexians.length) % Nexians.length);

  const handleCreate = (skipTutorial = false) => {
    if (!name.trim()) { setError("Por favor, insira um nome para o guerreiro."); return; }
    if (!selectedNexian) { setError("Por favor, selecione um Nexian."); return; }
    if (!humanGender) { setError("Escolha a aparência do alquimista."); return; }

    const nexianProps = {
      name: selectedNexian.name,
      people: selectedNexian.people,
      element: selectedNexian.element,
      secondaryElement: selectedNexian.secondaryElement,
      stats: { ...selectedNexian.stats },
      skills: [...selectedNexian.skills],
      evolutionRequirements: [...selectedNexian.evolutionRequirements],
      activeEffects: selectedNexian.activeEffects || [],
      level: selectedNexian.level || 0,
      exp: selectedNexian.exp || 0,
      stage: selectedNexian.stage || 1,
      synergy: selectedNexian.synergy || 0,
      // Fase 8: jogo novo começa no estágio 1 de verdade -- o
      // marcador impede a migração de save antigo de subir p/ o 2.
      skillKit: selectedNexian.skillKit
        ? { slots: selectedNexian.skillKit.slots.map((slot) => ({ ...slot })) }
        : undefined,
      evolutionVersion: selectedNexian.evolutionVersion,
    };


    const player: PlayerProps = {
      id: crypto.randomUUID(),
      name,
      nexiansAcquired: [nexianProps],
      nexianSquad: [new Nexian(nexianProps)],
      mana: 1,
      bag: [],
      cardsAcquired: starterCards,
      deckBattle: starterCards,
      // Development key on while the game is being built/tested;
      // the player can turn it off on the player page.
      devAllCards: true,
      battleWins: 0,
      humanGender,
      // Começa pelo tutorial (história travada, aprendendo
      // jogando) ou pula (31/12): sistemas abertos, deck de
      // iniciante liberado e missões sem explicação.
      story: skipTutorial
        ? skippedTutorialStoryState()
        : newStoryState(),
    };

    onCreatePlayer(player);
    setError("");
    // Com tutorial, o jogo começa direto na história.
    if (!skipTutorial) navigate("/historia");
  };

  return (
    <motion.div
      className={styles.container}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6 }}
    >
      <div className={styles.backgroundEffects}>
        <div className={styles.particleField} />
      </div>

      <motion.h1
        className={styles.title}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2, duration: 0.5 }}
      >
        INICIALIZAR NEXUS
      </motion.h1>

      <div className={styles.layout}>
        {/* Coluna 1: Seleção do Nexian */}
        <motion.div
          className={styles.nexianColumn}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.5 }}
        >
          <h2 className={styles.columnTitle}>SELECIONAR NEXIAN</h2>

          <div className={styles.nexianDisplay}>
            <AnimatePresence mode="wait">
              <motion.div
                key={currentIndex}
                className={styles.nexianCard}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
              >
                <NexianFigure
                  name={selectedNexian.name}
                  stage={selectedNexian.stage}
                  element={selectedNexian.element}
                  className={styles.figure}
                />

                <div className={styles.nexianInfo}>
                  <h3 className={styles.nexianName}>{selectedNexian.name}</h3>
                  <div className={styles.nexianTags}>
                    <span className={styles.tag} data-type="race">
                      {PEOPLE_LABELS[selectedNexian.people]} · {PASSIVE_LABELS[selectedNexian.people]}
                    </span>
                    <span
                      className={styles.tag}
                      data-type="element"
                      data-element={selectedNexian.element}
                    >
                      {ELEMENT_LABELS[selectedNexian.element]}{selectedNexian.secondaryElement ? ` + ${ELEMENT_LABELS[selectedNexian.secondaryElement]}` : ""}
                    </span>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <button onClick={handlePrev} className={`${styles.navArrowBtn} ${styles.navLeft}`}>‹</button>
          <button onClick={handleNext} className={`${styles.navArrowBtn} ${styles.navRight}`}>›</button>

          <div className={styles.dots}>
            {Nexians.map((_, i) => (
              <button
                key={i}
                className={`${styles.dot} ${i === currentIndex ? styles.dotActive : ""}`}
                onClick={() => setCurrentIndex(i)}
              />
            ))}
          </div>
        </motion.div>

        {/* Coluna 2: Especificações */}
        <motion.div
          className={styles.detailsColumn}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.45, duration: 0.5 }}
        >
          <h2 className={styles.columnTitle}>ESPECIFICAÇÕES NEXIAN</h2>

          <div className={styles.detailsContent}>
            {/* Stats */}
            <div className={styles.detailsSection}>
              <div className={styles.statsGrid}>
                {[
                  { label: "HP",   value: selectedNexian.stats.hpMax,               max: 120 },
                  { label: "ATK FÍSICO", value: selectedNexian.stats.physicalAtk, max: 100 },
                  { label: "ATK ELEMENTAL", value: selectedNexian.stats.elementalAtk, max: 100 },
                  { label: "DEF",  value: selectedNexian.stats.def,                 max: 100 },
                  { label: "VEL",  value: selectedNexian.stats.vel,                 max: 100 },
                  { label: "CRIT", value: selectedNexian.stats.critical,            max: 100 },
                  { label: "PREC", value: selectedNexian.stats.accuracy,            max: 120 },
                  { label: "RES",  value: selectedNexian.stats.resistance, max: 100 },
                ].map((stat, i) => (
                  <div key={stat.label} className={styles.statItem}>
                    <div className={styles.statHeader}>
                      <span className={styles.statLabel}>{stat.label}</span>
                      <span className={styles.statValue}>{stat.value}</span>
                    </div>
                    <div className={styles.statBar}>
                      <motion.div
                        className={styles.statFill}
                        initial={{ width: 0 }}
                        animate={{ width: `${(stat.value / stat.max) * 100}%` }}
                        transition={{ delay: 0.6 + i * 0.07, duration: 0.5 }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Skills */}
            <div className={styles.detailsSection}>
              <h3 className={styles.sectionTitle}>
                <SparkIcon size={15} /> HABILIDADES
              </h3>
              <div className={styles.skillsList}>
                {selectedNexian.skills.map((skill: Skill, i: number) => (
                  <motion.div
                    key={skill.name}
                    className={styles.skillItem}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.8 + i * 0.08 }}
                  >
                    <div className={styles.skillHeader}>
                      <span className={styles.skillName}>{skill.name}</span>
                      <span className={styles.skillDamage}>{skill.damage}</span>
                    </div>
                    <div className={styles.skillMeta}>
                      <span className={styles.skillElement} data-element={skill.element}>
                        {ELEMENT_LABELS[skill.element]}
                      </span>
                    </div>
                    <p className={styles.skillDescription}>
                      {skill.effect.description || "Protocolo padrão de combate"}
                    </p>
                  </motion.div>
                ))}

                <motion.div
                  className={`${styles.skillItem} ${styles.skillItemUnique}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.8 + selectedNexian.skills.length * 0.08 }}
                >
                  <div className={styles.skillHeader}>
                    <span className={styles.skillName}>
                      {selectedNexian.skills[selectedNexian.skills.length - 1].name}
                    </span>
                    <span className={styles.skillDamage}>{selectedNexian.skills[selectedNexian.skills.length - 1].damage}</span>
                  </div>
                  <div className={styles.skillMeta}>
                    <span className={styles.skillElement} data-element={selectedNexian.skills[selectedNexian.skills.length - 1].element}>
                      {ELEMENT_LABELS[selectedNexian.skills[selectedNexian.skills.length - 1].element]}
                    </span>
                  </div>
                  <p className={styles.skillDescription}>
                    {selectedNexian.skills[selectedNexian.skills.length - 1].effect.description}
                  </p>
                </motion.div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Coluna 3: Criar Jogador */}
        <motion.div
          className={styles.playerColumn}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6, duration: 0.5 }}
        >
          <div className={styles.playerForm}>
            <div className={styles.formGroup}>
              <span className={styles.labelText}>APARÊNCIA DO ALQUIMISTA</span>
              <HumanGenderChoice value={humanGender} onChoose={setHumanGender} />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label}>
                <span className={styles.labelText}>IDENTIFICAÇÃO DO GUERREIRO</span>
                <div className={styles.inputContainer}>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleCreate()}
                    placeholder="DIGITE SEU CODINOME"
                    className={styles.input}
                  />
                </div>
              </label>
            </div>

            {/* Preview do nexian selecionado */}
            <div className={styles.selectedPreview}>
              <NexianFigure
                name={selectedNexian.name}
                stage={selectedNexian.stage}
                element={selectedNexian.element}
                className={styles.previewFigure}
              />
              <div className={styles.previewInfo}>
                <span className={styles.previewName}>{selectedNexian.name}</span>
                <div className={styles.previewTags}>
                  <span className={styles.tag} data-type="race">
                    {PEOPLE_LABELS[selectedNexian.people]} · {PASSIVE_LABELS[selectedNexian.people]}
                  </span>
                  <span
                    className={styles.tag}
                    data-type="element"
                    data-element={selectedNexian.element}
                  >
                    {ELEMENT_LABELS[selectedNexian.element]}{selectedNexian.secondaryElement ? ` + ${ELEMENT_LABELS[selectedNexian.secondaryElement]}` : ""}
                  </span>
                </div>
              </div>
            </div>

            {error && (
              <motion.p
                className={styles.error}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                ⚠️ {error}
              </motion.p>
            )}

            <button
              className={styles.createButton}
              onClick={() => handleCreate(false)}
            >
              Começar pelo tutorial
            </button>
            <button
              type="button"
              className={styles.skipTutorialButton}
              onClick={() => handleCreate(true)}
            >
              Pular tutorial — já sei jogar
            </button>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
