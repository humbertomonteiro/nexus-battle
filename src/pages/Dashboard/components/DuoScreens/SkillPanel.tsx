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
import { ELEMENT_LABELS, PASSIVE_LABELS, PEOPLE_LABELS } from "../../../../ui/labels";
import HelpTip from "../../../../ui/HelpTip";
import {
  ElementIcon,
  SkillCategoryIcon,
  SwapIcon,
  SwordsIcon,
  TargetIcon,
} from "../../../../ui/icons";
import styles from "./SkillPanel.module.css";

/**
 * Nexian skill kit screen (Humberto, 25/12): mount the kit inside
 * the nexian's own elements, raise grades with Essência Elemental,
 * swap with the Cristal Elemental of the new element. Long
 * explanation behind "?", brief subtitle on screen, no box inside
 * a box. DEV edits land on the DEV kit overlay only.
 */

const CATEGORY_SUMMARY: Record<SkillCategory, string> = {
  projection: "Crítico + ATK elemental",
  coating: "Resistência + Defesa",
  construction: "ATK elemental + ATK físico",
  field: "Velocidade + Precisão",
  propulsion: "Crítico + ATK físico + ATK elemental",
  manipulation: "Um atributo à escolha, menor que o especialista",
};

/** Same element colors as the battle plaques (BattleArena). */
const ELEMENT_COLORS: Record<NexianElement, string> = {
  fire: "#c65a3a",
  water: "#5b93b8",
  earth: "#b08d3e",
  wind: "#7fae9d",
  light: "#cbb26a",
  darkness: "#8d7bb8",
  lightning: "#c9b458",
  forest: "#6d9a5f",
  ice: "#8fb4c4",
};
const PHYSICAL_COLOR = "#b8a888";
/** Same rarity colors as the cards: common stone, rare wine,
 *  legendary gold, elite purple (the cards' corrupted top tier). */
const RARITY_SEAL: Record<
  SkillRarity,
  { letter: string; color: string; text: string }
> = {
  common: { letter: "C", color: "#6e6250", text: "#f3e9d2" },
  rare: { letter: "R", color: "rgb(178,74,60)", text: "#ffe9ec" },
  legendary: { letter: "L", color: "rgb(184,147,74)", text: "#2a1a00" },
  elite: { letter: "E", color: "rgb(138,79,191)", text: "#f3e8ff" },
};
const GRADE_ROMAN: Record<SkillGrade, string> = { 1: "I", 2: "II", 3: "III", 4: "IV" };

function plaqueStyle(
  color: string,
  opaque = false
): React.CSSProperties {
  // Plaque: element color present, low transparency (26/12).
  // Train menu: fully opaque, no see-through over the screen.
  return {
    borderColor: `${color}aa`,
    backgroundColor: "#0d090b",
    // Dark shade of the element icon color, dark gradient (26/12):
    // the element tints the plaque without leaving the dark style.
    background: opaque
      ? `linear-gradient(100deg, color-mix(in srgb, ${color} 34%, #050304), color-mix(in srgb, ${color} 16%, #050304) 55%, #0a0608)`
      : `linear-gradient(100deg, color-mix(in srgb, ${color} 42%, #050304), color-mix(in srgb, ${color} 22%, #050304) 48%, #0a0608 82%)`,
    boxShadow: `inset 0 0 24px ${color}33`,
  };
}

/**
 * Category icon beside the skill name (Humberto, 26/12): the plaque
 * stays clean, clicking the glyph opens the HelpTip balloon with the
 * category name and the stat it gives while equipped.
 */
function CategoryTip({
  category,
  stat,
  color,
}: {
  category: SkillCategory;
  stat?: SkillStat;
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
      align="right"
    >
      <strong>{CATEGORY_LABELS[category]}</strong> —{" "}
      {category === "manipulation" && stat
        ? `um atributo à escolha, menor que o especialista; nesta habilidade: ${SKILL_STAT_LABELS[stat]}.`
        : `${CATEGORY_SUMMARY[category].charAt(0).toLowerCase()}${CATEGORY_SUMMARY[category].slice(1)} enquanto a habilidade está equipada.`}
    </HelpTip>
  );
}

/**
 * Rarity/grade/cooldown seals on the same line as the skill name
 * (Humberto, 26/12): name a bit smaller, description gets the room
 * the seals column used to take.
 */
