import { useState } from "react";
import { createPortal } from "react-dom";
import GameButton from "./GameButton";
import {
  DeckIcon,
  HourglassIcon,
  ManualIcon,
  ReactionIcon,
  SlotIcon,
  SparkIcon,
  SwordsIcon,
} from "./icons";
import styles from "./BattleManual.module.css";

/**
 * Manual de batalha (Humberto, 31/12): presente do Edran depois
 * da missão 1. Mora como primeira opção do menu direito do
 * inventário e abre também pelo ícone na batalha. Índice de
 * seções à esquerda (chips no mobile), conteúdo curto por
 * seção — o mesmo componente nos dois lugares.
 */

export type BattleManualSectionId =
  | "batalha"
  | "equipamentos"
  | "habilidades"
  | "mana-sinergia"
  | "reacoes"
  | "forja-reliquias";

interface ManualSection {
  id: BattleManualSectionId;
  label: string;
  icon: React.ReactNode;
  intro: string;
  entries: { title: string; icon?: React.ReactNode; text: string }[];
}

const SECTIONS: ManualSection[] = [
  {
    id: "batalha",
    label: "Batalha",
    icon: <SwordsIcon size={20} />,
    intro: "Você e seu parceiro contra o outro lado. Quem cai é o nexian.",
    entries: [
      {
        title: "O turno",
        icon: <HourglassIcon size={20} />,
        text: "Materialize cards com a mana do round e termine usando uma habilidade: é ela que passa o turno. Quem é mais rápido age primeiro; velocidade muito maior pode render um movimento extra.",
      },
      {
        title: "Cards de equipamento",
        icon: <DeckIcon size={20} />,
        text: "O humano evoca equipamentos no parceiro pelos slots: elmo, peitoral, manoplas, perneiras e as duas mãos. Card materializado gera sinergia e dura alguns rounds.",
      },
      {
        title: "Vitória",
        icon: <SparkIcon size={20} />,
        text: "Zere o HP do nexian inimigo. Escudo absorve antes do HP, então quebrar a defesa na hora certa vale tanto quanto atacar forte.",
      },
    ],
  },
  {
    id: "equipamentos",
    label: "Cards de equipamento",
    icon: <DeckIcon size={20} />,
    intro:
      "Cada peça possui características próprias: atributos diferentes e reações únicas no combate.",
    entries: [
      {
        title: "Elmo",
        icon: <SlotIcon slot="head" size={24} />,
        text: "Atributos: Precisão, Resistência e Crítico. Reação: anula o desvio das perneiras do oponente, gastando 1 de duração e sinergia. Só perneiras — não anula Instinto, Ilusão nem escudo.",
      },
      {
        title: "Peitoral",
        icon: <SlotIcon slot="chest" size={24} />,
        text: "Atributos: Defesa e Resistência, com a maior capacidade de Defesa. Reação: quebra o peitoral para transformar um crítico em golpe normal; o aviso mostra o crítico vindo e você decide.",
      },
      {
        title: "Manoplas",
        icon: <SlotIcon slot="arms" size={24} />,
        text: "Atributos: ATK físico ou ATK elemental, nunca os dois, e Resistência. Reação: contra-ataque no golpe que acertaria, gastando 1 de duração e sinergia.",
      },
      {
        title: "Perneiras",
        icon: <SlotIcon slot="legs" size={24} />,
        text: "Atributos: Velocidade, Precisão e Resistência — é o único equipamento sem debuff de velocidade. Reação: chance de desviar do ataque inteiro (20/30/40/45% por raridade), gastando 1 de duração e sinergia.",
      },
      {
        title: "Arma",
        icon: <SlotIcon slot="rightHand" size={24} />,
        text: "Atributos: ATK físico, ATK elemental e Crítico; arma híbrida tem os dois ATKs. Arma de duas mãos ocupa também o espaço do escudo e vale 120% de duas armas de uma mão. Sem reação própria.",
      },
      {
        title: "Escudo",
        icon: <SlotIcon slot="leftHand" size={24} />,
        text: "Só pool de resistência, sem atributo passivo: equipado, o pool absorve o dano antes do HP. A reação é só de escudo não equipado, com mana sobrando e sem comer o próximo turno; se as duas mãos tiverem armas, o escudo entra por cima descartando uma. Com escudo nos dois slots, a reação fica inativa.",
      },
    ],
  },
  {
    id: "habilidades",
    label: "Habilidades",
    icon: <SparkIcon size={20} />,
    intro: "As habilidades são do nexian: elemento, categoria e grau.",
    entries: [
      {
        title: "Slots por estágio",
        text: "Estágio I tem 2 habilidades elementais, o II tem 3 e os estágios III e IV têm 4 — além do golpe físico. Evoluir permanentemente é no nível 15.",
      },
      {
        title: "Categorias",
        text: "Projeção ataca de longe com dano elemental; Revestimento bate de perto e desgasta equipamento; Construção e Propulsão misturam ataque e utilidade; Manipulação foca um atributo; Campo não causa dano direto, mas fortalece o time.",
      },
      {
        title: "Grau e raridade",
        text: "Grau maior é dano e efeito maiores, com recarga maior. Raridade maior sobe a chance do efeito elemental e libera graus mais altos.",
      },
    ],
  },
  {
    id: "mana-sinergia",
    label: "Mana e sinergia",
    icon: <SparkIcon size={20} />,
    intro: "Mana decide o que você evoca; sinergia decide o quanto vocês crescem.",
    entries: [
      {
        title: "Mana",
        text: "A mana sobe de 1 em 1 a cada round, até 10. Use bem: gastar tudo cedo deixa você sem reação; guardar mana que sobra vira defesa no turno do oponente.",
      },
      {
        title: "Sinergia",
        text: "Materializar cards gera sinergia. Em 100, o nexian evolui temporariamente por 2 rounds, uma vez por batalha; depois a sinergia cai para 30.",
      },
      {
        title: "Amplificação do humano",
        text: "Quanto maior o round, maior a amplificação que o alquimista passa ao parceiro: ataque elemental e físico crescem com os cristais de mana.",
      },
    ],
  },
  {
    id: "reacoes",
    label: "Reações",
    icon: <ReactionIcon size={20} />,
    intro: "Reação é defesa decidida na hora do golpe, sem cronômetro.",
    entries: [
      {
        title: "Só quando ajuda",
        text: "O jogo só pede reação quando o golpe acertaria de verdade: golpe que já desviaria sozinho não gasta nada seu. Uma reação por turno.",
      },
      {
        title: "Custo",
        text: "Armadura reage gastando 1 de duração e sinergia. Escudo reage com a mana que sobrou do seu turno, sem descontar do próximo.",
      },
      {
        title: "Ordem",
        text: "Desvio das perneiras vem primeiro; o elmo do atacante pode anular esse desvio; o peitoral quebra por último, só contra crítico.",
      },
    ],
  },
  {
    id: "forja-reliquias",
    label: "Forja e relíquias",
    icon: <ManualIcon size={20} />,
    intro: "O arsenal cresce fora da batalha, no alquimista.",
    entries: [
      {
        title: "Aprimorar",
        text: "Material vira força no card que você já tem, sem nunca perder progresso. Afixos aparecem ao cruzar 50% e 100% da capacidade.",
      },
      {
        title: "Construir",
        text: "Receita de forja cria peça nova: você escolhe o tipo, o nome e gasta material e moedas. O resultado nasce dentro da faixa da raridade.",
      },
      {
        title: "Relíquias",
        text: "Manopla, Martelo e Orbe trabalham por você em toda batalha. Fundir três relíquias da mesma raridade tenta subir a principal de raridade.",
      },
    ],
  },
];

