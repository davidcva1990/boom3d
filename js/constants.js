// ─── Screen ───────────────────────────────────────────────────────────────────
const SCREEN_W  = 1280;
const SCREEN_H  = 720;

// ─── Rendering ────────────────────────────────────────────────────────────────
const FOV        = Math.PI / 3;          // 60°
const HALF_FOV   = FOV / 2;
const PLANE_LEN  = 0.66;                 // camera plane length → ~66° FOV
const TEX_SIZE   = 64;                   // texture atlas cell width/height (px)

// ─── Map ──────────────────────────────────────────────────────────────────────
const MAP_W = 24;
const MAP_H = 24;

// ─── Player ───────────────────────────────────────────────────────────────────
const MOVE_SPEED   = 3.0;   // world units / second
const ROT_SPEED    = 2.2;   // radians / second  (keyboard)
const MOUSE_SENS   = 0.002; // radians / pixel
const PLAYER_MARGIN = 0.25; // collision margin (world units)
const MAX_HEALTH   = 100;
const MAX_AMMO     = 50;

// ─── Enemies ──────────────────────────────────────────────────────────────────
const ENEMY_SPEED       = 1.2;   // world units / second
const ENEMY_ALERT_RADIUS = 8.0;  // world units — triggers CHASE
const ENEMY_ATTACK_RADIUS = 7.0; // world units — Cacodemon fires from range
const ENEMY_ATTACK_DMG   = 8;    // (unused — replaced by projectiles)
const ENEMY_ATTACK_CD    = 1800; // ms between Cacodemon shots
const ENEMY_LOS_INTERVAL = 200;  // ms between LOS rechecks per enemy
const ENEMY_HEALTH       = 60;
const ENEMY_DEATH_FRAMES = 45;   // animation frame count

// ─── Projectiles (Cacodemon plasma ball) ───────────────────────────────────────────
const PROJECTILE_SPEED   = 5.0;  // world units / second
const PROJECTILE_DMG     = 12;   // damage on hit
const PROJECTILE_RADIUS  = 0.30; // world units, for hit detection and billboard size

// ─── Combat ───────────────────────────────────────────────────────────────────
const SHOOT_DMG       = 25;
const SHOOT_COOLDOWN  = 400; // ms between player shots
const CROSSHAIR_KICK  = 8;   // pixels crosshair expands on shoot
