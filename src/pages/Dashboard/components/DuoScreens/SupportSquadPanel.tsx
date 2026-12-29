import { useMemo, useState } from "react";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import type {
  NexianProps,
  SkillStat,
  SupportFieldAction,
} from "../../../../core/types/NexianTypes";
import type { NexianElement } from "../../../../core/types/Types";
import { Nexians } from "../../../../data/NexiansData";
import {
  CATEGORY_LABELS,
  equippedSkillName,
  GRADE_LABELS,
  MANIPULATION_STATS,
  RARITY_LABELS,
  SKILL_STAT_LABELS,
} from "../../../../core/services/Skills";
import {
  makeSupportConfig,
  supportActionDescription,
  supportActionLabel,
  supportCooldownRounds,
  supportLevel,
  supportSkillOptions,
  supportSlotBlockReason,
  SUPPORT_FIELD_ACTIONS,
  SUPPORT_FIELD_ACTION_LABELS,
} from "../../../../core/services/SupportSquad";
import GameButton from "../../../../ui/GameButton";
import GradeBadge from "../../../../ui/GradeBadge";
import HelpTip from "../../../../ui/HelpTip";
import NexianFigure from "../../../../ui/NexianFigure";
import RarityBadge from "../../../../ui/RarityBadge";
import { ELEMENT_LABELS, PEOPLE_LABELS } from "../../../../ui/labels";
import {
  ElementIcon,
  HourglassIcon,
  NexianIcon,
  PeopleIcon,
  PlusIcon,
  SkillCategoryIcon,
} from "../../../../ui/icons";
import styles from "./SupportSquadPanel.module.css";

/**
 * Esquadra de suportes (Fase 9): no início, dois slots no lado
 * esquerdo do painel central com seleção simples; em Nexian >
 * Habilidades, o botão Suporte abre a configuração completa.
 * Mesmo componente, mesma regra -- principal fora, nexian sem
 * repetir e mesma categoria só com ação diferente. Batalha é a
 * Fase 10; aqui só monta e salva.
 */

const ELEMENT_COLORS: Record<NexianElement, string> = {
  fire: "var(--element-fire)",
  water: "var(--element-water)",
  earth: "var(--element-earth)",
  wind: "var(--element-wind)",
  light: "var(--element-light)",
  darkness: "var(--element-darkness)",
  lightning: "var(--element-lightning)",
  forest: "var(--element-forest)",
  ice: "var(--element-ice)",
};

