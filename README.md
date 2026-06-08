# 🪙 Coin Rush | Web Game

A fun interactive coin collection web game for 2 to 4 players

## 🌏 Overview

- A web-based interactive coin collection game that allows multiple players to play together.
- Uses `RequestAnimationFrame` for smooth rendering.
- Allows multiple games to take place simultaneously in different lobbies.
- Served in one port and is easily deployed.

## 💻 Tech Stack

- Frontend: Vite and TypeScript
- Backend: Node.js
- Real-time communication via Socket.IO
- Server-authoritative game state

## 🚀 Installation instructions

### Cloning the repository

`git clone https://gitea.kood.tech/ryanhughes/multi-player.git`
`cd multi-player`

### Running in Development Mode

Frontend: `npm run dev` (served at `http://localhost:5173`)  
Backend: `npm run server` (served at `http://localhost:3000`)

### Running in Production Mode

```bash
npm run build && npm run server
```

Frontend and backend are both served at port 3000

### Setting up Ngrok

Ngrok could be used to tunnel traffic into the server and exposes an URL to players

1. Create an account in [ngrok](https://ngrok.com/)
2. Follow instructions in the website to download ngrok agent
3. Add authtoken to the default `ngrok.yml`: `ngrok config add-authtoken $YOUR_AUTHTOKEN`
4. Run ngrok while the server is running: `ngrok http 3000`
5. Ngrok URL that exposes the game server is returned in the terminal

## 🔧 Usage guide

### 🚪 Lobby

- Users can create a lobby or join an existing lobby by entering a correct lobby ID.
- User who created a lobby becomes the host.
- Each lobby can have up to 4 players. Users cannot join a full lobby.
- The default player names are `player 1`, `player 2`, `player 3` and `player 4`.
- Users can change player name, which must be unique.
- The host can start a game when there are at least 2 players in the lobby.

![Home page](docs/home.png)
![Lobby page](docs/lobby.png)

### 🎮 Gameplay

- Users can control the sprites by the keys `W` (up), `A` (left), `S` (down), `D` (right).
- Players' score changes as coins are collected
- The user with the highest score when time is up wins.
- The default game duration is 30 seconds. The game duration can be configured in `src/shared/gameConfig.ts`.

  ![Game page](docs/game.png)

### 🪙 Coins

#### 🟡 Normal Coins

- Players' score increases by 1 after collecting a normal coin.

#### 🔵 Bonus Coins

- Players' score increases by 5 after collecting a bonus coin.

#### 🟢 Power Coins

- Players' speed is increased for 3 seconds after collecting a speed coin.

#### 🔴 Evil Coins

- Players' score decreases by 5 after collecting an evil coin.
- Evil coins turn from yellow (like normal coins) to red only when any player is close by.

### ⏯️ Pause

- Users can pause the game by pressing `ESC`.
- The game can be unpaused only by the user who paused the game.
- Any user can exit the game during pause.

![Pause screen ](docs/pause.png)

### ⏹️ Game End

- Game results are announced when time is up.
- Only the host can restart game.
- Any user can exit the game after the game has ended.

![Game end screen](docs/end.png)

## Additional features

- Audio: sound effect added to events such as pause, resume, message, coin collection, game start and finish.
- Lobby: the game supports simultaneous gameplay in different lobbies.

## Contributors

- [Ryan Hughes](https://github.com/hughes-ryan)
- [Bacon Chan](https://github.com/chanbacon)
