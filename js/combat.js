// ─── Combat ───────────────────────────────────────────────────────────────────

let shootCooldown   = 0;      // ms remaining
let hitFlashTimer   = 0;      // ms — red flash when player takes damage
let crosshairKick   = 0;      // px expansion of crosshair on shoot
let muzzleTimer     = 0;      // ms — muzzle flash frame
let recoilTimer     = 0;      // ms — recoil frame (after flash ends)

/**
 * Called when the player fires (mouse click or Space key).
 * Casts a center ray and tests angular hitboxes against each enemy.
 */
function combatPlayerShoot() {
  if (!player.alive) return;
  if (shootCooldown > 0) return;
  if (player.ammo <= 0) return;

  player.ammo--;
  shootCooldown = SHOOT_COOLDOWN;
  crosshairKick = CROSSHAIR_KICK;
  muzzleTimer   = 120;  // ms — show flash frame
  recoilTimer   = 320;  // ms — show recoil frame after flash

  const { posX, posY, dirX, dirY, planeX, planeY } = player;

  // ── Cast a center ray (DDA) to find wall distance ─────────────────────────
  let mapX = posX | 0;
  let mapY = posY | 0;
  const rayDirX = dirX; // center column → cameraX = 0
  const rayDirY = dirY;
  const deltaDistX = rayDirX === 0 ? 1e30 : Math.abs(1 / rayDirX);
  const deltaDistY = rayDirY === 0 ? 1e30 : Math.abs(1 / rayDirY);

  let stepX, stepY, sideDistX, sideDistY;
  if (rayDirX < 0) { stepX = -1; sideDistX = (posX - mapX) * deltaDistX; }
  else             { stepX =  1; sideDistX = (mapX + 1.0 - posX) * deltaDistX; }
  if (rayDirY < 0) { stepY = -1; sideDistY = (posY - mapY) * deltaDistY; }
  else             { stepY =  1; sideDistY = (mapY + 1.0 - posY) * deltaDistY; }

  let wallDist = Infinity;
  for (let iter = 0; iter < 64; iter++) {
    if (sideDistX < sideDistY) { sideDistX += deltaDistX; mapX += stepX; }
    else                        { sideDistY += deltaDistY; mapY += stepY; }
    if (getCell(mapX, mapY) > 0) {
      wallDist = Math.min(sideDistX, sideDistY);
      break;
    }
  }

  // ── Angular hitbox test against each enemy ────────────────────────────────
  let closestDist = wallDist;
  let hitEnemy    = null;

  for (const e of enemies) {
    if (e.state === ENEMY_STATE.DEAD) continue;

    const ex = e.x + 0.5 - posX;
    const ey = e.y + 0.5 - posY;
    const eDist = Math.sqrt(ex * ex + ey * ey);
    if (eDist >= closestDist) continue;

    // Project enemy into camera space
    const invDet     = 1.0 / (planeX * dirY - dirX * planeY);
    const transformX =  invDet * (dirY  * ex - dirX  * ey);
    const transformY =  invDet * (-planeY * ex + planeX * ey);
    if (transformY <= 0) continue;

    // Screen X position of enemy center
    const spriteScreenX = (SCREEN_W / 2) * (1 + transformX / transformY);
    const halfWidth     = (SCREEN_H / transformY) * 0.5; // ~spriteWidth/2

    // Is the center column (SCREEN_W/2) within the sprite's horizontal span?
    const centerX = SCREEN_W / 2;
    if (Math.abs(spriteScreenX - centerX) <= halfWidth) {
      closestDist = eDist;
      hitEnemy    = e;
    }
  }

  if (hitEnemy) {
    hitEnemy.health -= SHOOT_DMG;
    if (hitEnemy.health <= 0) {
      hitEnemy.state      = ENEMY_STATE.DEAD;
      hitEnemy.deathFrame = 0;
    } else if (hitEnemy.state !== ENEMY_STATE.DEAD) {
      hitEnemy.hitTimer = 280; // ms — show pain sprite (caco3)
      hitEnemy.state    = ENEMY_STATE.CHASE;
    }
  }
}

/**
 * Called by enemies.js when an enemy attacks the player.
 */
function combatDamagePlayer(amount) {
  if (!player.alive) return;
  player.health   -= amount;
  hitFlashTimer    = 300; // ms
  if (player.health <= 0) {
    player.health = 0;
    player.alive  = false;
  }
}

/**
 * Update cooldown timers — called once per frame.
 * @param {number} dt — seconds since last frame
 */
function combatUpdate(dt) {
  const ms = dt * 1000;
  if (shootCooldown > 0)  shootCooldown  -= ms;
  if (hitFlashTimer > 0)  hitFlashTimer  -= ms;
  if (crosshairKick > 0)  crosshairKick  -= ms * 0.04;
  if (muzzleTimer   > 0)  muzzleTimer    -= ms;
  if (recoilTimer   > 0)  recoilTimer    -= ms;
}

/**
 * Reset combat state for a new game.
 */
function combatReset() {
  shootCooldown    = 0;
  hitFlashTimer    = 0;
  crosshairKick    = 0;
  muzzleTimer      = 0;
  recoilTimer      = 0;
  projectiles.length = 0;
}

// ─── Plasma Ball Projectiles ────────────────────────────────────────────────────────────
const projectiles = [];

/**
 * Spawn a plasma ball from the enemy at (ex, ey) aimed at the player's current position.
 * Called by enemies.js when a Cacodemon fires.
 */
function spawnProjectile(ex, ey) {
  if (!player.alive) return;
  const ox = ex + 0.5;
  const oy = ey + 0.5;
  const dx = player.posX - ox;
  const dy = player.posY - oy;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 0.01) return;
  projectiles.push({
    x: ox, y: oy,
    vx: (dx / dist) * PROJECTILE_SPEED,
    vy: (dy / dist) * PROJECTILE_SPEED,
    age: 0, // ms, used for pulsing glow
  });
}

/**
 * Move projectiles, check wall and player collisions.
 * Call once per frame before rendering.
 */
function combatUpdateProjectiles(dt) {
  const ms = dt * 1000;
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.age += ms;
    p.x   += p.vx * dt;
    p.y   += p.vy * dt;

    // Wall collision
    if (getCell(p.x | 0, p.y | 0) > 0) {
      projectiles.splice(i, 1);
      continue;
    }

    // Player collision
    const dx = p.x - player.posX;
    const dy = p.y - player.posY;
    if (dx * dx + dy * dy < PROJECTILE_RADIUS * PROJECTILE_RADIUS) {
      combatDamagePlayer(PROJECTILE_DMG);
      projectiles.splice(i, 1);
      continue;
    }

    // Expire after 3 seconds
    if (p.age > 3000) projectiles.splice(i, 1);
  }
}
