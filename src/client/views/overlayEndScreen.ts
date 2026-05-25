export function overlayEndScree(container: HTMLElement): void {
  container.innerHTML =
    `<section>
      <h1>Game Over</h1>
      <h2>Player Wins!</h2>
    </section>`
}