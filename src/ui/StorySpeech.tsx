import type { CSSProperties } from "react";
import {
  storyCharactersInLine,
  type StoryDialogueLine,
} from "../core/services/StoryMode";
import StoryCharacterFigure from "./StoryCharacterFigure";
import styles from "./StorySpeech.module.css";

/**
 * Cena da história (revisão Humberto 30/12): primeiro o fundo
 * com o resumo na caixa; depois a conversa. Na conversa, o
 * balão fica ACIMA dos personagens e a cauda aponta para quem
 * está falando — nunca para baixo, onde não há ninguém.
 * Sem line, só o elenco em cena (fase do resumo).
 */
interface Props {
  line?: StoryDialogueLine | null;
  /** Elenco fixo da conversa/cena; padrão: quem a fala cita. */
  cast?: string[];
  /** Versão baixa para o fim de missão. */
  compact?: boolean;
  /** Personagem que surge em cena (Ignis no ritual). */
  arrivalName?: string;
  /** Personagem brilhando com a sinergia (Aren no vínculo). */
  glowName?: string;
}

export default function StorySpeech({
  line,
  cast,
  compact = false,
  arrivalName,
  glowName,
}: Props) {
  const characters = cast ?? (line ? storyCharactersInLine(line) : []);
  const speakerIndex = line ? Math.max(0, characters.indexOf(line.speaker)) : 0;
  const tailLeft =
    characters.length > 0
      ? ((speakerIndex + 0.5) / characters.length) * 100
      : 50;
  return (
    <div
      className={`${styles.speech} ${compact ? styles.compact : ""}`}
      data-story-speech={line?.speaker ?? "resumo"}
      data-count={characters.length}
      style={{ "--story-tail-left": `${tailLeft}%` } as CSSProperties}
    >
      {line && (
        <p className={styles.bubble} key={`${line.speaker}-${line.text}`}>
          <strong>{line.speaker}:</strong> “{line.text}”
        </p>
      )}
      <div className={styles.cast} aria-label="Personagens em cena">
        {characters.map((name, i) => (
          <StoryCharacterFigure
            key={name}
            name={name}
            active={!line || name === line.speaker}
            flip={i % 2 === 1}
            arrival={name === arrivalName}
            glow={name === glowName}
            className={styles.character}
          />
        ))}
      </div>
    </div>
  );
}
