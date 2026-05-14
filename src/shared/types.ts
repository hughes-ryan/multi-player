export type MovementKeys = 'w' | 'a' | 's' | 'd';

export type ActiveKeys = {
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

export type EntityType = 'coin' | 'solidEntity';
