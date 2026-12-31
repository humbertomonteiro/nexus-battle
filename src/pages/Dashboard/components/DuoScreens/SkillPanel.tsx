import { useEffect, useState } from "react";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import type {
  SkillCategory,
  SkillGrade,
  SkillRarity,
  SkillStat,
} from "../../../../core/types/NexianTypes";
import type { NexianElement } from "../../../../core/types/Types";
import {
  bonusText,
  categoryProfileText,
  equippedSkillName,
  fieldSkillShortText,
  CATEGORY_LABELS,
  GRADE_LABELS,
  MANIPULATION_STATS,
  RARITY_LABELS,
  resolveEquippedSkill,
  SKILL_CATEGORIES,
  SKILL_RARITIES,
  SKILL_STAT_LABELS,
  skillStatBonuses,
  skillUpgradeCost,
  SKILLS,
  unlockedSkillSlots,
} from "../../../../core/services/Skills";
import {
  elementalEffectDescription,
  elementalEffectShortText,
} from "../../../../core/services/ElementalEffects";
import { peoplePassives } from "../../../../data/PeoplePassives";
import {
  ELEMENT_LABELS,
  PASSIVE_LABELS,
  PEOPLE_LABELS,
} from "../../../../ui/labels";
import GradeBadge from "../../../../ui/GradeBadge";
import SkillFx from "../../../../ui/SkillFx";
import {
  SWAP_FX_DURATION,
  TRAIN_FX_DURATION,
} from "../../../../ui/skillFxDurations";
import HelpTip from "../../../../ui/HelpTip";
import {
  ElementIcon,
  GearIcon,
  HourglassIcon,
  NexianIcon,
  SkillCategoryIcon,
  SparkIcon,
  SwapIcon,
  SwordsIcon,
  TargetIcon,
} from "../../../../ui/icons";
import SupportSquadPanel from "./SupportSquadPanel";
import styles from "./SkillPanel.module.css";

/**
 * Nexian skill kit screen (Humberto, 25/12): mount the kit inside
 * the nexian's own elements, raise grades with Essência Elemental,
 * swap with the Cristal Elemental of the new element. Long
 * explanation behind "?", item balances below the passive, no box inside
 * a box. DEV edits land on the DEV kit overlay only.
 */

const CATEGORY_SUMMARY: Record<SkillCategory, string> = {
  projection: "ATK elemental x2 + Crítico",
  coating: "ATK físico x2 + Defesa",
  construction: "ATK elemental + ATK físico + Defesa",
  field:
    "Velocidade + Precisão + ATK elemental + Crítico, sem dano: buff de área ao usar (lendária/elite limpa negativos e cura leve)",
  propulsion: "ATK elemental + ATK físico + Velocidade (meia parte)",
  manipulation: "Um atributo à escolha x3 (sem Velocidade nem Crítico)",
};

/**
 * Which attack the category scales with in battle (Humberto,
 * 26/12), mirroring BattleActor.attackStatFor: coating and
 * propulsion are body/contact and scale with physical attack;
 * projection, construction and manipulation scale with elemental
 * attack; field deals no direct damage. Shown in the category
 * balloon so physical vs elemental builds are a visible choice.
 */
const CATEGORY_ATTACK_LINE: Record<SkillCategory, string> = {
  projection: "Golpe elemental — elemento e efeito.",
  coating: "Golpe físico — corpo e contato.",
  construction:
    "Usa o maior ATK, mas o golpe é elemental — elemento e efeito, sem contato.",
  field: "Sem dano direto — buff de área e efeito elemental.",
  propulsion:
    "Usa o maior ATK, mas o golpe é físico — corpo e contato, ignora Resistência.",
  manipulation: "Golpe elemental — elemento e efeito.",
};

/** Same element colors as the battle plaques (BattleArena). */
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
const PHYSICAL_COLOR = "var(--element-physical)";

