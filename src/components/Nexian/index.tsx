import { useState } from "react";
import type { NexianProps } from "../../core/types/NexianTypes";

export default function Nexian({ nexian }: { nexian: NexianProps }) {
  const [stage, setStage] = useState("Basic");

  switch (nexian.stage) {
    case 1: {
      setStage("Basic");
      break;
    }
    case 2: {
      setStage("Advanced");
      break;
    }
    case 3: {
      setStage("Epic");
      break;
    }
    case 4: {
      setStage("Supreme");
      break;
    }
  }
  return (
    <div>
      <strong>
        <div>{nexian.race}</div>
      </strong>
      <h2>
        {nexian.name} - {stage}
      </h2>
      <span>Level: {nexian.level}</span>
      <span>Experiência: {nexian.exp}</span>
    </div>
  );
}
