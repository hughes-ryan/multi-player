import '../styling/game.css';
import type { MovementKeys, KeyState, Player } from '../shared/types';
import { getDeltaMovement } from './playerMovement';
import {
  handleCoinCollision,
  handleSolidEntityCollision,
} from './handleCollisions';
import './socketClient';
import { renderPlayer } from './renderWorld';
import { renderScore } from './renderUI';
import { BOARD_HEIGHT, BOARD_WIDTH } from '../shared/gameConfig';

let board: HTMLElement | null = null;
const playerElements: Map<string, HTMLElement> = new Map();

export function startGame(): void {
  // Resize board
  board = document.getElementById('board')!;
  function resizeBoard(): void {
    const scale: number = Math.min(
      globalThis.innerWidth / BOARD_WIDTH,
      globalThis.innerHeight / BOARD_HEIGHT,
    );
    if (!board) return;
    board.style.transform = `scale(${scale})`;
  }
  globalThis.addEventListener('resize', resizeBoard);
  resizeBoard();

  const scoreElement: HTMLElement = document.querySelector('.score')!;

  // Player Movement

  // function update(deltaTime: number): void {
  //   const { dx, dy } = getDeltaMovement(keyState, deltaTime);
  //   const wallElements: NodeListOf<HTMLElement> =
  //     document.querySelectorAll<HTMLElement>('.wall');
  //   const coinElements: NodeListOf<HTMLElement> =
  //     document.querySelectorAll<HTMLElement>('.coin');
  //   // Update X
  //   player.coordinates.x += dx;
  //   // handleSolidEntityCollision(playerElements, 'x', dx, wallElements);
  //   // Update Y
  //   player.coordinates.y += dy;
  //   // handleSolidEntityCollision(playerElements, 'y', dy, wallElements);

  // handleCoinCollision(player, coinElements);
  // }

  // // Game Loop
  // let lastTime: number = performance.now();

  // function gameLoop(timestamp: number): void {
  //   const deltaTime: number = (timestamp - lastTime) / 1000;
  //   update(deltaTime);
  //   renderPlayer(player);
  //   renderScore(scoreElement, player);
  //   lastTime = timestamp;
  //   requestAnimationFrame(gameLoop);
  // }
  // requestAnimationFrame(gameLoop);
}

export function createPlayerElements(players: Player[]) {
  for (const player of players) {
    const playerElement = document.createElement('div');
    playerElement.setAttribute('id', player.id);
    playerElement.style.height = `${player.size}px`;
    playerElement.style.width = `${player.size}px`;
    playerElement.style.transform = `translate(${player.coordinates.x - player.size / 2}px, ${player.coordinates.y - player.size / 2}px)`;
    playerElement.classList.add('player');
    if (!board) return;
    board.appendChild(playerElement);
    playerElements.set(player.id, playerElement);
  }
}
