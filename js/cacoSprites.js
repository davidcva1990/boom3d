// ─── Cacodemon Sprite Loader ──────────────────────────────────────────────────
// Loads the 3 PNG sprites and removes the white background via pixel processing.
// All sprites are pre-extracted into Uint8ClampedArray for fast sampling.

const CACO_SPRITES = [null, null, null]; // [normal, attack, pain/dead]
let CACO_SPRITES_READY = false;

(function () {
  let loaded = 0;
  const paths = [
    'sprites/caco/Caco1.png',  // 0 — normal / patrol / chase
    'sprites/caco/caco2.png',  // 1 — attacking (mouth open, shooting)
    'sprites/caco/caco3.png',  // 2 — pain / dead
  ];

  paths.forEach((src, idx) => {
    const img = new Image();

    img.onload = function () {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const oc   = new OffscreenCanvas(w, h);
      const octx = oc.getContext('2d');
      octx.drawImage(img, 0, 0);
      const imgData = octx.getImageData(0, 0, w, h);
      const d = imgData.data;

      // ── Remove white background with soft edge ──────────────────────────
      // Pixels close to white (255,255,255) are made transparent.
      // Distance in RGB color space from white determines opacity.
      for (let i = 0; i < d.length; i += 4) {
        const dr = 255 - d[i];
        const dg = 255 - d[i + 1];
        const db = 255 - d[i + 2];
        const dist = Math.sqrt(dr * dr + dg * dg + db * db);

        if (dist < 30) {
          d[i + 3] = 0; // fully transparent
        } else if (dist < 65) {
          d[i + 3] = ((dist - 30) / 35 * 255) | 0; // soft edge
        }
        // else: keep original alpha (255)
      }

      CACO_SPRITES[idx] = {
        pixels: new Uint8ClampedArray(d),
        width:  w,
        height: h,
      };

      loaded++;
      if (loaded === 3) CACO_SPRITES_READY = true;
    };

    img.onerror = function () {
      // Mark slot as failed so renderer uses fallback color
      loaded++;
      if (loaded === 3) CACO_SPRITES_READY = true;
    };

    img.src = src;
  });
})();

/**
 * Returns the sprite index (0=normal, 1=attack, 2=pain/dead) for a given enemy.
 */
function getCacoSpriteIndex(e) {
  if (e.state === ENEMY_STATE.DEAD) return 2;  // pain/dead
  if (e.hitTimer > 0)               return 2;  // pain flash on hit
  if (e.fireAnimTimer > 0)          return 1;  // attack sprite while firing anim plays
  return 0;                                    // normal / patrol / chase / wander
}
