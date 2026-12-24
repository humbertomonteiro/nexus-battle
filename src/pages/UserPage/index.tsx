import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { usePlayer } from "../../contexts/PlayerContext";
import { MAX_DECK_CARDS } from "../../core/entities/Player";
import { totalMaterials } from "../../core/services/Economy";
import GameHeader from "../../ui/GameHeader";
import AudioSettings from "../../ui/AudioSettings";
import { ExitIcon, HumanIcon } from "../../ui/icons";
import { ELEMENT_LABELS, PEOPLE_LABELS } from "../../ui/labels";
import styles from "./UserPage.module.css";

/**
 * User page (Humberto, 24/12): clicking the user in the slim header
 * opens everything that used to crowd it — full progress, the
 * human's points and the sound/music settings — spread over the
 * central space, with a clear way back.
 */
export default function UserPage() {
  const { player } = usePlayer();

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
      value: `${player.deckBattle.length}/${MAX_DECK_CARDS} cartas`,
    },
    { label: "Material", value: String(totalMaterials(player.economy)) },
    { label: "Nexians", value: String(player.nexiansAcquired.length) },
  ];

  const humanPoints = [
    { label: "Precisão", value: `+${human.accuracy}` },
    { label: "Resistência", value: `+${human.resistance}` },
    { label: "Crítico", value: `+${human.critical}` },
    { label: "Pontos livres", value: String(human.unspent) },
  ];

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
        </section>
      </motion.main>
    </div>
  );
}
