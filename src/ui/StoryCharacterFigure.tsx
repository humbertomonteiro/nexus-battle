import { useContext, useState } from "react";
import type { NexianElement } from "../core/types/Types";
import { humanArt, playerHumanArt } from "./nexianArt";
import { PlayerContext } from "../contexts/PlayerContext";
import { storyCharacterSize } from "./storyCharacterSize";
import NexianFigure from "./NexianFigure";
import { HumanIcon } from "./icons";
import styles from "./StoryCharacterFigure.module.css";

/**
 * Personagem da história em tela com nome (padrão Humberto
 * 30/12): quem fala ou é mencionado aparece — humano com o
 * recorte dele, nexian com a arte dele. Se a arte ainda não
 * foi aplicada (patch binário pendente), entra silhueta
 * honesta com nome: personagem nunca some da cena.
 */
const NEXIAN_LOOK: Record<string, { stage: number; element: NexianElement }> = {
  Ignis: { stage: 1, element: "fire" },
  Amber: { stage: 1, element: "light" },
  Storm: { stage: 1, element: "lightning" },
  Tharok: { stage: 3, element: "earth" },
  "Drakony Fugitivo": { stage: 2, element: "earth" },
  "Drakony Desconhecido": { stage: 1, element: "earth" },
  Drakony: { stage: 1, element: "earth" },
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
  /** Surge em cena descendo pegando fogo (Ignis no ritual). */
  arrival?: boolean;
  /** Brilha com a sinergia nascendo (Aren no vínculo). */
  glow?: boolean;
  className?: string;
}

export default function StoryCharacterFigure({
  name,
  active = false,
  flip = false,
  arrival = false,
  glow = false,
  className = "",
}: Props) {
  const player = useContext(PlayerContext)?.player;
  // Protagonista (31/12): nome e sexo escolhidos na criação —
  // masculino é o Aren, feminina é a alquimista dela.
  const isPlayer =
    name === "Aren Voss" || (player != null && name === player.name);
  const shownName = isPlayer && player ? player.name : name;
  // Rótulo com alcunha ativa (02/01); falas e textos da
  // história continuam com o nome salvo, sem reescrever.
  const labelName =
    isPlayer && player ? player.displayName : shownName;
  const human = isPlayer
    ? playerHumanArt(player?.humanGender ?? "male")
    : humanArt(name);
  const nexian =
    NEXIAN_LOOK[name] ??
    Object.entries(NEXIAN_LOOK).find(
      ([key]) => key.toLowerCase() === name.toLowerCase()
    )?.[1];
  const [artFailed, setArtFailed] = useState(false);
  const initials = name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("");
  return (
    <figure
      className={`${styles.figure} ${active ? styles.active : ""} ${
        arrival ? styles.arrival : ""
      } ${glow ? styles.glow : ""} ${className}`}
      data-story-character={shownName}
      data-size={storyCharacterSize(name)}
      data-active={active ? "true" : "false"}
      data-arrival={arrival ? "true" : "false"}
      data-glow={glow ? "true" : "false"}
    >
      {arrival && <span className={styles.arrivalAura} aria-hidden="true" />}
      {arrival && <span className={styles.arrivalFlames} aria-hidden="true" />}
      {glow && <span className={styles.glowAura} aria-hidden="true" />}
      {human && !artFailed ? (
        <img
          src={human}
          alt={labelName}
          draggable={false}
          className={`${styles.human} ${flip ? styles.flip : ""}`}
          onError={() => setArtFailed(true)}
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
        <div className={styles.silhouette} aria-hidden="true">
          <HumanIcon size={72} />
          <span className={styles.initials}>{initials}</span>
        </div>
      )}
      <figcaption className={styles.name}>{labelName}</figcaption>
    </figure>
  );
}
