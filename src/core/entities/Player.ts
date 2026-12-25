import type { NexianCard } from "../types/CardsTypes";
import type { NexianProps } from "../types/NexianTypes";
import type { ItemBag } from "../types/Types";
import { Nexian } from "./Nexian";
import {
  EMPTY_HUMAN_STAT_POINTS,
  HUMAN_STAT_POINTS_PER_LEVEL,
  type HumanGender,
  type HumanStatKey,
  type HumanStatPoints,
} from "./Human";
import {
  applyEconomyReward,
  dismantleYield,
  emptyEconomy,
  normalizeEconomy,
  regenEnergy,
  type EconomyReward,
  type EconomyState,
} from "../services/Economy";
import {
  canAffordForge,
  forgeCapacity,
  forgeCost,
  forgeSteps,
  forgedCard,
  isAffixStep,
  normalizeCardForge,
  payForgeCost,
  type CardForgeRecord,
  type ForgeAffix,
} from "../services/Forge";

/** Deck limit (Humberto, 22/12): collection can grow, deck cannot. */
export const MAX_DECK_CARDS = 14;

export interface PlayerProps {
  id: string;
  name: string;
  nexianSquad: Nexian[];
  deckBattle: NexianCard[];
  mana: number;
  bag: ItemBag[];
  nexiansAcquired: NexianProps[];
  cardsAcquired: NexianCard[];
  /** Vitórias acumuladas (progresso p/ escalar o oponente). Opcional p/ saves antigos. */
  battleWins?: number;
  /** Legacy human training level (pre-Fase 3 saves); human level now
   *  follows the partner nexian's level. Kept for save compatibility. */
  humanLevel?: number;
  /** The human's stat points (accuracy/resistance/critical bonus
   *  granted to the partner; Fase 3). Optional for old saves. */
  humanStats?: HumanStatPoints;
  /** Alchemist appearance chosen at creation; absent in old saves
   *  until the player chooses once on the dashboard. */
  humanGender?: HumanGender;
  /** Base economy (Fase 4): coins/jewels/energy/named materials. */
  economy?: EconomyState;
  /** Forge I (Fase 5): card name -> forge level/affixes. */
  cardForge?: CardForgeRecord;
}

export interface PlayerDTO {
  id: string;
  name: string;
  nexianSquad: NexianProps[]; // DTO usa NexianProps
  deckBattle: NexianCard[];
  mana: number;
  bag: ItemBag[];
  nexiansAcquired: NexianProps[];
  cardsAcquired: NexianCard[];
  battleWins?: number;
  humanLevel?: number;
  humanStats?: HumanStatPoints;
  humanGender?: HumanGender;
  economy?: EconomyState;
  cardForge?: CardForgeRecord;
}

export class Player {
  private nexians: Nexian[];
  private activeNexianIndex: number = 0;

  constructor(private props: PlayerProps) {
    // Validações iniciais
    if (!props.name) throw new Error("Nome do jogador é obrigatório");
    if (
      !props.nexianSquad ||
      props.nexianSquad.length === 0 ||
      props.nexianSquad.length > 3
    ) {
      throw new Error("O esquadrão deve ter entre 1 e 3 Nexians");
    }
    if (props.mana < 0) throw new Error("Mana não pode ser negativa");
    if (props.mana > 10) throw new Error("Mana não pode ser maior que 10.");

    // Inicializa nexians a partir de nexianSquad
    this.nexians = props.nexianSquad.map((nexian) => {
      if (nexian instanceof Nexian) {
        return nexian;
      }
      return new Nexian(nexian);
    });

    // Inicializa nexiansAcquired com os Nexians do esquadrão, se não estiverem presentes
    const nexianSquadProps = this.nexians.map((nexian) => nexian.toDTO());
    const uniqueNexiansAcquired = [
      ...new Map(
        [...(props.nexiansAcquired ?? []), ...nexianSquadProps].map((item) => [
          item.name,
          item,
        ])
      ).values(),
    ];

    // Inicializa props com valores padrão
    this.props = {
      ...props,
      bag: props.bag ?? [],
      cardsAcquired: props.cardsAcquired ?? [],
      deckBattle: props.deckBattle ?? [],
      nexiansAcquired: uniqueNexiansAcquired,
      mana: props.mana ?? 0,
      battleWins: props.battleWins ?? 0,
      humanLevel: props.humanLevel ?? 0,
      humanStats: props.humanStats
        ? { ...props.humanStats }
        : { ...EMPTY_HUMAN_STAT_POINTS },
      economy: props.economy
        ? normalizeEconomy(props.economy, undefined, props.battleWins ?? 0)
        : emptyEconomy(),
      cardForge: normalizeCardForge(props.cardForge),
      name: props.name,
    };
    // Forge state applies over the base cards everywhere (Fase 5):
    // collection and deck carry the forged result into battle.
    this.props.cardsAcquired = this.props.cardsAcquired.map((card) =>
      forgedCard(card, this.props.cardForge ?? {})
    );
    this.props.deckBattle = this.props.deckBattle.map((card) =>
      forgedCard(card, this.props.cardForge ?? {})
    );

    // Valida se todas as cartas em deckBattle estão em cardsAcquired
    this.validateDeck();
  }