function plaqueStyle(color: string): React.CSSProperties {
  // Plaque: element color present, low transparency (26/12).
  // Train menu: fully opaque, no see-through over the screen.
  return {
    borderColor: `color-mix(in srgb, ${color} 67%, transparent)`,
    backgroundColor: "var(--color-surface-900)",
    background: "var(--color-surface-900)",
  };
}

/**
 * Category icon beside the skill name (Humberto, 26/12): the plaque
 * stays clean, clicking the glyph opens the HelpTip balloon with the
 * category name and the stat bonus of the skill.
 */
function CategoryTip({
  category,
  stat,
  grade,
  color,
}: {
  category: SkillCategory;
  stat?: SkillStat;
  grade: SkillGrade;
  color: string;
}) {
  return (
    <HelpTip
      label={`Categoria ${CATEGORY_LABELS[category]}`}
      trigger={
        <span style={{ color, display: "grid", placeItems: "center" }}>
          <SkillCategoryIcon category={category} size={19} />
        </span>
      }
      buttonClassName={styles.categoryButton}
      align="center"
    >
      <strong>{CATEGORY_LABELS[category]}</strong> —{" "}
      {category === "manipulation" && stat
        ? `um atributo à escolha x3, sem Velocidade nem Crítico; nesta habilidade: ${SKILL_STAT_LABELS[stat]}.`
        : `${CATEGORY_SUMMARY[category]}.`}{" "}
      {CATEGORY_ATTACK_LINE[category]} Perfil:{" "}
      {categoryProfileText(category, grade)}.
    </HelpTip>
  );
}

/**
 * Only the cooldown seal on the name line (Humberto, 26/12).
 * The grade itself lives in the shared circular badge half
 * in / half out of the plaque's top-right corner (28/12), so
 * the visible name drops the trailing roman numeral while
 * aria-labels keep the full resolved name.
 */
function displaySkillName(name: string): string {
  return name.replace(/\s+(I|II|III|IV)$/, "");
}
function SkillSeals({ cooldown }: { cooldown: number }) {
  return (
    <span className={styles.seals}>
      <span className={styles.sealWrap}>
        <span className={styles.sealLabel}>Cooldown</span>
        <span className={styles.seal}>{cooldown}</span>
      </span>
    </span>
  );
}

