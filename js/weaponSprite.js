// ─── Weapon Sprite ────────────────────────────────────────────────────────────
// Loads the pistol sprite sheet (3 frames in one image: idle | flash | recoil).
// Removes the gray background via pixel processing.
// Renders the correct frame centered at the bottom of the game view.

let _pistolBitmap = null;   // processed ImageBitmap for fast drawImage
let _pistolReady  = false;
let _pistolFrameW = 0;      // pixel width of one frame (naturalWidth / 3)
let _pistolH      = 0;      // pixel height of the sheet

(function () {
  const img = new Image();

  img.onload = function () {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    _pistolFrameW = w / 3;
    _pistolH      = h;

    // ── Remove gray background via pixel processing ─────────────────────────
    const oc   = new OffscreenCanvas(w, h);
    const octx = oc.getContext('2d');
    octx.drawImage(img, 0, 0);
    const imgData = octx.getImageData(0, 0, w, h);
    const d = imgData.data;

    // Remove white background — distance from white (255,255,255) in RGB space.
    // Same approach as cacoSprites.js.
    for (let i = 0; i < d.length; i += 4) {
      const dr = 255 - d[i];
      const dg = 255 - d[i + 1];
      const db = 255 - d[i + 2];
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);

      if (dist < 30) {
        d[i + 3] = 0;                               // fully transparent
      } else if (dist < 70) {
        d[i + 3] = ((dist - 30) / 40 * 255) | 0;   // soft anti-aliased edge
      }
      // else: keep pixel
    }

    octx.putImageData(imgData, 0, 0);

    // Convert to ImageBitmap for hardware-accelerated drawImage
    createImageBitmap(oc).then(bm => {
      _pistolBitmap = bm;
      _pistolReady  = true;
    });
  };

  img.onerror = function () {
    _pistolReady = true; // mark ready even on error so we don't hang
  };

  img.src = 'sprites/weapons/pistol/pistol rott.png';
})();

// ─── Weapon render ────────────────────────────────────────────────────────────

/**
 * Draw the weapon sprite at the bottom-center of the game view.
 * Called from hudRender() BEFORE the HUD bar so the bar overlaps the grip.
 */
function weaponRender(ctx) {
  if (!_pistolReady || !_pistolBitmap) return;

  // Frame 0 = idle, 1 = muzzle flash, 2 = recoil
  const frame = muzzleTimer > 0 ? 1 : recoilTimer > 0 ? 2 : 0;

  // Display size: scale height to 45% of the game view area
  const VIEW_H = SCREEN_H - HUD_H;
  const dispH  = Math.round(VIEW_H * 0.52);
  const dispW  = Math.round(dispH * (_pistolFrameW / _pistolH));

  const destX = ((SCREEN_W - dispW) / 2) | 0;
  const destY = HUD_Y - dispH;           // bottom flush with HUD top edge

  const srcX = frame * _pistolFrameW;

  ctx.drawImage(
    _pistolBitmap,
    srcX, 0, _pistolFrameW, _pistolH,   // source: one frame slice
    destX, destY, dispW, dispH           // destination
  );
}