function SkillSeals({
  rarity,
  grade,
  cooldown,
}: {
  rarity: SkillRarity;
  grade: SkillGrade;
  cooldown: number;
}) {
  const seal = RARITY_SEAL[rarity];
  return (
    <span className={styles.seals}>
      <span className={styles.sealWrap}>
        <span className={styles.sealLabel}>Raridade</span>
        <span
          className={styles.seal}
          style={{ background: seal.color, color: seal.text }}
          title={RARITY_LABELS[rarity]}
        >
          {seal.letter}
        </span>
      </span>
      <span className={styles.sealWrap}>
        <span className={styles.sealLabel}>Grau</span>
        <span
          className={`${styles.seal} ${styles.sealGrade}`}
          title={`Grau ${GRADE_LABELS[grade]}`}
        >
          {GRADE_ROMAN[grade]}
        </span>
      </span>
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
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
}) {
  const nexian = player.activeNexian;
  const kit = nexian.effectiveSkillKit;
  const elements = [nexian.element, nexian.secondaryElement].filter(
    (e): e is NexianElement => Boolean(e)
  );
  const essence = player.economy.materials[SKILLS.essenceMaterialId] ?? 0;
  const unlocked = unlockedSkillSlots(nexian.stage);

  const [notice, setNotice] = useState<string | null>(null);
  const [swapSlot, setSwapSlot] = useState<number | null>(null);
  const [swapElement, setSwapElement] = useState<NexianElement>(elements[0]);
  const [swapCategory, setSwapCategory] = useState<SkillCategory>("projection");
  const [swapStat, setSwapStat] = useState<SkillStat>("elementalAtk");
  const [trainSlot, setTrainSlot] = useState<number | null>(null);

  useEffect(() => {
    if (trainSlot === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTrainSlot(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [trainSlot]);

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
    setTrainSlot(null);
    refresh(
      `${result.skill.name ?? "Habilidade"} subiu para o grau ${GRADE_LABELS[result.skill.grade]} por ${result.cost} de Essência Elemental.`
    );
  };

  const openSwap = (slotIndex: number) => {
    setSwapSlot(swapSlot === slotIndex ? null : slotIndex);
    setSwapElement(kit.slots[slotIndex].element);
    setSwapCategory(kit.slots[slotIndex].category);
    setSwapStat(kit.slots[slotIndex].stat ?? "elementalAtk");
  };

  const confirmSwap = (slotIndex: number) => {
    const result = player.swapSkill(
      slotIndex,
      swapElement,
      swapCategory,
      swapCategory === "manipulation" ? swapStat : undefined
    );
    if (!result.ok) {
      setNotice(result.reason);
      return;
    }
    setSwapSlot(null);
    refresh(
      `Nova habilidade: ${result.skill.name}, raridade ${RARITY_LABELS[result.skill.rarity]}, grau ${GRADE_LABELS[result.skill.grade]}.`
    );
  };

  const devSet = (
    slotIndex: number,
    patch: { rarity?: SkillRarity; grade?: SkillGrade }
  ) => {
    if (player.setDevSkill(slotIndex, patch))
      refresh("DEV: habilidade ajustada só no kit de teste.");
  };

  const physical = nexian.skills[0];

  return (
    <div className={styles.panel}>
      <div className={styles.headRow}>
        <h3 className={styles.title}>Habilidades</h3>
        <HelpTip label="Como funcionam as habilidades do nexian">
          <strong>Habilidade = elemento + categoria + grau.</strong> A
          categoria dá o bônus de atributos enquanto a habilidade está
          equipada: Projeção (crítico + ATK elemental), Revestimento
          (resistência + defesa), Construção (ATK elemental + ATK
          físico), Campo (velocidade + precisão), Propulsão (crítico +
          os dois ATKs) e Manipulação (um atributo à escolha, menor que
          o especialista). Graus I Básico e II Desenvolvido são números
          inteiros; III Avançado e IV Supremo somam um percentual
          contido, sempre dentro dos tetos do jogo (defesa 50, crítico
          50). <strong>Raridade</strong> limita o grau e aumenta a
          chance do efeito do elemento: Comum até o grau II e chance
          base, Rara até III e +10 pontos, Lendária até IV e +20, Elite
          até IV e efeito do elemento garantido e mais forte. O efeito
          do elemento é separado do bônus da categoria. Subir o grau
          custa Essência Elemental (1, depois 2, depois 4). Trocar
          custa 1 Cristal Elemental do elemento novo, sorteia a
          raridade da habilidade nova (Comum 50%, Rara 32%, Lendária
          14%, Elite 4%) e recomeça no grau I. O kit só monta dentro
          dos elementos do nexian. Slots abrem com o estágio: 2 no
          estágio I, 3 no II e 4 no III. Cura forte é biológica do
          Thalassai: só a Manipulação de Água de um thalassai cura;
          Floresta, Luz e Água mantêm só o efeito elemental leve.
          {player.devAllCards
            ? " Com o DEV ligado, essência e cristais vêm do saldo de teste e as edições ficam só no kit DEV, sem tocar no save real."
            : ""}
        </HelpTip>
      </div>
      <p className={styles.subtitle}>
        Monte o kit nos elementos de {nexian.name} · Essência sobe o grau ·
        Cristal troca a habilidade
      </p>
      <p className={styles.balances}>
        Essência Elemental: {essence}
        {elements.map(
          (element) =>
            ` · Cristal de ${ELEMENT_LABELS[element]}: ${
              player.economy.materials[`crystal-${element}`] ?? 0
            }`
        )}
        {player.devAllCards ? " · DEV: kit de teste" : ""}
      </p>
      <p className={styles.passive}>
        Passiva {PASSIVE_LABELS[nexian.people]} ({PEOPLE_LABELS[nexian.people]}):{" "}
        {peoplePassives[nexian.people].description}
      </p>
      {notice && <p className={styles.notice}>{notice}</p>}

      <ul className={styles.list}>
        <li className={styles.plaque} style={plaqueStyle("#8a7a5c")}>
          <span
            className={styles.orb}
            style={{ color: PHYSICAL_COLOR, borderColor: PHYSICAL_COLOR, boxShadow: `0 0 14px ${PHYSICAL_COLOR}55, inset 0 0 12px ${PHYSICAL_COLOR}40` }}
          >
            <SwordsIcon size={34} />
          </span>
          <span className={styles.plaqueBody}>
            <span className={styles.nameRow}>
              <span className={styles.plaqueName}>{physical.name}</span>
              <span className={styles.seals}>
                <span className={styles.sealWrap}>
                  <span className={styles.sealLabel}>Cooldown</span>
                  <span className={styles.seal}>0</span>
                </span>
              </span>
            </span>
            <span className={styles.meta}>Golpe físico · sem elemento</span>
            <span className={styles.effect}>Efeito: {physical.effect.description}</span>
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
          return (
            <li
              key={slotIndex}
              className={`${styles.plaque} ${locked ? styles.plaqueLocked : ""}`}
              style={plaqueStyle(color)}
            >
              <span
                className={styles.orb}
                style={{ color, borderColor: color, boxShadow: `0 0 14px ${color}66, inset 0 0 12px ${color}44` }}
              >
                <ElementIcon element={slot.element} size={34} />
              </span>
              <span className={styles.plaqueBody}>
                <span className={styles.nameRow}>
                  <span className={styles.plaqueName}>{resolved.name}</span>
                  <CategoryTip
                    category={slot.category}
                    stat={slot.stat}
                    color={color}
                  />
                  <SkillSeals
                    rarity={slot.rarity}
                    grade={slot.grade}
                    cooldown={resolved.turnCooldown}
                  />
                </span>
                <span className={styles.meta}>
                  {ELEMENT_LABELS[slot.element]} · {RARITY_LABELS[slot.rarity]}{" "}
                  · Grau {GRADE_LABELS[slot.grade]}
                </span>
                <span className={styles.effect}>
                  Efeito:{" "}
                  {resolved.healPercent
                    ? `cura biológica thalassai de ${resolved.healPercent}% do HP máximo`
                    : bonusText(skillStatBonuses(slot))}
                  {`. ${elementalEffectShortText(
                    slot.element,
                    resolved.elementalChanceBonus ?? 0,
                    slot.rarity === "elite"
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
                  {resolved.healPercent ? "Cura" : "Dano"}
                </span>
                <strong className={styles.damageValue}>
                  {resolved.healPercent ? `${resolved.healPercent}%` : resolved.damage}
                </strong>
              </span>
              <span className={styles.plaqueActions}>
                <button
                  type="button"
                  className={styles.actionButton}
                  aria-label={`Treinar ${resolved.name}`}
                  onClick={() => setTrainSlot(slotIndex)}
                >
                  <TargetIcon size={15} />
                  Treinar
                </button>
                <button
                  type="button"
                  className={styles.actionButton}
                  aria-expanded={swapSlot === slotIndex}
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
                  <span className={styles.swapLabel}>Elemento novo</span>
                  <span className={styles.chips}>
                    {elements.map((element) => (
                      <button
                        key={element}
                        type="button"
                        className={`${styles.chip} ${swapElement === element ? styles.chipActive : ""}`}
                        aria-pressed={swapElement === element}
                        onClick={() => setSwapElement(element)}
                      >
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
                        onClick={() => setSwapCategory(category)}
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
                            onClick={() => setSwapStat(stat)}
                          >
                            {SKILL_STAT_LABELS[stat]}
                          </button>
                        ))}
                      </span>
                    </>
                  )}
                  <span className={styles.swapWarning}>
                    A raridade da habilidade nova é sorteada e o grau
                    recomeça no I Básico. A atual sai do kit.
                  </span>
                  <button
                    type="button"
                    className={styles.confirmButton}
                    disabled={crystal < SKILLS.crystalCostPerSwap}
                    aria-label={`Confirmar troca de ${resolved.name}`}
                    onClick={() => confirmSwap(slotIndex)}
                  >
                    Trocar por 1 Cristal de {ELEMENT_LABELS[swapElement]}
                    {crystal < SKILLS.crystalCostPerSwap ? " (sem cristal)" : ""}
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {trainSlot !== null &&
        (() => {
          const slot = kit.slots[trainSlot];
          const resolved = resolveEquippedSkill(nexian.people, slot, trainSlot);
          const cost = skillUpgradeCost(slot);
          const color = ELEMENT_COLORS[slot.element];
          const nextSlot =
            cost === null
              ? null
              : { ...slot, grade: (slot.grade + 1) as SkillGrade };
          const next = nextSlot
            ? resolveEquippedSkill(nexian.people, nextSlot, trainSlot)
            : null;
          return (
            <div
              className={styles.trainBackdrop}
              onClick={() => setTrainSlot(null)}
            >
              <div
                className={styles.trainMenu}
                style={plaqueStyle(color, true)}
                role="dialog"
                aria-modal="true"
                aria-label={`Treinar ${resolved.name}`}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className={styles.trainClose}
                  aria-label="Fechar treino"
                  onClick={() => setTrainSlot(null)}
                >
                  ✕
                </button>
                <span className={styles.trainHead}>
                  <span
                    className={styles.orb}
                    style={{ color, borderColor: color, boxShadow: `0 0 14px ${color}66, inset 0 0 12px ${color}44` }}
                  >
                    <ElementIcon element={slot.element} size={34} />
                  </span>
                  <span className={styles.plaqueBody}>
                    <span className={styles.nameRow}>
                      <span className={styles.plaqueName}>{resolved.name}</span>
                      <CategoryTip
                        category={slot.category}
                        stat={slot.stat}
                        color={color}
                      />
                      <SkillSeals
                        rarity={slot.rarity}
                        grade={slot.grade}
                        cooldown={resolved.turnCooldown}
                      />
                    </span>
                    <span className={styles.meta}>
                      {ELEMENT_LABELS[slot.element]} ·{" "}
                      {RARITY_LABELS[slot.rarity]}
                    </span>
                    <span className={styles.effect}>
                      Efeito:{" "}
                      {resolved.healPercent
                        ? `cura biológica thalassai de ${resolved.healPercent}% do HP máximo`
                        : bonusText(skillStatBonuses(slot))}
                      {`. ${elementalEffectShortText(
                        slot.element,
                        resolved.elementalChanceBonus ?? 0,
                        slot.rarity === "elite"
                      )}.`}{" "}
                      <HelpTip
                        label={`O que faz o efeito de ${ELEMENT_LABELS[slot.element]}`}
                      >
                        {elementalEffectDescription(slot.element)}
                      </HelpTip>
                    </span>
                  </span>
                  <span className={styles.damageBox}>
                    <span className={styles.damageLabel}>
                      {resolved.healPercent ? "Cura" : "Dano"}
                    </span>
                    <strong className={styles.damageValue}>
                      {resolved.healPercent
                        ? `${resolved.healPercent}%`
                        : resolved.damage}
                    </strong>
                  </span>
                </span>

                {next && nextSlot && cost !== null ? (
                  <>
                    <div className={styles.trainCompare}>
                      <span>
                        Grau {GRADE_LABELS[slot.grade]} →{" "}
                        <strong>{GRADE_LABELS[nextSlot.grade]}</strong>
                      </span>
                      <span>
                        {resolved.healPercent ? "Cura" : "Dano"}{" "}
                        {resolved.healPercent
                          ? `${resolved.healPercent}%`
                          : resolved.damage}{" "}
                        →{" "}
                        <strong>
                          {next.healPercent
                            ? `${next.healPercent}%`
                            : next.damage}
                        </strong>
                      </span>
                      <span>
                        Bônus equipado: {bonusText(skillStatBonuses(slot))} →{" "}
                        <strong>{bonusText(skillStatBonuses(nextSlot))}</strong>
                      </span>
                      <span>
                        Cooldown {resolved.turnCooldown} →{" "}
                        <strong>{next.turnCooldown}</strong>
                      </span>
                    </div>
                    <p className={styles.trainCost}>
                      Custo: {cost} de Essência Elemental · você tem {essence}
                    </p>
                    <button
                      type="button"
                      className={styles.confirmButton}
                      disabled={essence < cost}
                      aria-label={`Subir grau de ${resolved.name}`}
                      onClick={() => upgrade(trainSlot)}
                    >
                      Treinar por {cost} essência
                      {essence < cost ? " (sem essência)" : ""}
                    </button>
                  </>
                ) : (
                  <p className={styles.trainCost}>
                    Grau máximo da raridade {RARITY_LABELS[slot.rarity]} — troque
                    a habilidade para tentar uma raridade maior.
                  </p>
                )}
              </div>
            </div>
          );
        })()}
    </div>
  );
}
