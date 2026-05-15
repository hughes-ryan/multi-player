import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  COIN_SIZE,
  MAX_COIN_GENERATION_ATTMEPTS,
  PLAYER_SIZE,
} from '../shared/gameConfig';
import type {
  Coin,
  Coordinates,
  GameEntity,
  HitBox,
  PlayerState,
} from '../shared/types';

export class GameSession {
  private players: Map<string, PlayerState>;
  coins: Coin[];
  private timer: number;
  private gameLoopId: NodeJS.Timeout | null = null;

  constructor() {
    this.players = new Map();
    this.coins = [];
    this.timer = 0;
  }

  addPlayer(playerId: string): void {
    if (this.players.size >= 4)
      throw new Error('Cannot add more than 4 players.');
    const spawnPosition = this.playerSpawnPositions[this.players.size];
    if (!spawnPosition) return;
    this.players.set(playerId, {
      coordinates: { ...spawnPosition },
      size: PLAYER_SIZE,
      score: 0,
    });
  }

  private playerSpawnPositions: Coordinates[] = [
    { x: 50, y: 50 },
    { x: 50, y: BOARD_HEIGHT - 50 },
    { x: BOARD_WIDTH - 50, y: 50 },
    { x: BOARD_WIDTH - 50, y: BOARD_HEIGHT - 50 },
  ];

  createCoins(count: number): void {
    for (let i = 0; i < count; i++) {
      let coin: Coin;
      let attempts = 0;
      do {
        coin = { coordinates: this.generateCoinCoordinates(), size: COIN_SIZE };
        attempts++;
      } while (
        !this.isFreePosition(coin) &&
        attempts < MAX_COIN_GENERATION_ATTMEPTS
      );
      this.coins.push(coin);
    }
  }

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

  private checkAABBCollision(entity1: HitBox, entity2: HitBox): boolean {
    return (
      entity1.left < entity2.right &&
      entity1.right > entity2.left &&
      entity1.top < entity2.bottom &&
      entity1.bottom > entity2.top
    );
  }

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