  // Getters
  get id() {
    return this.props.id;
  }

  get name() {
    return this.props.name;
  }

  get nexianSquad() {
    return [...this.nexians];
  }

  get activeNexian() {
    return this.nexians[this.activeNexianIndex];
  }

  get mainNexian() {
    return this.nexians[0];
  }

  get allNexians() {
    return [...this.nexians];
  }

  get currentActiveNexianIndex() {
    return this.activeNexianIndex;
  }

  get deckBattle() {
    return [...this.props.deckBattle];
  }

  get cardsAcquired() {
    return [...this.props.cardsAcquired];
  }

  get battleWins() {
    return this.props.battleWins ?? 0;
  }

  get humanLevel() {
    return this.props.humanLevel ?? 0;
  }

  /** The human's stat points — the human raises the partner's stats. */
  get humanStats(): HumanStatPoints {
    return { ...(this.props.humanStats ?? EMPTY_HUMAN_STAT_POINTS) };
  }

  get humanGender(): HumanGender | undefined {
    return this.props.humanGender;
  }

  setHumanGender(gender: HumanGender): void {
    this.props.humanGender = gender;
  }

  /** Level up grants the human stat points to distribute. */
  grantHumanStatPoints(levelsGained: number): number {
    const gained =
      Math.max(0, Math.floor(levelsGained)) * HUMAN_STAT_POINTS_PER_LEVEL;
    const stats = this.humanStats;
    stats.unspent += gained;
    this.props.humanStats = stats;
    return gained;
  }

  /** Spends one unspent point of the human into a stat. */
  distributeHumanStatPoint(key: HumanStatKey): boolean {
    const stats = this.humanStats;
    if (stats.unspent <= 0) return false;
    stats.unspent -= 1;
    stats[key] += 1;
    this.props.humanStats = stats;
    return true;
  }

  registerWin(): number {
    this.props.battleWins = this.battleWins + 1;
    return this.props.battleWins;
  }

  /** Economy with energy regen applied for display/spending. */
  get economy(): EconomyState {
    const current = regenEnergy(this.props.economy ?? emptyEconomy());
    this.props.economy = current;
    return {
      ...current,
      materials: { ...current.materials },
      seenMaterialIds: [...current.seenMaterialIds],
      artifacts: current.artifacts.map((artifact) => ({ ...artifact })),
    };
  }

  applyEconomyReward(reward: EconomyReward): void {
    this.props.economy = applyEconomyReward(this.economy, reward);
  }

  /**
   * Dismantles ONE duplicate copy into its family material. The last
   * copy never dismantles, and a copy sitting in the deck is kept:
   * only a spare beyond deck use can go.
   */
  dismantleDuplicate(cardName: string): { materialId: string; quantity: number } | null {
    const owned = this.props.cardsAcquired.filter((c) => c.name === cardName);
    const inDeck = this.props.deckBattle.filter((c) => c.name === cardName).length;
    if (owned.length <= Math.max(1, inDeck)) return null;
    const card = owned[owned.length - 1];
    const index = this.props.cardsAcquired.lastIndexOf(card);
    this.props.cardsAcquired = this.props.cardsAcquired.filter((_, i) => i !== index);
    const gained = dismantleYield(card);
    this.applyEconomyReward({ coins: 0, materials: { [gained.materialId]: gained.quantity } });
    return gained;
  }

  get cardForge(): CardForgeRecord {
    return JSON.parse(JSON.stringify(this.props.cardForge ?? {}));
  }

