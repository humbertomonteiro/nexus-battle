import { useState } from "react";
import type { Player } from "../../../../core/entities/Player";
import { buildSummary, type BuildStatRow } from "../../../../core/services/BuildSummary";
import { formatStatValue } from "../../../../core/services/SoftCaps";
import { peoplePassives } from "../../../../data/PeoplePassives";
import HelpTip from "../../../../ui/HelpTip";
import {
  DeckIcon,
  ElementIcon,
  GradeIcon,
  PeopleIcon,
  SparkIcon,
  StatIcon,
  SwordsIcon,
  TargetIcon,
} from "../../../../ui/icons";
import {
  ELEMENT_LABELS,
  PASSIVE_LABELS,
  PEOPLE_LABELS,
  STAT_LABELS,
} from "../../../../ui/labels";
import styles from "./ProgressPanel.module.css";

/**
 * Progresso (Humberto, 28/12): stats do nexian sem buff, o que
 * cada build adiciona (habilidades, relíquias, pontos e treino)
 * e o final antes dos efeitos de batalha. Pouca escrita: ícone
 * por origem, número ao lado; explicação atrás do "?".
 */

const signed = (value: number) => (value > 0 ? `+${value}` : `${value}`);

/** Explicação curta de cada stat (Humberto, 28/12): clicar na
 * linha do Progresso abre embaixo o que o stat faz na batalha,
 * com a faixa do teto suave quando ela existe. */
const STAT_HELP: Record<BuildStatRow["stat"], string> = {
  hpMax:
    "Vida máxima. Chegou a 0, o nexian cai. Sem teto suave: HP empilhado vale cheio.",
  physicalAtk:
    "Dano do golpe físico, do Revestimento e da Propulsão. Ignora Resistência e é contato: dispara Dreno e Veneno. Construção e Propulsão usam o maior número entre ATK físico e elemental, com o tipo fixo da categoria. Bônus percentual total vale cheio até +20%, metade de +20 a +40%, teto efetivo +30%.",
  elementalAtk:
    "Dano da Projeção, da Construção e da Manipulação. Tem vantagem de elemento e chance de efeito, mas a Resistência do alvo reduz. Construção e Propulsão usam o maior número entre ATK físico e elemental, com o tipo fixo da categoria. Bônus percentual total vale cheio até +20%, metade de +20 a +40%, teto efetivo +30%.",
  def:
    "Reduz dano físico e elemental na porcentagem efetiva. Teto suave: até 30 vale cheio, 31–45 vale metade e acima vale um quarto; redução máxima de 50%.",
  vel:
    "Manda na ordem do turno com o valor cheio e na esquiva: 0,34 × Velocidade × (1 + nível/100). Dobro efetivo do oponente mais lento dá ação extra, 1 por round e com sinergia pela metade; no cálculo da ação extra, bônus acima de +30% da base vale metade.",
  accuracy:
    "100 é o normal. Abaixo de 100, cada ponto soma 0,7% de chance de errar. Acima de 100, cada ponto cancela 1 de Velocidade do alvo só no desvio natural, sem reduzir essa parcela a menos da metade. Não afeta passiva de desvio nem reação das perneiras. Teto efetivo 120.",
  critical:
    "Chance efetiva de crítico, que causa 1,5× o dano. Teto suave: até 20 vale cheio, 21–35 vale metade e 36–50 vale um quarto.",
  resistance:
    "Reduz só dano elemental: metade dos pontos vira redução e também amolece a vantagem de elemento. Teto suave na redução: até 10% vale cheia, 10–20% vale metade e 20–30% vale um quarto. Dano físico ignora Resistência.",
};

