import { BattleActor } from "../services/BattleActor";
import { EffectManager } from "../services/EffectManager";
import { PassiveManager } from "../services/PassiveManager";
import { CardManager } from "../services/CardManager";
import type { Skill } from "../types/NexianTypes";
import type { NexianCard } from "../types/CardsTypes";
import { Player, type PlayerProps } from "./Player";
import { Nexian } from "./Nexian";

export interface BattleState {
  player1: Player;
  player2: Player;
  currentTurn: "player1" | "player2";
  round: number;
  messages: string[];
  availableSkills: {
    player1: Skill[];
    player2: Skill[];
  };
  availableCards: {
    player1: NexianCard[];
    player2: NexianCard[];
  };
  battleSynergy: {
    player1: number;
    player2: number;
  };
}

export class Battle {
  private player1: Player;
  private player2: Player;
  private currentTurn: "player1" | "player2";
  private starterSet: boolean = false;
  private round: number = 0;
  private hasUsedSkillOrPassed: { player1: boolean; player2: boolean } = {
    player1: false,
    player2: false,
  };
  private messages: string[] = [];

  private effectManager: EffectManager;
  private passiveManager: PassiveManager;
  private battleActor: BattleActor;
  private cardManagerP1: CardManager;
  private cardManagerP2: CardManager;

  p1Cooldowns: Map<string, number> = new Map();
  p2Cooldowns: Map<string, number> = new Map();

  private battleSynergy: { player1: number; player2: number } = {
    player1: 0,
    player2: 0,
  };

  private preparePlayerForBattle(props: PlayerProps): PlayerProps {
    return {
      id: props.id,
      name: props.name,
      mana: 0,
      bag: props.bag,
      cardsAcquired: props.cardsAcquired,
      nexiansAcquired: props.nexiansAcquired,
      deckBattle: [...props.deckBattle],
      battleWins: props.battleWins ?? 0,
      nexianSquad: props.nexianSquad.map((n) => {
        const dto = n instanceof Nexian ? n.toDTO() : n;
        return new Nexian({
          ...dto,
          stats: { ...dto.stats, hp: dto.stats.hpMax },
          activeEffects: [],
          temporaryStage: undefined,
          temporaryStats: undefined,
        });
      }),
    };
  }

  constructor(p1Props: PlayerProps, p2Props: PlayerProps) {
    this.player1 = new Player(this.preparePlayerForBattle(p1Props));
    this.player2 = new Player(this.preparePlayerForBattle(p2Props));
    this.currentTurn = "player1";

    this.effectManager = new EffectManager();
    this.passiveManager = new PassiveManager();
    this.battleActor = new BattleActor(this.effectManager, this.passiveManager);

    this.cardManagerP1 = new CardManager(
      this.player1,
      this.player1.activeNexian,
      this.effectManager
    );
    this.cardManagerP2 = new CardManager(
      this.player2,
      this.player2.activeNexian,
      this.effectManager
    );

    this.initializeCooldowns(this.player1.activeNexian, this.p1Cooldowns);
    this.initializeCooldowns(this.player2.activeNexian, this.p2Cooldowns);

    this.setStarter();
  }

  get player1Battle() {
    return this.player1;
  }
  get player2Battle() {
    return this.player2;
  }

  private getCardManager(player: "player1" | "player2"): CardManager {
    return player === "player1" ? this.cardManagerP1 : this.cardManagerP2;
  }

  private setStarter() {
    if (this.starterSet) {
      return;
    }

    this.messages = [];
    const vel1 = this.player1.activeNexian.getEffectiveStat("vel");
    const vel2 = this.player2.activeNexian.getEffectiveStat("vel");

    if (vel1 > vel2) {
      this.currentTurn = "player1";
      this.messages.push(
        `${this.player1.activeNexian.name} inicia com vantagem de velocidade!`
      );
    } else if (vel2 > vel1) {
      this.currentTurn = "player2";
      this.messages.push(
        `${this.player2.activeNexian.name} inicia com vantagem de velocidade!`
      );
    } else {
      const tiebreaker = Math.random();
      if (tiebreaker > 0.5) {
        this.currentTurn = "player1";
        this.messages.push(
          `Vantagem inicial para ${this.player1.activeNexian.name} (sorteio)`
        );
      } else {
        this.currentTurn = "player2";
        this.messages.push(
          `Vantagem inicial para ${this.player2.activeNexian.name} (sorteio)`
        );
      }
    }

    this.starterSet = true;
    this.round = 1;
    this.hasUsedSkillOrPassed = { player1: false, player2: false };

    const currenTurn =
      this.currentTurn === "player1"
        ? this.player1.activeNexian
        : this.player2.activeNexian;

    const resultProcessTurn = this.processTurnStart(currenTurn);

    this.messages.push(...resultProcessTurn);

    (this.currentTurn === "player1" ? this.player1 : this.player2).addMana(1);
  }

