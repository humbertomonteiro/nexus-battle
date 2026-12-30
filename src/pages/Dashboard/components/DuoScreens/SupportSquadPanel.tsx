import { useMemo, useState } from "react";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import type {
  NexianProps,
  SkillStat,
  SupportSlotState,
} from "../../../../core/types/NexianTypes";
import type { NexianElement } from "../../../../core/types/Types";
import { Nexians } from "../../../../data/NexiansData";
import { amberTemplate } from "../../../../core/services/StoryMode";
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
  supportCooldownRounds,
  supportLevel,
  supportName,
  supportSkillOptions,
  supportSlotBlockReason,
  supportTypeFor,
  SUPPORT_TYPES,
  type SupportType,
} from "../../../../core/services/SupportSquad";
import GameButton from "../../../../ui/GameButton";
import HelpTip from "../../../../ui/HelpTip";
import NexianFigure from "../../../../ui/NexianFigure";
import { ELEMENT_LABELS, PEOPLE_LABELS } from "../../../../ui/labels";
import {
  ElementIcon,
  HourglassIcon,
  LockIcon,
  NexianIcon,
  PeopleIcon,
  PlusIcon,
  StatIcon,
  SupportIcon,
  type SupportIconKind,
} from "../../../../ui/icons";
import styles from "./SupportSquadPanel.module.css";

