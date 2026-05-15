import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  COIN_SIZE,
  MAX_COIN_GENERATION_ATTMEPTS,
  PLAYER_SIZE,
  playerSpeed,
  TICK_RATE,
} from '../shared/gameConfig';
import type {
  Coin,
  Coordinates,
  GameEntity,
  GameState,
  HitBox,
  KeyState,
  Player,
} from '../shared/types';

export class GameSession {
  private players: Map<string, Player>; // Map for easier look-up
  private coins: Coin[];
  private gameLoopId: NodeJS.Timeout | null = null; // gameLookId to stop game loop when game finishes

  constructor() {
    this.players = new Map();
    this.coins = [];
  }

  addPlayer(playerId: string): void {
    if (this.players.size >= 4)
      throw new Error('Cannot add more than 4 players.');
    const spawnPosition = this.playerSpawnPositions[this.players.size];
    if (!spawnPosition) return;
    this.players.set(playerId, {
      id: playerId,
      coordinates: { ...spawnPosition },
      size: PLAYER_SIZE,
      score: 0,
      input: { w: false, a: false, s: false, d: false },
    });
  }

  createCoins(count: number): void {
    for (let i = 0; i < count; i++) {
      let coin: Coin;
      let attempts = 0;
      do {
        coin = { coordinates: this.generateCoinCoordinates(), size: COIN_SIZE };
        attempts++;
      } while (
        !this.isFreePosition(coin) &&
        attempts < MAX_COIN_GENERATION_ATTMEPTS // stop trying after many attempts in case of very crowded board
      );
      this.coins.push(coin);
    }
  }

  startGameLoop(onTick: (state: GameState) => void): void {
    let lastTick = Date.now();
    const tick = () => {
      const currentTick = Date.now();
      const deltaTime = (currentTick - lastTick) / 1000;
      lastTick = currentTick;
      this.updatePlayerPosition(deltaTime);
      this.handleCoinCollision();
      onTick(this.getState());
    };
    this.gameLoopId = setInterval(tick, 1000 / TICK_RATE);
  }

  endGame() {
    if (this.gameLoopId) {
      clearInterval(this.gameLoopId);
      this.gameLoopId = null;
    }
  }

  getState(): GameState {
    return {
      players: Array.from(this.players.values()).map((player) => ({
        id: player.id,
        coordinates: player.coordinates,
        size: player.size,
        score: player.score,
      })), // player.input is not returned to frontend
      coins: this.coins,
    };
  }

  // new
  private updatePlayerPosition(deltaTime: number): void {
    for (const player of this.players.values()) {
      const { dx, dy } = this.getDeltaMovement(player.input, deltaTime);
      player.coordinates.x += dx;
      player.coordinates.y += dy;
      this.keepWithinBounds(player);
    }
  }

  // handleSolidEntityCollision() to be added

  // copied from frontend
  private handleCoinCollision(): void {
    for (const player of this.players.values()) {
      const playerHitBox: HitBox = this.getEntityHitBox(player);
      this.coins = this.coins.filter((coin) => {
        const coinHitBox: HitBox = this.getEntityHitBox(coin);
        if (!this.checkAABBCollision(playerHitBox, coinHitBox)) {
          player.score++;
          return false;
        }
        return true;
      });
    }
  }

  // new
  private keepWithinBounds(player: Player): void {
    const half = player.size / 2;
    player.coordinates.x = Math.max(
      half,
      Math.min(BOARD_WIDTH - half, player.coordinates.x),
    );
    player.coordinates.y = Math.max(
      half,
      Math.min(BOARD_HEIGHT - half, player.coordinates.x),
    );
  }

  // copied from frontend
  private getDeltaMovement(
    keyState: KeyState,
    deltaTime: number,
  ): { dx: number; dy: number } {
    const diagonalSpeed: number = playerSpeed / Math.sqrt(2);

    const verticalMovement = (keyState.s ? 1 : 0) - (keyState.w ? 1 : 0);
    const horizontalMovement = (keyState.d ? 1 : 0) - (keyState.a ? 1 : 0);

    const speed =
      horizontalMovement !== 0 && verticalMovement !== 0
        ? diagonalSpeed
        : playerSpeed;

    const dx: number = horizontalMovement * speed * deltaTime;
    const dy: number = verticalMovement * speed * deltaTime;
    return { dx, dy };
  }

  // new
  private playerSpawnPositions: Coordinates[] = [
    { x: 50, y: 50 },
    { x: 50, y: BOARD_HEIGHT - 50 },
    { x: BOARD_WIDTH - 50, y: 50 },
    { x: BOARD_WIDTH - 50, y: BOARD_HEIGHT - 50 },
  ];

  // new
  private generateCoinCoordinates(): Coordinates {
    const x = Math.floor(
      Math.random() *
        (Math.floor(BOARD_WIDTH - COIN_SIZE / 2) -
          Math.ceil(COIN_SIZE / 2) +
          1) +
        Math.ceil(COIN_SIZE / 2),
    );

    const y = Math.floor(
      Math.random() *
        (Math.floor(BOARD_HEIGHT - COIN_SIZE / 2) -
          Math.ceil(COIN_SIZE / 2) +
          1) +
        Math.ceil(COIN_SIZE / 2),
    );
    return { x, y };
  }

  // new
  private isFreePosition(entity: GameEntity): boolean {
    const entityHitBox = this.getEntityHitBox(entity);

    for (const player of this.players.values()) {
      const playerHitBox: HitBox = this.getEntityHitBox(player);
      if (this.checkAABBCollision(entityHitBox, playerHitBox)) return false;
    }

    for (const coin of this.coins) {
      const coinHitBox: HitBox = this.getEntityHitBox(coin);
      if (this.checkAABBCollision(entityHitBox, coinHitBox)) return false;
    }
    return true;
  }

  // copied from frontend
  private checkAABBCollision(entity1: HitBox, entity2: HitBox): boolean {
    return (
      entity1.left < entity2.right &&
      entity1.right > entity2.left &&
      entity1.top < entity2.bottom &&
      entity1.bottom > entity2.top
    );
  }

  // copied from frontend
  private getEntityHitBox(entity: GameEntity): HitBox {
    const half = entity.size / 2;
    return {
      left: entity.coordinates.x - half,
      right: entity.coordinates.x + half,
      top: entity.coordinates.y - half,
      bottom: entity.coordinates.y + half,
    };
  }
}
