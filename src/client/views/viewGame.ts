import '../../styling/game.css';
import { startGame } from '../game';

export function mount(container: HTMLElement) {
  container.innerHTML =
    '<div id="container">\n' +
    '      <div id="board">\n' +
    '        <div class="wall"></div>\n' +
    '        <div class="player"></div>\n' +
    '        <div class="coin"></div>\n' +
    '        <div class="score"></div>\n' +
    '      </div>\n' +
    '    </div>';

  startGame();
}
