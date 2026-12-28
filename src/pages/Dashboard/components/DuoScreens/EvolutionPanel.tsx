import { useEffect, useRef, useState } from "react";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import { materialById } from "../../../../core/services/Economy";
import {
  NEX_OVERLOAD,
  applyIgnisStageDelta,
  permanentEvolutionCost,
} from "../../../../core/services/NexianEvolution";
import { unlockedSkillSlots } from "../../../../core/services/Skills";
import DecisionPopup from "../../../../ui/DecisionPopup";
import DevLevelControl from "../../../../ui/DevLevelControl";
import GameButton from "../../../../ui/GameButton";
import HelpTip from "../../../../ui/HelpTip";
import { handleNexianArtError, nexianArt } from "../../../../ui/nexianArt";
import { playBattleSound, unlockAudio } from "../../../../ui/battleSounds";
import {
  CoinIcon,
  CrownIcon,
  ElementIcon,
  MaterialIcon,
  PeopleIcon,
  SparkIcon,
  StatIcon,
} from "../../../../ui/icons";
import { STAT_LABELS } from "../../../../ui/labels";
import styles from "./EvolutionPanel.module.css";

/**
 * Evolução permanente (Fase 8, Humberto 28/12): só o Ignis por
 * enquanto. Arte atual -> próxima, stats antes/depois, custo com
 * "você tem", confirmação (irreversível) e revelação com aura e
 * som. Pouca escrita: ícone + número; regra atrás do "?".
 */

const STAT_ORDER = [
  "hpMax",
  "physicalAtk",
  "elementalAtk",
  "def",
  "vel",
  "critical",
  "resistance",
  "accuracy",
] as const;

