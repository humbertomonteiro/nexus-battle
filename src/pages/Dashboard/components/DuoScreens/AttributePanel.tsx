import { useState } from "react";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import {
  breaksReached,
  lockCapacity,
  nextBreak,
  TRAINABLE_STATS,
  TRAINING,
  type TrainableStat,
} from "../../../../core/services/AttributeTraining";
import HelpTip from "../../../../ui/HelpTip";
import styles from "./AttributePanel.module.css";

/**
 * Attribute training (Humberto, 25/12): each attribute in a pile
 * with its life bar toward the breaks. Locks open/close on click;
 * a closed lock protects the attribute and raises the vigor cost.
 * Every pile shows what is the nexian's own, what comes from the
 * alchemist's points, what training recorded, and what the next
 * session can gain or lose from that floor.
 */

const LABELS: Record<TrainableStat, string> = {
  hpMax: "HP",
  physicalAtk: "ATK Físico",
  elementalAtk: "ATK Elemental",
  def: "Defesa",
  vel: "Velocidade",
  resistance: "Resistência",
  critical: "Crítico",
  accuracy: "Precisão",
};

function LockIcon({ closed }: { closed: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <rect x="5" y="11" width="14" height="9" rx="2" />
      {closed ? (
        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
      ) : (
        <path d="M8 11V8a4 4 0 0 1 7.5-2" />
      )}
      <circle cx="12" cy="15.5" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

const signed = (value: number) => (value > 0 ? `+${value}` : `${value}`);

export default function AttributePanel({
  player,
  createPlayer,
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
}) {
  const [notice, setNotice] = useState<string | null>(null);
  const [deltas, setDeltas] = useState<Record<TrainableStat, number> | null>(
    null
  );
  const nexian = player.activeNexian;
  const training = player.attributeTraining;
  const cost = player.attributeTrainingCost;
  const vigor = player.economy.materials[TRAINING.materialId] ?? 0;
  const capacity = lockCapacity(training);
  const human = player.humanStats;

  const humanBonus = (stat: TrainableStat): number =>
    stat === "accuracy"
      ? human.accuracy
      : stat === "resistance"
        ? human.resistance
        : stat === "critical"
          ? human.critical
          : 0;

  const train = () => {
    const result = player.trainAttributes();
    if (!result.ok) {
      setNotice(result.reason);
      setDeltas(null);
      return;
    }
    setDeltas(result.deltas);
    const ups = TRAINABLE_STATS.filter((s) => result.deltas[s] > 0).length;
    const downs = TRAINABLE_STATS.filter((s) => result.deltas[s] < 0).length;
    setNotice(
      `Treino feito por ${result.cost} de vigor: ${ups} subiu, ${downs} desceu.`
    );
    createPlayer(player.toProps());
  };

  const toggleLock = (stat: TrainableStat) => {
    const result = player.toggleAttributeLock(stat);
    if (!result.ok) {
      setNotice(result.reason);
      return;
    }
    setNotice(
      training.locked.includes(stat)
        ? `${LABELS[stat]} destrancado: volta a subir e descer no treino.`
        : `${LABELS[stat]} trancado no break: protegido, e o treino fica mais caro.`
    );
    createPlayer(player.toProps());
  };

  const missPercent = Math.min(
    50,
    Math.max(
      0,
      (100 - (nexian.stats.accuracy + training.bonus.accuracy + human.accuracy)) *
        0.7
    )
  );
  const dodgePercent = Math.min(
    50,
    0.34 *
      (nexian.stats.vel + training.bonus.vel) *
      (1 + nexian.level / 100)
  );
  const fmt = (value: number) => value.toFixed(1).replace(".", ",");

  return (
    <div className={styles.panel}>
      <div className={styles.headRow}>
        <h3 className={styles.title}>Atributos</h3>
        <HelpTip label="Como funciona o treinamento de atributos">
          <strong>Treinamento de atributos.</strong> Cada treino gasta
          Cristal de Vigor e rola sorte em todo atributo destrancado:
          pode subir, ficar ou descer. A barra de cada pilha é o life
          até os breaks. Ao chegar a um break, clique no cadeado para
          trancar: o atributo fica protegido, não sobe nem desce, e
          cada cadeado fechado deixa o próximo treino mais caro.
          Começa com 1 cadeado; trancando um break, abre o próximo.
          Dar break em todos é o caminho longo da build do Nexian.
        </HelpTip>
      </div>
      <p className={styles.subtitle}>
        Treine com Cristal de Vigor · tranque os breaks
      </p>

      <div className={styles.actionRow}>
        <span className={styles.vigor}>
          Cristal de Vigor ×{vigor}
          {player.devAllCards ? " (DEV)" : ""}
        </span>
        <span className={styles.locksInfo}>
          Cadeados {training.locked.length}/{capacity}
        </span>
        <button
          type="button"
          className={styles.trainButton}
          disabled={vigor < cost}
          onClick={train}
        >
          Treinar · {cost} de vigor
        </button>
      </div>
      {notice && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}

      <div className={styles.piles}>
        {TRAINABLE_STATS.map((stat) => {
          const base = nexian.stats[stat];
          const bonus = training.bonus[stat];
          const fromHuman = humanBonus(stat);
          const total = base + bonus + fromHuman;
          const cap = TRAINING.cap[stat];
          const step = TRAINING.step[stat];
          const locked = training.locked.includes(stat);
          const reached = breaksReached(training, stat);
          const upcoming = nextBreak(training, stat);
          const lifePercent = Math.max(
            0,
            Math.min(100, (bonus / cap) * 100)
          );
          const delta = deltas?.[stat] ?? 0;
          return (
            <div
              key={stat}
              className={`${styles.pile} ${locked ? styles.pileLocked : ""}`}
            >
              <div className={styles.pileHead}>
                <span className={styles.pileLabel}>{LABELS[stat]}</span>
                <button
                  type="button"
                  className={`${styles.lockButton} ${locked ? styles.lockClosed : ""}`}
                  aria-pressed={locked}
                  aria-label={
                    locked
                      ? `Destrancar ${LABELS[stat]}`
                      : `Trancar ${LABELS[stat]} no break`
                  }
                  title={
                    locked
                      ? "Trancado: protegido do treino"
                      : reached > 0
                        ? "Break alcançado: clique para trancar"
                        : "Chegue a um break para trancar"
                  }
                  onClick={() => toggleLock(stat)}
                >
                  <LockIcon closed={locked} />
                </button>
              </div>
              <span className={styles.pileTotal}>
                {total}
                {delta !== 0 && (
                  <span
                    className={delta > 0 ? styles.deltaUp : styles.deltaDown}
                  >
                    {" "}
                    {signed(delta)}
                  </span>
                )}
              </span>
              <span className={styles.pileOrigin}>
                Nexian {base} · Treino {signed(bonus)}
                {fromHuman > 0 ? ` · Alquimista +${fromHuman}` : ""}
              </span>
              <span
                className={styles.lifeBar}
                role="img"
                aria-label={`Life de treino de ${LABELS[stat]}: ${bonus} de ${cap}, ${reached} break(s)`}
              >
                <span
                  className={styles.lifeFill}
                  style={{ width: `${lifePercent}%` }}
                />
                {TRAINING.breakPercents.map((percent) => (
                  <span
                    key={percent}
                    className={`${styles.breakTick} ${
                      bonus >= Math.ceil((cap * percent) / 100)
                        ? styles.breakTickHit
                        : ""
                    }`}
                    style={{ left: `${percent}%` }}
                  />
                ))}
              </span>
              <span className={styles.pileMeta}>
                {locked
                  ? `Trancado · break ${reached}/4`
                  : upcoming !== null
                    ? `Próximo break +${upcoming} · treino ${signed(step)}/${signed(-step)}`
                    : `Break máximo · treino ${signed(-step)} se cair`}
              </span>
            </div>
          );
        })}
      </div>

      <p className={styles.footerNote}>
        Erro final {fmt(missPercent)}% · Esquiva {fmt(dodgePercent)}% ·
        Crítico 1,5× até 50% · Defesa até 50
      </p>
    </div>
  );
}
