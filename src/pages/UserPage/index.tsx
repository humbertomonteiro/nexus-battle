import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { usePlayer } from "../../contexts/PlayerContext";
import {
  MAX_DECK_CARDS,
  type PlayerProps,
} from "../../core/entities/Player";
import { Nexians } from "../../data/NexiansData";
import { starterCards } from "../../data/NexianCards";
import { Nexian } from "../../core/entities/Nexian";
import { migrateSavedPlayer } from "../../core/services/SaveMigration";
import {
  buildSaveFile,
  parseSaveFile,
  saveFileName,
} from "../../core/services/SaveFile";
import { totalMaterials } from "../../core/services/Economy";
import { newStoryState } from "../../core/services/StoryMode";
import GameHeader from "../../ui/GameHeader";
import AudioSettings from "../../ui/AudioSettings";
import { ExitIcon } from "../../ui/icons";
import { playerHumanArt } from "../../ui/nexianArt";
import DecisionPopup from "../../ui/DecisionPopup";
import DevLevelControl from "../../ui/DevLevelControl";
import GameButton from "../../ui/GameButton";
import { ELEMENT_LABELS, PEOPLE_LABELS } from "../../ui/labels";
import styles from "./UserPage.module.css";

/**
 * User page (Humberto, 24/12): clicking the user in the slim header
 * opens everything that used to crowd it — full progress, the
 * the sound/music settings — spread over the
 * central space, with a clear way back.
 */
