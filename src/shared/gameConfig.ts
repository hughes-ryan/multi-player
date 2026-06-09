// Player
export const PLAYER_BASE_SPEED = 350;
export const PLAYER_BOOSTED_SPEED = 500;
export const PLAYER_SIZE = 50;
export const MAX_PLAYER_NAME_LENGTH = 10;
export const MAX_PLAYERS = 4;
export const PLAYER_NUMBERS = [1, 2, 3, 4] as const;
// Coin Generation
export const MAX_COIN_GENERATION_ATTEMPTS = 10;
export const COIN_SIZE = 26;
export const SPAWN_BUFFER = 20;

// Coin Types & Values
// Normal
export const NORMAL_COIN_AMOUNT = 10;
export const NORMAL_COIN_VALUE = 1;
// Power
export const POWER_COIN_AMOUNT = 2;
export const POWER_COIN_DURATION = 3000;
// Bonus
export const BONUS_COIN_AMOUNT = 1;
export const BONUS_COIN_VALUE = 5;
// Evil
export const EVIL_COIN_AMOUNT = 5;
export const EVIL_COIN_VALUE = -5;
export const EVIL_COIN_DETECTION = 80;

// Game
export const BOARD_WIDTH = 1280;
export const BOARD_HEIGHT = 720;
export const GAME_DURATION = 30000;
export const TICK_RATE = 20;
