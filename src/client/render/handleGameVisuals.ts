// TODO move related functions into their own files
import '../game/screens/styling/game.css';
import type { PlayerSnapshot, Coin } from '../../shared/types';
import '../network/socketClient';
import { BOARD_HEIGHT, BOARD_WIDTH } from '../../shared/gameConfig';

let board: HTMLElement | null = null;
let timerElement: HTMLElement | null = null;
let scale: number = 1;
let endTime: number = 0;
let remainingSeconds: number = 0;
let interval: ReturnType<typeof setInterval> | null = null;
const playerElements: Map<string, HTMLElement> = new Map();
const coinElements: Map<string, HTMLElement> = new Map();
const scoreElements: Map<string, HTMLElement> = new Map();

export function initBoard(): void {
  board = document.getElementById('board')!;
  timerElement = document.querySelector('.countdown')!;

  globalThis.addEventListener('resize', resizeBoard);
  resizeBoard();
}

export function initTimer(time: number) {
  endTime = time;
  if (interval !== null) {
    clearInterval(interval);
  }

  const updateTimer = () => {
    const remainingMs = Math.max(0, endTime - Date.now());
    remainingSeconds = Math.ceil(remainingMs / 1000);

    if (remainingSeconds <= 0 && interval !== null) {
      clearInterval(interval);
      interval = null;
    }
    if (!timerElement) return;
    renderTimer();
  };

  updateTimer();
  interval = setInterval(updateTimer, 1000);
}

export function freezeTimer(): void {
  if (interval !== null) {
    clearInterval(interval);
    interval = null;
  }
  if (timerElement) renderTimer();
}

export function createPlayerElements(players: PlayerSnapshot[]) {
  if (!board) return;
  for (const player of players) {
    const playerElement = document.createElement('div');
    playerElement.setAttribute('id', player.id);
    playerElement.classList.add('player');
    playerElement.style.height = `${player.size}px`;
    playerElement.style.width = `${player.size}px`;
    playerElement.style.transform = `translate(${player.coordinates.x - player.size / 2}px, ${player.coordinates.y - player.size / 2}px)`;
    board.appendChild(playerElement);
    playerElements.set(player.id, playerElement);
  }
}

export function updatePlayerElements(players: PlayerSnapshot[]) {
  // remove players that left mid-game
  const playerIdSet = new Set<string>();
  for (const player of players) playerIdSet.add(player.id);
  const toRemove: string[] = [];
  for (const [id, element] of playerElements.entries()) {
    if (!playerIdSet.has(id)) {
      element.remove();
      toRemove.push(id);
    }
  }
  for (const id of toRemove) playerElements.delete(id);

  // handle players' new position
  for (const player of players) {
    const playerElement = playerElements.get(player.id);
    if (!playerElement) continue;
    playerElement.style.transform = `translate(${player.coordinates.x - player.size / 2}px, ${player.coordinates.y - player.size / 2}px)`;
  }
}

export function createCoinElements(coins: Coin[]) {
  if (!board) return;
  for (const coin of coins) {
    const coinElement = document.createElement('div');
    coinElement.setAttribute('id', coin.id);
    coinElement.classList.add('coin');
    coinElement.style.height = `${coin.size}px`;
    coinElement.style.width = `${coin.size}px`;
    coinElement.style.transform = `translate(${coin.coordinates.x - coin.size / 2}px, ${coin.coordinates.y - coin.size / 2}px)`;
    board.appendChild(coinElement);
    coinElements.set(coin.id, coinElement);
  }
}

export function updateCoinElements(coins: Coin[]) {
  // handle missing coins that cannot respawn
  const coinIdSet = new Set<string>();
  for (const coin of coins) coinIdSet.add(coin.id);
  const toRemove: string[] = [];
  for (const [id, element] of coinElements.entries()) {
    if (!coinIdSet.has(id)) {
      element.remove();
      toRemove.push(id);
    }
  }
  for (const id of toRemove) coinElements.delete(id);

  // handle respawned coins
  for (const coin of coins) {
    const coinElement = coinElements.get(coin.id);
    if (!coinElement) continue;
    coinElement.style.transform = `translate(${coin.coordinates.x - coin.size / 2}px, ${coin.coordinates.y - coin.size / 2}px)`;
  }
}

export function createScoreElements(players: PlayerSnapshot[]) {
  const scoreContainer = document.getElementById('score-container');
  if (!scoreContainer) return;
  for (const player of players) {
    const scoreElement = document.createElement('div');
    scoreElement.setAttribute('id', `${player.id}-score`);
    scoreElement.textContent = `${player.name}: ${player.score}`;
    scoreElement.classList.add('score');
    scoreContainer.appendChild(scoreElement);
    scoreElements.set(player.id, scoreElement);
  }
}

export function updateScoreElements(players: PlayerSnapshot[]) {
  // remove score elements of players that left mid-game
  const playerIdSet = new Set<string>();
  for (const player of players) playerIdSet.add(player.id);
  const toRemove: string[] = [];
  for (const [id, element] of scoreElements.entries()) {
    if (!playerIdSet.has(id)) {
      element.remove();
      toRemove.push(id);
    }
  }
  for (const id of toRemove) scoreElements.delete(id);

  // update scores
  for (const player of players) {
    const scoreElement = scoreElements.get(player.id);
    if (!scoreElement) continue;
    scoreElement.textContent = `${player.name}: ${player.score}`;
  }
}

export function resetGame() {
  globalThis.removeEventListener('resize', resizeBoard);
  scale = 1;
  board = null;
  clearElements();
}

export function clearElements() {
  for (const playerElement of playerElements.values()) playerElement.remove(); // remove DOM elements
  playerElements.clear(); // clear key-value pairs from the Map

  for (const coinElement of coinElements.values()) coinElement.remove();
  coinElements.clear();

  for (const scoreElement of scoreElements.values()) scoreElement.remove();
  scoreElements.clear();
}

function resizeBoard(): void {
  scale = Math.min(
    globalThis.innerWidth / BOARD_WIDTH,
    globalThis.innerHeight / BOARD_HEIGHT,
  );
  if (!board) return;
  board.style.transform = `scale(${scale})`;
}

function renderTimer(): void {
  if (timerElement) timerElement.textContent = remainingSeconds.toString();
}