export default function UserPage() {
  const { player, createPlayer } = usePlayer();
  const [saveNotice, setSaveNotice] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [artMissing, setArtMissing] = useState(false);
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  if (!player) {
    return (
      <div className={styles.container}>
        <Link to="/" className={styles.backButton}>
          <ExitIcon size={18} /> Voltar
        </Link>
        <div className={styles.loading}>CARREGANDO PERFIL...</div>
      </div>
    );
  }

  const partner = player.activeNexian;
  const elements = partner.secondaryElement
    ? `${ELEMENT_LABELS[partner.element]} + ${ELEMENT_LABELS[partner.secondaryElement]}`
    : ELEMENT_LABELS[partner.element];

  const progress = [
    {
      label: "Parceiro",
      value: `${partner.name} · Nv. ${partner.level} · Est. ${partner.stage}`,
    },
    { label: "Vitórias", value: String(player.battleWins) },
    { label: "Cartas na coleção", value: String(player.cardsAcquired.length) },
    {
      label: "Deck de batalha",
      value: `${player.activeDeck.name} · ${player.deckBattle.length}/${MAX_DECK_CARDS} cartas`,
    },
    { label: "Material", value: String(totalMaterials(player.economy)) },
    { label: "Nexians", value: String(player.nexiansAcquired.length) },
  ];


  // Save export/import (Humberto, 24/12): saiu do inventário e
  // veio para o menu esquerdo daqui, abaixo da frase do parceiro.
  const exportSave = () => {
    const file = buildSaveFile(
      player.toDTO() as unknown as Record<string, unknown>
    );
    const blob = new Blob([JSON.stringify(file, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = saveFileName(player.name);
    link.click();
    URL.revokeObjectURL(url);
    setSaveNotice("Save exportado. Guarde o arquivo em lugar seguro.");
  };

  const importSave = async (file: File) => {
    const result = parseSaveFile(await file.text());
    if (!result.ok) {
      setSaveNotice(result.error);
      return;
    }
    try {
      const migrated = migrateSavedPlayer(result.player);
      createPlayer({
        ...(migrated as unknown as PlayerProps),
        nexianSquad: migrated.nexianSquad.map((n) => new Nexian(n)),
      });
      setSaveNotice("Save importado com sucesso.");
    } catch {
      setSaveNotice("Save inválido: não foi possível carregar o jogador.");
    }
  };

  // Começar do zero (Humberto, 28/12): mesmo guerreiro e mesmo
  // parceiro, progresso zerado -- cards, vitórias, saldos e
  // pontos voltam ao início, atrás de decisão com risco.
  const startOver = () => {
    const base =
      Nexians.find((nexian) => nexian.name === partner.name) ?? Nexians[0];
    const nexianProps = {
      name: base.name,
      people: base.people,
      element: base.element,
      secondaryElement: base.secondaryElement,
      stats: { ...base.stats },
      skills: [...base.skills],
      evolutionRequirements: [...base.evolutionRequirements],
      activeEffects: base.activeEffects || [],
      level: base.level || 0,
      exp: base.exp || 0,
      stage: base.stage || 1,
      synergy: base.synergy || 0,
      // Fase 8: reset volta ao estágio 1 de verdade -- o marcador
      // impede a migração de save antigo de subir para o 2.
      skillKit: base.skillKit
        ? { slots: base.skillKit.slots.map((slot) => ({ ...slot })) }
        : undefined,
      evolutionVersion: base.evolutionVersion,
    };
    createPlayer({
      id: player.id,
      name: player.name,
      nexiansAcquired: [nexianProps],
      nexianSquad: [new Nexian(nexianProps)],
      mana: 1,
      bag: [],
      cardsAcquired: starterCards,
      deckBattle: starterCards,
      devAllCards: player.devAllCards,
      // Fase 9: começar do zero também zera a esquadra.
      supportSquad: [null, null],
      // Fase 11: começar do zero também zera a história.
      story: newStoryState(),
      battleWins: 0,
      humanGender: player.humanGender,
    });
    try {
      window.localStorage.removeItem("nexus-last-tab");
    } catch {
      // Sem storage, só a última aba continua lembrada.
    }
    setConfirmReset(false);
    navigate("/");
  };

  return (
    <div className={styles.container}>
      <div className={styles.backgroundEffects}>
        <div className={styles.particleField} />
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <GameHeader
          player={player}
          leftAction={(
            <Link
              to="/"
              className={styles.backButton}
              aria-label="Voltar para a tela principal"
            >
              <ExitIcon size={18} /> Voltar
            </Link>
          )}
        />
      </motion.div>

      <motion.main
        className={styles.layout}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.15, duration: 0.5 }}
      >
        <section className={styles.card} aria-label="Identidade">
          <div className={styles.identityHead}>
            {!artMissing && (
              <img
                src={playerHumanArt(player.humanGender ?? "male")}
                alt=""
                aria-hidden="true"
                draggable={false}
                className={styles.identityArt}
                onError={() => setArtMissing(true)}
              />
            )}
            <div className={styles.identityName}>
              <span className={styles.userLabel}>Guerreiro</span>
              <h1 className={styles.userName}>{player.displayName}</h1>
              <span className={styles.level}>NÍVEL {partner.level}</span>
            </div>
          </div>
          <p className={styles.identityText}>
            Alquimista parceiro de {partner.name}, {PEOPLE_LABELS[partner.people]}{" "}
            de {elements}, estágio {partner.stage}.
          </p>

          <div className={styles.saveBlock}>
            <h2 className={styles.saveTitle}>Save</h2>
            <div className={styles.saveActions}>
              <button
                type="button"
                className={styles.saveButton}
                onClick={exportSave}
              >
                Exportar save
              </button>
              <button
                type="button"
                className={styles.saveButton}
                onClick={() => fileRef.current?.click()}
              >
                Importar save
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                hidden
                aria-label="Arquivo de save para importar"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void importSave(file);
                }}
              />
            </div>
            {saveNotice && (
              <p className={styles.saveNotice} role="status">{saveNotice}</p>
            )}
          </div>
        </section>

        <section className={`${styles.card} ${styles.centerCard}`} aria-label="Seu progresso">
          <h2 className={styles.cardTitle}>Seu progresso</h2>
          <dl className={styles.progressGrid}>
            {progress.map((item) => (
              <div key={item.label} className={styles.progressItem}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>

        </section>

        <section className={styles.card} aria-label="Configurações">
          <h2 className={styles.cardTitle}>Configurações</h2>
          <AudioSettings />
          <p className={styles.cardHint}>
            Som e música valem para o jogo inteiro e ficam lembrados
            neste aparelho.
          </p>

          <h3 className={styles.cardSubtitle}>Começar do zero</h3>
          <p className={styles.cardHint}>
            Zera o progresso e volta ao início com o mesmo
            guerreiro e parceiro. Exporte o save antes se quiser
            guardar o atual.
          </p>
          <GameButton variant="danger" onClick={() => setConfirmReset(true)}>
            Começar do zero
          </GameButton>

          <h3 className={styles.cardSubtitle}>Desenvolvimento</h3>
          <button
            type="button"
            className={styles.saveButton}
            aria-pressed={player.devAllCards}
            onClick={() => {
              player.setDevAllCards(!player.devAllCards);
              createPlayer(player.toProps());
            }}
          >
            Cards e saldos liberados: {player.devAllCards ? "ligado" : "desligado"}
          </button>
          <p className={styles.cardHint}>
            Chave de teste: com ela ligada, todos os cards e saldos
            generosos de moeda, joia, energia e materiais. Gastar não
            mexe no save real; desligar volta aos saldos de verdade.
          </p>
          {player.devAllCards && (
            <>
              <DevLevelControl player={player} createPlayer={createPlayer} />
              <p className={styles.cardHint}>
                Nível de teste do parceiro (15/35/60 são os gates da
                evolução, 80 é o teto): vale para evoluir, oponente e
                EXP da tela, sem tocar no nível real.
              </p>
            </>
          )}
        </section>
      </motion.main>

      {confirmReset && (
        <DecisionPopup
          title="Começar do zero?"
          text="Todo o progresso atual — nível, cards, decks, relíquias, saldos e pontos — será apagado e o jogo volta ao início. Isso não tem volta."
          confirmLabel="Começar do zero"
          cancelLabel="Voltar"
          onCancel={() => setConfirmReset(false)}
          onConfirm={startOver}
        />
      )}
    </div>
  );
}
