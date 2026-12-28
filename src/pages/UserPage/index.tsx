import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { usePlayer } from "../../contexts/PlayerContext";
import {
  MAX_DECK_CARDS,
  type PlayerProps,
} from "../../core/entities/Player";
import { Nexian } from "../../core/entities/Nexian";
import { migrateSavedPlayer } from "../../core/services/SaveMigration";
import {
  buildSaveFile,
  parseSaveFile,
  saveFileName,
} from "../../core/services/SaveFile";
import { totalMaterials } from "../../core/services/Economy";
import GameHeader from "../../ui/GameHeader";
import AudioSettings from "../../ui/AudioSettings";
import { ExitIcon, HumanIcon } from "../../ui/icons";
import { ELEMENT_LABELS, PEOPLE_LABELS, STAT_LABELS } from "../../ui/labels";
import {
  HUMAN_STAT_KEYS,
  HUMAN_STAT_POINT_VALUES,
} from "../../core/entities/Human";
import styles from "./UserPage.module.css";

/**
 * User page (Humberto, 24/12): clicking the user in the slim header
 * opens everything that used to crowd it — full progress, the
 * human's points and the sound/music settings — spread over the
 * central space, with a clear way back.
 */
export default function UserPage() {
  const { player, createPlayer } = usePlayer();
  const [saveNotice, setSaveNotice] = useState("");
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
  const human = player.humanStats;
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

  const humanPoints = [
    ...HUMAN_STAT_KEYS.map((key) => ({
      label: STAT_LABELS[key],
      value: `+${human[key] * HUMAN_STAT_POINT_VALUES[key]}`,
    })),
    { label: "Pontos livres", value: String(human.unspent) },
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
          breadcrumb={[{ label: "Início", to: "/" }, { label: "Usuário" }]}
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
          <div className={styles.identityIcon}>
            <HumanIcon size={44} />
          </div>
          <span className={styles.userLabel}>Guerreiro</span>
          <h1 className={styles.userName}>{player.name}</h1>
          <span className={styles.level}>NÍVEL {partner.level}</span>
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

        <section className={styles.card} aria-label="Seu progresso">
          <h2 className={styles.cardTitle}>Seu progresso</h2>
          <dl className={styles.progressGrid}>
            {progress.map((item) => (
              <div key={item.label} className={styles.progressItem}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>

          <h3 className={styles.cardSubtitle}>Pontos do humano</h3>
          <p className={styles.cardHint}>
            É o humano quem aumenta os stats do parceiro.
          </p>
          <dl className={styles.humanGrid}>
            {humanPoints.map((item) => (
              <div key={item.label} className={styles.humanItem}>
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

          <h3 className={styles.cardSubtitle}>Seus decks</h3>
          <p className={styles.cardHint}>
            Troque o deck de batalha aqui; montar é na tela do
            Alquimista.
          </p>
          <div className={styles.deckSwitch}>
            {player.decks.map((deck) => (
              <button
                key={deck.id}
                type="button"
                className={`${styles.deckSwitchButton} ${
                  deck.id === player.activeDeckId ? styles.deckSwitchActive : ""
                }`}
                aria-pressed={deck.id === player.activeDeckId}
                onClick={() => {
                  if (player.setActiveDeck(deck.id)) {
                    createPlayer(player.toProps());
                  }
                }}
              >
                <span>{deck.name}</span>
                <span>
                  {deck.cards.length}/{MAX_DECK_CARDS}
                  {deck.id === player.activeDeckId ? " · em batalha" : ""}
                </span>
              </button>
            ))}
          </div>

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
        </section>
      </motion.main>
    </div>
  );
}