  /**
   * Forges one step of an owned card (Fase 5). Deterministic cost,
   * capacity gate by the alchemist level, affix choice required on
   * the middle/cap steps. Returns an honest reason when refused.
   */
  forgeCard(
    cardName: string,
    humanLevel: number,
    affix?: ForgeAffix
  ): { ok: true; level: number } | { ok: false; reason: string } {
    const owned = this.props.cardsAcquired.find((c) => c.name === cardName);
    if (!owned) return { ok: false, reason: "Você não tem esse card." };
    const record = this.cardForge;
    const state = record[cardName] ?? { level: 0, affixes: [] };
    const steps = forgeSteps(owned);
    if (state.level >= steps)
      return { ok: false, reason: "Esse card já está no teto da forja." };
    const next = state.level + 1;
    const capacity = forgeCapacity(owned, humanLevel);
    if (next > capacity)
      return {
        ok: false,
        reason: `Seu alquimista alcança ${capacity}/${steps} até o nível ${humanLevel <= 10 ? 10 : 30}.`,
      };
    if (isAffixStep(owned, next) && !affix)
      return { ok: false, reason: "Escolha um afixo para esse degrau." };
    const cost = forgeCost(owned, state.level);
    if (!cost) return { ok: false, reason: "Esse card já está no teto da forja." };
    if (!canAffordForge(this.economy, cost))
      return { ok: false, reason: "Material, moeda ou joia insuficiente." };
    this.props.economy = payForgeCost(this.economy, cost);
    record[cardName] = {
      level: next,
      affixes: affix && isAffixStep(owned, next)
        ? [...state.affixes, affix]
        : state.affixes,
    };
    this.props.cardForge = record;
    this.props.cardsAcquired = this.props.cardsAcquired.map((card) =>
      card.name === cardName ? forgedCard({ ...card, forge: undefined }, record) : card
    );
    this.props.deckBattle = this.props.deckBattle.map((card) =>
      card.name === cardName ? forgedCard({ ...card, forge: undefined }, record) : card
    );
    return { ok: true, level: next };
  }

  /** Full props for createPlayer, so no call site can drop a field. */
  toProps(): PlayerProps {
    return {
      id: this.id,
      name: this.name,
      nexianSquad: this.nexianSquad,
      deckBattle: this.deckBattle,
      mana: this.mana,
      bag: this.bag,
      nexiansAcquired: this.nexiansAcquired,
      cardsAcquired: this.cardsAcquired,
      battleWins: this.battleWins,
      humanLevel: this.humanLevel,
      humanStats: this.humanStats,
      humanGender: this.humanGender,
      economy: this.economy,
      cardForge: this.cardForge,
    };
  }

  get mana() {
    return this.props.mana;
  }

  get bag() {
    return [...this.props.bag];
  }

  get nexiansAcquired() {
    return [...this.props.nexiansAcquired];
  }

  // Métodos de Inventário
  hasItem(itemName: string): boolean {
    return this.props.bag.some((item) => item.name === itemName);
  }

  getItemQuantity(itemName: string): number {
    return this.props.bag.find((item) => item.name === itemName)?.quantity ?? 0;
  }

  addItem(itemName: string, quantity: number): void {
    if (quantity <= 0 || !Number.isInteger(quantity)) {
      throw new Error("Quantidade deve ser um inteiro positivo");
    }

    const existingItemIndex = this.props.bag.findIndex(
      (item) => item.name === itemName
    );
    let newBag: ItemBag[];
    if (existingItemIndex !== -1) {
      newBag = [...this.props.bag];
      newBag[existingItemIndex] = {
        ...newBag[existingItemIndex],
        quantity: newBag[existingItemIndex].quantity + quantity,
      };
    } else {
      newBag = [...this.props.bag, { name: itemName, quantity }];
    }
    this.props.bag = newBag;
  }

  removeItem(itemName: string, quantity: number): void {
    if (quantity <= 0 || !Number.isInteger(quantity)) {
      throw new Error("Quantidade deve ser um inteiro positivo");
    }

    const itemIndex = this.props.bag.findIndex(
      (item) => item.name === itemName
    );
    if (itemIndex === -1) {
      throw new Error(`Item ${itemName} não encontrado`);
    }

    const newBag = [...this.props.bag];
    const item = newBag[itemIndex];
    if (item.quantity < quantity) {
      throw new Error(`Quantidade insuficiente de ${itemName}`);
    }

    item.quantity -= quantity;
    if (item.quantity === 0) {
      newBag.splice(itemIndex, 1);
    }
    this.props.bag = newBag;
  }

  // Métodos de Mana
  addMana(amount: number): void {
    if (amount < 0) throw new Error("Quantidade de mana deve ser não negativa");
    if (amount + this.props.mana > 10) {
      this.props.mana = 10;
    } else {
      this.props.mana += amount;
    }
  }

  /** Sets the reserve directly (rising-mana refill), clamped to 0-10. */
  setMana(amount: number): void {
    this.props.mana = Math.max(0, Math.min(10, Math.floor(amount)));
  }

  consumeMana(amount: number): boolean {
    if (amount < 0) throw new Error("Quantidade de mana deve ser não negativa");
    if (this.props.mana >= amount) {
      this.props.mana -= amount;
      return true;
    }
    return false;
  }