  private switchTurn(): string[] {
    const turnMessages: string[] = [];
    const otherPlayer = this.currentTurn === "player1" ? "player2" : "player1";

    // Se o outro jogador ainda não agiu neste round, passar o turno para ele
    if (!this.hasUsedSkillOrPassed[otherPlayer]) {
      this.currentTurn = otherPlayer;
      const newPlayer =
        this.currentTurn === "player1" ? this.player1 : this.player2;

      const passiveRaceTurnStart = this.passiveManager.applyPeoplePassive(
        "turnStart",
        newPlayer.activeNexian
      );

      if (passiveRaceTurnStart.effectApplied)
        turnMessages.push(passiveRaceTurnStart.message);

      const resultProccessActiveEffects =
        this.effectManager.processActiveEffects(newPlayer.activeNexian);
      turnMessages.push(...resultProccessActiveEffects);

      newPlayer.addMana(1);
      turnMessages.push(`Turno alternado para ${newPlayer.name} 🔄`);
    } else {
      // Ambos os jogadores agiram, encerrar o round
      this.endRound(turnMessages);
    }

    return turnMessages;
  }

  private canAttack(attacker: Nexian): { message: string; success: boolean } {
    if (attacker.activeEffects.find((e) => e.name === "blind")) {
      return {
        message: `😵 ${attacker.name} errou o ataque porque está cego!`,
        success: false,
      };
    }
    if (attacker.activeEffects.find((e) => e.name === "freeze")) {
      return {
        message: `❄️ ${attacker.name} não pode atacar pois está congelado!`,
        success: false,
      };
    }
    if (attacker.activeEffects.find((e) => e.name === "paralyze")) {
      return {
        message: `⚡ ${attacker.name} não pode atacar pois está paralizado!`,

        success: false,
      };
    }

    return {
      message: "",
      success: true,
    };
  }

  private endRound(messages: string[]): void {
    this.round++;
    this.hasUsedSkillOrPassed = { player1: false, player2: false };
    this.updateCooldowns("player1");
    this.updateCooldowns("player2");
    this.player1.addMana(1);
    this.player2.addMana(1);

    // Determinar quem começa o próximo round com base na velocidade
    const vel1 = this.player1.activeNexian.getEffectiveStat("vel");
    const vel2 = this.player2.activeNexian.getEffectiveStat("vel");

    if (vel1 > vel2) {
      this.currentTurn = "player1";
      messages.push(
        `Round ${this.round}: ${this.player1.name} inicia com vantagem de velocidade!`
      );
    } else if (vel2 > vel1) {
      this.currentTurn = "player2";
      messages.push(
        `Round ${this.round}: ${this.player2.name} inicia com vantagem de velocidade!`
      );
    } else {
      const tiebreaker = Math.random();
      if (tiebreaker > 0.5) {
        this.currentTurn = "player1";
        messages.push(
          `Round ${this.round}: Vantagem inicial para ${this.player1.name} (sorteio)`
        );
      } else {
        this.currentTurn = "player2";
        messages.push(
          `Round ${this.round}: Vantagem inicial para ${this.player2.name} (sorteio)`
        );
      }
    }

    const newPlayer =
      this.currentTurn === "player1" ? this.player1 : this.player2;
    const resultProcessTurn = this.processTurnStart(newPlayer.activeNexian);
    messages.push(...resultProcessTurn);
  }

  getBattleState(): BattleState {
    return {
      player1: this.player1,
      player2: this.player2,
      currentTurn: this.currentTurn,
      round: this.round,
      messages: [...this.messages],
      availableSkills: {
        player1: this.player1.activeNexian.skills,
        player2: this.player2.activeNexian.skills,
      },
      availableCards: {
        player1: this.getAvailableCards("player1"),
        player2: this.getAvailableCards("player2"),
      },
      battleSynergy: { ...this.battleSynergy },
    };
  }

  getCurrentTurnPlayer(): "player1" | "player2" {
    return this.currentTurn;
  }

  getAvailableSkills(player: "player1" | "player2"): Skill[] {
    const currentPlayer = player === "player1" ? this.player1 : this.player2;
    const cooldowns = player === "player1" ? this.p1Cooldowns : this.p2Cooldowns;
    return currentPlayer.activeNexian.skills.filter(
      (skill) => (cooldowns.get(skill.name) ?? 0) <= 0
    );
  }

  getAvailableCards(player: "player1" | "player2"): NexianCard[] {
    const cardManager = this.getCardManager(player);
    return cardManager.getAvailableCards();
    // .filter((card) => card.manaCost <= currentPlayer.mana);
  }

