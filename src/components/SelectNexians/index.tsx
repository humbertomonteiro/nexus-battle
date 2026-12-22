import { useState } from "react";
import type { PlayerProps } from "../../core/entities/Player";

export default function SelectNexians() {
  const [player1, setPlayer1] = useState<PlayerProps | {}>({});
  const [player2, setPlayer2] = useState<PlayerProps | {}>({});
  return <div>{}</div>;
}
