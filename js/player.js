// ─── Player ───────────────────────────────────────────────────────────────────

const player = {
  posX: 2.5,
  posY: 2.5,
  // Direction vector (unit, pointing into the scene)
  dirX: 1.0,
  dirY: 0.0,
  // Camera plane (perpendicular to dir, length = PLANE_LEN)
  planeX: 0.0,
  planeY: PLANE_LEN,

  health: MAX_HEALTH,
  ammo:   MAX_AMMO,
  alive:  true,
};

/**
 * Rotate the player's direction and camera plane by `angle` radians.
 */
function playerRotate(angle) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const oldDirX   = player.dirX;
  const oldPlaneX = player.planeX;
  player.dirX   =  oldDirX   * cos - player.dirY   * sin;
  player.dirY   =  oldDirX   * sin + player.dirY   * cos;
  player.planeX =  oldPlaneX * cos - player.planeY * sin;
  player.planeY =  oldPlaneX * sin + player.planeY * cos;
}

/**
 * Update player position based on input and deltaTime.
 * @param {Object} keys  — boolean map of pressed keys
 * @param {number} mouseX — accumulated mouse delta X since last frame
 * @param {number} dt     — seconds elapsed since last frame
 */
function playerUpdate(keys, mouseX, dt) {
  if (!player.alive) return;

  // ── Rotation — flechas del teclado + mouse ──────────────────────────────
  let rotAngle = 0;
  if (keys['ArrowLeft'])  rotAngle -= ROT_SPEED * dt;
  if (keys['ArrowRight']) rotAngle += ROT_SPEED * dt;
  rotAngle += mouseX * MOUSE_SENS;
  if (rotAngle !== 0) playerRotate(rotAngle);

  // ── Movement ──────────────────────────────────────────────────────────────
  const step       = MOVE_SPEED * dt;
  const strafeStep = MOVE_SPEED * dt;
  const strafeX    = player.planeX / PLANE_LEN;
  const strafeY    = player.planeY / PLANE_LEN;

  // Forward / back — W/S o flechas arriba/abajo
  let moveX = 0, moveY = 0;
  if (keys['ArrowUp']   || keys['w'] || keys['W']) { moveX += player.dirX * step;  moveY += player.dirY * step; }
  if (keys['ArrowDown'] || keys['s'] || keys['S']) { moveX -= player.dirX * step;  moveY -= player.dirY * step; }

  // Strafe — A/D
  if (keys['a'] || keys['A']) { moveX -= strafeX * strafeStep; moveY -= strafeY * strafeStep; }
  if (keys['d'] || keys['D']) { moveX += strafeX * strafeStep; moveY += strafeY * strafeStep; }

  // ── Collision (per-axis) ───────────────────────────────────────────────────
  const m  = PLAYER_MARGIN;
  const nx = player.posX + moveX;
  const ny = player.posY + moveY;

  if (isCellFree(nx + Math.sign(moveX) * m, player.posY)) player.posX = nx;
  if (isCellFree(player.posX, ny + Math.sign(moveY) * m)) player.posY = ny;
}

/**
 * Reset player to start position for a new game.
 */
function playerReset() {
  player.posX   = 2.5;
  player.posY   = 2.5;
  player.dirX   = 1.0;
  player.dirY   = 0.0;
  player.planeX = 0.0;
  player.planeY = PLANE_LEN;
  player.health = MAX_HEALTH;
  player.ammo   = MAX_AMMO;
  player.alive  = true;
}
