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
  id: string;
};

export type Coin = GameEntity & {
  type: CoinType;
  isEvil: boolean | null;
};

export type CoinType = 'normal' | 'power' | 'evil' | 'bonus';

export type Player = GameEntity & {
  number: number;
  name: string;
  score: number;
  input: KeyState;
  speedBoostEndTime: number | null;
};

// --- Game Session Types ---

export type PlayerSnapshot = GameEntity & {
  number: number;
  score: number;
  name: string;
  speedBoostEndTime: number | null;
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
  pausedBy?: PausedPlayer | null;
};

// --- Socket Event Types ---
export type ClientToServerEvents = {
  'lobby:create': () => void;
  'lobby:join': (lobbyId: string) => void;
  'lobby:fetch': (lobbyId: string) => void;
  'lobby:nameChange': (newName: string) => void;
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
  'lobby:joinError': (message: string) => void;
  'lobby:nameError': (message: string) => void;
  'lobby:startError': (message: string) => void;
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
