/* ============================================================
   Frame layer: dial bezel + the two crescent halves (rounded
   panels with a concave bite that hugs the dial). Redrawn only
   on resize / palette change.
   ============================================================ */
(function () {
  'use strict';
  var cv, ctx;
  function rr(c, x, y, w, h, r) {
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  /* drawn off-screen and shown as an image (see NC.stillLayer); the on-screen canvas is only a fallback */
  var buf = null, layer = null, asImage = true;
  function draw() {
    if (!asImage) { drawTo(cv, NC.fitCanvas(cv)); return; }
    var f = NC.screenPx();
    buf = buf || document.createElement('canvas');
    if (buf.width !== f.w || buf.height !== f.h) { buf.width = f.w; buf.height = f.h; }
    var realCv = cv; drawTo(buf, f); cv = realCv;
    layer = layer || NC.stillLayer(document.getElementById('frameStill'), 'image/png');
    if (!layer.show(buf)) { asImage = false; cv.style.display = ''; draw(); }
  }
  function drawTo(target, f) {
    var tctx = target.getContext('2d'), keep = ctx; ctx = tctx;
    try { paint(f); } finally { ctx = keep; }
  }
  function paint(f) {
    var s = f.dpr, g = NC.geo, C = NC.col, k = NC.glowK();
    var c = ctx; c.setTransform(s, 0, 0, s, 0, 0); c.clearRect(0, 0, g.W, g.H);
    var cx = g.cx, cy = g.cy, rad = g.H * 0.05, leather = NC.tex.is('leather'), wall = NC.wall && NC.wall.active(), dual = !!NC.S.colors.dual;
    var sideCol = function (i) { return dual && i === 0 ? C.a : C.p; };

    /* --- halves: rounded panels; the dial bite and the two button notches are erased out of them --- */
    var cuts = [[cx, cy, g.Rb]], gB = g.H * 0.012;
    function notch(d) {   // slot under the dial for the Apps/Settings cradle
      var x0 = g.bW + gB - d, x1 = g.bW + g.bFl + gB - d, y1 = g.H + 2;
      c.beginPath(); c.moveTo(cx - x0, cy); c.lineTo(cx - x1, y1); c.lineTo(cx + x1, y1); c.lineTo(cx + x0, cy); c.closePath();
    }
    function topSlot(d) {   // room for the strip above the dial
      if (!NC.topStripOn) return false;
      var x0 = g.tsW + gB - d, x1 = g.tsW + g.bFl + gB - d;
      c.beginPath(); c.moveTo(cx - x0, cy); c.lineTo(cx - x1, -4); c.lineTo(cx + x1, -4); c.lineTo(cx + x0, cy); c.closePath(); return true;
    }
    function erase(shrink) {
      c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
      cuts.forEach(function (k) { c.beginPath(); c.arc(k[0], k[1], k[2] - shrink, 0, Math.PI * 2); c.fill(); });
      notch(shrink); c.fill();
      if (topSlot(shrink)) c.fill();
      c.restore();
    }
    [g.L, g.R].forEach(function (P, i) {
      var gr = c.createLinearGradient(P.x, P.y, P.x, P.y + P.h);
      var al = wall ? 0.22 : 0.72, al2 = wall ? 0.42 : 0.86;
      gr.addColorStop(0, NC.rgba(sideCol(i), wall ? 0.16 : 0.10)); gr.addColorStop(0.35, NC.rgba(C.bg, al)); gr.addColorStop(1, NC.rgba(C.bg, al2));
      c.beginPath(); rr(c, P.x, P.y, P.w, P.h, rad);
      if (leather) {
        c.fillStyle = NC.tex.pattern(c, NC.tex.leather('#353331')); c.fill();
        var shade = c.createLinearGradient(0, P.y, 0, P.y + P.h);
        shade.addColorStop(0, 'rgba(255,255,255,.06)'); shade.addColorStop(0.5, 'rgba(0,0,0,.15)'); shade.addColorStop(1, 'rgba(0,0,0,.45)');
        c.fillStyle = shade; c.fill();
        // saddle stitching just inside the edge
        c.save(); c.beginPath(); rr(c, P.x + 7, P.y + 7, P.w - 14, P.h - 14, Math.max(2, rad - 6));
        c.setLineDash([5, 4]); c.lineWidth = 1.4; c.strokeStyle = 'rgba(0,0,0,.65)'; c.stroke();
        c.translate(0.6, 0.8); c.strokeStyle = NC.rgba(C.p, 0.55); c.lineWidth = 1; c.stroke(); c.restore();
        c.beginPath(); rr(c, P.x, P.y, P.w, P.h, rad);
      } else { c.fillStyle = gr; c.fill(); }
      var sh = c.createLinearGradient(i ? P.x + P.w : P.x, 0, i ? P.x + P.w - P.w * 0.5 : P.x + P.w * 0.5, 0);
      sh.addColorStop(0, NC.rgba(sideCol(i), 0.08)); sh.addColorStop(1, NC.rgba(sideCol(i), 0));
      c.fillStyle = sh; c.fill();
      c.lineWidth = 1; c.strokeStyle = NC.rgba(sideCol(i), 0.28); c.stroke();
      var te = c.createLinearGradient(P.x, 0, P.x + P.w, 0);
      te.addColorStop(0, NC.rgba(sideCol(i), 0)); te.addColorStop(i ? 0.35 : 0.65, NC.rgba(sideCol(i), 0.85 * k)); te.addColorStop(1, NC.rgba(sideCol(i), 0));
      c.beginPath(); c.moveTo(P.x + rad, P.y + 0.5); c.lineTo(P.x + P.w - rad, P.y + 0.5); c.strokeStyle = te; c.lineWidth = 1.5; c.stroke();
    });
    erase(0);

    /* --- neon edges along the bite and the notches (only where they meet a half) --- */
    [g.L, g.R].forEach(function (P, i) {
      c.save();
      c.beginPath(); rr(c, P.x, P.y, P.w, P.h, rad); c.clip();
      var col = sideCol(i);
      var edges = leather ? [[7, 'rgba(0,0,0,.75)'], [3, '#8E8B88'], [1.2, '#D9D6D2']]
        : [[10, NC.rgba(col, 0.08 * k)], [5, NC.rgba(col, 0.18 * k)], [1.6, NC.rgba(col, 0.95)]];
      edges.forEach(function (L) {
        c.strokeStyle = L[1]; c.lineWidth = L[0];
        cuts.forEach(function (q) { c.beginPath(); c.arc(q[0], q[1], q[2], 0, Math.PI * 2); c.stroke(); });
        notch(0); c.stroke();
        if (topSlot(0)) c.stroke();
      });
      c.restore();
    });
    erase(0.5);   // keep the glow outside the cut-outs only

    /* --- ring band all round the dial (the Apps/Settings arcs sit outside it, drawn as SVG) --- */
    var bandFill = leather ? 'rgba(20,19,18,.85)' : NC.rgba(C.bg, wall ? 0.55 : 0.6);
    c.beginPath(); c.arc(cx, cy, g.ringOut, 0, Math.PI * 2); c.arc(cx, cy, g.ringIn, 0, Math.PI * 2, true); c.fillStyle = bandFill; c.fill();
    var bandCol = function (a) { return dual && Math.cos(a) < 0 ? C.a : C.p; };
    for (var bi = 0; bi < 72; bi++) {   // fine ticks all round the band
      var ba = bi / 72 * Math.PI * 2, deg = (ba * 180 / Math.PI + 360) % 360;
      var r1 = g.ringIn + (g.ringOut - g.ringIn) * 0.35, r2 = g.ringIn + (g.ringOut - g.ringIn) * (bi % 6 === 0 ? 0.8 : 0.6);
      c.strokeStyle = NC.rgba(bandCol(ba), bi % 6 === 0 ? 0.55 : 0.22); c.lineWidth = bi % 6 === 0 ? 2 : 1;
      c.beginPath(); c.moveTo(cx + Math.cos(ba) * r1, cy + Math.sin(ba) * r1); c.lineTo(cx + Math.cos(ba) * r2, cy + Math.sin(ba) * r2); c.stroke();
    }
    [g.ringIn, g.ringOut].forEach(function (rr0) {
      if (dual) { var lg = c.createLinearGradient(cx - rr0, 0, cx + rr0, 0); lg.addColorStop(0, NC.rgba(C.a, 0.6)); lg.addColorStop(1, NC.rgba(C.p, 0.6)); c.strokeStyle = lg; }
      else c.strokeStyle = leather ? '#6E6B68' : NC.rgba(C.p, 0.35);
      c.lineWidth = 1.2; c.beginPath(); c.arc(cx, cy, rr0, 0, Math.PI * 2); c.stroke();
    });

    /* --- big ring segments top & bottom (complete the circle between halves) --- */
    c.setLineDash([2, 7]); c.strokeStyle = NC.rgba(C.p, 0.35); c.lineWidth = 1.5;
    c.beginPath(); c.arc(cx, cy, g.Rb, Math.PI * 1.25, Math.PI * 1.75); c.stroke();
    c.setLineDash([]);

    /* --- dial disc + bezel --- */
    var dg = c.createRadialGradient(cx, cy - g.Rd * 0.3, g.Rd * 0.1, cx, cy, g.Rd);
    dg.addColorStop(0, NC.rgba(C.p, 0.09)); dg.addColorStop(0.7, NC.rgba(C.bg, wall ? 0.8 : 0.88)); dg.addColorStop(1, NC.rgba(C.bg, wall ? 0.9 : 0.96));
    c.fillStyle = dg; c.beginPath(); c.arc(cx, cy, g.Rd, 0, Math.PI * 2); c.fill();
    if (leather) {
      // black honeycomb face + brushed metal rim, like a premium gauge cluster
      c.save(); c.beginPath(); c.arc(cx, cy, g.Rd, 0, Math.PI * 2); c.clip();
      c.globalAlpha = 0.9; c.fillStyle = NC.tex.pattern(c, NC.tex.hex('#2A2A2A', '#0B0B0B')); c.fillRect(cx - g.Rd, cy - g.Rd, g.Rd * 2, g.Rd * 2);
      c.globalAlpha = 1; var vg = c.createRadialGradient(cx, cy - g.Rd * 0.25, g.Rd * 0.2, cx, cy, g.Rd);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.75)'); c.fillStyle = vg; c.fillRect(cx - g.Rd, cy - g.Rd, g.Rd * 2, g.Rd * 2);
      c.restore();
      var rim = c.createLinearGradient(cx - g.Rd, cy - g.Rd, cx + g.Rd, cy + g.Rd);
      rim.addColorStop(0, '#E9E6E2'); rim.addColorStop(0.35, '#6E6B68'); rim.addColorStop(0.6, '#C9C5C0'); rim.addColorStop(1, '#4A4846');
      c.strokeStyle = 'rgba(0,0,0,.8)'; c.lineWidth = 8; c.beginPath(); c.arc(cx, cy, g.Rd + 2, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = rim; c.lineWidth = 4; c.beginPath(); c.arc(cx, cy, g.Rd + 1, 0, Math.PI * 2); c.stroke();
    }
    if (dual) {   // rim glows fire on the left, frost on the right
      var rg = c.createLinearGradient(cx - g.Rd, 0, cx + g.Rd, 0);
      rg.addColorStop(0, C.a); rg.addColorStop(0.42, NC.rgba(C.a, 0.5)); rg.addColorStop(0.58, NC.rgba(C.p, 0.5)); rg.addColorStop(1, C.p);
      [[9, 0.12], [4, 0.3], [1.6, 1]].forEach(function (L) { c.globalAlpha = L[1] * (L[0] > 2 ? k : 1); c.strokeStyle = rg; c.lineWidth = L[0]; c.beginPath(); c.arc(cx, cy, g.Rd + 1, 0, Math.PI * 2); c.stroke(); });
      c.globalAlpha = 1;
    }
    c.strokeStyle = NC.rgba(C.p, leather ? 0.15 : 0.3); c.lineWidth = 1.2; c.beginPath(); c.arc(cx, cy, g.Rd, 0, Math.PI * 2); c.stroke();
    // minute ticks on the bezel
    for (var i = 0; i < 120; i++) {
      var a = i / 120 * Math.PI * 2, maj = i % 10 === 0, r1 = g.Rd + 3, r2 = g.Rd + (maj ? 9 : 5);
      c.strokeStyle = NC.rgba(dual && Math.cos(a) < 0 ? C.a : C.p, maj ? 0.6 : 0.2); c.lineWidth = maj ? 1.6 : 1;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); c.stroke();
    }
    // top glint
    var gl = c.createLinearGradient(cx - g.Rd, 0, cx + g.Rd, 0);
    gl.addColorStop(0, NC.rgba(C.p, 0)); gl.addColorStop(0.5, NC.rgba(C.p, 0.9 * k)); gl.addColorStop(1, NC.rgba(C.p, 0));
    c.strokeStyle = gl; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, g.Rd, Math.PI * 1.32, Math.PI * 1.68); c.stroke();
  }
  NC.frameLayer = {
    init: function (c) { cv = c; ctx = cv.getContext('2d'); cv.width = cv.height = 1; cv.style.display = 'none'; draw(); NC.on('resize', draw); NC.on('look', draw); NC.on('frame', draw); },
    redraw: function () { if (cv) draw(); }
  };
})();
