import { randomUUID } from 'node:crypto';
import {
  NORMAL_COIN_AMOUNT,
  COIN_SIZE,
  GAME_DURATION,
  MAX_COIN_GENERATION_ATTEMPTS,
  PLAYER_SIZE,
  PLAYER_BASE_SPEED,
  TICK_RATE,
  POWER_COIN_AMOUNT,
  POWER_COIN_DURATION,
  EVIL_COIN_AMOUNT,
  SPAWN_BUFFER,
  EVIL_COIN_DETECTION,
  EVIL_COIN_VALUE,
  BONUS_COIN_VALUE,
  BONUS_COIN_AMOUNT,
  PLAYER_BOOSTED_SPEED,
  MAX_PLAYERS,
  NORMAL_COIN_VALUE,
  PLAYER_NUMBERS,
  MAX_PLAYER_NAME_LENGTH,
} from '../shared/gameConfig';
import type {
  Coin,
  CoinType,
  GameEntity,
  GameState,
  HitBox,
  KeyState,
  LobbyState,
  PausedPlayer,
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

type CoinSpec = { type: CoinType; count: number };

export class LobbySession {
  private lobbyId: string = '';
  private readonly availablePlayerNumbers: Set<number> = new Set(
    PLAYER_NUMBERS,
  );
  private readonly players: Map<string, Player> = new Map();
  private hostId: string | null = null;

  private coins: Coin[] = [];
  private lastCoinId: number = 0;

  private gameLoopId: NodeJS.Timeout | null = null;
  private isPaused: boolean = false;
  private pausedBy: PausedPlayer | null = null;
  private pausedAt: number | null = null;
  private endTime: number | null = null;
  private endGameTimeout: NodeJS.Timeout | undefined;
  private inGame: boolean = false;

  // Initialisation

  initLobby(playerId: string): string {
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
    this.startTimer(GAME_DURATION, onGameEnd);
    this.inGame = true;
  }

  addHost(playerId: string): void {
    this.hostId = playerId;
    this.addPlayer(playerId);
  }

  getPausedBy(): PausedPlayer | null {
    return this.pausedBy;
  }

  addPlayer(playerId: string): void {
    if (this.players.size >= MAX_PLAYERS)
      throw new Error('Cannot add more than 4 players.');
    if (this.players.has(playerId)) {
      console.warn('Player already in lobby.');
      return;
    }
    const playerNumber = this.availablePlayerNumbers.values().next().value!;
    const index = playerNumber - 1;
    const spawnPosition = playerSpawnPositions[index]!;
    this.players.set(playerId, {
      id: playerId,
      number: playerNumber,
      name: `Player ${playerNumber}`,
      coordinates: { ...spawnPosition },
      size: PLAYER_SIZE,
      score: 0,
      input: { w: false, a: false, s: false, d: false },
      speedBoostEndTime: null,
    });
    this.availablePlayerNumbers.delete(playerNumber);
  }

  removePlayer(playerId: string): void {
    const player = this.players.get(playerId);
    if (player?.number) this.availablePlayerNumbers.add(player.number);
    this.players.delete(playerId);
  }

  getPlayers(): Map<string, Player> {
    return this.players;
  }

  getPlayerName(playerId: string): string | undefined {
    return this.players.get(playerId)?.name;
  }

  setPlayerName(playerId: string, newName: string): void {
    newName = newName.trim();
    if (!newName || newName === '') {
      throw new Error('Name cannot be empty');
    }
    if (newName.length > MAX_PLAYER_NAME_LENGTH) {
      throw new Error(
        `Name cannot be exceed ${MAX_PLAYER_NAME_LENGTH} characters`,
      );
    }
    if ([...this.players.values()].some((player) => player.name === newName)) {
      throw new Error('Name already in use');
    }
    const player = this.players.get(playerId);
    if (!player) throw new Error('Player not found');
    player.name = newName;
  }

  rejoinPlayer(playerId: string): boolean {
    if (this.players.has(playerId)) {
      this.resetPlayerInput(playerId);
      return true;
    }
    return false;
  }

  createCoins(): void {
    const coins: CoinSpec[] = [
      { type: 'normal', count: NORMAL_COIN_AMOUNT },
      { type: 'power', count: POWER_COIN_AMOUNT },
      { type: 'bonus', count: BONUS_COIN_AMOUNT },
      { type: 'evil', count: EVIL_COIN_AMOUNT },
    ];
    for (const { type, count } of coins) {
      for (let i = 0; i < count; i++) {
        this.createCoin(type);
      }
    }
  }

  createCoin(type: CoinType): void {
    let coin: Coin;
    let attempts = 0;
    while (attempts < MAX_COIN_GENERATION_ATTEMPTS) {
      coin = {
        coordinates: generateCoinCoordinates(),
        size: COIN_SIZE,
        id: 'coin_' + (this.lastCoinId + 1),
        type: type,
        isEvil: type === 'evil' ? false : null,
      };
      attempts++;
      if (this.isFreePosition(coin)) {
        this.coins.push(coin);
        this.lastCoinId++;
        break;
      }
    }
  }

  startGameLoop(onTick: (state: GameState, roomId: string) => void): void {
    let lastTick = Date.now();
    const tick = () => {
      if (this.isPaused) {
        this.gameLoopId = setTimeout(tick, 1000 / TICK_RATE);
        return;
      }
      const currentTick = Date.now();
      const deltaTime = (currentTick - lastTick) / 1000;
      lastTick = currentTick;
      this.updatePlayerPosition(deltaTime);
      this.detectEvilCoinProximity();
      this.handleCoinCollision();
      onTick(this.getGameState(), this.lobbyId);
      this.gameLoopId = setTimeout(tick, 1000 / TICK_RATE);
    };
    this.gameLoopId = setTimeout(tick, 1000 / TICK_RATE);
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
    const players = Array.from(this.players.values());
    const clampedDeltaTime = Math.min(deltaTime, 0.1);
    for (const player of players) {
      const isBoosted =
        player.speedBoostEndTime !== null &&
        player.speedBoostEndTime > Date.now();
      const { dx, dy } = getDeltaMovement(
        player.input,
        clampedDeltaTime,
        isBoosted ? PLAYER_BOOSTED_SPEED : PLAYER_BASE_SPEED,
      );
      player.coordinates.x += dx;
      player.coordinates.y += dy;
      keepWithinBounds(player);
    }
  }

  // Coin Logic
  private handleCoinCollision(): void {
    const players = Array.from(this.players.values());
    this.coins = this.coins.filter((coin) => {
      for (const player of players) {
        const playerHitBox: HitBox = getEntityHitBox(player);
        const coinHitBox: HitBox = getEntityHitBox(coin);
        if (checkAABBCollision(playerHitBox, coinHitBox)) {
          this.handleCoinCollection(coin, player);
          return this.respawnCoin(coin);
        }
      }
      return true;
    });
  }

  private handleCoinCollection(coin: Coin, player: Player): void {
    switch (coin.type) {
      case 'bonus':
        player.score += BONUS_COIN_VALUE;
        break;
      case 'evil':
        player.score += EVIL_COIN_VALUE;
        break;
      case 'power':
        player.speedBoostEndTime = Date.now() + POWER_COIN_DURATION;
        break;
      default:
        player.score += NORMAL_COIN_VALUE;
        break;
    }
  }

  private detectEvilCoinProximity(): void {
    const evilCoins = this.coins.filter((coin) => coin.type === 'evil');
    const players = Array.from(this.players.values());
    for (const evilCoin of evilCoins) {
      const coinHitBox: HitBox = getEntityHitBox(evilCoin);
      const expandedCoinHitBox: HitBox = expandHitBox(
        coinHitBox,
        EVIL_COIN_DETECTION,
      );
      evilCoin.isEvil = players.some((player) => {
        const playerHitBox: HitBox = getEntityHitBox(player);
        return checkAABBCollision(playerHitBox, expandedCoinHitBox);
      });
    }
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
    return this.handleIsFreePosition(entity);
  }

  private handleIsFreePosition(entity: GameEntity): boolean {
    const entityHitBox = getEntityHitBox(entity);
    const expandedHitBox: HitBox = expandHitBox(entityHitBox, SPAWN_BUFFER);
    const players = Array.from(this.players.values());
    const coins = Array.from(this.coins.values());
    for (const player of players) {
      const playerHitBox: HitBox = getEntityHitBox(player);
      const expandedPlayerHitBox: HitBox = expandHitBox(
        playerHitBox,
        SPAWN_BUFFER,
      );
      if (checkAABBCollision(expandedHitBox, expandedPlayerHitBox))
        return false;
    }
    for (const coin of coins) {
      if (entity === coin) continue;
      const coinHitBox: HitBox = getEntityHitBox(coin);
      const expandedCoinHitBox: HitBox = expandHitBox(coinHitBox, SPAWN_BUFFER);
      if (checkAABBCollision(expandedHitBox, expandedCoinHitBox)) return false;
    }
    return true;
  }

  // State
  getLobbyState(): LobbyState {
    return {
      lobbyId: this.lobbyId,
      hostId: this.hostId,
      players: Array.from(this.players.values()).map((player) => ({
        id: player.id,
        name: player.name,
      })),
    };
  }

  getGameState(): GameState {
    return {
      players: Array.from(this.players.values()).map((player) => ({
        id: player.id,
        number: player.number,
        name: player.name,
        coordinates: player.coordinates,
        size: player.size,
        score: player.score,
        speedBoostEndTime: player.speedBoostEndTime,
      })),
      coins: this.coins,
      endTime: this.endTime,
      inGame: this.inGame,
      hostId: this.hostId!,
    };
  }

  // Time

  pause(playerId: string): boolean {
    if (this.isPaused) return false;
    for (const player of this.players.keys()) {
      this.resetPlayerInput(player);
    }
    this.isPaused = true;
    this.pausedAt = Date.now();
    this.pausedBy = { playerId, playerName: this.getPlayerName(playerId)! };
    clearTimeout(this.endGameTimeout);
    return true;
  }

  resume(playerId: string, onGameEnd: () => void): boolean {
    if (this.endTime === null || this.pausedAt === null || !this.isPaused)
      return false;
    if (playerId !== this.pausedBy?.playerId) return false;
    const resumedAt: number = Date.now();
    this.endTime = this.endTime + (resumedAt - this.pausedAt);
    const timeLeft: number = this.endTime - resumedAt;
    this.startTimer(timeLeft, onGameEnd);
    this.isPaused = false;
    this.pausedAt = null;
    this.pausedBy = null;
    return true;
  }

  private startTimer(timeLeft: number, onGameEnd: () => void): void {
    if (!this.endTime) return;
    if (timeLeft <= 0) {
      onGameEnd();
      return;
    }
    this.endGameTimeout = setTimeout(onGameEnd, timeLeft);
  }

  private setEndTime(): void {
    const now: number = Date.now();
    this.endTime = now + GAME_DURATION;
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
      player.speedBoostEndTime = null;
    }
  }
}
