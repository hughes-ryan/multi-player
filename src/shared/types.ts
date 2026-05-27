// --- Game Types ---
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

export type GameEntity = {
  coordinates: Coordinates;
  size: number;
};

export type Coin = GameEntity & {
  id: string;
};

export type Player = GameEntity & {
  id: string;
  score: number;
  input: KeyState;
};

// --- Server Types ---

export type PlayerSnapShot = GameEntity & {
  id: string;
  score: number;
};

export type GameState = {
  players: PlayerSnapShot[];
  coins: Coin[];
  paused: boolean;
  pausedBy: string | null;
  endTime: number | null;
};

export type RejoinResponse = {
  success: boolean;
  gameState?: GameState | undefined;
};

// --- SPA Routing Types ---
export type RouteName = 'Home' | 'Game';
export type ViewModule = {
  mount: (container: HTMLElement, navigate: (name: RouteName) => void) => void;
  unmount?: () => void;
};
