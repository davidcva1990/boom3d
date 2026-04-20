// ─── Enemies ──────────────────────────────────────────────────────────────────

const ENEMY_STATE = { PATROL: 0, CHASE: 1, ATTACK: 2, DEAD: 3, WANDER: 4 };

// Procedural sprite colors per "type" (index into array)
const ENEMY_COLORS = ['#cc2200', '#00aa44', '#2244cc', '#cc8800'];

/**
 * Factory — create a new enemy object.
 */
function createEnemy(x, y, typeIndex, waypoints) {
  return {
    x, y,
    typeIndex: typeIndex || 0,
    state: ENEMY_STATE.PATROL,
    health: ENEMY_HEALTH,
    speed: ENEMY_SPEED,
    attackCooldown: 0,
    losTimer: 0,
    hasLOS: false,
    deathFrame: 0,
    waypointIndex: 0,
    waypoints: waypoints || [{ x, y }],
    animFrame: 0,
    animTimer: 0,
    hitTimer: 0,        // ms — shows pain sprite (caco3) when > 0
    fireAnimTimer: 0,   // ms — shows attack sprite (caco2) when > 0
    wanderTimer: 0,     // ms — remaining wander time after firing
    wanderAngle: 0,     // radians — current random wander direction
  };
}

// ─── Initial enemy list ───────────────────────────────────────────────────────
let enemies = [
  createEnemy(12, 5,  0, [{ x: 12, y: 5 }, { x: 18, y: 5 }, { x: 18, y: 10 }, { x: 12, y: 10 }]),
  createEnemy(5,  12, 1, [{ x: 5,  y: 12 }, { x: 5,  y: 18 }]),
  createEnemy(18, 12, 2, [{ x: 18, y: 12 }, { x: 18, y: 18 }]),
  createEnemy(12, 18, 0, [{ x: 12, y: 18 }, { x: 6,  y: 18 }, { x: 6,  y: 12 }]),
  createEnemy(8,  8,  3, [{ x: 8,  y: 8  }, { x: 15, y: 8 }, { x: 15, y: 15 }, { x: 8, y: 15 }]),
  createEnemy(20, 20, 1, [{ x: 20, y: 20 }, { x: 20, y: 16 }]),
];

// ─── LOS check via mini DDA ───────────────────────────────────────────────────
function checkLOS(ex, ey, px, py) {
  const dx = px - ex;
  const dy = py - ey;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 0.01) return true;

  const steps = Math.ceil(dist / 0.1);
  const sx = dx / steps;
  const sy = dy / steps;
  let cx = ex, cy = ey;

  for (let i = 0; i < steps; i++) {
    cx += sx;
    cy += sy;
    const cell = getCell(cx | 0, cy | 0);
    if (cell > 0) return false;
  }
  return true;
}