function OriginChips({ row }: { row: BuildStatRow }) {
  // Chip de buff clicável (Humberto, 28/12): clicar mostra
  // pequeno de onde vem o buff, clicar de novo esconde.
  const [openKey, setOpenKey] = useState<string | null>(null);
  const chips: { key: string; label: string; icon: React.ReactNode; text: string }[] = [];
  if (row.skillFixed || row.skillPercent)
    chips.push({
      key: "skill",
      label: "Habilidades",
      icon: <SparkIcon size={13} />,
      text: `${row.skillFixed ? signed(row.skillFixed) : ""}${row.skillPercent ? ` +${row.skillPercent}%` : ""}`.trim(),
    });
  if (row.relicFixed || row.relicPercent)
    chips.push({
      key: "relic",
      label: "Relíquias",
      icon: <GradeIcon size={13} />,
      text: `${row.relicFixed ? signed(row.relicFixed) : ""}${row.relicPercent ? ` +${row.relicPercent}%` : ""}`.trim(),
    });
  if (row.points)
    chips.push({
      key: "points",
      label: "Pontos",
      icon: <TargetIcon size={13} />,
      text: signed(row.points),
    });
  if (row.training)
    chips.push({
      key: "training",
      label: "Treinamento",
      icon: <SwordsIcon size={13} />,
      text: signed(row.training),
    });
  if (!chips.length) return <span className={styles.noBuild}>—</span>;
  return (
    <span className={styles.origins}>
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          className={`${styles.originChip} ${openKey === chip.key ? styles.originChipOpen : ""}`}
          title={`${chip.label}: ${chip.text}`}
          aria-label={`${chip.label} ${chip.text}`}
          aria-pressed={openKey === chip.key}
          onClick={() => setOpenKey(openKey === chip.key ? null : chip.key)}
        >
          {chip.icon}
          {chip.text}
          {openKey === chip.key && (
            <span className={styles.originFrom}>· {chip.label}</span>
          )}
        </button>
      ))}
    </span>
  );
}

