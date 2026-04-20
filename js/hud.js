// ─── HUD ──────────────────────────────────────────────────────────────────────

const HUD_H    = 90;   // altura de la barra inferior
const HUD_Y    = SCREEN_H - HUD_H;
const FACE_W   = 72;
const FACE_H   = 80;
const FACE_X   = SCREEN_W - FACE_W - 16;
const FACE_Y   = HUD_Y + (HUD_H - FACE_H) / 2 - 4;

// Estado interno de la cara
let _faceEyeOffset = 0;    // -1 izq, 0 centro, 1 der (cambia al recibir daño)
let _faceEyeTimer  = 0;    // ms hasta que los ojos vuelven al centro

/**
 * Render all HUD elements on top of the 3D scene.
 * Called last each frame.
 */
function hudRender(ctx) {
  weaponRender(ctx);
  _drawHudBar(ctx);
  _drawStats(ctx);
  _drawFace(ctx);
  _drawCrosshair(ctx);
  _drawHitFlash(ctx);
}

// ─── HUD Bar background ───────────────────────────────────────────────────────
function _drawHudBar(ctx) {
  // Fondo principal
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(0, HUD_Y, SCREEN_W, HUD_H);
  // Borde superior con brillo
  ctx.fillStyle = '#444';
  ctx.fillRect(0, HUD_Y, SCREEN_W, 2);
  // Ribete decorativo izquierdo y derecho
  ctx.fillStyle = '#333';
  ctx.fillRect(0, HUD_Y + 2, 4, HUD_H - 2);
  ctx.fillRect(SCREEN_W - 4, HUD_Y + 2, 4, HUD_H - 2);
}

// ─── Stats: Vida y Balas (izquierda) ─────────────────────────────────────────
function _drawStats(ctx) {
  const pct    = Math.max(0, player.health / MAX_HEALTH);
  const baseY  = HUD_Y + 18;

  // ── VIDA ──────────────────────────────────────────────────────────────────
  // Icono corazón (pixel art 3×3 bloques)
  const hpColor = pct > 0.6 ? '#33ee55' : pct > 0.3 ? '#ffcc00' : '#ff2200';
  ctx.fillStyle = hpColor;
  _pixelHeart(ctx, 18, baseY - 2, 14);

  // Etiqueta
  ctx.fillStyle  = '#888';
  ctx.font       = 'bold 13px Courier New';
  ctx.textAlign  = 'left';
  ctx.fillText('VIDA', 18, baseY + 26);

  // Número grande
  ctx.fillStyle = hpColor;
  ctx.font      = 'bold 48px Courier New';
  ctx.fillText(String(player.health).padStart(3, ' '), 14, baseY + 72);

  // Separador vertical
  ctx.fillStyle = '#333';
  ctx.fillRect(140, HUD_Y + 10, 2, HUD_H - 20);

  // ── BALAS ─────────────────────────────────────────────────────────────────
  const ammoColor = player.ammo > 10 ? '#ffcc00' : '#ff4400';
  // Icono bala
  ctx.fillStyle = ammoColor;
  _pixelBullet(ctx, 160, baseY - 2, 14);

  ctx.fillStyle  = '#888';
  ctx.font       = 'bold 13px Courier New';
  ctx.fillText('BALAS', 160, baseY + 26);

  ctx.fillStyle = ammoColor;
  ctx.font      = 'bold 48px Courier New';
  ctx.fillText(String(player.ammo).padStart(3, ' '), 156, baseY + 72);
}

// ─── Icono corazón pixel-art ──────────────────────────────────────────────────
function _pixelHeart(ctx, x, y, s) {
  // s = tamaño de bloque
  const b = Math.max(1, s / 5) | 0;
  const map = [
    [0,1,0,1,0],
    [1,1,1,1,1],
    [1,1,1,1,1],
    [0,1,1,1,0],
    [0,0,1,0,0],
  ];
  for (let row = 0; row < map.length; row++)
    for (let col = 0; col < map[row].length; col++)
      if (map[row][col]) ctx.fillRect(x + col * b, y + row * b, b, b);
}

// ─── Icono bala pixel-art ─────────────────────────────────────────────────────
function _pixelBullet(ctx, x, y, s) {
  const b = Math.max(1, s / 5) | 0;
  // punta
  ctx.fillRect(x + b*2, y,       b,     b*2);
  // cuerpo
  ctx.fillRect(x + b,   y + b*2, b*3,   b*2);
  // base
  ctx.fillRect(x,       y + b*4, b*5,   b);
}

