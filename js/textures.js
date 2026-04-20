// ─── Procedural Textures ──────────────────────────────────────────────────────
// Generates TEX_SIZE×TEX_SIZE OffscreenCanvas textures at startup.
// No external image files required.

// Mulberry32 PRNG — deterministic, seedable
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = t + Math.imul(t ^ (t >>> 7), 61 | t) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createImageData(width, height) {
  const canvas = new OffscreenCanvas(width, height);
  const ctx    = canvas.getContext('2d');
  return { canvas, ctx, data: ctx.createImageData(width, height) };
}

function setPixel(data, x, y, r, g, b, width) {
  const i = (y * width + x) * 4;
  data[i]     = r;
  data[i + 1] = g;
  data[i + 2] = b;
  data[i + 3] = 255;
}

// ─── Texture 1: Brick ─────────────────────────────────────────────────────────
function makeBrickTexture() {
  const S   = TEX_SIZE;
  const buf = new Uint8ClampedArray(S * S * 4);
  const rng = mulberry32(0xdeadbeef);

  const BRICK_H    = 8;
  const BRICK_W    = 16;
  const MORTAR     = 1;
  const BASE_R = 160, BASE_G = 60, BASE_B = 40;

  for (let y = 0; y < S; y++) {
    const row      = Math.floor(y / BRICK_H);
    const localY   = y % BRICK_H;
    const isMortarY = localY < MORTAR;
    const offset   = (row % 2) * (BRICK_W / 2);

    for (let x = 0; x < S; x++) {
      const col    = Math.floor((x + offset) / BRICK_W);
      const localX = (x + offset) % BRICK_W;
      const isMortarX = localX < MORTAR;

      if (isMortarY || isMortarX) {
        setPixel(buf, x, y, 90, 80, 75, S);
      } else {
        const n = rng() * 30 - 15;
        setPixel(buf, x, y,
          Math.min(255, Math.max(0, BASE_R + n | 0)),
          Math.min(255, Math.max(0, BASE_G + n * 0.4 | 0)),
          Math.min(255, Math.max(0, BASE_B + n * 0.3 | 0)),
          S);
      }
    }
  }

  const { canvas, ctx, data } = createImageData(S, S);
  data.data.set(buf);
  ctx.putImageData(data, 0, 0);
  return canvas;
}

// ─── Texture 2: Stone ─────────────────────────────────────────────────────────
function makeStoneTexture() {
  const S   = TEX_SIZE;
  const buf = new Uint8ClampedArray(S * S * 4);
  const rng = mulberry32(0xcafebabe);

  // Simple value noise helper
  function hash(n) {
    n = (n ^ 61) ^ (n >>> 16);
    n = n + (n << 3) | 0;
    n = n ^ (n >>> 4);
    n = Math.imul(n, 0x27d4eb2d);
    n = n ^ (n >>> 15);
    return (n >>> 0) / 4294967296;
  }

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const h1 = hash(x * 13 + y * 7 + 1);
      const h2 = hash(x * 5  + y * 17 + 2);
      const h3 = hash(x * 3  + y * 23 + 3);
      const v  = (h1 * 0.5 + h2 * 0.3 + h3 * 0.2);
      const c  = 80 + (v * 80) | 0;
      setPixel(buf, x, y, c, c - 5, c - 10, S);
    }
  }

  const { canvas, ctx, data } = createImageData(S, S);
  data.data.set(buf);
  ctx.putImageData(data, 0, 0);
  return canvas;
}

// ─── Texture 3: Metal Panel ───────────────────────────────────────────────────
function makeMetalTexture() {
  const S   = TEX_SIZE;
  const buf = new Uint8ClampedArray(S * S * 4);
  const rng = mulberry32(0x1337c0de);

  const PANEL_W = 16;
  const PANEL_H = 16;
  const BORDER  = 2;

  for (let y = 0; y < S; y++) {
    const py   = y % PANEL_H;
    for (let x = 0; x < S; x++) {
      const px = x % PANEL_W;
      const isBorderX = px < BORDER || px >= PANEL_W - BORDER;
      const isBorderY = py < BORDER || py >= PANEL_H - BORDER;

      let r, g, b;
      if (isBorderX || isBorderY) {
        // Raised border highlight / shadow
        const isHigh = px < BORDER || py < BORDER;
        const v = isHigh ? 160 : 60;
        r = v; g = v; b = v + 10;
      } else {
        const n = rng() * 20 | 0;
        r = 80 + n; g = 85 + n; b = 100 + n;
      }
      setPixel(buf, x, y, r, g, b, S);
    }
  }

  const { canvas, ctx, data } = createImageData(S, S);
  data.data.set(buf);
  ctx.putImageData(data, 0, 0);
  return canvas;
}

// ─── Atlas ────────────────────────────────────────────────────────────────────
const TEXTURES = new Map([
  [1, makeBrickTexture()],
  [2, makeStoneTexture()],
  [3, makeMetalTexture()],
]);

/**
 * Returns the OffscreenCanvas for the given wall type.
 * Falls back to brick (1) for unknown types.
 */
function getTexture(wallType) {
  return TEXTURES.get(wallType) || TEXTURES.get(1);
}

// ─── Pre-extracted pixel data (cached once, reused every frame) ───────────────
// This avoids calling getImageData() 800 times per frame inside the DDA loop.
const TEXTURE_PIXELS = (function () {
  const map = new Map();
  for (const [type, canvas] of TEXTURES) {
    const tCtx = canvas.getContext('2d');
    map.set(type, new Uint8ClampedArray(tCtx.getImageData(0, 0, TEX_SIZE, TEX_SIZE).data));
  }
  return map;
})();

/**
 * Returns the raw Uint8ClampedArray pixel data for the given wall type.
 * Falls back to brick (1) for unknown types.
 */
function getTexturePixels(wallType) {
  return TEXTURE_PIXELS.get(wallType) || TEXTURE_PIXELS.get(1);
}
