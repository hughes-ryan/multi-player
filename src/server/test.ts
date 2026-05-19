import { GameSession } from './GameSession';

const session = new GameSession();
session.addPlayer('id1');
session.createCoins(10);
console.log(session.coins);
