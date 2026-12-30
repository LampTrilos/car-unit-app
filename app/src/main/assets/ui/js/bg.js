/* ============================================================
   Ambient background: deep gradient, faint stars and a
   perspective grid floor that scrolls with your real speed.
   ============================================================ */
(function () {
  'use strict';
  var cv, ctx, W = 0, H = 0, dirty = true, z = 0, stars = [];
  for (var i = 0; i < 70; i++) stars.push([Math.random(), Math.random() * 0.55, Math.random() * 1.2 + 0.3, Math.random() * 6.28]);
  NC.bg = { speed: 0, init: function (c) { cv = c; ctx = cv.getContext('2d'); NC.frame(frame); NC.on('look', function () { dirty = true; }); NC.on('resize', function () { dirty = true; }); } };

  /* Anything that doesn't move is shown as a plain image under the canvas (#bgStill), never as canvas content:
     the PX5's GPU sometimes shows a canvas blank for a frame — the whole wallpaper flashed black. Now only the
     moving bits (embers, a scrolling grid) live on the canvas. */
  var stillKey = '', still = null, off = null, live = true;
  function setStill(key, canvas) {
    if (key === stillKey) return;
    stillKey = key;
    still = still || NC.stillLayer(document.getElementById('bgStill'), 'image/jpeg');
    still.show(canvas);
  }
  function clearStill() { if (stillKey) { stillKey = ''; if (still) still.clear(); } }
  /* the canvas only exists while something moves; otherwise it is shrunk to nothing so the GPU drops it */
  function canvasLive(on) {
    if (on === live) return;
    live = on;
    if (on) { cv.style.visibility = ''; } else { cv.width = cv.height = 1; cv.style.visibility = 'hidden'; }
  }

  var twT = 0;
  function frame(dt) {
    var f = NC.screenPx();
    if (f.w !== W || f.h !== H) { W = f.w; H = f.h; dirty = true; }
    var moving = (NC.S.motionGrid && NC.bg.speed > 1 && NC.S.perf !== 'lite') || (NC.wall && NC.wall.animated());
    if (moving) { canvasLive(true); NC.fitCanvas(cv); }
    twT += dt;
    if (!moving && !dirty) return;   // a still background is drawn once: repainting the full-screen canvas made old GPUs flicker
    if (moving) z = (z + dt * NC.bg.speed / 36) % 1;
    dirty = false;

    var wst = NC.wall && NC.wall.still(W, H);
    if (wst) {
      setStill('w|' + wst.key, wst.cv);
      if (!moving) { canvasLive(false); return; }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
      NC.wall.overlay(ctx, W, H, dt);
      return;
    }
    if (!moving) {   // still theme background: paint it once off-screen and show it as an image
      off = off || document.createElement('canvas'); off.width = W; off.height = H;
      var real = ctx; ctx = off.getContext('2d'); paint(); ctx = real;
      setStill('t|' + W + 'x' + H + '|' + (stillN++), off);
      canvasLive(false);
      return;
    }
    clearStill();
    paint();
  }
  var stillN = 0;

  function paint() {
    var C = NC.col, k = NC.glowK();
    if (NC.tex.is('leather')) {
      ctx.fillStyle = NC.tex.pattern(ctx, NC.tex.leather('#191817')); ctx.fillRect(0, 0, W, H);
      var lv = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, W * 0.7);
      lv.addColorStop(0, 'rgba(0,0,0,.1)'); lv.addColorStop(1, 'rgba(0,0,0,.6)'); ctx.fillStyle = lv; ctx.fillRect(0, 0, W, H);
      return;
    }
    // sky
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, C.bg); g.addColorStop(0.58, NC.rgba(C.p, 0.06)); g.addColorStop(0.64, NC.rgba(C.bg, 1)); g.addColorStop(1, C.bg);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // top glow
    var tg = ctx.createRadialGradient(W * 0.5, -H * 0.2, 0, W * 0.5, -H * 0.2, H * 0.9);
    tg.addColorStop(0, NC.rgba(C.p, 0.10 * k)); tg.addColorStop(1, NC.rgba(C.p, 0));
    ctx.fillStyle = tg; ctx.fillRect(0, 0, W, H);

    // stars
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i], a = 0.15 + 0.35 * (0.5 + 0.5 * Math.sin(s[3]));
      ctx.fillStyle = 'rgba(255,255,255,' + (a * 0.6) + ')'; ctx.fillRect(s[0] * W, s[1] * H, s[2], s[2]);
    }

    // horizon + grid floor
    var hy = H * 0.62, vx = W / 2;
    var hg = ctx.createLinearGradient(0, hy - H * 0.08, 0, hy + 2);
    hg.addColorStop(0, NC.rgba(C.a, 0)); hg.addColorStop(1, NC.rgba(C.a, 0.10 * k));
    ctx.fillStyle = hg; ctx.fillRect(0, hy - H * 0.08, W, H * 0.08);
    ctx.fillStyle = NC.rgba(C.p, 0.45 * k); ctx.fillRect(0, hy, W, Math.max(1, H * 0.002));

    ctx.lineWidth = Math.max(1, H * 0.0018);
    // vertical rays
    for (var x = -14; x <= 14; x++) {
      var bx = vx + x * W * 0.09;
      ctx.strokeStyle = NC.rgba(C.p, 0.09 * k);
      ctx.beginPath(); ctx.moveTo(vx + x * W * 0.004, hy); ctx.lineTo(bx + (bx - vx) * 1.6, H); ctx.stroke();
    }
    // horizontal lines with perspective, scrolling toward viewer
    for (var j = 0; j < 14; j++) {
      var d = (j + 1 - z) / 14, py = hy + (H - hy) * Math.pow(d, 2.2);
      ctx.strokeStyle = NC.rgba(C.p, (0.04 + 0.12 * d) * k);
      ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(W, py); ctx.stroke();
    }
    // vignette
    var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }
})();