export default function SkillPanel({
  player,
  createPlayer,
  storyGuideStep = null,
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
  /** Guia pós-missão 3: 0 treinar, 1 trocar (destaque dourado). */
  storyGuideStep?: number | null;
}) {
  const nexian = player.activeNexian;
  const kit = nexian.effectiveSkillKit;
  const elements = [nexian.element, nexian.secondaryElement].filter(
    (e): e is NexianElement => Boolean(e),
  );
  const essence = player.economy.materials[SKILLS.essenceMaterialId] ?? 0;
  const unlocked = unlockedSkillSlots(nexian.stage);

  const [notice, setNotice] = useState<string | null>(null);
  const [swapSlot, setSwapSlot] = useState<number | null>(null);
  const [swapElement, setSwapElement] = useState<NexianElement>(elements[0]);
  const [swapCategory, setSwapCategory] = useState<SkillCategory>("projection");
  const [swapStat, setSwapStat] = useState<SkillStat>("elementalAtk");
  const [trainSlot, setTrainSlot] = useState<number | null>(null);
  const [pendingSwapSlot, setPendingSwapSlot] = useState<number | null>(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [dontWarnSwapAgain, setDontWarnSwapAgain] = useState(false);
  // Animação de habilidade (31/12): troca explode na cor da
  // raridade sorteada, treino sobe em colunas pelo grau novo.
  const [skillFx, setSkillFx] = useState<{
    slot: number;
    kind: "swap" | "train";
    rarity: SkillRarity;
    grade: SkillGrade;
    nonce: number;
  } | null>(null);
  useEffect(() => {
    if (!skillFx) return;
    const ms =
      skillFx.kind === "swap"
        ? SWAP_FX_DURATION[skillFx.rarity]
        : TRAIN_FX_DURATION;
    const timer = setTimeout(() => setSkillFx(null), ms + 80);
    return () => clearTimeout(timer);
  }, [skillFx]);

  if (!kit) return null;

  const refresh = (message: string) => {
    setNotice(message);
    createPlayer(player.toProps());
  };

  const upgrade = (slotIndex: number) => {
    const result = player.upgradeSkill(slotIndex);
    if (!result.ok) {
      setNotice(result.reason);
      return;
    }
    setSkillFx({
      slot: slotIndex,
      kind: "train",
      rarity: result.skill.rarity,
      grade: result.skill.grade,
      nonce: Date.now(),
    });
    refresh(
      `${equippedSkillName(result.skill)} por ${result.cost} de Essência Elemental.`,
    );
  };

  const openSwap = (slotIndex: number) => {
    setTrainSlot(null);
    setPendingSwapSlot(null);
    setDontWarnSwapAgain(false);
    setSwapSlot(swapSlot === slotIndex ? null : slotIndex);
    setSwapElement(kit.slots[slotIndex].element);
    setSwapCategory(kit.slots[slotIndex].category);
    setSwapStat(kit.slots[slotIndex].stat ?? "elementalAtk");
  };

  const confirmSwap = (slotIndex: number) => {
    // Rara ou superior pede confirmação antes de resetar (26/12):
    // o primeiro clique só abre a pergunta, sem gastar o cristal.
    if (
      kit.slots[slotIndex].rarity !== "common" &&
      !player.skillSwapWarningDisabled &&
      pendingSwapSlot !== slotIndex
    ) {
      setPendingSwapSlot(slotIndex);
      return;
    }
    if (pendingSwapSlot === slotIndex && dontWarnSwapAgain)
      player.setSkillSwapWarningDisabled(true);
    setPendingSwapSlot(null);
    setDontWarnSwapAgain(false);
    const result = player.swapSkill(
      slotIndex,
      swapElement,
      swapCategory,
      swapCategory === "manipulation" ? swapStat : undefined,
    );
    if (!result.ok) {
      setNotice(result.reason);
      return;
    }
    setSkillFx({
      slot: slotIndex,
      kind: "swap",
      rarity: result.skill.rarity,
      grade: result.skill.grade,
      nonce: Date.now(),
    });
    refresh(`Nova habilidade: ${equippedSkillName(result.skill)}.`);
  };

  const devSet = (
    slotIndex: number,
    patch: { rarity?: SkillRarity; grade?: SkillGrade },
  ) => {
    if (player.setDevSkill(slotIndex, patch))
      refresh("DEV: habilidade ajustada só no kit de teste.");
  };

  const physical = nexian.skills[0];

  return (
    <div className={styles.panel}>
      <div className={styles.headRow}>
        <h3 className={styles.title}>Habilidades</h3>
        <span
          className={styles.elementTips}
          aria-label="Efeitos dos elementos do nexian"
        >
          {elements.map((element) => (
            <HelpTip
              key={element}
              label={`Efeito de ${ELEMENT_LABELS[element]}`}
              trigger={
                <span
                  style={{
                    color: ELEMENT_COLORS[element],
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <ElementIcon element={element} size={19} />
                </span>
              }
              buttonClassName={styles.elementButton}
            >
              {elementalEffectDescription(element)}
            </HelpTip>
          ))}
        </span>
        <button
          type="button"
          className={`${styles.supportButton} ${supportOpen ? styles.supportButtonActive : ""}`}
          aria-expanded={supportOpen}
          aria-pressed={supportOpen}
          onClick={() => setSupportOpen((open) => !open)}
        >
          <NexianIcon size={16} />
          Suporte
        </button>
      </div>
      {supportOpen && (
        <SupportSquadPanel
          player={player}
          createPlayer={createPlayer}
          mode="skills"
        />
      )}
      <p className={styles.passive}>
        Passiva {PASSIVE_LABELS[nexian.people]} ({PEOPLE_LABELS[nexian.people]}
        ): {peoplePassives[nexian.people].description}
      </p>
      <div className={styles.balances} aria-label="Itens das habilidades">
        <span className={styles.balanceItem}>
          <span
            className={styles.balanceIcon}
            style={{ color: "var(--color-gold-400)" }}
          >
            <SparkIcon size={18} />
          </span>
          <span>Essência Elemental</span>
          <strong>×{essence}</strong>
        </span>
        {elements.map((element) => (
          <span className={styles.balanceItem} key={element}>
            <span
              className={styles.balanceIcon}
              style={{ color: ELEMENT_COLORS[element] }}
            >
              <ElementIcon element={element} size={18} />
            </span>
            <span>Cristal de {ELEMENT_LABELS[element]}</span>
            <strong>
              ×{player.economy.materials[`crystal-${element}`] ?? 0}
            </strong>
          </span>
        ))}
        {player.devAllCards && (
          <span className={styles.balanceItem}>
            <span
              className={styles.balanceIcon}
              style={{ color: "var(--color-gold-400)" }}
            >
              <GearIcon size={18} />
            </span>
            <span>DEV kit de teste</span>
          </span>
        )}
      </div>
      {notice && <p className={styles.notice}>{notice}</p>}

      <ul className={styles.list}>
        <li
          className={styles.plaque}
          style={plaqueStyle("var(--color-gold-700)")}
        >
          <span
            className={styles.orb}
            style={{
              color: PHYSICAL_COLOR,
              borderColor: PHYSICAL_COLOR,
              boxShadow: `0 0 14px color-mix(in srgb, ${PHYSICAL_COLOR} 33%, transparent), inset 0 0 12px color-mix(in srgb, ${PHYSICAL_COLOR} 25%, transparent)`,
            }}
          >
            <SwordsIcon size={34} />
          </span>
          <span className={styles.plaqueBody}>
            <span className={styles.nameRow}>
              <span className={styles.plaqueName}>{physical.name}</span>
              <SkillSeals cooldown={0} />
            </span>
            <span className={styles.effect}>
              Efeito: {physical.effect.description}
            </span>
          </span>
          <span className={styles.damageBox}>
            <span className={styles.damageLabel}>Dano</span>
            <strong className={styles.damageValue}>{physical.damage}</strong>
          </span>
        </li>

        {kit.slots.map((slot, slotIndex) => {
          const resolved = resolveEquippedSkill(nexian.people, slot, slotIndex);
          const locked = slotIndex >= unlocked;
          const crystal =
            player.economy.materials[`crystal-${swapElement}`] ?? 0;
          const color = ELEMENT_COLORS[slot.element];
          const trainCost = skillUpgradeCost(slot);
          const nextSlot =
            trainCost === null
              ? null
              : { ...slot, grade: (slot.grade + 1) as SkillGrade };
          const next = nextSlot
            ? resolveEquippedSkill(nexian.people, nextSlot, slotIndex)
            : null;
          return (
            <li
              key={slotIndex}
              className={`${styles.plaque} ${locked ? styles.plaqueLocked : ""}`}
              style={plaqueStyle(color)}
            >
              <GradeBadge grade={slot.grade} />
              {skillFx?.slot === slotIndex && (
                <SkillFx
                  key={skillFx.nonce}
                  kind={skillFx.kind}
                  rarity={skillFx.rarity}
                  grade={skillFx.grade}
                />
              )}
              <span
                className={styles.orb}
                style={{
                  color,
                  borderColor: color,
                  boxShadow: `0 0 14px color-mix(in srgb, ${color} 40%, transparent), inset 0 0 12px color-mix(in srgb, ${color} 27%, transparent)`,
                }}
              >
                <ElementIcon element={slot.element} size={34} />
              </span>
              <span className={styles.plaqueBody}>
                <span className={styles.nameRow}>
                  <span className={styles.plaqueName}>
                    {displaySkillName(resolved.name)}
                  </span>
                  <CategoryTip
                    category={slot.category}
                    stat={slot.stat}
                    grade={slot.grade}
                    color={color}
                  />
                  <SkillSeals cooldown={resolved.turnCooldown} />
                </span>

                <span className={styles.effect}>
                  Efeito:{" "}
                  {resolved.healPercent
                    ? `cura biológica thalassai de ${resolved.healPercent}% do HP máximo`
                    : bonusText(skillStatBonuses(slot))}
                  {resolved.field
                    ? `. Campo ${fieldSkillShortText(resolved)}`
                    : ""}
                  {`. ${elementalEffectShortText(
                    slot.element,
                    resolved.elementalChanceBonus ?? 0,
                    slot.rarity === "elite",
                  )}.`}{" "}
                  <HelpTip
                    label={`O que faz o efeito de ${ELEMENT_LABELS[slot.element]}`}
                  >
                    {elementalEffectDescription(slot.element)}
                  </HelpTip>
                </span>
                {locked && (
                  <span className={styles.lockedNote}>
                    Abre no estágio {slotIndex === 2 ? "II" : "III"} — pode
                    preparar, o bônus vale quando abrir.
                  </span>
                )}
              </span>
              <span className={styles.damageBox}>
                <span className={styles.damageLabel}>
                  {resolved.healPercent
                    ? "Cura"
                    : resolved.field
                      ? "Campo"
                      : "Dano"}
                </span>
                <strong className={styles.damageValue}>
                  {resolved.healPercent
                    ? `${resolved.healPercent}%`
                    : resolved.field
                      ? "Buff"
                      : resolved.damage}
                </strong>
              </span>
              {/* Botões dentro do box, lado esquerdo (Humberto,
                  28/12): nada meio fora da placa; o clicado fica
                  ativo enquanto o box dele está aberto. */}
              <span className={styles.plaqueActions}>
                <button
                  type="button"
                  className={`${styles.actionButton} ${trainSlot === slotIndex ? styles.actionButtonActive : ""} ${storyGuideStep === 1 && !locked ? styles.guideHighlight : ""}`}
                  data-guide-highlight={storyGuideStep === 1 && !locked ? "skill-train" : undefined}
                  aria-expanded={trainSlot === slotIndex}
                  aria-pressed={trainSlot === slotIndex}
                  aria-label={`Treinar ${resolved.name}`}
                  onClick={() => {
                    setSwapSlot(null);
                    setPendingSwapSlot(null);
                    setTrainSlot(trainSlot === slotIndex ? null : slotIndex);
                  }}
                >
                  <TargetIcon size={15} />
                  Treinar
                </button>
                <button
                  type="button"
                  className={`${styles.actionButton} ${swapSlot === slotIndex ? styles.actionButtonActive : ""} ${storyGuideStep === 0 && !locked ? styles.guideHighlight : ""}`}
                  data-guide-highlight={storyGuideStep === 0 && !locked ? "skill-swap" : undefined}
                  aria-expanded={swapSlot === slotIndex}
                  aria-pressed={swapSlot === slotIndex}
                  aria-label={`Trocar ${resolved.name}`}
                  onClick={() => openSwap(slotIndex)}
                >
                  <SwapIcon size={15} />
                  Trocar
                </button>
              </span>

              {player.devAllCards && (
                <span className={styles.devRow}>
                  <span className={styles.devLabel}>DEV</span>
                  {SKILL_RARITIES.map((rarity) => (
                    <button
                      key={rarity}
                      type="button"
                      className={`${styles.chip} ${styles.devChip} ${slot.rarity === rarity ? styles.chipActive : ""}`}
                      aria-label={`DEV raridade ${RARITY_LABELS[rarity]} de ${resolved.name}`}
                      onClick={() => devSet(slotIndex, { rarity })}
                    >
                      {RARITY_LABELS[rarity]}
                    </button>
                  ))}
                  {([1, 2, 3, 4] as SkillGrade[]).map((grade) => (
                    <button
                      key={grade}
                      type="button"
                      className={`${styles.chip} ${styles.devChip} ${slot.grade === grade ? styles.chipActive : ""}`}
                      disabled={grade > SKILLS.gradeCapByRarity[slot.rarity]}
                      aria-label={`DEV grau ${GRADE_LABELS[grade]} de ${resolved.name}`}
                      onClick={() => devSet(slotIndex, { grade })}
                    >
                      {GRADE_LABELS[grade].split(" ")[0]}
                    </button>
                  ))}
                </span>
              )}

              {swapSlot === slotIndex && (
                <span className={styles.swapForm}>
                  <span className={styles.boxHelp}>
                    <HelpTip
                      label="Como funciona trocar habilidade"
                      align="center"
                    >
                      Trocar substitui esta habilidade por outra do elemento e
                      da categoria escolhidos. Custa 1 cristal do elemento novo,
                      a raridade é sorteada e o grau volta para I.
                    </HelpTip>
                  </span>
                  <button
                    type="button"
                    className={styles.boxClose}
                    aria-label={`Fechar troca de ${resolved.name}`}
                    onClick={() => {
                      setSwapSlot(null);
                      setPendingSwapSlot(null);
                      setDontWarnSwapAgain(false);
                    }}
                  >
                    ✕
                  </button>
                  <span className={styles.swapLabel}>Elemento novo</span>
                  <span className={styles.chips}>
                    {elements.map((element) => (
                      <button
                        key={element}
                        type="button"
                        className={`${styles.chip} ${swapElement === element ? styles.chipActive : ""}`}
                        aria-pressed={swapElement === element}
                        onClick={() => {
                          setSwapElement(element);
                          setPendingSwapSlot(null);
                        }}
                      >
                        <span
                          className={styles.inlineIcon}
                          style={{ color: ELEMENT_COLORS[element] }}
                          aria-hidden="true"
                        >
                          <ElementIcon element={element} size={16} />
                        </span>
                        {ELEMENT_LABELS[element]}
                      </button>
                    ))}
                  </span>
                  <span className={styles.swapLabel}>Categoria nova</span>
                  <span className={styles.chips}>
                    {SKILL_CATEGORIES.map((category) => (
                      <button
                        key={category}
                        type="button"
                        className={`${styles.chip} ${swapCategory === category ? styles.chipActive : ""}`}
                        aria-pressed={swapCategory === category}
                        title={CATEGORY_SUMMARY[category]}
                        onClick={() => {
                          setSwapCategory(category);
                          setPendingSwapSlot(null);
                        }}
                      >
                        <SkillCategoryIcon category={category} size={15} />
                        {CATEGORY_LABELS[category]}
                      </button>
                    ))}
                  </span>
                  <span className={styles.swapSummary}>
                    {CATEGORY_SUMMARY[swapCategory]}
                  </span>
                  {swapCategory === "manipulation" && (
                    <>
                      <span className={styles.swapLabel}>Atributo</span>
                      <span className={styles.chips}>
                        {MANIPULATION_STATS.map((stat) => (
                          <button
                            key={stat}
                            type="button"
                            className={`${styles.chip} ${swapStat === stat ? styles.chipActive : ""}`}
                            aria-pressed={swapStat === stat}
                            onClick={() => {
                              setSwapStat(stat);
                              setPendingSwapSlot(null);
                            }}
                          >
                            <SparkIcon size={14} />
                            {SKILL_STAT_LABELS[stat]}
                          </button>
                        ))}
                      </span>
                    </>
                  )}
                  <span className={styles.swapWarning}>
                    A raridade da habilidade nova é sorteada e o grau recomeça
                    no I Básico. A atual sai do kit.
                  </span>
                  <span className={styles.trainCost}>
                    Custo:{" "}
                    <span
                      className={styles.balanceIcon}
                      style={{ color: ELEMENT_COLORS[swapElement] }}
                      aria-hidden="true"
                    >
                      <ElementIcon element={swapElement} size={17} />
                    </span>
                    {SKILLS.crystalCostPerSwap} Cristal de{" "}
                    {ELEMENT_LABELS[swapElement]} · você tem {crystal}
                  </span>
                  {crystal < SKILLS.crystalCostPerSwap && (
                    <span className={styles.insufficient} role="alert">
                      Cristal de {ELEMENT_LABELS[swapElement]} insuficiente:
                      você tem {crystal}, precisa de {SKILLS.crystalCostPerSwap}
                      .
                    </span>
                  )}
                  {pendingSwapSlot === slotIndex ? (
                    <span
                      className={styles.swapConfirmBox}
                      role="alertdialog"
                      aria-label={`Confirmar troca de habilidade rara ou superior`}
                    >
                      <strong>Tem certeza que quer trocar?</strong>
                      <span>
                        Esta habilidade é rara ou superior. Ela vai sair do kit,
                        a raridade da nova será sorteada e o grau volta para I.
                      </span>
                      <label className={styles.dontWarnAgain}>
                        <input
                          type="checkbox"
                          checked={dontWarnSwapAgain}
                          onChange={(event) =>
                            setDontWarnSwapAgain(event.target.checked)
                          }
                        />
                        Não avisar de novo
                      </label>
                      <span className={styles.swapConfirmActions}>
                        <button
                          type="button"
                          className={`${styles.confirmButton} ${storyGuideStep === 0 ? styles.guideHighlight : ""}`}
                          data-guide-highlight={storyGuideStep === 0 ? "skill-swap-confirm" : undefined}
                          disabled={crystal < SKILLS.crystalCostPerSwap}
                          aria-label={`Sim, trocar ${resolved.name}`}
                          onClick={() => confirmSwap(slotIndex)}
                        >
                          Sim, trocar
                        </button>
                        <button
                          type="button"
                          className={styles.cancelButton}
                          aria-label={`Cancelar troca de ${resolved.name}`}
                          onClick={() => {
                            setPendingSwapSlot(null);
                            setDontWarnSwapAgain(false);
                          }}
                        >
                          Cancelar
                        </button>
                      </span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      className={`${styles.confirmButton} ${storyGuideStep === 0 ? styles.guideHighlight : ""}`}
                      data-guide-highlight={storyGuideStep === 0 ? "skill-swap-confirm" : undefined}
                      disabled={crystal < SKILLS.crystalCostPerSwap}
                      aria-label={`Confirmar troca de ${resolved.name}`}
                      onClick={() => confirmSwap(slotIndex)}
                    >
                      Trocar
                    </button>
                  )}
                </span>
              )}
              {trainSlot === slotIndex && (
                <span className={`${styles.swapForm} ${styles.trainForm}`}>
                  <span className={styles.boxHelp}>
                    <HelpTip
                      label="Como funciona treinar habilidade"
                      align="center"
                    >
                      Treinar sobe o grau da habilidade gastando Essência
                      Elemental. Grau maior aumenta o efeito e o bônus; a
                      raridade limita o grau máximo.
                    </HelpTip>
                  </span>
                  <button
                    type="button"
                    className={styles.boxClose}
                    aria-label={`Fechar treino de ${resolved.name}`}
                    onClick={() => setTrainSlot(null)}
                  >
                    ✕
                  </button>
                  <span className={styles.swapLabel}>
                    Treinar {resolved.name}
                  </span>
                  {next && nextSlot && trainCost !== null ? (
                    <>
                      <span className={styles.trainCompare}>
                        <span>
                          Grau{" "}
                          <GradeBadge grade={slot.grade} size="sm" inline />{" "}
                          {GRADE_LABELS[slot.grade]
                            .split(" ")
                            .slice(1)
                            .join(" ")}{" "}
                          →{" "}
                          <GradeBadge grade={nextSlot.grade} size="sm" inline />{" "}
                          <strong>
                            {GRADE_LABELS[nextSlot.grade]
                              .split(" ")
                              .slice(1)
                              .join(" ")}
                          </strong>
                        </span>
                        <span>
                          <span
                            className={styles.inlineIcon}
                            aria-hidden="true"
                          >
                            {resolved.healPercent ? (
                              <SparkIcon size={15} />
                            ) : resolved.field ? (
                              <SkillCategoryIcon category="field" size={15} />
                            ) : (
                              <SwordsIcon size={15} />
                            )}
                          </span>{" "}
                          {resolved.healPercent
                            ? "Cura"
                            : resolved.field
                              ? "Campo sem dano · buff de área"
                              : "Dano"}{" "}
                          {resolved.healPercent
                            ? `${resolved.healPercent}%`
                            : resolved.field
                              ? `+${resolved.field.elementalEffectDamagePercent}% efeito elemental por ${resolved.field.durationRounds} rounds${resolved.field.healPercent ? ` · cura leve ${resolved.field.healPercent}%` : ""}`
                              : resolved.damage}{" "}
                          →{" "}
                          <strong>
                            {next.healPercent
                              ? `${next.healPercent}%`
                              : next.field
                                ? `+${next.field.elementalEffectDamagePercent}% efeito elemental por ${next.field.durationRounds} rounds${next.field.healPercent ? ` · cura leve ${next.field.healPercent}%` : ""}`
                                : next.damage}
                          </strong>
                        </span>
                        <span>
                          <span
                            className={styles.inlineIcon}
                            aria-hidden="true"
                          >
                            <SparkIcon size={15} />
                          </span>{" "}
                          Bônus da habilidade:{" "}
                          {bonusText(skillStatBonuses(slot))} →{" "}
                          <strong>
                            {bonusText(skillStatBonuses(nextSlot))}
                          </strong>{" "}
                          <HelpTip label="O que é o bônus da habilidade">
                            Esses valores somam no atributo base do nexian e
                            valem em toda batalha.
                          </HelpTip>
                        </span>
                        <span>
                          <span
                            className={styles.inlineIcon}
                            aria-hidden="true"
                          >
                            <HourglassIcon size={15} />
                          </span>{" "}
                          Cooldown {resolved.turnCooldown} →{" "}
                          <strong>{next.turnCooldown}</strong>
                        </span>
                      </span>
                      <span className={styles.trainCost}>
                        Custo:{" "}
                        <span
                          className={styles.balanceIcon}
                          style={{ color: "var(--color-gold-400)" }}
                          aria-hidden="true"
                        >
                          <SparkIcon size={17} />
                        </span>
                        {trainCost} de Essência Elemental · você tem {essence}
                      </span>
                      {essence < trainCost && (
                        <span className={styles.insufficient} role="alert">
                          Essência Elemental insuficiente: você tem {essence},
                          precisa de {trainCost}.
                        </span>
                      )}
                      <button
                        type="button"
                        className={`${styles.confirmButton} ${storyGuideStep === 1 ? styles.guideHighlight : ""}`}
                        data-guide-highlight={storyGuideStep === 1 ? "skill-train-confirm" : undefined}
                        disabled={essence < trainCost}
                        aria-label={`Subir grau de ${resolved.name}`}
                        onClick={() => upgrade(slotIndex)}
                      >
                        Treinar
                      </button>
                    </>
                  ) : (
                    <span className={styles.trainCost}>
                      Grau máximo da raridade {RARITY_LABELS[slot.rarity]} —
                      troque a habilidade para tentar uma raridade maior.
                    </span>
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