// ─── Enemy AI update ─────────────────────────────────────────────────────────
function enemiesUpdate(dt, now) {
  const { posX, posY } = player;

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];

    if (e.state === ENEMY_STATE.DEAD) {
      e.deathFrame++;
      continue;
    }

    // ── Animation frame ─────────────────────────────────────────────────────
    e.animTimer += dt;
    if (e.animTimer > 0.3) {
      e.animTimer = 0;
      e.animFrame = (e.animFrame + 1) % 2;
    }

    // ── Attack cooldown & hit flash timer ────────────────────────────────────
    if (e.attackCooldown  > 0) e.attackCooldown  -= dt * 1000;
    if (e.hitTimer        > 0) e.hitTimer        -= dt * 1000;
    if (e.fireAnimTimer   > 0) e.fireAnimTimer   -= dt * 1000;

    const dx   = posX - e.x;
    const dy   = posY - e.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    // ── Throttled LOS check ──────────────────────────────────────────────────
    e.losTimer += dt * 1000;
    if (e.losTimer >= ENEMY_LOS_INTERVAL) {
      e.losTimer = 0;
      e.hasLOS   = dist < ENEMY_ALERT_RADIUS * 2 ? checkLOS(e.x, e.y, posX, posY) : false;
    }

    // ── State machine ────────────────────────────────────────────────────────
    switch (e.state) {
      case ENEMY_STATE.PATROL: {
        if (dist < ENEMY_ALERT_RADIUS && e.hasLOS) {
          e.state = ENEMY_STATE.CHASE;
          break;
        }
        // Move toward current waypoint
        const wp  = e.waypoints[e.waypointIndex];
        const wdx = wp.x + 0.5 - e.x;
        const wdy = wp.y + 0.5 - e.y;
        const wd  = Math.sqrt(wdx * wdx + wdy * wdy);
        if (wd < 0.15) {
          e.waypointIndex = (e.waypointIndex + 1) % e.waypoints.length;
        } else {
          const nx = e.x + (wdx / wd) * e.speed * dt;
          const ny = e.y + (wdy / wd) * e.speed * dt;
          if (isCellFree(nx | 0, e.y | 0)) e.x = nx;
          if (isCellFree(e.x | 0, ny | 0)) e.y = ny;
        }
        break;
      }

      case ENEMY_STATE.CHASE: {
        if (dist < ENEMY_ATTACK_RADIUS) {
          e.state = ENEMY_STATE.ATTACK;
          break;
        }
        if (!e.hasLOS && dist > ENEMY_ALERT_RADIUS) {
          e.state = ENEMY_STATE.PATROL;
          break;
        }
        // Move toward player
        const mx = (dx / dist) * e.speed * dt;
        const my = (dy / dist) * e.speed * dt;
        const nx2 = e.x + mx;
        const ny2 = e.y + my;
        if (isCellFree(nx2 | 0, e.y | 0)) e.x = nx2;
        if (isCellFree(e.x | 0, ny2 | 0)) e.y = ny2;
        break;
      }

      case ENEMY_STATE.ATTACK: {
        // Cacodemon is a ranged attacker — maintain distance and fire projectiles
        if (!e.hasLOS || dist > ENEMY_ATTACK_RADIUS * 1.4) {
          e.state = ENEMY_STATE.CHASE;
          break;
        }
        // Back away if player gets too close
        if (dist < 3.0) {
          const bx = -(dx / dist) * e.speed * dt;
          const by = -(dy / dist) * e.speed * dt;
          if (isCellFree((e.x + bx) | 0, e.y | 0)) e.x += bx;
          if (isCellFree(e.x | 0, (e.y + by) | 0)) e.y += by;
        }
        // Fire plasma projectile, then wander for 2 seconds
        if (e.attackCooldown <= 0 && player.alive) {
          spawnProjectile(e.x, e.y);
          e.attackCooldown = ENEMY_ATTACK_CD;
          e.fireAnimTimer  = 500;          // show caco2 sprite for 0.5s
          e.wanderTimer    = 2000;         // wander for 2s before re-acquiring
          e.wanderAngle    = Math.random() * Math.PI * 2;
          e.state          = ENEMY_STATE.WANDER;
        }
        break;
      }

      case ENEMY_STATE.WANDER: {
        e.wanderTimer -= dt * 1000;
        if (e.wanderTimer <= 0) {
          // Re-acquire player
          e.state = ENEMY_STATE.CHASE;
          break;
        }
        // Move in current random direction; change angle if hitting a wall
        const wx = Math.cos(e.wanderAngle) * e.speed * dt;
        const wy = Math.sin(e.wanderAngle) * e.speed * dt;
        const movedX = isCellFree((e.x + wx) | 0, e.y | 0);
        const movedY = isCellFree(e.x | 0, (e.y + wy) | 0);
        if (movedX) e.x += wx; else e.wanderAngle = Math.random() * Math.PI * 2;
        if (movedY) e.y += wy; else e.wanderAngle = Math.random() * Math.PI * 2;
        break;
      }
    }
  }

  // Remove fully-dead enemies after animation
  enemies = enemies.filter(e => !(e.state === ENEMY_STATE.DEAD && e.deathFrame > ENEMY_DEATH_FRAMES));
}

/**
 * Reset enemies to initial state for a new game.
 */
function enemiesReset() {
  enemies = [
    createEnemy(12, 5,  0, [{ x: 12, y: 5 }, { x: 18, y: 5 }, { x: 18, y: 10 }, { x: 12, y: 10 }]),
    createEnemy(5,  12, 1, [{ x: 5,  y: 12 }, { x: 5,  y: 18 }]),
    createEnemy(18, 12, 2, [{ x: 18, y: 12 }, { x: 18, y: 18 }]),
    createEnemy(12, 18, 0, [{ x: 12, y: 18 }, { x: 6,  y: 18 }, { x: 6,  y: 12 }]),
    createEnemy(8,  8,  3, [{ x: 8,  y: 8  }, { x: 15, y: 8 }, { x: 15, y: 15 }, { x: 8, y: 15 }]),
    createEnemy(20, 20, 1, [{ x: 20, y: 20 }, { x: 20, y: 16 }]),
  ];
}
