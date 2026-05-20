import '../../styling/game.css';
import { startGame } from '../game';
import socket from '../socketClient';
import type { RouteName } from '../../shared/types';

export function mount(
  container: HTMLElement,
  navigate: (name: RouteName) => void,
) {
  container.innerHTML =
    '<div id="container">\n' +
    '      <div id="board">\n' +
    '        <div class="wall"></div>\n' +
    '        <div class="player"></div>\n' +
    '        <div class="coin"></div>\n' +
    '        <div class="score"></div>\n' +
    '        <div class="countdown"></div>\n' +
    '      </div>\n' +
    '    </div>';

  startGame();
  socket.on('game:end', () => {
    navigate('Home');
  });
}