  executeSkillAction(
    player: "player1" | "player2",
    skill: Skill
  ): { messages: string[]; success: boolean; target: "player1" | "player2" } {
    const messages: string[] = [];
    if (this.currentTurn !== player) {
      messages.push(`Não é a vez do ${player}`);
      this.messages = messages;
      return { messages, success: false, target: player };
    }

    const attacker =
      player === "player1"
        ? this.player1.activeNexian
        : this.player2.activeNexian;
    const target =
      player === "player1"
        ? this.player2.activeNexian
        : this.player1.activeNexian;
    const targetPlayer = player === "player1" ? "player2" : "player1";

    const resultCanAttack = this.canAttack(attacker);

    if (!resultCanAttack.success) {
      this.hasUsedSkillOrPassed[player] = true;
      this.messages = messages;
      const turnMessages = this.switchTurn();
      messages.push(resultCanAttack.message);
      messages.push(...turnMessages);

      return {
        messages,
        success: false,
        target: targetPlayer,
      };
    }

    const cooldowns = player === "player1" ? this.p1Cooldowns : this.p2Cooldowns;
    cooldowns.set(skill.name, skill.turnCooldown);

    const battleResult = this.battleActor.attack(attacker, target, skill);
    messages.push(...battleResult.messages);

    if (battleResult.drainMana) {
      const opponentPlayer =
        player === "player1" ? this.player2 : this.player1;
      const ownPlayer = player === "player1" ? this.player1 : this.player2;
      if (opponentPlayer.mana > 0) {
        opponentPlayer.consumeMana(1);
      } else {
        const opponentKey = player === "player1" ? "player2" : "player1";
        this.battleSynergy[opponentKey] = Math.max(
          0,
          this.battleSynergy[opponentKey] - 5
        );
      }
      ownPlayer.addMana(1);
    }

    if (battleResult.finalDamage > 0 || battleResult.effectApplied) {
      this.addBattleSynergy(player, battleResult.synergyGain, messages);
    }

    this.hasUsedSkillOrPassed[player] = true;
    this.messages = messages;
    const turnMessages = this.switchTurn();
    messages.push(...turnMessages);

    return {
      messages,
      success: battleResult.finalDamage > 0,
      target: targetPlayer,
    };
  }

  executeCardAction(
    player: "player1" | "player2",
    card: NexianCard
  ): { messages: string[]; success: boolean; target: "player1" | "player2" } {
    const messages: string[] = [];
    if (this.currentTurn !== player) {
      messages.push(`Não é a vez do ${player}`);
      this.messages = messages;
      return { messages, success: false, target: player };
    }

    const target =
      player === "player1"
        ? this.player2.activeNexian
        : this.player1.activeNexian;
    const targetPlayer = player === "player1" ? "player2" : "player1";

    const cardManager = this.getCardManager(player);
    const validation = cardManager.canUseCard(card);
    if (!validation.canUse) {
      messages.push(validation.reason!);
      this.messages = messages;
      return { messages, success: false, target: targetPlayer };
    }

    const cardResult = cardManager.useCard(card, target);
    messages.push(cardResult.message);
    if (cardResult.success) {
      // Design v3: materializing equipment on the partner is +10 synergy.
      this.addBattleSynergy(player, 10, messages);
    }
    return { messages, success: cardResult.success, target: player };
  }

  executePassAction(player: "player1" | "player2"): {
    messages: string[];
    success: boolean;
  } {
    const messages: string[] = [];
    if (this.currentTurn !== player) {
      messages.push(`Não é a vez do ${player}`);
      this.messages = messages;
      return { messages, success: false };
    }

    const currentPlayer = player === "player1" ? this.player1 : this.player2;
    messages.push(`⏭️ ${currentPlayer.name} passou a vez`);

    this.hasUsedSkillOrPassed[player] = true;
    this.messages = messages;
    const turnMessages = this.switchTurn();
    messages.push(...turnMessages);

    return { messages, success: true };
  }

  changeNexian(player: "player1" | "player2", nexianSelected: Nexian) {
    const playerCurrent = player === "player1" ? this.player1 : this.player2;

    if (this.currentTurn !== player) {
      return {
        success: false,
        target: player,
        message: `Not is your turn.`,
      };
    }

    const nexian = playerCurrent.nexianSquad.filter(
      (n) => n.name === nexianSelected.name
    );

    if (nexian.length < 1) {
      return {
        success: false,
        target: player,
        message: `${nexianSelected.name} not founded in Squad`,
      };
    }

    if (nexian[0].stats.hp <= 0) {
      return {
        success: false,
        target: player,
        message: `${nexianSelected.name} is out of hp`,
      };
    }

    const nexianIndex = playerCurrent.nexianSquad.findIndex(
      (n) => n.name === nexianSelected.name
    );

    playerCurrent.setActiveNexian(nexianIndex);

    this.hasUsedSkillOrPassed[player] = true;
    this.switchTurn();

    return {
      success: true,
      message: `${playerCurrent.name} changed for ${nexianSelected.name}`,
      target: player,
    };
  }

