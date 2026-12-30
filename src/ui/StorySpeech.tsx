import {
  storyCharactersInLine,
  type StoryDialogueLine,
} from "../core/services/StoryMode";
import StoryCharacterFigure from "./StoryCharacterFigure";
import styles from "./StorySpeech.module.css";

/**
 * Fala da história FORA e ACIMA da caixa narrativa (Humberto
 * 30/12): personagens em cena sobre a caixa e o balão de fala
 * encostando na borda superior dela — nunca diálogo no meio
 * do box. Quem fala em destaque, mencionado ao lado, com nome.
 * Usado no prólogo, no diálogo pré-batalha e no fim de missão.
 */
interface Props {
  line: StoryDialogueLine;
  /** Elenco fixo da cena (prólogo); padrão: quem a fala cita. */
  cast?: string[];
  /** Versão baixa para o fim de missão. */
  compact?: boolean;
}

export default function StorySpeech({ line, cast, compact = false }: Props) {
  const characters = cast ?? storyCharactersInLine(line);
  return (
    <div
      className={`${styles.speech} ${compact ? styles.compact : ""}`}
      data-story-speech={line.speaker}
    >
      <div className={styles.cast} aria-label="Personagens em cena">
        {characters.map((name, i) => (
          <StoryCharacterFigure
            key={name}
            name={name}
            active={name === line.speaker}
            flip={i % 2 === 1}
            className={styles.character}
          />
        ))}
      </div>
      <p className={styles.bubble}>
        <strong>{line.speaker}:</strong> “{line.text}”
      </p>
    </div>
  );
}
