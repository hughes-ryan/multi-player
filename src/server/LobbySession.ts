import { randomUUID } from 'node:crypto';
import {
  COIN_NUMBER,
  COIN_SIZE,
  GAME_DURATION,
  MAX_COIN_GENERATION_ATTEMPTS,
  PLAYER_SIZE,
  TICK_RATE,
} from '../shared/gameConfig';
import type {
  Coin,
  GameEntity,
  GameState,
  HitBox,
  KeyState,
  LobbyState,
  Player,
} from '../shared/types';
import {
  checkAABBCollision,
  expandHitBox,
  generateCoinCoordinates,
  getDeltaMovement,
  getEntityHitBox,
  keepWithinBounds,
  playerSpawnPositions,
} from './gameUtils';

export class LobbySession {
  private lobbyId: string = '';
  private readonly players: Map<string, Player>;
  private host: string | null;
  private coins: Coin[];
  private lastCoinId: number;
  private gameLoopId: NodeJS.Timeout | null = null;
  private endTime: number | null = null;
  private isPaused: boolean;
  private pausedBy: string | null = null;
  private pausedAt: number | null = null;
  private endGameTimeout: NodeJS.Timeout | undefined;
  private readonly availablePlayerNumbers: Set<number>;

  constructor() {
    this.players = new Map();
    this.host = null;
    this.coins = [];
    this.lastCoinId = 0;
    this.endTime = null;
    this.isPaused = false;
    this.pausedAt = null;
    this.pausedBy = null;
    this.availablePlayerNumbers = new Set([1, 2, 3, 4]);
  }

  // Initialisation

  initSession(playerId: string): string {
    this.addHost(playerId);
    this.lobbyId = randomUUID();
    return this.lobbyId;
  }

  initGame(
    onTick: (gameState: GameState, lobbyId: string) => void,
    onGameEnd: () => void,
  ): void {
    this.setEndTime();
    this.createCoins();
    this.startGameLoop(onTick);
    this.startTimer(onGameEnd);
  }

  addHost(playerId: string): void {
    this.host = playerId;
    this.addPlayer(playerId);
  }

  getHost(): string | null {
    return this.host;
  }

  getPausedBy(): string | null {
    return this.pausedBy;
  }

  addPlayer(playerId: string): void {
    if (this.players.size >= 4)
      throw new Error('Cannot add more than 4 players.');
    if (this.players.has(playerId)) return;
    const playerNumber = this.availablePlayerNumbers.values().next().value!;
    const index = playerNumber - 1;
    const spawnPosition = playerSpawnPositions[index]!;
    this.players.set(playerId, {
      id: playerId,
      number: playerNumber,
      coordinates: { ...spawnPosition },
      size: PLAYER_SIZE,
      score: 0,
      input: { w: false, a: false, s: false, d: false },
    });
    this.availablePlayerNumbers.delete(playerNumber);
  }

  removePlayer(playerId: string): void {
    for (const player of this.players.keys()) {
      if (playerId === player) {
        this.players.delete(playerId);
      }
    }
  }

  getPlayers(): Map<string, Player> {
    return this.players;
  }

  rejoinPlayer(playerId: string): boolean {
    if (this.players.has(playerId)) {
      this.resetPlayerInput(playerId);
      return true;
    }
    return false;
  }

  createCoins(): void {
    for (let i = 0; i < COIN_NUMBER; i++) {
      let coin: Coin;
      let attempts = 0;
      while (attempts < MAX_COIN_GENERATION_ATTEMPTS) {
        coin = {
          coordinates: generateCoinCoordinates(),
          size: COIN_SIZE,
          id: 'coin_' + (this.lastCoinId + 1),
        };
        attempts++;
        if (this.isFreePosition(coin)) {
          this.coins.push(coin);
          this.lastCoinId++;
          break;
        }
      }
    }
  }

  startGameLoop(onTick: (state: GameState, roomId: string) => void): void {
    let lastTick = Date.now();
    const tick = () => {
      if (this.isPaused) return;
      const currentTick = Date.now();
      const deltaTime = (currentTick - lastTick) / 1000;
      lastTick = currentTick;
      this.updatePlayerPosition(deltaTime);
      this.handleCoinCollision();
      onTick(this.getGameState(), this.lobbyId);
    };
    this.gameLoopId = setInterval(tick, 1000 / TICK_RATE);
  }

  // Game loop / Update

  updatePlayerInput(playerId: string, keyState: KeyState): void {
    const player = this.players.get(playerId);
    if (!player) return;
    player.input = keyState;
  }

