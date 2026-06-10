import { randomUUID } from 'node:crypto';
import {
  NORMAL_COIN_AMOUNT,
  COIN_SIZE,
  GAME_DURATION,
  MAX_COIN_GENERATION_ATTEMPTS,
  PLAYER_SIZE,
  TICK_RATE,
  POWER_COIN_AMOUNT,
  EVIL_COIN_AMOUNT,
  BONUS_COIN_AMOUNT,
  MAX_PLAYERS,
  PLAYER_NUMBERS,
  MAX_PLAYER_NAME_LENGTH,
} from '../shared/gameConfig';
import type {
  Coin,
  CoinType,
  GameState,
  HitBox,
  KeyState,
  LobbyState,
  PausedPlayer,
  Player,
} from '../shared/types';
import { checkAABBCollision, getEntityHitBox } from './utils/hitBoxUtils';
import {
  playerSpawnPositions,
  resetPlayerInput,
  updatePlayerPosition,
} from './utils/playerUtils';
import {
  detectEvilCoinProximity,
  generateCoinCoordinates,
  handleCoinCollection,
  isFreePosition,
  respawnCoin,
} from './utils/coinUtils';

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

  // --- Initialisation ---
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
      const players = Array.from(this.players.values());
      const evilCoins = this.coins.filter((coin) => coin.type === 'evil');
      updatePlayerPosition(deltaTime, players);
      detectEvilCoinProximity(evilCoins, players);
      this.handleCoinCollision();
      onTick(this.getGameState(), this.lobbyId);
      this.gameLoopId = setTimeout(tick, 1000 / TICK_RATE);
    };
    this.gameLoopId = setTimeout(tick, 1000 / TICK_RATE);
  }

  // --- Player Logic ----
  addHost(playerId: string): void {
    this.hostId = playerId;
    this.addPlayer(playerId);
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

  rejoinPlayer(playerId: string): boolean {
    if (this.players.has(playerId)) {
      const player = this.players.get(playerId);
      if (player) resetPlayerInput(player);
      return true;
    }
    return false;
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

  getPausedBy(): PausedPlayer | null {
    return this.pausedBy;
  }

  updatePlayerInput(playerId: string, keyState: KeyState): void {
    const player = this.players.get(playerId);
    if (!player) return;
    player.input = keyState;
  }

  // --- Coin Logic ---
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

  private createCoin(type: CoinType): void {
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
      if (
        isFreePosition(
          coin,
          Array.from(this.coins.values()),
          Array.from(this.players.values()),
        )
      ) {
        this.coins.push(coin);
        this.lastCoinId++;
        break;
      }
    }
  }

  private handleCoinCollision(): void {
    const players = Array.from(this.players.values());
    this.coins = this.coins.filter((coin) => {
      for (const player of players) {
        const playerHitBox: HitBox = getEntityHitBox(player);
        const coinHitBox: HitBox = getEntityHitBox(coin);
        if (checkAABBCollision(playerHitBox, coinHitBox)) {
          handleCoinCollection(coin, player);
          return respawnCoin(coin, Array.from(this.coins.values()), players);
        }
      }
      return true;
    });
  }

  // --- Lobby & Game State ---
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

  // --- Game Time ---
  pause(playerId: string): boolean {
    if (this.isPaused) return false;
    const players = Array.from(this.players.values());
    for (const player of players) {
      resetPlayerInput(player);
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

  // --- Cleanup ---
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
    this.inGame = false;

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
