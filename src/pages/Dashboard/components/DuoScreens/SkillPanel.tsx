import { useState } from "react";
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
import { elementalEffectDescription } from "../../../../core/services/ElementalEffects";
import { peoplePassives } from "../../../../data/PeoplePassives";
import { ELEMENT_LABELS, PASSIVE_LABELS, PEOPLE_LABELS } from "../../../../ui/labels";
import HelpTip from "../../../../ui/HelpTip";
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
        <li className={styles.row}>
          <span className={styles.head}>
            <strong>{physical.name}</strong>
            <span className={styles.meta}>
              Golpe físico · {physical.damage} dano · sem recarga
            </span>
          </span>
          <span className={styles.effect}>{physical.effect.description}</span>
        </li>

        {kit.slots.map((slot, slotIndex) => {
          const resolved = resolveEquippedSkill(nexian.people, slot, slotIndex);
          const cost = skillUpgradeCost(slot);
          const locked = slotIndex >= unlocked;
          const crystal =
            player.economy.materials[`crystal-${swapElement}`] ?? 0;
          return (
            <li
              key={slotIndex}
              className={`${styles.row} ${locked ? styles.rowLocked : ""}`}
            >
              <span className={styles.head}>
                <strong>{resolved.name}</strong>
                <span className={styles.meta}>
                  {ELEMENT_LABELS[slot.element]} · {CATEGORY_LABELS[slot.category]}
                  {slot.category === "manipulation" && slot.stat
                    ? ` (${SKILL_STAT_LABELS[slot.stat]})`
                    : ""}{" "}
                  · {RARITY_LABELS[slot.rarity]} · Grau {GRADE_LABELS[slot.grade]}
                </span>
              </span>
              <span className={styles.effect}>
                {resolved.healPercent
                  ? `Cura biológica thalassai de ${resolved.healPercent}% do HP máximo`
                  : `${resolved.damage} dano`}
                {` · recarga ${resolved.turnCooldown} · equipado: ${bonusText(skillStatBonuses(slot))}.`}
                {slot.rarity === "elite"
                  ? " Efeito do elemento garantido e mais forte."
                  : resolved.elementalChanceBonus
                    ? ` Efeito do elemento com +${resolved.elementalChanceBonus} pontos de chance.`
                    : " Efeito do elemento na chance base."}
                {elementalEffectDescription(slot.element)
                  ? ` ${elementalEffectDescription(slot.element)}`
                  : ""}
              </span>
              {locked && (
                <span className={styles.lockedNote}>
                  Abre no estágio {slotIndex === 2 ? "II" : "III"} — pode
                  preparar, o bônus vale quando abrir.
                </span>
              )}
              <span className={styles.actions}>
                <button
                  type="button"
                  className={styles.actionButton}
                  disabled={cost === null || essence < cost}
                  aria-label={`Subir grau de ${resolved.name}`}
                  onClick={() => upgrade(slotIndex)}
                >
                  {cost === null
                    ? `Grau máximo da raridade ${RARITY_LABELS[slot.rarity]}`
                    : `Subir grau · ${cost} essência`}
                </button>
                <button
                  type="button"
                  className={styles.actionButton}
                  aria-expanded={swapSlot === slotIndex}
                  aria-label={`Trocar ${resolved.name}`}
                  onClick={() => openSwap(slotIndex)}
                >
                  Trocar habilidade
                </button>
              </span>

              {player.devAllCards && (
                <span className={styles.devRow}>
                  <span className={styles.devLabel}>DEV</span>
                  {SKILL_RARITIES.map((rarity) => (
                    <button
                      key={rarity}
                      type="button"
                      className={`${styles.chip} ${slot.rarity === rarity ? styles.chipActive : ""}`}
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
                      className={`${styles.chip} ${slot.grade === grade ? styles.chipActive : ""}`}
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
    </div>
  );
}
