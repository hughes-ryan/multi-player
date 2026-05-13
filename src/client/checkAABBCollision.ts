function checkAABBCollision(player: DOMRect, object: DOMRect): boolean {
  return (
    player.left <= object.right &&
    player.right >= object.left &&
    player.top <= object.bottom &&
    player.bottom >= object.top
  );
}
export default checkAABBCollision;