export default function ProgressPanel({ player }: { player: Player }) {
  const [openStat, setOpenStat] = useState<BuildStatRow["stat"] | null>(null);
  const nexian = player.activeNexian;
  const summary = buildSummary(player);
  const expNeeded = nexian.level * 50 + 100;
  const atLevelCap = nexian.level >= 80;
  const expPercent = atLevelCap
    ? 100
    : Math.min(100, (nexian.exp / expNeeded) * 100);
  const elements = [nexian.element, nexian.secondaryElement].filter(
    (element): element is NonNullable<typeof element> => Boolean(element)
  );
  const nextEvolution = nexian.evolutionRequirements.find(
    (requirement) => requirement.stage > nexian.stage
  );
  const relicEffects: string[] = [];
  if (summary.relics.synergyGainPercent)
    relicEffects.push(`+${summary.relics.synergyGainPercent}% sinergia`);
  if (summary.relics.manaBonus)
    relicEffects.push(`+${summary.relics.manaBonus} mana inicial`);
  if (summary.relics.weaponCardPercent)
    relicEffects.push(`+${summary.relics.weaponCardPercent}% armas`);
  if (summary.relics.armorCardPercent)
    relicEffects.push(`+${summary.relics.armorCardPercent}% armaduras`);
  if (summary.relics.allCardPercent)
    relicEffects.push(`+${summary.relics.allCardPercent}% cards`);
  if (summary.relics.cardDurationBonus)
    relicEffects.push(`+${summary.relics.cardDurationBonus} duração`);

  return (
    <div className={styles.panel}>
      <div className={styles.headRow}>
        <h3 className={styles.title}>Progresso</h3>
        <span className={styles.powerChip} title="Poder da build">
          <SwordsIcon size={15} />
          Poder {summary.power}
        </span>
        <HelpTip label="Como ler o progresso" align="right">
          <strong>Base</strong> é o stat do nexian sem buff.{" "}
          <strong>Build</strong> mostra a origem de cada bônus:
          habilidades, relíquias, pontos e treinamento.{" "}
          <strong>Final</strong> é base + build, antes de cards,
          sinergia e efeitos da batalha. Quando aparece{" "}
          <strong>bruto → efetivo</strong>, o teto suave amoleceu o
          excesso: Defesa/Crítico/Resistência e o % de ATK valem
          menos depois da faixa cheia, Precisão para em 120
          (excesso cancela vel no desvio natural) e a ação extra amolece o bônus
          de Velocidade acima de +30% da base. Poder resume a
          build para comparar montagens do mesmo nexian.
        </HelpTip>
      </div>

      <div className={styles.identityRow}>
        <span className={styles.identityChip}>
          <PeopleIcon people={nexian.people} size={16} />
          {PEOPLE_LABELS[nexian.people]} · {PASSIVE_LABELS[nexian.people]}
          <HelpTip label={`Como funciona a passiva ${PASSIVE_LABELS[nexian.people]}`}>
            <strong>
              {PEOPLE_LABELS[nexian.people]} — {PASSIVE_LABELS[nexian.people]}
            </strong>{" "}
            {peoplePassives[nexian.people].description}
          </HelpTip>
        </span>
        {elements.map((element) => (
          <span key={element} className={styles.identityChip}>
            <ElementIcon element={element} size={16} />
            {ELEMENT_LABELS[element]}
          </span>
        ))}
        <span className={styles.identityChip}>
          Estágio {nexian.stage}
          {nextEvolution
            ? ` → ${nextEvolution.stage} no Nv. ${nextEvolution.level}${nextEvolution.drop ? ` · ${nextEvolution.drop}` : ""}`
            : " · máximo"}
        </span>
        <span className={styles.identityChip} title="Sinergia da dupla em batalha">
          <SparkIcon size={15} />
          {nexian.name === "Ignis" && nexian.permanentStage >= 4
            ? "Sinergia 100: Sobrecarga Nex"
            : "Sinergia 100 evolui"}
        </span>
        <span className={styles.identityChip} title="Deck ativo">
          <DeckIcon size={15} />
          {player.activeDeck.name} · {player.activeDeck.cards.length} cards
        </span>
      </div>

      <div className={styles.expRow}>
        <span>
          Nível {nexian.level}
          {player.devAllCards && nexian.devLevel !== undefined
            ? ` · DEV (real ${nexian.realLevel})`
            : ""}{" "}
          · {atLevelCap ? "EXP máximo" : `${nexian.exp} / ${expNeeded} EXP`}
        </span>
        <span className={styles.expBar} aria-hidden="true">
          <span className={styles.expFill} style={{ width: `${expPercent}%` }} />
        </span>
        <span className={styles.pointsLine}>
          <TargetIcon size={14} />
          Pontos {summary.pointsSpent} distribuídos
          {summary.pointsUnspent > 0 ? ` · ${summary.pointsUnspent} livres` : ""}
        </span>
      </div>

      <div className={styles.table} role="table" aria-label="Stats base, build e final">
        <div className={`${styles.row} ${styles.head}`} role="row">
          <span>Stat</span>
          <span>Base</span>
          <span>Build</span>
          <span>Final</span>
        </div>
        {summary.rows.map((row) => (
          <div key={row.stat} className={styles.statBlock}>
            <div className={styles.row} role="row">
              <button
                type="button"
                className={`${styles.statName} ${openStat === row.stat ? styles.statNameOpen : ""}`}
                aria-expanded={openStat === row.stat}
                aria-controls={`stat-help-${row.stat}`}
                aria-label={`${STAT_LABELS[row.stat]}: o que faz`}
                onClick={() =>
                  setOpenStat(openStat === row.stat ? null : row.stat)
                }
              >
                <span className={styles.statIcon}>
                  <StatIcon stat={row.stat} size={20} />
                </span>
                {STAT_LABELS[row.stat]}
              </button>
              <span className={styles.baseValue}>{row.base}</span>
              <OriginChips row={row} />
              <strong
                className={styles.finalValue}
                title={
                  row.rawFinal !== row.final
                    ? `Bruto ${formatStatValue(row.rawFinal)} → efetivo ${formatStatValue(row.final)} (teto suave)`
                    : undefined
                }
              >
                {row.rawFinal !== row.final
                  ? `${formatStatValue(row.rawFinal)} → ${formatStatValue(row.final)}`
                  : formatStatValue(row.final)}
              </strong>
            </div>
            {openStat === row.stat && (
              <p
                className={styles.statHelp}
                id={`stat-help-${row.stat}`}
                role="note"
                data-stat-help={row.stat}
              >
                <strong>{STAT_LABELS[row.stat]}.</strong> {STAT_HELP[row.stat]}{" "}
                Agora: bruto {formatStatValue(row.rawFinal)} → efetivo{" "}
                {formatStatValue(row.final)}.
              </p>
            )}
          </div>
        ))}
      </div>

      {relicEffects.length > 0 && (
        <p className={styles.relicLine}>
          <GradeIcon size={15} />
          Relíquias: {relicEffects.join(" · ")}
        </p>
      )}
    </div>
  );
}