export default function EvolutionPanel({
  player,
  createPlayer,
  onEvolutionFx,
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
  /** Animação no nexian da esquerda: vem à frente, evolui, volta. */
  onEvolutionFx?: (fromStage: number, toStage: number) => void;
}) {
  const nexian = player.activeNexian;
  const stage = nexian.permanentStage;
  const cost = permanentEvolutionCost(nexian.name, stage);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [revealedStage, setRevealedStage] = useState<number | null>(null);
  const revealTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (revealTimer.current) window.clearTimeout(revealTimer.current);
    },
    []
  );

  if (nexian.name !== "Ignis") {
    return (
      <div className={styles.panel}>
        <div className={styles.headRow}>
          <h3 className={styles.title}>Evolução</h3>
        </div>
        <DevLevelControl player={player} createPlayer={createPlayer} />
        <div className={styles.maxBox}>
          <SparkIcon size={34} />
          <p>
            Evolução permanente ainda só existe para o Ignis. {nexian.name}{" "}
            evolui temporariamente em batalha com sinergia 100.
          </p>
        </div>
      </div>
    );
  }

  const nextStats = cost
    ? applyIgnisStageDelta(nexian.stats, stage, cost.stage)
    : null;
  const missing: string[] = [];
  if (cost) {
    if (nexian.level < cost.level)
      missing.push(`nível ${cost.level} (você está no ${nexian.level})`);
    if (player.economy.coins < cost.coins)
      missing.push(
        `${cost.coins - player.economy.coins} moedas (você tem ${player.economy.coins})`
      );
    for (const material of cost.materials) {
      const owned = player.economy.materials[material.materialId] ?? 0;
      if (owned < material.quantity)
        missing.push(
          `${materialById(material.materialId)?.name ?? material.materialId} ×${material.quantity} (você tem ${owned})`
        );
    }
  }
  const canEvolve = Boolean(cost) && missing.length === 0;

  const evolve = () => {
    setConfirming(false);
    unlockAudio();
    const result = player.evolveActiveNexian();
    if (!result.ok) {
      setMessage(result.reason);
      return;
    }
    onEvolutionFx?.(stage, result.stage);
    createPlayer(player.toProps());
    setMessage(null);
    setRevealedStage(result.stage);
    playBattleSound("evolution");
    if (revealTimer.current) window.clearTimeout(revealTimer.current);
    revealTimer.current = window.setTimeout(
      () => setRevealedStage(null),
      3400
    );
  };

  return (
    <div className={styles.panel}>
      <div className={styles.headRow}>
        <h3 className={styles.title}>Evolução</h3>
        <span className={styles.stageChip}>
          Estágio {stage}
          {cost ? ` → ${cost.stage}` : " · máximo"}
          {player.devAllCards ? " · DEV" : ""}
        </span>
        <HelpTip label="Como funciona a evolução permanente" align="right">
          Evoluir é <strong>garantido e irreversível</strong>: nível,
          itens e moedas da tela, sem chance de falha e sem joia.
          Nível, EXP, treino, pontos, habilidades, relíquias e deck
          ficam — só o estágio, a arte e os stats base sobem.
          Habilidades: estágio 1 abre 2, estágio 2 abre 3, estágio 3
          abre 4. Em batalha, sinergia 100 usa o próximo estágio por
          2 rounds; no estágio 4 vira <strong>Sobrecarga Nex</strong>{" "}
          (+15% atk, +10% def, +5 crítico/resistência), uma vez por
          batalha, e a sinergia cai para 30. Os itens de Drakony vêm
          das áreas da história depois; por enquanto só o DEV
          fornece para testar, sem tocar no save real.
        </HelpTip>
      </div>

      <DevLevelControl player={player} createPlayer={createPlayer} />

      <section
        className={styles.stagesBox}
        aria-label={`Estágios de ${nexian.name}: atual ${stage}, futuros em silhueta`}
      >
        <div className={styles.stagesRow}>
          {[1, 2, 3, 4].map((stageOption) => {
            const reached = stageOption <= stage;
            const current = stageOption === stage;
            const next = cost?.stage === stageOption;
            return (
              <figure
                key={stageOption}
                className={`${styles.stageFigure} ${
                  current ? styles.stageCurrent : ""
                } ${next ? styles.stageNext : ""}`}
                data-stage={stageOption}
                data-stage-state={
                  current ? "current" : reached ? "reached" : "silhouette"
                }
                aria-label={
                  current
                    ? `Estágio ${stageOption}, atual`
                    : reached
                      ? `Estágio ${stageOption}, alcançado`
                      : `Estágio ${stageOption}, ainda não alcançado`
                }
              >
                <img
                  src={nexianArt(nexian.name, stageOption)}
                  onError={(event) =>
                    handleNexianArtError(event, nexian.name)
                  }
                  alt=""
                  draggable={false}
                  className={`${styles.stageArt} ${
                    reached ? "" : styles.stageSilhouette
                  }`}
                />
                <figcaption>
                  <span>Estágio {stageOption}</span>
                  {(current || next) && (
                    <small>{current ? "atual" : "próximo"}</small>
                  )}
                </figcaption>
              </figure>
            );
          })}
        </div>
        {!cost && (
          <div className={styles.maxNote}>
            <CrownIcon size={22} />
            <strong>Estágio máximo</strong>
            <span>
              {NEX_OVERLOAD.name}: sinergia 100 · +15% atk · +10% def ·
              +5 crítico/resistência · 2 rounds
            </span>
          </div>
        )}
      </section>

      {cost && nextStats && (
        <>
          <section
            className={styles.statsBox}
            aria-label={`Stats do estágio ${stage} para o ${cost.stage}`}
          >
            <h4 className={styles.boxTitle}>Stats</h4>
            <div className={styles.statsGrid} role="table">
            {STAT_ORDER.map((stat) => {
              const before = nexian.stats[stat];
              const after = nextStats[stat];
              return (
                <div key={stat} className={styles.statCell} role="row">
                  <span className={styles.statIcon}>
                    <StatIcon stat={stat} size={17} />
                  </span>
                  <span className={styles.statText}>
                    <span className={styles.statLabel}>
                      {STAT_LABELS[stat]}
                    </span>
                    <span className={styles.statValues}>
                    {before} <span aria-hidden="true">→</span>{" "}
                    <strong>{after}</strong>
                      {after !== before && <em>+{after - before}</em>}
                    </span>
                  </span>
                </div>
              );
            })}
            </div>
          </section>

          <section
            className={styles.requirementsBox}
            aria-label="Para evoluir"
          >
            <h4 className={styles.boxTitle}>Para evoluir</h4>
            <div className={styles.costList}>
            <span
              className={`${styles.costItem} ${
                nexian.level >= cost.level ? "" : styles.costMissing
              }`}
            >
              <SparkIcon size={15} />
              Nv. {cost.level} · você está no {nexian.level}
            </span>
            <span
              className={`${styles.costItem} ${
                player.economy.coins >= cost.coins
                  ? ""
                  : styles.costMissing
              }`}
            >
              <CoinIcon size={15} />
              {cost.coins} moedas · você tem {player.economy.coins}
            </span>
            {cost.materials.map((material) => {
              const def = materialById(material.materialId);
              const owned =
                player.economy.materials[material.materialId] ?? 0;
              return (
                <span
                  key={material.materialId}
                  className={`${styles.costItem} ${
                    owned >= material.quantity ? "" : styles.costMissing
                  }`}
                  title={def?.purpose}
                >
                  {def?.family === "evolution" ? (
                    <PeopleIcon people="drakony" size={15} />
                  ) : def?.element ? (
                    <ElementIcon element={def.element} size={15} />
                  ) : (
                    <MaterialIcon size={15} />
                  )}
                  {def?.name ?? material.materialId} ×{material.quantity} ·
                  você tem {owned}
                </span>
              );
            })}
            <span className={styles.costItem}>
              <SparkIcon size={15} />
              Habilidades {unlockedSkillSlots(stage)} →{" "}
              {unlockedSkillSlots(cost.stage)}
            </span>
            </div>

          {missing.length > 0 && (
            <p className={styles.missing} role="status">
              Falta: {missing.join(" · ")}
            </p>
          )}
          {message && (
            <p className={styles.missing} role="status">
              {message}
            </p>
          )}
          </section>

          <GameButton
            variant="primary"
            className={styles.evolveButton}
            disabled={!canEvolve}
            onClick={() => setConfirming(true)}
          >
            Evoluir
          </GameButton>
        </>
      )}

      {revealedStage && (
        <p className={styles.revealed} role="status">
          {nexian.name} evoluiu para o estágio {revealedStage}!
        </p>
      )}

      {confirming && cost && (
        <DecisionPopup
          title={`Evoluir ${nexian.name} para o estágio ${cost.stage}?`}
          text={`Custa ${cost.coins} moedas e ${cost.materials
            .map(
              (material) =>
                `${materialById(material.materialId)?.name ?? material.materialId} ×${material.quantity}`
            )
            .join(", ")}. É garantido, mas irreversível — não dá para voltar ao estágio ${stage}.`}
          confirmLabel="Evoluir"
          cancelLabel="Voltar"
          onCancel={() => setConfirming(false)}
          onConfirm={evolve}
        />
      )}
    </div>
  );
}
