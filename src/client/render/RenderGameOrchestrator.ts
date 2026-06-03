import {
  clearElements,
  createCoinElements,
  createPlayerElements,
  createScoreElements,
  freezeTimer,
  initBoard,
  initTimer,
  resetGame,
  updateAnnouncement,
  updateCoinElements,
  updatePlayerElements,
  updateScoreElements,
} from './handleGameVisuals';

import type { GameState } from '../../shared/types';

export class RenderOrchestrator {
  private isMounted = false;
  private currentEndTime: number | null = null;
  private isCurrentlyPaused: boolean = false;

  mount(): void {
    if (this.isMounted) return;
    initBoard();
    this.isMounted = true;
  }

  onStartOrRejoin(gameState: GameState): void {
    clearElements();
    const { players, coins, endTime } = gameState;
    if (endTime) {
      this.currentEndTime = endTime;
      initTimer(this.currentEndTime);
    }
    createPlayerElements(players);
    createCoinElements(coins);
    createScoreElements(players);
  }

  onUpdate(gameState: GameState): void {
    const { players, coins, endTime } = gameState;
    updatePlayerElements(players);
    updateCoinElements(coins);
    updateScoreElements(players);
    if (this.currentEndTime !== endTime) this.currentEndTime = endTime;
  }

  onPause(): void {
    freezeTimer();
    this.isCurrentlyPaused = true;
  }

  onResume(endTime: number): void {
    this.currentEndTime = endTime;
    if (this.currentEndTime) initTimer(this.currentEndTime);
    this.isCurrentlyPaused = false;
  }

  onAnnouncement(message: string): void {
    updateAnnouncement(message);
  }

  unmount(): void {
    if (!this.isMounted) return;
    resetGame();
    this.isMounted = false;
  }
}