  private resetPlayerInput(playerId: string): void {
    const keyState: KeyState = { w: false, a: false, s: false, d: false };
    this.updatePlayerInput(playerId, keyState);
  }

  private updatePlayerPosition(deltaTime: number): void {
    for (const player of this.players.values()) {
      const { dx, dy } = getDeltaMovement(player.input, deltaTime);
      player.coordinates.x += dx;
      player.coordinates.y += dy;
      keepWithinBounds(player);
    }
  }

  private handleCoinCollision(): void {
    const coinsToKeep: Coin[] = [];
    for (const coin of this.coins) {
      let coinCollected = false;
      for (const player of this.players.values()) {
        const playerHitBox: HitBox = getEntityHitBox(player);
        const coinHitBox: HitBox = getEntityHitBox(coin);
        if (checkAABBCollision(playerHitBox, coinHitBox)) {
          coinCollected = true;
          player.score++;
          if (this.respawnCoin(coin)) coinsToKeep.push(coin);
          break;
        }
      }
      if (!coinCollected) coinsToKeep.push(coin);
    }
    this.coins = coinsToKeep;
  }

  private respawnCoin(coin: Coin): boolean {
    let attempts = 0;
    while (attempts < MAX_COIN_GENERATION_ATTEMPTS) {
      coin.coordinates = generateCoinCoordinates();
      if (this.isFreePosition(coin)) {
        return true;
      }
      attempts++;
    }
    return false;
  }

  private isFreePosition(entity: GameEntity): boolean {
    const entityHitBox = getEntityHitBox(entity);
    const expandedHitBox: HitBox = expandHitBox(entityHitBox);

    for (const player of this.players.values()) {
      const playerHitBox: HitBox = getEntityHitBox(player);
      const expandedPlayerHitBox: HitBox = expandHitBox(playerHitBox);
      if (checkAABBCollision(expandedHitBox, expandedPlayerHitBox))
        return false;
    }

    for (const coin of this.coins) {
      if (entity === coin) continue;
      const coinHitBox: HitBox = getEntityHitBox(coin);
      const expandedCoinHitBox: HitBox = expandHitBox(coinHitBox);
      if (checkAABBCollision(expandedHitBox, expandedCoinHitBox)) return false;
    }
    return true;
  }

  // State
  getLobbyState(): LobbyState {
    return {
      lobbyId: this.lobbyId,
      hostId: this.host,
      playerIds: [...this.players.keys()],
    };
  }

  getGameState(): GameState {
    return {
      players: Array.from(this.players.values()).map((player) => ({
        id: player.id,
        coordinates: player.coordinates,
        size: player.size,
        score: player.score,
      })),
      coins: this.coins,
      endTime: this.endTime,
    };
  }

  // Time

  startTimer(onEnd: () => void): void {
    this.endGameTimeout = setTimeout(onEnd, this.getTimeLeft());
  }

  pause(playerId: string): boolean {
    if (this.isPaused) return false;
    for (const player of this.players.keys()) {
      this.resetPlayerInput(player);
    }
    this.isPaused = true;
    this.pausedAt = Date.now();
    this.pausedBy = playerId;
    this.clearTimer();
    return true;
  }

  resume(playerId: string): boolean {
    if (this.endTime === null || this.pausedAt === null || !this.isPaused)
      return false;
    if (playerId !== this.pausedBy) return false;
    const resumedAt: number = Date.now();
    this.endTime = this.endTime + (resumedAt - this.pausedAt);
    this.isPaused = false;
    this.pausedAt = null;
    this.pausedBy = null;
    return true;
  }

  private clearTimer(): void {
    clearTimeout(this.endGameTimeout);
  }

  private setEndTime(): void {
    const now: number = Date.now();
    this.endTime = now + GAME_DURATION;
  }

  private getTimeLeft(): number {
    if (this.endTime) return this.endTime - Date.now();
    else return 0;
  }

  // Cleanup

  stopGameLoop(): void {
    if (this.gameLoopId) {
      clearInterval(this.gameLoopId);
      this.gameLoopId = null;
    }
  }

  clearGameData(): void {
    // reset game data
    this.stopGameLoop();
    this.coins = [];
    this.lastCoinId = 0;
    this.endTime = null;
    this.isPaused = false;
    this.pausedAt = null;
    this.pausedBy = null;

    // reset player data
    for (const player of this.players.values()) {
      player.score = 0;
      player.input = { w: false, a: false, s: false, d: false };
      const index = player.number - 1;
      player.coordinates = { ...playerSpawnPositions[index]! };
    }
  }
}
