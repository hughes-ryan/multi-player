// --- Coin Logic ---
import {
  checkAABBCollision,
  expandHitBox,
  getEntityHitBox,
} from './hitBoxUtils';
import type {
  Coin,
  Coordinates,
  GameEntity,
  HitBox,
  Player,
} from '../../shared/types';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  BONUS_COIN_VALUE,
  COIN_SIZE,
  EVIL_COIN_DETECTION,
  EVIL_COIN_VALUE,
  MAX_COIN_GENERATION_ATTEMPTS,
  NORMAL_COIN_VALUE,
  POWER_COIN_DURATION,
  SPAWN_BUFFER,
} from '../../shared/gameConfig';

export function generateCoinCoordinates(): Coordinates {
  const margin: number = 5;
  const x = getRandomCoordinate(COIN_SIZE + margin, BOARD_WIDTH - margin);
  const y = getRandomCoordinate(COIN_SIZE + 5 + margin, BOARD_HEIGHT - margin);
  return { x, y };
}

function getRandomCoordinate(
  entitySize: number,
  boundaryDimension: number,
): number {
  return Math.floor(
    Math.random() *
      (Math.floor(boundaryDimension - entitySize / 2) -
        Math.ceil(entitySize / 2) +
        1) +
      Math.ceil(entitySize / 2),
  );
}

export function respawnCoin(
  thisCoin: Coin,
  allCoins: Coin[],
  players: Player[],
): boolean {
  let attempts = 0;
  while (attempts < MAX_COIN_GENERATION_ATTEMPTS) {
    thisCoin.coordinates = generateCoinCoordinates();
    if (isFreePosition(thisCoin, allCoins, players)) {
      return true;
    }
    attempts++;
  }
  return false;
}

export function handleCoinCollection(coin: Coin, player: Player): void {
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

export function isFreePosition(
  entity: GameEntity,
  coins: Coin[],
  players: Player[],
): boolean {
  const entityHitBox = getEntityHitBox(entity);
  const expandedHitBox: HitBox = expandHitBox(entityHitBox, SPAWN_BUFFER);
  for (const player of players) {
    const playerHitBox: HitBox = getEntityHitBox(player);
    const expandedPlayerHitBox: HitBox = expandHitBox(
      playerHitBox,
      SPAWN_BUFFER,
    );
    if (checkAABBCollision(expandedHitBox, expandedPlayerHitBox)) return false;
  }
  for (const coin of coins) {
    if (entity === coin) continue;
    const coinHitBox: HitBox = getEntityHitBox(coin);
    const expandedCoinHitBox: HitBox = expandHitBox(coinHitBox, SPAWN_BUFFER);
    if (checkAABBCollision(expandedHitBox, expandedCoinHitBox)) return false;
  }
  return true;
}

export function detectEvilCoinProximity(
  evilCoins: Coin[],
  players: Player[],
): void {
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
