import type { NexianElement } from "../core/types/Types";
import { humanArt } from "./nexianArt";
import NexianFigure from "./NexianFigure";
import { HumanIcon } from "./icons";
import styles from "./StoryCharacterFigure.module.css";

/**
 * Personagem da história em tela com nome (padrão Humberto
 * 30/12): quem fala ou é mencionado aparece — humano com o
 * recorte dele, nexian com a arte dele. Quem fala vem em
 * destaque (active), mencionado vem menor ao lado.
 */
const NEXIAN_LOOK: Record<string, { stage: number; element: NexianElement }> = {
  Ignis: { stage: 1, element: "fire" },
  Amber: { stage: 1, element: "light" },
  Storm: { stage: 1, element: "lightning" },
  Tharok: { stage: 3, element: "earth" },
  "Drakony Fugitivo": { stage: 2, element: "earth" },
  Lykara: { stage: 1, element: "forest" },
  Varkoth: { stage: 1, element: "darkness" },
  Mentis: { stage: 1, element: "wind" },
  Sylphira: { stage: 1, element: "light" },
  Jeneryn: { stage: 1, element: "earth" },
};

interface Props {
  name: string;
  /** Quem está falando: maior e aceso. */
  active?: boolean;
  flip?: boolean;
  className?: string;
}

export default function StoryCharacterFigure({
  name,
  active = false,
  flip = false,
  className = "",
}: Props) {
  const human = humanArt(name);
  const nexian = NEXIAN_LOOK[name];
  return (
    <figure
      className={`${styles.figure} ${active ? styles.active : ""} ${className}`}
      data-story-character={name}
      data-active={active ? "true" : "false"}
    >
      {human ? (
        <img
          src={human}
          alt={name}
          draggable={false}
          className={`${styles.human} ${flip ? styles.flip : ""}`}
          onError={(e) => {
            e.currentTarget.style.visibility = "hidden";
          }}
        />
      ) : nexian ? (
        <NexianFigure
          name={name}
          stage={nexian.stage}
          element={nexian.element}
          flip={flip}
          className={styles.nexian}
        />
      ) : (
        // Sem arte ainda (O Renegado, Fase 12): silhueta honesta
        // com nome, nunca arte de outro personagem.
        <div className={styles.silhouette} aria-hidden="true">
          <HumanIcon size={72} />
        </div>
      )}
      <figcaption className={styles.name}>{name}</figcaption>
    </figure>
  );
}