interface Props {
  initialSection?: BattleManualSectionId;
  /** Seção destacada pelo tutorial (anel dourado pulsando). */
  highlightSection?: BattleManualSectionId | null;
  onSectionChange?: (section: BattleManualSectionId) => void;
  /** Sem onClose, o manual é página (inventário); com, é popup. */
  onClose?: () => void;
}

export default function BattleManual({
  initialSection = "batalha",
  highlightSection = null,
  onSectionChange,
  onClose,
}: Props) {
  const [sectionId, setSectionId] =
    useState<BattleManualSectionId>(initialSection);
  const section =
    SECTIONS.find((entry) => entry.id === sectionId) ?? SECTIONS[0];

  const choose = (id: BattleManualSectionId) => {
    setSectionId(id);
    onSectionChange?.(id);
  };

  const body = (
    <div className={styles.manual} data-battle-manual="">
      <header className={styles.head}>
        <span className={styles.headIcon}>
          <ManualIcon size={26} />
        </span>
        <span className={styles.headText}>
          <strong>Manual de Batalha</strong>
          <small>Batalhas, equipamentos e suas propriedades</small>
        </span>
        {onClose && (
          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label="Fechar manual de batalha"
          >
            ✕
          </button>
        )}
      </header>
      <div className={styles.layout}>
        <nav className={styles.index} aria-label="Índice do manual">
          {SECTIONS.map((entry, index) => (
            <button
              key={entry.id}
              type="button"
              className={`${styles.indexButton} ${
                entry.id === sectionId ? styles.indexActive : ""
              } ${
                entry.id === highlightSection ? styles.indexHighlight : ""
              }`}
              onClick={() => choose(entry.id)}
              aria-pressed={entry.id === sectionId}
              data-manual-section={entry.id}
            >
              <span className={styles.indexNumber}>{index + 1}</span>
              <span className={styles.indexIcon}>{entry.icon}</span>
              <span>{entry.label}</span>
            </button>
          ))}
        </nav>
        <section
          className={styles.content}
          aria-label={section.label}
          data-manual-content={section.id}
        >
          <h3 className={styles.contentTitle}>
            {section.icon} {section.label}
          </h3>
          <p className={styles.intro}>{section.intro}</p>
          <div className={styles.entries}>
            {section.entries.map((entry) => (
              <article key={entry.title} className={styles.entry}>
                <h4 className={styles.entryTitle}>
                  {entry.icon}
                  {entry.title}
                </h4>
                <p className={styles.entryText}>{entry.text}</p>
              </article>
            ))}
          </div>
          {onClose && (
            <GameButton variant="ghost" onClick={onClose}>
              Fechar manual
            </GameButton>
          )}
        </section>
      </div>
    </div>
  );

  if (!onClose) return body;
  return createPortal(
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label="Manual de Batalha">
      {body}
    </div>,
    document.body,
  );
}
