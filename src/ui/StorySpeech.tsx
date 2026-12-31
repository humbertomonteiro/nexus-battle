import { useContext, type CSSProperties } from "react";
import {
  personalizeStoryLine,
  storyCharactersInLine,
  storyPlayerName,
  type StoryDialogueLine,
} from "../core/services/StoryMode";
import { PlayerContext } from "../contexts/PlayerContext";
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
  // Nome escolhido na criação vale na história (31/12): o
  // roteiro diz Aren Voss, em tela entra o nome do jogador.
  const player = useContext(PlayerContext)?.player;
  const shownLine = line ? personalizeStoryLine(line, player?.name) : null;
  const characters = (
    cast ?? (line ? storyCharactersInLine(line) : [])
  ).map((name) => storyPlayerName(name, player?.name));
  const speakerIndex = shownLine
    ? Math.max(0, characters.indexOf(shownLine.speaker))
    : 0;
  const tailLeft =
    characters.length > 0
      ? ((speakerIndex + 0.5) / characters.length) * 100
      : 50;
  return (
    <div
      className={`${styles.speech} ${compact ? styles.compact : ""}`}
      data-story-speech={shownLine?.speaker ?? "resumo"}
      data-count={characters.length}
      style={{ "--story-tail-left": `${tailLeft}%` } as CSSProperties}
    >
      {shownLine && (
        <p
          className={styles.bubble}
          key={`${shownLine.speaker}-${shownLine.text}`}
        >
          <strong>{shownLine.speaker}:</strong> “{shownLine.text}”
        </p>
      )}
      <div className={styles.cast} aria-label="Personagens em cena">
        {characters.map((name, i) => (
          <StoryCharacterFigure
            key={name}
            name={name}
            active={!shownLine || name === shownLine.speaker}
            flip={i % 2 === 1}
            arrival={name === storyPlayerName(arrivalName ?? "", player?.name)}
            glow={name === storyPlayerName(glowName ?? "", player?.name)}
            className={styles.character}
          />
        ))}
      </div>
    </div>
  );
}
