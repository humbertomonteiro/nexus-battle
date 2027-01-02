import { useState } from "react";
import type { Player } from "../core/entities/Player";
import {
  BUILD_DEFINITIONS,
  GRADE_ROMAN,
  type BuildPiece,
} from "../core/services/AlchemistBuilds";
import type { DevBuildGrade } from "../core/services/DevBuildTest";
import GameButton from "./GameButton";
import { SlotIcon } from "./icons";
import styles from "./DevBuildTestControl.module.css";

/**
 * Painel DEV das builds: escolhe peça/grau, monta deck
 * temporário em memória e limpa sem tocar no save real.
 */
export default function DevBuildTestControl({
  player,
  onChange,
}: {
  player: Player;
  onChange: () => void;
}) {
  const current = player.devBuildTest;
  const [piece, setPiece] = useState<BuildPiece>(current?.piece ?? "shield");
  const [grade, setGrade] = useState<DevBuildGrade>(current?.grade ?? 1);

  if (!player.devAllCards) return null;

  const definition = BUILD_DEFINITIONS.find((item) => item.piece === piece)!;
  const active = player.activeBuild;

  return (
    <section
      className={styles.panel}
      aria-label="Teste DEV de builds"
      data-dev-build-test=""
    >
      <div className={styles.head}>
        <strong>Teste DEV de builds</strong>
        <span>Sem recompensa nem save</span>
      </div>

      <div className={styles.pieces} role="group" aria-label="Peça da build">
        {BUILD_DEFINITIONS.map((item) => (
          <button
            key={item.piece}
            type="button"
            className={`${styles.choice} ${piece === item.piece ? styles.selected : ""}`}
            aria-pressed={piece === item.piece}
            onClick={() => setPiece(item.piece)}
          >
            <SlotIcon slot={item.slot} size={20} />
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      <div className={styles.row}>
        <div className={styles.grades} role="group" aria-label="Grau da build">
          {([1, 2, 3] as DevBuildGrade[]).map((item) => (
            <button
              key={item}
              type="button"
              className={`${styles.grade} ${grade === item ? styles.selected : ""}`}
              aria-pressed={grade === item}
              onClick={() => setGrade(item)}
            >
              {GRADE_ROMAN[item]}
            </button>
          ))}
        </div>
        <span className={styles.nickname}>
          {definition.nicknames[grade - 1]}
        </span>
      </div>

      <div className={styles.actions}>
        <GameButton
          variant="primary"
          small
          onClick={() => {
            if (player.setDevBuildTest(piece, grade)) onChange();
          }}
        >
          Aplicar teste
        </GameButton>
        <GameButton
          variant="ghost"
          small
          disabled={!current}
          onClick={() => {
            player.clearDevBuildTest();
            onChange();
          }}
        >
          Limpar teste
        </GameButton>
      </div>

      <p className={styles.status} role="status">
        {current && active
          ? `Ativo: ${active.nickname} · grau ${GRADE_ROMAN[active.grade]}. Entre no treino para testar.`
          : "Escolha peça e grau, aplique e entre no treino."}
      </p>
    </section>
  );
}
