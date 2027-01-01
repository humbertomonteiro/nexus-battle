import GameButton from "./GameButton";
import StoryCharacterFigure from "./StoryCharacterFigure";
import { HUMAN_STAT_POINTS_PER_LEVEL } from "../core/entities/Human";
import styles from "./StoryManualGuide.module.css";

/**
 * Primeira ida ao início com tutorial (Humberto, 31/12):
 * Edran explica os pontos — subir de nível ganha pontos do
 * humano, distribuídos no botão Pontos do início, e cada
 * ponto amplifica o nexian em batalha.
 */
export default function StoryPointsGuide({
  playerName,
  onDone,
}: {
  playerName: string;
  onDone: () => void;
}) {
  return (
    <div className={styles.guide} data-story-points-guide="">
      <StoryCharacterFigure
        name="Edran Veyl"
        active
        className={styles.figure}
      />
      <div className={styles.bubble}>
        <p className={styles.text} data-story-points-line="">
          <strong>Edran Veyl:</strong> {playerName}, repare nos seus
          pontos. Cada nível que seu nexian sobe rende{" "}
          {HUMAN_STAT_POINTS_PER_LEVEL} pontos do humano para você
          distribuir no botão <strong>Pontos</strong>, aqui no início.
          Cada ponto fortalece um atributo e amplifica seu parceiro em
          batalha — escolha onde investir.
        </p>
        <GameButton variant="primary" onClick={onDone}>
          Entendi
        </GameButton>
      </div>
    </div>
  );
}
