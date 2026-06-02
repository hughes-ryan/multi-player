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
  number: number;
  name: string;
  score: number;
  input: KeyState;
};

// --- Game Session Types ---

export type PlayerSnapshot = GameEntity & {
  id: string;
  score: number;
  name: string;
};

export type LobbyState = {
  lobbyId: string | null;
  hostId: string | null;
  players: { id: string; name: string }[];
};

export type GameState = {
  players: PlayerSnapshot[];
  coins: Coin[];
  endTime: number | null;
  inGame: boolean;
  hostId: string;
};

export type PausedPlayer = {
  playerId: string;
  playerName: string;
};

export type GameRejoinResponse = {
  success: boolean;
  gameState?: GameState | undefined;
};

// --- Socket Event Types ---
export type ClientToServerEvents = {
  'lobby:create': () => void;
  'lobby:join': (lobbyId: string) => void;
  'lobby:fetch': (lobbyId: string) => void;
  'lobby:name-change': (newName: string) => void;
  'lobby:exit': () => void;
  'game:start': () => void;
  'game:rejoin': (lobbyId: string) => void;
  'game:pause': () => void;
  'game:resume': () => void;
  'game:input': (keyState: KeyState) => void;
};

export type ServerToClientEvents = {
  'lobby:joined': (lobbyId: string) => void;
  'lobby:failed': (message: string) => void;
  'lobby:deleted': () => void;
  'lobby:update': (lobbyState: LobbyState) => void;
  'game:launch': () => void;
  'game:started': (gameState: GameState) => void;
  'game:rejoined': (response: GameRejoinResponse) => void;
  'game:update': (gameState: GameState) => void;
  'game:paused': (pausedPlayer: PausedPlayer) => void;
  'game:resumed': (endTime: number) => void;
  'game:announce': (message: string) => void;
  'game:ended': (gameState: GameState) => void;
};

// --- SPA Routing Types ---
export type RouteName = 'Home' | 'Lobby' | 'Game';
export type ViewModule = {
  mount: (container: HTMLElement, navigate: (name: RouteName) => void) => void;
  unmount?: () => void;
};
