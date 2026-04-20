// ─── Main Game Loop ───────────────────────────────────────────────────────────

const canvas = document.getElementById('gameCanvas');
const ctx    = canvas.getContext('2d');
canvas.width  = SCREEN_W;
canvas.height = SCREEN_H;

// ─── Resize handler — mantiene 16:9 exacto sin franjas ──────────────────────
function fitCanvas() {
  const aspect = SCREEN_W / SCREEN_H;
  const winW   = window.innerWidth;
  const winH   = window.innerHeight;
  if (winW / winH > aspect) {
    // Pantalla más ancha que 16:9 — la altura manda
    canvas.style.height = winH + 'px';
    canvas.style.width  = (winH * aspect) + 'px';
  } else {
    // Pantalla más alta que 16:9 — el ancho manda
    canvas.style.width  = winW + 'px';
    canvas.style.height = (winW / aspect) + 'px';
  }
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// ─── Input state ──────────────────────────────────────────────────────────────
const keys        = {};
let   mouseDeltaX = 0;
let   gameRunning = false;
let   gameState   = 'menu'; // 'menu' | 'playing' | 'paused' | 'dead' | 'won'
let   lastTime    = 0;
let   rafId       = null;

// ─── Pointer Lock ─────────────────────────────────────────────────────────────
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement !== canvas) {
    if (gameState === 'playing') {
      // Pointer lock lost — pause rotation but keep game running
    }
  }
});

canvas.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas) {
    mouseDeltaX += e.movementX;
  }
});

canvas.addEventListener('click', () => {
  if (gameState === 'playing') {
    if (document.pointerLockElement !== canvas) {
      canvas.requestPointerLock();
    } else {
      combatPlayerShoot();
    }
  }
});

// ─── Keyboard ─────────────────────────────────────────────────────────────────
document.addEventListener('keydown', (e) => {
  keys[e.key] = true;
  if (e.key === 'Escape') {
    if (gameState === 'playing') togglePause();
    else if (gameState === 'paused') togglePause();
  }
  if (e.key === 'f' || e.key === 'F') toggleFullscreen();
  if ((e.key === ' ' || e.key === 'Enter') && gameState === 'playing') {
    combatPlayerShoot();
  }
});
document.addEventListener('keyup', (e) => {
  keys[e.key] = false;
});

// ─── UI Buttons ───────────────────────────────────────────────────────────────
document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('restartBtn').addEventListener('click', startGame);
document.getElementById('winRestartBtn').addEventListener('click', startGame);
document.getElementById('resumeBtn').addEventListener('click', togglePause);

function startGame() {
  playerReset();
  enemiesReset();
  combatReset();
  gameState   = 'playing';
  gameRunning = true;

  document.getElementById('overlay').classList.add('hidden');
  document.getElementById('deadScreen').classList.add('hidden');
  document.getElementById('winScreen').classList.add('hidden');
  document.getElementById('pauseScreen').classList.add('hidden');

  canvas.requestPointerLock();

  lastTime = performance.now();
  if (rafId) cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(gameLoop);
}

// ─── Pause ───────────────────────────────────────────────────────────────────
function togglePause() {
  if (gameState === 'playing') {
    gameState = 'paused';
    document.exitPointerLock();
    document.getElementById('pauseScreen').classList.remove('hidden');
  } else if (gameState === 'paused') {
    gameState = 'playing';
    document.getElementById('pauseScreen').classList.add('hidden');
    canvas.requestPointerLock();
    lastTime = performance.now(); // evitar salto de dt al reanudar
  }
}

// ─── Fullscreen toggle (tecla F) ─────────────────────────────────────────────
function toggleFullscreen() {
  if (!document.fullscreenElement) {
    const el = document.documentElement;
    if (el.requestFullscreen)            el.requestFullscreen();
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
  } else {
    if (document.exitFullscreen)            document.exitFullscreen();
    else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
  }
}

// ─── Win condition ────────────────────────────────────────────────────────────
function checkWin() {
  if (enemies.every(e => e.state === ENEMY_STATE.DEAD)) {
    gameState = 'won';
    document.exitPointerLock();
    document.getElementById('winScreen').classList.remove('hidden');
  }
}

// ─── Main Loop ────────────────────────────────────────────────────────────────
function gameLoop(now) {
  rafId = requestAnimationFrame(gameLoop);

  const dt = Math.min((now - lastTime) / 1000, 0.05); // cap at 50ms (~20fps min)
  lastTime = now;

  if (gameState === 'paused') return;
  if (gameState !== 'playing') return;

  // ── Update ───────────────────────────────────────────────────────────────
  playerUpdate(keys, mouseDeltaX, dt);
  mouseDeltaX = 0;

  combatUpdate(dt);
  combatUpdateProjectiles(dt);
  hudUpdate(dt);
  enemiesUpdate(dt, now);

  // ── Death check ──────────────────────────────────────────────────────────
  if (!player.alive) {
    gameState = 'dead';
    document.exitPointerLock();
    document.getElementById('deadScreen').classList.remove('hidden');
    return;
  }

  // ── Win check ────────────────────────────────────────────────────────────
  checkWin();
  if (gameState !== 'playing') return;

  // ── Render ───────────────────────────────────────────────────────────────
  raycasterRender(ctx);
  spritesRender(ctx);
  hudRender(ctx);

  // ── FPS counter (top-right) ───────────────────────────────────────────────
  if (dt > 0) {
    ctx.fillStyle  = 'rgba(255,255,255,0.4)';
    ctx.font       = '11px Courier New';
    ctx.textAlign  = 'right';
    ctx.fillText(`${(1 / dt) | 0} FPS`, SCREEN_W - 6, 14);
  }
}
