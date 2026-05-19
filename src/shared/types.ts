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

export type PlayerState = {
  coordinates: Coordinates;
  score: number;
};

export type Player = {
  element: HTMLElement;
  state: PlayerState;
};

// --- SPA Routing Types ---
export type RouteName = 'Home' | 'Game';
export type ViewModule = {
  mount: (container: HTMLElement, navigate: (name: RouteName) => void) => void;
  unmount?: () => void;
};