export default function SupportSquadPanel({
  player,
  createPlayer,
  mode,
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
  mode: "home" | "skills";
}) {
  const squad = player.supportSquad;
  const mainName = player.mainNexian.name;
  const [openSlot, setOpenSlot] = useState<number | null>(null);
  const [draftName, setDraftName] = useState<string>("");
  const [draftSkillIndex, setDraftSkillIndex] = useState(0);
  const [draftFieldAction, setDraftFieldAction] =
    useState<SupportFieldAction>("restoration");
  const [draftStat, setDraftStat] = useState<SkillStat>("elementalAtk");
  const [notice, setNotice] = useState<string | null>(null);

  // Nexians existentes, sem trava por enquanto: template do
  // elenco, com o kit salvo quando o jogador já tem o nexian.
  const roster = useMemo<NexianProps[]>(
    () =>
      Nexians.map((template) => {
        const acquired = player.nexiansAcquired.find(
          (entry) => entry.name === template.name
        );
        return acquired ? { ...template, ...acquired } : template;
      }),
    [player]
  );

  const draftNexian =
    roster.find((entry) => entry.name === draftName) ?? roster[0];
  const draftSkills = supportSkillOptions(draftNexian);
  const candidate =
    openSlot === null
      ? null
      : makeSupportConfig(draftNexian, draftSkillIndex, {
          fieldAction: draftFieldAction,
          stat: draftStat,
        });
  const blockReason =
    openSlot === null || !candidate
      ? null
      : supportSlotBlockReason(squad, openSlot, candidate, mainName);

  const open = (slotIndex: number) => {
    if (openSlot === slotIndex) {
      setOpenSlot(null);
      return;
    }
    const current = squad[slotIndex];
    const other = squad[1 - slotIndex];
    const firstFree = roster.find(
      (entry) =>
        entry.name !== mainName && entry.name !== other?.nexianName
    );
    const chosen =
      roster.find((entry) => entry.name === current?.nexianName) ?? firstFree;
    setDraftName(chosen?.name ?? "");
    setDraftSkillIndex(current?.skillIndex ?? 0);
    setDraftFieldAction(current?.fieldAction ?? "restoration");
    setDraftStat(current?.stat ?? current?.skill.stat ?? "elementalAtk");
    setNotice(null);
    setOpenSlot(slotIndex);
  };

  const chooseNexian = (nexian: NexianProps) => {
    setDraftName(nexian.name);
    setDraftSkillIndex(0);
    const first = supportSkillOptions(nexian)[0];
    setDraftStat(first?.stat ?? "elementalAtk");
    setDraftFieldAction("restoration");
  };

  const save = () => {
    if (openSlot === null || !candidate) return;
    const result = player.setSupport(openSlot, candidate);
    if (!result.ok) {
      setNotice(result.reason);
      return;
    }
    createPlayer(player.toProps());
    setNotice(
      `${candidate.nexianName} no suporte ${openSlot + 1}: ${supportActionLabel(candidate)}.`
    );
    setOpenSlot(null);
  };

  const clear = () => {
    if (openSlot === null) return;
    player.setSupport(openSlot, null);
    createPlayer(player.toProps());
    setNotice(`Suporte ${openSlot + 1} vazio.`);
    setOpenSlot(null);
  };

  const slotCard = (slotIndex: number) => {
    const support = squad[slotIndex];
    const nexian = roster.find((entry) => entry.name === support?.nexianName);
    return (
      <button
        key={slotIndex}
        type="button"
        className={`${styles.slot} ${openSlot === slotIndex ? styles.slotOpen : ""} ${support ? "" : styles.slotEmpty}`}
        aria-expanded={openSlot === slotIndex}
        aria-label={
          support
            ? `Suporte ${slotIndex + 1}: ${support.nexianName}, ${supportActionLabel(support)}, nível ${supportLevel(support.skill)}. Configurar`
            : `Suporte ${slotIndex + 1} vazio. Escolher suporte`
        }
        onClick={() => open(slotIndex)}
      >
        <span className={styles.slotLabel}>Suporte {slotIndex + 1}</span>
        {support && nexian ? (
          <>
            <span className={styles.slotFigure}>
              <NexianFigure
                name={nexian.name}
                stage={nexian.stage}
                element={nexian.element}
                className={styles.thumb}
              />
            </span>
            <span className={styles.slotName}>{support.nexianName}</span>
            <span className={styles.slotAction}>
              <SkillCategoryIcon category={support.skill.category} size={14} />
              {supportActionLabel(support)}
            </span>
            <span className={styles.slotMeta}>
              Nv. {supportLevel(support.skill)} ·{" "}
              <HourglassIcon size={12} />{" "}
              {supportCooldownRounds(support.skill.category)}
            </span>
          </>
        ) : (
          <>
            <span className={styles.emptyIcon}>
              <PlusIcon size={24} />
            </span>
            <span className={styles.slotName}>Vazio</span>
            <span className={styles.slotMeta}>Escolher nexian</span>
          </>
        )}
      </button>
    );
  };

  const selector = openSlot !== null && (
    <section
      className={styles.selector}
      aria-label={`Configurar suporte ${openSlot + 1}`}
    >
      <div className={styles.selectorHead}>
        <strong>Suporte {openSlot + 1}</strong>
        <HelpTip label="Como funciona o suporte" align="center">
          Cada suporte é um nexian com uma habilidade dele; a categoria
          define a ação. O principal não é suporte e o mesmo nexian não
          ocupa os dois slots. Mesma categoria só com ação, elemento ou
          atributo diferente. Nível do suporte: base da raridade (comum
          1, rara 3, lendária 5, elite 7) + grau - 1. Sem custo, só
          recarga: 3 rounds, Manipulação 4. O uso em batalha vem na
          próxima fase.
        </HelpTip>
        <button
          type="button"
          className={styles.close}
          aria-label="Fechar configuração de suporte"
          onClick={() => setOpenSlot(null)}
        >
          ✕
        </button>
      </div>

      <span className={styles.groupLabel}>Nexian</span>
      <div className={styles.nexianGrid}>
        {roster.map((nexian) => {
          const isMain = nexian.name === mainName;
          const inOther = squad[1 - openSlot]?.nexianName === nexian.name;
          const disabled = isMain || inOther;
          return (
            <button
              key={nexian.name}
              type="button"
              className={`${styles.nexianOption} ${draftName === nexian.name ? styles.optionActive : ""}`}
              disabled={disabled}
              aria-pressed={draftName === nexian.name}
              aria-label={
                isMain
                  ? `${nexian.name}, principal, não pode ser suporte`
                  : inOther
                    ? `${nexian.name}, suporte em uso em outro nexian`
                    : `Escolher ${nexian.name} como suporte`
              }
              onClick={() => chooseNexian(nexian)}
            >
              <span className={styles.optionFigure}>
                <NexianFigure
                  name={nexian.name}
                  stage={nexian.stage}
                  element={nexian.element}
                  className={styles.thumbSmall}
                />
              </span>
              <span className={styles.optionName}>{nexian.name}</span>
              <span className={styles.optionMeta}>
                <PeopleIcon people={nexian.people} size={12} />
                {PEOPLE_LABELS[nexian.people]}
              </span>
              {isMain && <span className={styles.blocked}>Principal</span>}
              {inOther && (
                <span className={styles.blocked}>
                  Suporte em uso em outro nexian
                </span>
              )}
            </button>
          );
        })}
      </div>

      <span className={styles.groupLabel}>
        Habilidade de {draftNexian.name}
      </span>
      <div className={styles.skillList}>
        {draftSkills.map((skill, skillIndex) => (
          <button
            key={skillIndex}
            type="button"
            className={`${styles.skillOption} ${draftSkillIndex === skillIndex ? styles.optionActive : ""}`}
            aria-pressed={draftSkillIndex === skillIndex}
            aria-label={`Usar ${equippedSkillName(skill)} como suporte`}
            onClick={() => {
              setDraftSkillIndex(skillIndex);
              setDraftStat(skill.stat ?? "elementalAtk");
            }}
          >
            <RarityBadge
              rarity={skill.rarity === "elite" ? "legacy" : skill.rarity}
              label={RARITY_LABELS[skill.rarity]}
              size="sm"
            />
            <GradeBadge grade={skill.grade} size="sm" />
            <span
              className={styles.skillOrb}
              style={{ color: ELEMENT_COLORS[skill.element] }}
            >
              <ElementIcon element={skill.element} size={20} />
            </span>
            <span className={styles.skillBody}>
              <span className={styles.skillName}>
                {equippedSkillName(skill).replace(/\s+(I|II|III|IV)$/, "")}
              </span>
              <span className={styles.skillMeta}>
                <SkillCategoryIcon category={skill.category} size={13} />
                {CATEGORY_LABELS[skill.category]} ·{" "}
                {ELEMENT_LABELS[skill.element]} · {RARITY_LABELS[skill.rarity]}{" "}
                {GRADE_LABELS[skill.grade].split(" ")[0]} · Nv. suporte{" "}
                {supportLevel(skill)}
              </span>
            </span>
          </button>
        ))}
      </div>

      {candidate?.skill.category === "field" && (
        <>
          <span className={styles.groupLabel}>Ação do Campo</span>
          <div className={styles.chips}>
            {SUPPORT_FIELD_ACTIONS.map((action) => (
              <button
                key={action}
                type="button"
                className={`${styles.chip} ${draftFieldAction === action ? styles.chipActive : ""}`}
                aria-pressed={draftFieldAction === action}
                onClick={() => setDraftFieldAction(action)}
              >
                <SkillCategoryIcon category="field" size={14} />
                {SUPPORT_FIELD_ACTION_LABELS[action]}
              </button>
            ))}
          </div>
        </>
      )}

      {candidate?.skill.category === "manipulation" && (
        <>
          <span className={styles.groupLabel}>Atributo do buff</span>
          <div className={styles.chips}>
            {MANIPULATION_STATS.map((stat) => (
              <button
                key={stat}
                type="button"
                className={`${styles.chip} ${draftStat === stat ? styles.chipActive : ""}`}
                aria-pressed={draftStat === stat}
                onClick={() => setDraftStat(stat)}
              >
                {SKILL_STAT_LABELS[stat]}
              </button>
            ))}
          </div>
        </>
      )}

      {candidate && (
        <p className={styles.summary}>
          <NexianIcon size={15} />
          <span>
            <strong>
              {candidate.nexianName} · {supportActionLabel(candidate)}
            </strong>{" "}
            — {supportActionDescription(candidate)} Nv.{" "}
            {supportLevel(candidate.skill)} · recarga{" "}
            {supportCooldownRounds(candidate.skill.category)} rounds.
          </span>
        </p>
      )}
      {blockReason && (
        <p className={styles.warning} role="alert">
          {blockReason}
        </p>
      )}

      <div className={styles.actions}>
        <GameButton
          variant="primary"
          disabled={!candidate || Boolean(blockReason)}
          onClick={save}
        >
          Salvar suporte
        </GameButton>
        {squad[openSlot] && (
          <GameButton variant="ghost" onClick={clear}>
            Limpar slot
          </GameButton>
        )}
      </div>
    </section>
  );

  if (mode === "home") {
    return (
      <div className={styles.homeWrap}>
        <div className={styles.homeRail} aria-label="Esquadra de suportes">
          {[0, 1].map(slotCard)}
        </div>
        {selector}
        {notice && openSlot === null && (
          <p className={styles.homeNotice} role="status">
            {notice}
          </p>
        )}
      </div>
    );
  }

  return (
    <section className={styles.skillsBox} aria-label="Esquadra de suportes">
      <div className={styles.skillsHead}>
        <strong>
          <NexianIcon size={17} /> Suporte
        </strong>
        <span>2 slots ao lado do principal</span>
        <HelpTip label="Como funciona o suporte" align="center">
          Cada suporte é um nexian com uma habilidade dele; a categoria
          define a ação. Nível do suporte: base da raridade (comum 1,
          rara 3, lendária 5, elite 7) + grau - 1. Sem custo, só recarga:
          3 rounds, Manipulação 4. O uso em batalha vem na próxima fase.
        </HelpTip>
      </div>
      <div className={styles.skillsSlots}>{[0, 1].map(slotCard)}</div>
      {selector}
      {notice && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}
    </section>
  );
}
