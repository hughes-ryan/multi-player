export type MovementKeys = 'w' | 'a' | 's' | 'd';

export type KeyState = {
  w: boolean;
  a: boolean;
  s: boolean;
  d: boolean;
};

export type Coordinates = {
  x: number;
  y: number;
};

export type HitBox = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

export interface GameEntity {
  coordinates: Coordinates;
  size: number;
}

export type Coin = GameEntity;

export type Player = GameEntity & {
  id: string;
  score: number;
  input: KeyState;
};

export type PlayerSnapShot = GameEntity & {
  id: string;
  score: number;
};

export type GameState = {
  players: PlayerSnapShot[];
  coins: Coin[];
};
