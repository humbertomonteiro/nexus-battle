import { useState } from "react";
import { motion } from "framer-motion";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import {
  HUMAN_AMPLIFICATION,
  HUMAN_STAT_KEYS,
  HUMAN_STAT_POINT_CAPS,
  HUMAN_STAT_POINT_VALUES,
  type HumanStatKey,
} from "../../../../core/entities/Human";
import HumanFigure from "../../../../ui/HumanFigure";
import styles from "./NexianPanel.module.css";
import NexianFigure from "../../../../ui/NexianFigure";
import { STAT_LABELS } from "../../../../ui/labels";
import { StatIcon, TargetIcon } from "../../../../ui/icons";
import GameButton from "../../../../ui/GameButton";
import SupportSquadPanel from "../DuoScreens/SupportSquadPanel";

interface Props {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
}

export default function NexianPanel({ player, createPlayer }: Props) {
  const squad = player.nexianSquad;
  const [index, setIndex] = useState(0);
  const [pointsOpen, setPointsOpen] = useState(false);
  const nexian = squad[index];
  const humanStats = player.humanStats;

  const distribute = (key: HumanStatKey) => {
    if (!player.distributeHumanStatPoint(key)) return;
    createPlayer(player.toProps());
  };

  const prev = () => setIndex((i) => (i - 1 + squad.length) % squad.length);
  const next = () => setIndex((i) => (i + 1) % squad.length);

  return (
    <div className={styles.wrapper}>
      {/* Início (Humberto, 28/12): sem nome nem stats no
          painel central -- personagens maiores e só o botão
          de pontos. Nome/stats moram no Nexian/Progresso. */}
      {/* Pontos (Humberto, 28/12): saiu do alquimista; botão no
          canto superior direito do painel central do início,
          menu para distribuir em todos os stats com teto. */}
      <GameButton
        variant={humanStats.unspent > 0 ? "primary" : "ghost"}
        className={styles.pointsButton}
        aria-expanded={pointsOpen}
        onClick={() => setPointsOpen((open) => !open)}
      >
        <TargetIcon size={16} />
        Pontos: {humanStats.unspent}
      </GameButton>
      {pointsOpen && (
        <section className={styles.pointsMenu} aria-label="Distribuir pontos">
          <div className={styles.pointsHead}>
            <strong>Pontos</strong>
            <span>{humanStats.unspent} livre(s)</span>
            <button
              type="button"
              className={styles.pointsClose}
              aria-label="Fechar pontos"
              onClick={() => setPointsOpen(false)}
            >
              ✕
            </button>
          </div>
          <ul className={styles.pointsGrid}>
            {HUMAN_STAT_KEYS.map((key) => {
              const spent = humanStats[key];
              const cap = HUMAN_STAT_POINT_CAPS[key];
              return (
                <li key={key} className={styles.pointRow}>
                  <span className={styles.pointIcon}>
                    <StatIcon stat={key} size={16} />
                  </span>
                  <span className={styles.pointBody}>
                    <span className={styles.pointLabel}>{STAT_LABELS[key]}</span>
                    <span className={styles.pointMeta}>
                      +{spent * HUMAN_STAT_POINT_VALUES[key]} · {spent}/{cap}
                    </span>
                  </span>
                  <GameButton
                    variant="icon"
                    small
                    disabled={humanStats.unspent <= 0 || spent >= cap}
                    aria-label={`Distribuir 1 ponto em ${STAT_LABELS[key]}`}
                    onClick={() => distribute(key)}
                  >
                    +
                  </GameButton>
                </li>
              );
            })}
          </ul>
          <p className={styles.pointsNote}>
            Amplificação: elemental +{HUMAN_AMPLIFICATION.elementalPerCrystal}%/cristal
            (até +{HUMAN_AMPLIFICATION.elementalCap}%) · física +
            {HUMAN_AMPLIFICATION.physicalPerCrystal}%/cristal (até +
            {HUMAN_AMPLIFICATION.physicalCap}%)
          </p>
        </section>
      )}

      {/* Esquadra (Fase 9): dois slots de suporte no lado
          esquerdo do painel central, seleção simples. */}
      <SupportSquadPanel player={player} createPlayer={createPlayer} mode="home" />

      {/* Center: nexian + human together in the scene, same
          background, filling the panel. */}
      <div className={styles.stage}>
        {squad.length > 1 ? (
          <button className={styles.arrow} onClick={prev} aria-label="Nexian anterior">‹</button>
        ) : (
          <div className={styles.arrowPlaceholder} />
        )}

        <motion.div
          key={nexian.name}
          className={styles.scene}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
        >
          <div className={styles.duo} data-home-stage={nexian.stage}>
            <NexianFigure
              name={nexian.name}
              stage={nexian.stage}
              element={nexian.element}
              className={`${styles.figure} ${styles[`stage${Math.min(4, Math.max(1, nexian.stage))}`]}`}
            />
            {player.humanGender && (
              <HumanFigure gender={player.humanGender} className={styles.humanFigure} />
            )}
          </div>
        </motion.div>

        {squad.length > 1 ? (
          <button className={styles.arrow} onClick={next} aria-label="Próximo nexian">›</button>
        ) : (
          <div className={styles.arrowPlaceholder} />
        )}

      </div>

      {squad.length > 1 && (
        <div className={styles.dots}>
          {squad.map((_, i) => (
            <button
              key={i}
              className={`${styles.dot} ${i === index ? styles.dotActive : ""}`}
              onClick={() => setIndex(i)}
              aria-label={`Nexian ${i + 1}`}
            />
          ))}
        </div>
      )}

    </div>
  );
}
