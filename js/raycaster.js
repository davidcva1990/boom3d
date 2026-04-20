// ─── Raycaster (DDA) ──────────────────────────────────────────────────────────
// Uses a single shared ImageData buffer written once per frame.
// sprites.js reads screenPixels and calls ctx.putImageData at the very end.

// depthBuffer[x] = perpendicular wall distance for screen column x
const depthBuffer = new Float32Array(SCREEN_W);

// Shared full-screen pixel buffer — allocated lazily on first render call
let screenImageData = null;
let screenPixels    = null;  // Uint8ClampedArray view into screenImageData

// Pre-built row templates for ceiling and floor (filled once)
let _ceilRow  = null;
let _floorRow = null;

function _initScreenBuffer(ctx) {
  screenImageData = ctx.createImageData(SCREEN_W, SCREEN_H);
  screenPixels    = screenImageData.data;

  _ceilRow  = new Uint8ClampedArray(SCREEN_W * 4);
  _floorRow = new Uint8ClampedArray(SCREEN_W * 4);
  for (let x = 0; x < SCREEN_W; x++) {
    const i = x * 4;
    // Ceiling: #1a1a2e
    _ceilRow[i]=26;  _ceilRow[i+1]=26;  _ceilRow[i+2]=46;  _ceilRow[i+3]=255;
    // Floor:   #0d0d0d
    _floorRow[i]=13; _floorRow[i+1]=13; _floorRow[i+2]=13; _floorRow[i+3]=255;
  }
}

/**
 * Render the 3D view into the shared screenPixels buffer.
 * Does NOT call ctx.putImageData — that is done in spritesRender after sprites.
 */
function raycasterRender(ctx) {
  if (!screenImageData) _initScreenBuffer(ctx);

  // ── Ceiling & Floor — fast typed-array copy (one set() per row) ───────────
  // VIEW_H is the usable area above the HUD; horizon sits at its midpoint.
  const VIEW_H   = SCREEN_H - HUD_H;
  const halfH    = VIEW_H >> 1;
  const rowBytes = SCREEN_W * 4;
  for (let y = 0;         y < halfH;    y++) screenPixels.set(_ceilRow,  y * rowBytes);
  for (let y = halfH; y < SCREEN_H; y++) screenPixels.set(_floorRow, y * rowBytes);

  // ── Wall Rendering (column by column) ─────────────────────────────────────
  const { posX, posY, dirX, dirY, planeX, planeY } = player;

  for (let x = 0; x < SCREEN_W; x++) {
    const cameraX = 2 * x / SCREEN_W - 1; // -1 (left) to +1 (right)
    const rayDirX = dirX + planeX * cameraX;
    const rayDirY = dirY + planeY * cameraX;

    let mapX = posX | 0;
    let mapY = posY | 0;

    const deltaDistX = rayDirX === 0 ? 1e30 : Math.abs(1 / rayDirX);
    const deltaDistY = rayDirY === 0 ? 1e30 : Math.abs(1 / rayDirY);

    let stepX, stepY, sideDistX, sideDistY;
    if (rayDirX < 0) { stepX = -1; sideDistX = (posX - mapX) * deltaDistX; }
    else             { stepX =  1; sideDistX = (mapX + 1.0 - posX) * deltaDistX; }
    if (rayDirY < 0) { stepY = -1; sideDistY = (posY - mapY) * deltaDistY; }
    else             { stepY =  1; sideDistY = (mapY + 1.0 - posY) * deltaDistY; }

    // ── DDA Loop ──────────────────────────────────────────────────────────
    let side = 0, cellType = 0;
    while (true) {
      if (sideDistX < sideDistY) { sideDistX += deltaDistX; mapX += stepX; side = 0; }
      else                        { sideDistY += deltaDistY; mapY += stepY; side = 1; }
      cellType = getCell(mapX, mapY);
      if (cellType > 0) break;
    }

    // ── Perpendicular distance (no fisheye) ────────────────────────────────
    let perpWallDist = side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY;
    if (perpWallDist < 0.001) perpWallDist = 0.001;
    depthBuffer[x] = perpWallDist;

    // ── Wall strip bounds ──────────────────────────────────────────────────
    const lineHeight = (VIEW_H / perpWallDist) | 0;
    const drawStart  = Math.max(0, (VIEW_H - lineHeight) >> 1);
    const drawEnd    = Math.min(VIEW_H - 1, (VIEW_H + lineHeight) >> 1);

    // ── Texture sampling (uses cached pixel array — no getImageData) ───────
    const texPixels = getTexturePixels(cellType);

    let wallX = side === 0
      ? posY + perpWallDist * rayDirY
      : posX + perpWallDist * rayDirX;
    wallX -= Math.floor(wallX);

    let texX = (wallX * TEX_SIZE) | 0;
    if (side === 0 && rayDirX > 0) texX = TEX_SIZE - texX - 1;
    if (side === 1 && rayDirY < 0) texX = TEX_SIZE - texX - 1;

    const shade  = side === 1 ? 0.6 : 1.0;
    const step   = TEX_SIZE / lineHeight;
    let   texPos = (drawStart - VIEW_H / 2 + lineHeight / 2) * step;

    // ── Write wall strip directly into shared pixel buffer ─────────────────
    for (let y = drawStart; y < drawEnd; y++) {
      const texY = (texPos | 0) & (TEX_SIZE - 1);
      texPos += step;

      const ti = (texY * TEX_SIZE + texX) * 4;
      const pi = (y * SCREEN_W + x) * 4;

      screenPixels[pi]     = (texPixels[ti]     * shade) | 0;
      screenPixels[pi + 1] = (texPixels[ti + 1] * shade) | 0;
      screenPixels[pi + 2] = (texPixels[ti + 2] * shade) | 0;
      screenPixels[pi + 3] = 255;
    }
  }
  // NOTE: ctx.putImageData is NOT called here.
  // sprites.js writes sprites into screenPixels and then flushes once.
}