  // Métodos de Cards
  addCard(newCard: NexianCard): void {
    if (!newCard || !newCard.name) throw new Error("Carta inválida");
    this.props.cardsAcquired = [...this.props.cardsAcquired, newCard];
  }

  removeCard(cardName: string): void {
    if (!cardName) throw new Error("Nome da carta inválido");
    // Remove do deckBattle se estiver presente
    this.props.deckBattle = this.props.deckBattle.filter(
      (c) => c.name !== cardName
    );
    // Remove de cardsAcquired
    this.props.cardsAcquired = this.props.cardsAcquired.filter(
      (c) => c.name !== cardName
    );
  }

  updateDeckBattle(newDeck: NexianCard[]): void {
    if (!Array.isArray(newDeck)) throw new Error("O deck deve ser um array");
    if (newDeck.some((card) => !card?.name))
      throw new Error("Cartas inválidas no deck");
    if (newDeck.length > MAX_DECK_CARDS)
      throw new Error(`O deck pode ter no máximo ${MAX_DECK_CARDS} cartas`);
    // Verifica se todas as cartas do novo deck estão em cardsAcquired
    if (!this.deckFitsCollection(newDeck)) {
      throw new Error("Algumas cartas do deck não estão em cardsAcquired");
    }
    this.props.deckBattle = newDeck;
  }

  // Métodos de Nexians
  addNexian(nexianProps: NexianProps): void {
    const nexian = new Nexian(nexianProps);
    const newNexiansAcquired = [
      ...new Map(
        [...this.props.nexiansAcquired, nexianProps].map((item) => [
          item.name,
          item,
        ])
      ).values(),
    ];
    this.props.nexiansAcquired = newNexiansAcquired;

    if (this.nexians.length < 3) {
      this.nexians.push(nexian);
    }
  }

  addNexianToSquad(nexianProps: NexianProps): void {
    if (this.nexians.length >= 3) {
      throw new Error("O esquadrão já possui o máximo de 3 Nexians");
    }
    const nexian = new Nexian(nexianProps);
    this.nexians.push(nexian);
    // Garante que o Nexian esteja em nexiansAcquired
    if (!this.props.nexiansAcquired.some((n) => n.name === nexianProps.name)) {
      this.props.nexiansAcquired = [...this.props.nexiansAcquired, nexianProps];
    }
  }

  removeNexianFromSquad(nexianName: string): void {
    const index = this.nexians.findIndex((n) => n.name === nexianName);
    if (index === -1) {
      throw new Error(`Nexian ${nexianName} não encontrado no esquadrão`);
    }
    if (this.nexians.length <= 1) {
      throw new Error("O esquadrão deve ter pelo menos 1 Nexian");
    }
    this.nexians.splice(index, 1);
    if (this.activeNexianIndex >= this.nexians.length) {
      this.activeNexianIndex = 0;
    }
  }

  setActiveNexian(nexianIndex: number): void {
    if (nexianIndex < 0 || nexianIndex >= this.nexians.length) {
      throw new Error("Índice de Nexian inválido");
    }
    this.activeNexianIndex = nexianIndex;
  }

  // Validação do deck
  private deckFitsCollection(deck: NexianCard[]): boolean {
    const owned = new Map<string, number>();
    for (const card of this.props.cardsAcquired) {
      owned.set(card.name, (owned.get(card.name) ?? 0) + 1);
    }
    const used = new Map<string, number>();
    for (const card of deck) {
      const count = (used.get(card.name) ?? 0) + 1;
      if (count > (owned.get(card.name) ?? 0)) return false;
      used.set(card.name, count);
    }
    return true;
  }

  private validateDeck(): void {
    if (this.props.deckBattle.length > MAX_DECK_CARDS) {
      throw new Error(
        `O deck pode ter no máximo ${MAX_DECK_CARDS} cartas`
      );
    }
    if (!this.deckFitsCollection(this.props.deckBattle)) {
      throw new Error(
        "Algumas cartas do deckBattle não estão em cardsAcquired"
      );
    }
  }

  toDTO(): PlayerDTO {
    return {
      id: this.props.id,
      name: this.props.name,
      nexianSquad: this.nexians.map((n) => n.toDTO()),
      deckBattle: [...this.props.deckBattle],
      mana: this.props.mana,
      bag: [...this.props.bag],
      nexiansAcquired: [...this.props.nexiansAcquired],
      cardsAcquired: [...this.props.cardsAcquired],
      battleWins: this.battleWins,
      humanLevel: this.humanLevel,
      humanStats: this.humanStats,
      humanGender: this.humanGender,
      economy: this.economy,
      cardForge: this.cardForge,
    };
  }
}