/**
 * Esquadra de suportes (Fase 9, redesenho Humberto 29/12):
 * primeiro o tipo de suporte (Disparo Elemental, Quebra,
 * Muralha, Restauração, Debuff Elemental, Ritmo, Impulso,
 * Ajuste), depois só os nexians que têm esse suporte.
 * Ícone + título + frase curta; detalhe escondido atrás do
 * clique no ?. No início, só o círculo no canto superior
 * esquerdo: nome do suporte, nível no selo superior direito
 * e cooldown no inferior direito. Batalha é a Fase 10.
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

type Step = "type" | "stat" | "nexian";

interface Candidate {
  nexian: NexianProps;
  skillIndexes: number[];
  config: SupportSlotState;
  blockReason: string | null;
  isCurrent: boolean;
}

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
  const [step, setStep] = useState<Step>("type");
  const [selectedType, setSelectedType] = useState<SupportType | null>(null);
  const [draftStat, setDraftStat] = useState<SkillStat>("elementalAtk");
  const [detailTypeId, setDetailTypeId] = useState<string | null>(null);
  const [detailNexian, setDetailNexian] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const roster = useMemo<NexianProps[]>(() => {
    const base = Nexians.map((template) => {
      const acquired = player.nexiansAcquired.find(
        (entry) => entry.name === template.name,
      );
      return acquired ? { ...template, ...acquired } : template;
    });
    // Amber entra na esquadra ao fechar o capítulo 2 (exame
    // final); antes disso não aparece como suporte.
    const amber = player.nexiansAcquired.find(
      (entry) => entry.name === "Amber",
    );
    if (amber && !base.some((entry) => entry.name === "Amber"))
      base.push({ ...amberTemplate(), ...amber });
    return base;
  }, [player]);

  // Suporte só no nível 10 ao terminar o segundo mapa, com a
  // Amber (Fase 11) -- antes disso, cadeado honesto.
  if (!player.storyUnlocked("support")) {
    return (
      <div className={styles.supportLocked} role="note">
        <LockIcon size={22} />
        <span>Suporte · Nv. 10 + capítulo 2</span>
      </div>
    );
  }

  const open = (slotIndex: number) => {
    if (openSlot === slotIndex) {
      setOpenSlot(null);
      return;
    }
    const current = squad[slotIndex];
    setSelectedType(current ? supportTypeFor(current) : null);
    setDraftStat(current?.stat ?? current?.skill.stat ?? "elementalAtk");
    setStep("type");
    setDetailTypeId(null);
    setDetailNexian(null);
    setNotice(null);
    setOpenSlot(slotIndex);
  };

  const chooseType = (type: SupportType) => {
    setSelectedType(type);
    setDetailTypeId(null);
    setDetailNexian(null);
    setStep(type.category === "manipulation" ? "stat" : "nexian");
  };

  const save = (candidate: SupportSlotState) => {
    if (openSlot === null) return;
    const result = player.setSupport(openSlot, candidate);
    if (!result.ok) {
      setNotice(result.reason);
      return;
    }
    createPlayer(player.toProps());
    setNotice(
      `${candidate.nexianName} · ${supportName(candidate)} no suporte ${openSlot + 1}.`,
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

  const candidates: Candidate[] =
    openSlot === null || !selectedType
      ? []
      : roster
          .filter((nexian) => nexian.name !== mainName)
          .flatMap((nexian) => {
            const skillIndexes = supportSkillOptions(nexian)
              .map((skill, index) => ({ skill, index }))
              .filter(({ skill }) => skill.category === selectedType.category)
              .map(({ index }) => index);
            if (!skillIndexes.length) return [];
            const current = squad[openSlot];
            const preferred =
              current?.nexianName === nexian.name &&
              skillIndexes.includes(current.skillIndex)
                ? current.skillIndex
                : [...skillIndexes].sort((a, b) => {
                    const skills = supportSkillOptions(nexian);
                    return (
                      supportLevel(skills[b]) - supportLevel(skills[a]) ||
                      skills[b].grade - skills[a].grade
                    );
                  })[0];
            const config = makeSupportConfig(nexian, preferred, {
              fieldAction: selectedType.fieldAction,
              stat: draftStat,
            });
            if (!config) return [];
            return [
              {
                nexian,
                skillIndexes,
                config,
                blockReason: supportSlotBlockReason(
                  squad,
                  openSlot,
                  config,
                  mainName,
                ),
                isCurrent:
                  current?.nexianName === nexian.name &&
                  supportTypeFor(current).id === selectedType.id &&
                  (selectedType.category !== "manipulation" ||
                    (current.stat ?? current.skill.stat) === draftStat),
              },
            ];
          });

  const slotCard = (slotIndex: number) => {
    const support = squad[slotIndex];
    const nexian = roster.find((entry) => entry.name === support?.nexianName);
    const type = support ? supportTypeFor(support) : null;
    return (
      <button
        key={slotIndex}
        type="button"
        className={`${styles.slot} ${openSlot === slotIndex ? styles.slotOpen : ""}`}
        aria-expanded={openSlot === slotIndex}
        aria-label={
          support
            ? `Suporte ${slotIndex + 1}: ${supportName(support)}, ${support.nexianName}, nível ${supportLevel(support.skill)}, cooldown ${supportCooldownRounds(support.skill.category)}. Configurar`
            : `Suporte ${slotIndex + 1} vazio. Escolher suporte`
        }
        onClick={() => open(slotIndex)}
      >
        <span className={`${styles.orb} ${support ? "" : styles.orbEmpty}`}>
          {support && nexian ? (
            <NexianFigure
              name={nexian.name}
              stage={nexian.stage}
              element={nexian.element}
              className={styles.thumb}
            />
          ) : (
            <PlusIcon size={26} />
          )}
          {support && type && (
            <>
              <span className={styles.levelBadge} aria-hidden="true">
                {supportLevel(support.skill)}
              </span>
              <span className={styles.cooldownBadge} aria-hidden="true">
                <HourglassIcon size={11} />
                {supportCooldownRounds(support.skill.category)}
              </span>
              <span className={styles.typeBadge} aria-hidden="true">
                <SupportIcon kind={type.id as SupportIconKind} size={15} />
              </span>
            </>
          )}
        </span>
        <span className={styles.slotText}>
          <span className={styles.slotName}>
            {support ? supportName(support) : `Suporte ${slotIndex + 1}`}
          </span>
          <span className={styles.slotSub}>
            {support ? support.nexianName : "Escolher"}
          </span>
        </span>
      </button>
    );
  };

  const selector = openSlot !== null && (
    <section
      className={styles.selector}
      aria-label={`Configurar suporte ${openSlot + 1}`}
    >
      <div className={styles.selectorHead}>
        <strong>
          <NexianIcon size={16} /> Suporte {openSlot + 1}
        </strong>
        <span className={styles.steps} aria-label="Etapas">
          <button
            type="button"
            className={step === "type" ? styles.stepActive : ""}
            onClick={() => setStep("type")}
          >
            1 · Tipo
          </button>
          <span aria-hidden="true">›</span>
          <span className={step !== "type" ? styles.stepActive : ""}>
            2 · Nexian
          </span>
        </span>
        <HelpTip label="Como funciona o suporte" align="right">
          Escolha o tipo e depois um nexian que tenha esse suporte. O mesmo
          nexian não ocupa os dois slots. Mesma categoria só com ação diferente,
          elemento ou atributo diferente. Nível: base da raridade (1/3/5/7) +
          grau - 1. Sem custo, só cooldown.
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

      {step === "type" && (
        <>
          <h3 className={styles.stepTitle}>Qual suporte?</h3>
          <div className={styles.typeGrid}>
            {SUPPORT_TYPES.map((type) => (
              <div
                key={type.id}
                className={`${styles.typeItem} ${selectedType?.id === type.id ? styles.itemActive : ""}`}
              >
                <button
                  type="button"
                  className={styles.typeMain}
                  aria-label={`Escolher suporte ${type.name}`}
                  aria-pressed={selectedType?.id === type.id}
                  onClick={() => chooseType(type)}
                >
                  <span className={styles.typeOrb}>
                    <SupportIcon kind={type.id as SupportIconKind} size={27} />
                  </span>
                  <span className={styles.typeName}>{type.name}</span>
                  <span className={styles.typeShort}>{type.short}</span>
                </button>
                <button
                  type="button"
                  className={styles.detailButton}
                  aria-label={`Detalhes de ${type.name}`}
                  aria-expanded={detailTypeId === type.id}
                  onClick={() =>
                    setDetailTypeId(detailTypeId === type.id ? null : type.id)
                  }
                >
                  ?
                </button>
                {detailTypeId === type.id && (
                  <p className={styles.detail}>
                    <SupportIcon kind={type.id as SupportIconKind} size={15} />
                    <span>
                      {type.description} Categoria{" "}
                      {CATEGORY_LABELS[type.category]} · cooldown{" "}
                      {supportCooldownRounds(type.category)} rounds.
                    </span>
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {step === "stat" && selectedType && (
        <>
          <h3 className={styles.stepTitle}>
            <SupportIcon kind="ajuste" size={20} /> Ajuste de quê?
          </h3>
          <div className={styles.statGrid}>
            {MANIPULATION_STATS.map((stat) => (
              <button
                key={stat}
                type="button"
                className={`${styles.statItem} ${draftStat === stat ? styles.itemActive : ""}`}
                aria-label={`Ajuste de ${SKILL_STAT_LABELS[stat]}`}
                aria-pressed={draftStat === stat}
                onClick={() => {
                  setDraftStat(stat);
                  setStep("nexian");
                }}
              >
                <span className={styles.typeOrb}>
                  <StatIcon stat={stat} size={24} />
                </span>
                <span className={styles.typeName}>
                  {SKILL_STAT_LABELS[stat]}
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {step === "nexian" && selectedType && (
        <>
          <h3 className={styles.stepTitle}>
            <SupportIcon kind={selectedType.id as SupportIconKind} size={20} />
            {selectedType.name}
            {selectedType.category === "manipulation" &&
              ` · ${SKILL_STAT_LABELS[draftStat]}`}
            <span>quem faz?</span>
          </h3>
          <div className={styles.candidateGrid}>
            {candidates.map(
              ({ nexian, skillIndexes, config, blockReason, isCurrent }) => {
                const detailOpen = detailNexian === nexian.name;
                const blockedLabel =
                  nexian.name === mainName
                    ? `${nexian.name}, principal, não pode ser suporte`
                    : blockReason === "Suporte em uso em outro nexian."
                      ? `${nexian.name}, suporte em uso em outro nexian`
                      : blockReason
                        ? `${nexian.name}, ${blockReason}`
                        : null;
                return (
                  <div
                    key={nexian.name}
                    className={`${styles.candidate} ${isCurrent ? styles.itemActive : ""} ${blockReason ? styles.candidateBlocked : ""}`}
                  >
                    <button
                      type="button"
                      className={styles.candidateMain}
                      disabled={Boolean(blockReason)}
                      aria-label={
                        blockedLabel ??
                        `Escolher ${nexian.name} para ${selectedType.name}`
                      }
                      onClick={() => save(config)}
                    >
                      <span className={styles.candidateOrb}>
                        <NexianFigure
                          name={nexian.name}
                          stage={nexian.stage}
                          element={nexian.element}
                          className={styles.thumbSmall}
                        />
                        <span className={styles.levelBadge} aria-hidden="true">
                          {supportLevel(config.skill)}
                        </span>
                        <span
                          className={styles.cooldownBadge}
                          aria-hidden="true"
                        >
                          <HourglassIcon size={11} />

                          {supportCooldownRounds(config.skill.category)}
                        </span>
                      </span>
                      <span className={styles.candidateText}>
                        <span className={styles.candidateName}>
                          {nexian.name}
                          {isCurrent && <em>Atual</em>}
                        </span>
                        <span
                          className={styles.candidateMeta}
                          style={{
                            color: ELEMENT_COLORS[config.skill.element],
                          }}
                        >
                          <ElementIcon
                            element={config.skill.element}
                            size={13}
                          />
                          {ELEMENT_LABELS[config.skill.element]}
                        </span>
                        {blockReason && (
                          <span className={styles.blocked}>
                            {nexian.name === mainName
                              ? "Principal"
                              : blockReason.replace(/\.$/, "")}
                          </span>
                        )}
                      </span>
                    </button>
                    <button
                      type="button"
                      className={styles.detailButton}
                      aria-label={`Detalhes de ${nexian.name} como ${selectedType.name}`}
                      aria-expanded={detailOpen}
                      onClick={() =>
                        setDetailNexian(detailOpen ? null : nexian.name)
                      }
                    >
                      ?
                    </button>
                    {detailOpen && (
                      <div className={styles.detail}>
                        <p>
                          <SupportIcon
                            kind={selectedType.id as SupportIconKind}
                            size={15}
                          />
                          <span>
                            {supportActionDescription(config)} Categoria{" "}
                            {CATEGORY_LABELS[config.skill.category]} ·{" "}
                            <PeopleIcon people={nexian.people} size={12} />{" "}
                            {PEOPLE_LABELS[nexian.people]} · nível{" "}
                            {supportLevel(config.skill)} · cooldown{" "}
                            {supportCooldownRounds(config.skill.category)}.
                          </span>
                        </p>
                        {skillIndexes.length > 1 && !blockReason && (
                          <div className={styles.variantRow}>
                            {skillIndexes.map((skillIndex) => {
                              const variant = makeSupportConfig(
                                nexian,
                                skillIndex,
                                {
                                  fieldAction: selectedType.fieldAction,
                                  stat: draftStat,
                                },
                              )!;
                              return (
                                <button
                                  key={skillIndex}
                                  type="button"
                                  aria-label={`Usar ${equippedSkillName(variant.skill)} de ${nexian.name}`}
                                  onClick={() => save(variant)}
                                >
                                  <ElementIcon
                                    element={variant.skill.element}
                                    size={13}
                                  />
                                  {ELEMENT_LABELS[variant.skill.element]} ·{" "}
                                  {RARITY_LABELS[variant.skill.rarity]}{" "}
                                  {
                                    GRADE_LABELS[variant.skill.grade].split(
                                      " ",
                                    )[0]
                                  }{" "}
                                  · Nv. {supportLevel(variant.skill)}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              },
            )}
          </div>
          {!candidates.length && (
            <p className={styles.empty}>Nenhum nexian tem esse suporte.</p>
          )}
        </>
      )}

      {notice && (
        <p className={styles.warning} role="alert">
          {notice}
        </p>
      )}
      {squad[openSlot] && (
        <div className={styles.actions}>
          <GameButton variant="ghost" small onClick={clear}>
            Limpar slot
          </GameButton>
        </div>
      )}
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
    <section className={styles.skillsWrap} aria-label="Esquadra de suportes">
      <div className={styles.skillsSlots}>{[0, 1].map(slotCard)}</div>
      {selector}
      {notice && openSlot === null && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}
    </section>
  );
}