// ─── Crosshair ────────────────────────────────────────────────────────────────
function _drawCrosshair(ctx) {
  const cx  = SCREEN_W / 2;
  const cy  = (SCREEN_H - HUD_H) / 2;
  const gap = 6 + Math.max(0, crosshairKick);
  const len = 12;

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth   = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - gap - len, cy); ctx.lineTo(cx - gap,       cy);
  ctx.moveTo(cx + gap,       cy); ctx.lineTo(cx + gap + len, cy);
  ctx.moveTo(cx, cy - gap - len); ctx.lineTo(cx, cy - gap);
  ctx.moveTo(cx, cy + gap);       ctx.lineTo(cx, cy + gap + len);
  ctx.stroke();
}

// ─── Cara estilo Doomguy (derecha) ────────────────────────────────────────────
function _drawFace(ctx) {
  const pct = player.health / MAX_HEALTH;
  const x   = FACE_X;
  const y   = FACE_Y;
  const W   = FACE_W;
  const H   = FACE_H;

  // ── Fondo con bisel ───────────────────────────────────────────────────────
  ctx.fillStyle = '#2a2a2a';
  ctx.fillRect(x - 4, y - 4, W + 8, H + 8);
  ctx.fillStyle = '#111';
  ctx.fillRect(x, y, W, H);
  // Brillo borde superior-izquierdo
  ctx.fillStyle = '#555';
  ctx.fillRect(x - 4, y - 4, W + 8, 3);
  ctx.fillRect(x - 4, y - 4, 3, H + 8);
  // Sombra borde inferior-derecho
  ctx.fillStyle = '#0a0a0a';
  ctx.fillRect(x - 4, y + H + 5, W + 8, 3);
  ctx.fillRect(x + W + 5, y - 4, 3, H + 12);

  // ── Cuello / uniforme ────────────────────────────────────────────────────
  ctx.fillStyle = '#4a5a38'; // verde militar
  ctx.fillRect(x + 16, y + 60, 40, H - 60);
  ctx.fillRect(x + 10, y + 65, 52, H - 65);

  // ── Cara base (piel) ─────────────────────────────────────────────────────
  // Color de piel según salud: normal → pálido → ensangrentado
  let skinR = 210, skinG = 165, skinB = 115;
  if (pct < 0.3) { skinR = 200; skinG = 100; skinB = 90; }  // herido, rojizo
  else if (pct < 0.6) { skinR = 195; skinG = 150; skinB = 105; } // pálido

  ctx.fillStyle = `rgb(${skinR},${skinG},${skinB})`;
  ctx.fillRect(x + 10, y + 14, 52, 48);  // cabeza principal
  // Mandíbula cuadrada (Doomguy)
  ctx.fillRect(x + 8,  y + 42, 56, 18);
  ctx.fillRect(x + 12, y + 56, 48, 8);

  // ── Cabello buzz-cut (castaño oscuro) ────────────────────────────────────
  ctx.fillStyle = '#5a3e28';
  ctx.fillRect(x + 10, y + 8,  52, 12);  // tapa
  ctx.fillRect(x + 8,  y + 14, 6,  10);  // sien izq
  ctx.fillRect(x + 58, y + 14, 6,  10);  // sien der
  // Línea de pelo con textura
  ctx.fillStyle = '#4a3020';
  for (let i = 0; i < 5; i++) ctx.fillRect(x + 12 + i * 10, y + 8, 6, 3);

  // ── Ojos ─────────────────────────────────────────────────────────────────
  const eyeOff  = _faceEyeOffset * 3;  // desplazamiento lateral
  const eyeW    = 10, eyeH = 10;
  const eyeLX   = x + 18 + eyeOff;
  const eyeRX   = x + 44 + eyeOff;
  const eyeY    = y + 28;

  // Esclerótica
  ctx.fillStyle = pct < 0.15 ? '#ffaaaa' : '#f0f0e0';
  ctx.fillRect(eyeLX, eyeY, eyeW, eyeH);
  ctx.fillRect(eyeRX, eyeY, eyeW, eyeH);

  // Pupila / iris
  const pupilColor = pct < 0.25 ? '#cc0000' : '#2a4a1a';
  ctx.fillStyle = pupilColor;
  ctx.fillRect(eyeLX + 2, eyeY + 2, 6, 7);
  ctx.fillRect(eyeRX + 2, eyeY + 2, 6, 7);

  // Punto de luz en el ojo
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(eyeLX + 3, eyeY + 3, 2, 2);
  ctx.fillRect(eyeRX + 3, eyeY + 3, 2, 2);

  // Cejas (expresivas según salud)
  const browColor = '#3a2515';
  ctx.fillStyle = browColor;
  if (pct > 0.6) {
    // Normal — cejas planas
    ctx.fillRect(eyeLX - 1, eyeY - 6, eyeW + 2, 4);
    ctx.fillRect(eyeRX - 1, eyeY - 6, eyeW + 2, 4);
  } else if (pct > 0.3) {
    // Ceño fruncido leve — ángulo interior más bajo
    ctx.fillRect(eyeLX,     eyeY - 6, eyeW,     4);
    ctx.fillRect(eyeLX - 1, eyeY - 4, 4,        2);
    ctx.fillRect(eyeRX,     eyeY - 6, eyeW,     4);
    ctx.fillRect(eyeRX + eyeW - 3, eyeY - 4, 4, 2);
  } else {
    // Ceño fuerte — V pronunciada
    ctx.fillRect(eyeLX,     eyeY - 8, eyeW,     4);
    ctx.fillRect(eyeLX - 2, eyeY - 5, 5,        3);
    ctx.fillRect(eyeRX,     eyeY - 8, eyeW,     4);
    ctx.fillRect(eyeRX + eyeW - 3, eyeY - 5, 5, 3);
  }

  // ── Nariz ─────────────────────────────────────────────────────────────────
  ctx.fillStyle = `rgb(${skinR - 30},${skinG - 30},${skinB - 30})`;
  ctx.fillRect(x + 32, y + 38, 8, 10);
  ctx.fillRect(x + 28, y + 45, 16, 5);

  // ── Boca ─────────────────────────────────────────────────────────────────
  const teethColor = '#eeeedd';
  const gumColor   = '#a04040';
  const mouthY     = y + 52;

  if (pct > 0.7) {
    // Sonrisa satisfecha (como el Doomguy cuando está bien)
    ctx.fillStyle = gumColor;
    ctx.fillRect(x + 22, mouthY,     28, 8);
    ctx.fillStyle = teethColor;
    ctx.fillRect(x + 23, mouthY + 1, 26, 5);
    // Separadores de dientes
    ctx.fillStyle = '#ccccbb';
    for (let t = 0; t < 3; t++) ctx.fillRect(x + 30 + t * 7, mouthY + 1, 1, 5);
  } else if (pct > 0.4) {
    // Expresión tensa — boca cerrada
    ctx.fillStyle = '#7a3030';
    ctx.fillRect(x + 20, mouthY + 2, 32, 4);
    ctx.fillStyle = gumColor;
    ctx.fillRect(x + 20, mouthY + 2, 32, 2);
  } else {
    // Mueca de dolor — boca abierta con dientes apretados
    ctx.fillStyle = '#220000';
    ctx.fillRect(x + 18, mouthY,     36, 9);
    ctx.fillStyle = teethColor;
    // Dientes superiores
    ctx.fillRect(x + 20, mouthY,     32, 4);
    // Dientes inferiores
    ctx.fillRect(x + 22, mouthY + 5, 28, 4);
    ctx.fillStyle = '#ccccbb';
    for (let t = 0; t < 4; t++) ctx.fillRect(x + 22 + t * 7, mouthY, 1, 4);
    // Sangre en crítico
    if (pct < 0.2) {
      ctx.fillStyle = 'rgba(180,0,0,0.7)';
      ctx.fillRect(x + 24, mouthY + 4, 4, 8);
      ctx.fillRect(x + 36, mouthY + 4, 3, 6);
    }
  }

  // ── Sangre / daño visual ──────────────────────────────────────────────────
  if (pct < 0.4) {
    ctx.fillStyle = `rgba(140,0,0,${(0.4 - pct) * 1.5})`;
    ctx.fillRect(x + 10, y + 14, 8, 20);   // mejilla izq
    if (pct < 0.2) {
      ctx.fillRect(x + 15, y + 8, 5, 30);  // herida más extensa
      ctx.fillRect(x + 30, y + 10, 4, 12);
    }
  }

  // ── Etiqueta BOOM debajo ──────────────────────────────────────────────────
  ctx.fillStyle  = '#555';
  ctx.font       = 'bold 10px Courier New';
  ctx.textAlign  = 'center';
  ctx.fillText('BOOM', x + W / 2, y + H + 14);
}

// ─── Hit Flash ───────────────────────────────────────────────────────────────
function _drawHitFlash(ctx) {
  if (hitFlashTimer <= 0) return;
  const alpha = Math.min(0.45, hitFlashTimer / 300 * 0.45);
  ctx.fillStyle = `rgba(200,0,0,${alpha.toFixed(3)})`;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

  // Mover ojos al recibir daño
  _faceEyeOffset = Math.random() > 0.5 ? 1 : -1;
  _faceEyeTimer  = 600;
}

// Actualizar timer de ojos (llamado desde combatUpdate en combat.js)
function hudUpdate(dt) {
  if (_faceEyeTimer > 0) {
    _faceEyeTimer -= dt * 1000;
    if (_faceEyeTimer <= 0) _faceEyeOffset = 0;
  }
}