  getSquadNexianAvailable(player: "player1" | "player2") {
    const playerCurrent = player === "player1" ? this.player1 : this.player2;

    return playerCurrent.nexianSquad.filter((n) => n.stats.hp > 0);
  }

  private updateCooldowns(player: "player1" | "player2") {
    const cooldowns =
      player === "player1" ? this.p1Cooldowns : this.p2Cooldowns;
    for (const [skillName, cooldown] of cooldowns.entries()) {
      if (cooldown > 0) {
        cooldowns.set(skillName, cooldown - 1);
      }
    }
  }

  private initializeCooldowns(nexian: Nexian, cooldowns: Map<string, number>) {
    cooldowns.clear();
    nexian.skills.forEach((skill) => cooldowns.set(skill.name, 0));
  }

  private addBattleSynergy(
    player: "player1" | "player2",
    gain: number,
    messages: string[]
  ): void {
    const nexian =
      player === "player1"
        ? this.player1.activeNexian
        : this.player2.activeNexian;

    this.battleSynergy[player] = Math.min(
      100,
      this.battleSynergy[player] + gain
    );
    const currentSynergy = this.battleSynergy[player];

    const currentStage = nexian.stage;
    const nextStage = currentStage + 1;
    if (nextStage > 4) return;

    const req = nexian.evolutionRequirements.find(
      (r) => r.stage === nextStage
    );
    if (!req || currentSynergy < req.synergy) return;

    // player1 evolui via botão manual — apenas notifica
    if (player === "player1") {
      messages.push(`⚡ Sinergia completa! ${nexian.name} pode evoluir!`);
      return;
    }

    // player2 (IA) continua evoluindo automaticamente
    const prevSkillCount = nexian.skills.length;
    nexian.evolutionNex(nextStage, currentSynergy);

    if (nexian.stage === nextStage) {
      const newSkills = nexian.skills;
      const newSkillName =
        newSkills.length > prevSkillCount
          ? newSkills[newSkills.length - 1].name
          : "nova técnica";

      messages.push(
        `✨ NEX EVOLUTION! ${nexian.name} evoluiu para o Estágio ${nextStage}!`
      );
      messages.push(`🌟 Nova habilidade desbloqueada: ${newSkillName}!`);
    }
  }

  canEvolve(player: "player1" | "player2"): boolean {
    const nexian =
      player === "player1"
        ? this.player1.activeNexian
        : this.player2.activeNexian;
    if (nexian.stage >= 4) return false;
    const req = nexian.evolutionRequirements.find(
      (r) => r.stage === nexian.stage + 1
    );
    return !!req && this.battleSynergy[player] >= req.synergy;
  }

  executeEvolution(player: "player1" | "player2"): { messages: string[] } {
    if (!this.canEvolve(player)) return { messages: [] };

    const nexian =
      player === "player1"
        ? this.player1.activeNexian
        : this.player2.activeNexian;
    const nextStage = nexian.stage + 1;
    const prevSkillCount = nexian.skills.length;

    nexian.evolutionNex(nextStage, this.battleSynergy[player]);

    const messages: string[] = [];
    if (nexian.stage === nextStage) {
      const newSkills = nexian.skills;
      const newSkillName =
        newSkills.length > prevSkillCount
          ? newSkills[newSkills.length - 1].name
          : "nova técnica";
      messages.push(
        `⚡ NEX EVOLUTION! ${nexian.name} evoluiu para o Estágio ${nextStage}!`
      );
      messages.push(`🌟 Nova habilidade desbloqueada: ${newSkillName}!`);
    }
    return { messages };
  }

  private processTurnStart(nexian: Nexian): string[] {
    const messages: string[] = [];
    const passive = this.passiveManager.applyPeoplePassive(
      "turnStart", nexian, undefined, undefined, messages
    );
    if (passive.effectApplied) messages.push(passive.message);
    messages.push(...this.effectManager.processActiveEffects(nexian));
    return messages;
  }

  isActiveNexianDefeated(player: "player1" | "player2") {
    const playerCurrent = player === "player1" ? this.player1 : this.player2;

    if (playerCurrent.activeNexian.stats.hp <= 0) {
      return true;
    }
    return false;
  }

  isBattleOver(): boolean {
    return (
      this.player1.nexianSquad.every((n) => n.stats.hp <= 0) ||
      this.player2.nexianSquad.every((n) => n.stats.hp <= 0)
    );
  }

  getWinner(): "player1" | "player2" | null {
    if (this.player1.nexianSquad.every((n) => n.stats.hp <= 0))
      return "player2";
    if (this.player2.nexianSquad.every((n) => n.stats.hp <= 0))
      return "player1";
    return null;
  }
}
