// ─── Sprite Renderer ──────────────────────────────────────────────────────────
// Renders Cacodemon enemies using the pre-loaded PNG sprites (cacoSprites.js).
// Renders plasma ball projectiles as billboarded glowing spheres.
// Writes everything into the shared screenPixels buffer, then does ONE putImageData.

/**
 * Draw all enemies and projectiles, then flush the full scene to canvas.
 * Must be called AFTER raycasterRender (depthBuffer + screenPixels must be ready).
 */
function spritesRender(ctx) {
  const { posX, posY, dirX, dirY, planeX, planeY } = player;
  const invDet = 1.0 / (planeX * dirY - dirX * planeY);

  // ── Sort enemies farthest-first (painter's algorithm) ────────────────────
  const transforms = enemies.map((e, idx) => {
    const sx = e.x + 0.5 - posX;
    const sy = e.y + 0.5 - posY;
    const tY = invDet * (-planeY * sx + planeX * sy);
    return { idx, tY };
  });
  transforms.sort((a, b) => b.tY - a.tY);

  // ── Draw each Cacodemon ───────────────────────────────────────────────────
  for (const { idx } of transforms) {
    _renderCaco(enemies[idx], posX, posY, dirX, dirY, planeX, planeY, invDet);
  }

  // ── Draw plasma projectiles ───────────────────────────────────────────────
  _renderProjectiles(posX, posY, dirX, dirY, planeX, planeY, invDet);

  // ── Single putImageData flush for the whole scene ─────────────────────────
  ctx.putImageData(screenImageData, 0, 0);
}

// ─── Cacodemon billboard renderer ─────────────────────────────────────────────
function _renderCaco(e, posX, posY, dirX, dirY, planeX, planeY, invDet) {
  const sx = e.x + 0.5 - posX;
  const sy = e.y + 0.5 - posY;
  const tX = invDet * (dirY  * sx - dirX  * sy);
  const tY = invDet * (-planeY * sx + planeX * sy);

  if (tY <= 0.1) return;

  // Get texture early so we can use its native aspect ratio for sprite width
  const tex = CACO_SPRITES_READY ? CACO_SPRITES[getCacoSpriteIndex(e)] : null;
  const aspect = tex ? (tex.width / tex.height) : 1.0;

  const VIEW_H  = SCREEN_H - HUD_H; // usable area above HUD
  const screenX = ((SCREEN_W / 2) * (1 + tX / tY)) | 0;
  const spriteH = (VIEW_H / tY) | 0;
  const spriteW = (spriteH * aspect) | 0;

  const drawStartY = Math.max(0, (VIEW_H - spriteH) >> 1);
  const drawEndY   = Math.min(VIEW_H - 1, (VIEW_H + spriteH) >> 1);
  const drawStartX = Math.max(0, screenX - (spriteW >> 1));
  const drawEndX   = Math.min(SCREEN_W - 1, screenX + (spriteW >> 1));

  if (drawStartX >= drawEndX || drawStartY >= drawEndY) return;

  const isDead = e.state === ENEMY_STATE.DEAD;
  const deathT = isDead ? Math.min(1, e.deathFrame / ENEMY_DEATH_FRAMES) : 0;
  const dShade = Math.max(0.3, 1.0 - tY * 0.04);
  const height = drawEndY - drawStartY;

  // (tex already obtained above for aspect ratio)

  for (let stripe = drawStartX; stripe <= drawEndX; stripe++) {
    if (depthBuffer[stripe] < tY) continue;

    const u = (stripe - (screenX - spriteW * 0.5)) / spriteW; // 0→1

    for (let py = 0; py < height; py++) {
      const v = py / height; // 0→1

      let r, g, b, a;

      if (tex) {
        const texX = Math.min(tex.width  - 1, Math.max(0, (u * tex.width)  | 0));
        const texY = Math.min(tex.height - 1, Math.max(0, (v * tex.height) | 0));
        const ti   = (texY * tex.width + texX) * 4;
        r = tex.pixels[ti];
        g = tex.pixels[ti + 1];
        b = tex.pixels[ti + 2];
        a = tex.pixels[ti + 3];
      } else {
        // Fallback while sprites are loading
        r = 180; g = 0; b = 0; a = 200;
      }

      if (a < 15) continue;

      // Death: desaturate and fade
      if (isDead) {
        const grey = (r + g + b) / 3;
        r = (r + (grey - r) * deathT) | 0;
        g = (g + (grey - g) * deathT) | 0;
        b = (b + (grey - b) * deathT) | 0;
        a = ((1 - deathT) * a) | 0;
        if (a <= 0) continue;
      }

      const pi = ((drawStartY + py) * SCREEN_W + stripe) * 4;
      screenPixels[pi]     = (r * dShade) | 0;
      screenPixels[pi + 1] = (g * dShade) | 0;
      screenPixels[pi + 2] = (b * dShade) | 0;
      screenPixels[pi + 3] = a;
    }
  }
}

// ─── Plasma ball projectile renderer ─────────────────────────────────────────
function _renderProjectiles(posX, posY, dirX, dirY, planeX, planeY, invDet) {
  const viewH = SCREEN_H - HUD_H; // usable game view height
  const centerY = (viewH / 2) | 0; // eye level

  for (const p of projectiles) {
    const sx = p.x - posX;
    const sy = p.y - posY;
    const tX = invDet * (dirY  * sx - dirX  * sy);
    const tY = invDet * (-planeY * sx + planeX * sy);

    if (tY <= 0.1) continue;

    const screenX = ((SCREEN_W / 2) * (1 + tX / tY)) | 0;
    const size    = Math.max(5, ((SCREEN_H - HUD_H) / tY * PROJECTILE_RADIUS) | 0);
    const pulse   = 0.75 + 0.25 * Math.sin(p.age * 0.018);

    const x0 = Math.max(0, screenX - size);
    const x1 = Math.min(SCREEN_W - 1, screenX + size);
    const y0 = Math.max(0, centerY - size);
    const y1 = Math.min(viewH - 1, centerY + size);

    if (x0 >= x1 || y0 >= y1) continue;

    for (let px = x0; px <= x1; px++) {
      if (depthBuffer[px] < tY) continue;

      const du = (px - screenX) / size;

      for (let py = y0; py <= y1; py++) {
        const dv   = (py - centerY) / size;
        const dist = Math.sqrt(du * du + dv * dv);
        if (dist > 1.0) continue;

        const t = (1.0 - dist) * pulse;
        // Blue-red plasma glow (additive blending for light-like effect)
        const pr = (160 * t * t) | 0;
        const pg = (20  * t)     | 0;
        const pb = (255 * t)     | 0;
        const pa = (200 * t)     | 0;
        if (pa < 10) continue;

        const pi = (py * SCREEN_W + px) * 4;
        screenPixels[pi]     = Math.min(255, screenPixels[pi]     + pr);
        screenPixels[pi + 1] = Math.min(255, screenPixels[pi + 1] + pg);
        screenPixels[pi + 2] = Math.min(255, screenPixels[pi + 2] + pb);
        screenPixels[pi + 3] = Math.min(255, screenPixels[pi + 3] + pa);
      }
    }
  }
}


