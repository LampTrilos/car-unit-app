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
  function draw() {
    var f = NC.fitCanvas(cv), s = f.dpr, g = NC.geo, C = NC.col, k = NC.glowK();
    var c = ctx; c.setTransform(s, 0, 0, s, 0, 0); c.clearRect(0, 0, g.W, g.H);
    var cx = g.cx, cy = g.cy, rad = g.H * 0.05;

    /* --- halves (outside the bite) --- */
    c.save();
    c.beginPath(); c.rect(0, 0, g.W, g.H); c.arc(cx, cy, g.Rb, 0, Math.PI * 2, true); c.clip();
    [g.L, g.R].forEach(function (P, i) {
      var gr = c.createLinearGradient(P.x, P.y, P.x, P.y + P.h);
      gr.addColorStop(0, NC.rgba(C.p, 0.10)); gr.addColorStop(0.35, NC.rgba(C.bg, 0.72)); gr.addColorStop(1, NC.rgba(C.bg, 0.86));
      c.beginPath(); rr(c, P.x, P.y, P.w, P.h, rad); c.fillStyle = gr; c.fill();
      // side sheen
      var sh = c.createLinearGradient(i ? P.x + P.w : P.x, 0, i ? P.x + P.w - P.w * 0.5 : P.x + P.w * 0.5, 0);
      sh.addColorStop(0, NC.rgba(C.p, 0.06)); sh.addColorStop(1, NC.rgba(C.p, 0));
      c.fillStyle = sh; c.fill();
      c.lineWidth = 1; c.strokeStyle = NC.rgba(C.p, 0.22); c.stroke();
      // bright top edge
      var te = c.createLinearGradient(P.x, 0, P.x + P.w, 0);
      te.addColorStop(0, NC.rgba(C.p, 0)); te.addColorStop(i ? 0.35 : 0.65, NC.rgba(C.p, 0.85 * k)); te.addColorStop(1, NC.rgba(C.p, 0));
      c.beginPath(); c.moveTo(P.x + rad, P.y + 0.5); c.lineTo(P.x + P.w - rad, P.y + 0.5); c.strokeStyle = te; c.lineWidth = 1.5; c.stroke();
      // HUD corner brackets on the outer side
      var bx = i ? P.x + P.w - 10 : P.x + 10, dir = i ? -1 : 1, L = g.H * 0.025;
      c.strokeStyle = NC.rgba(C.p, 0.7); c.lineWidth = 2;
      c.beginPath(); c.moveTo(bx + dir * L, P.y + 10); c.lineTo(bx, P.y + 10); c.lineTo(bx, P.y + 10 + L); c.stroke();
      c.beginPath(); c.moveTo(bx + dir * L, P.y + P.h - 10); c.lineTo(bx, P.y + P.h - 10); c.lineTo(bx, P.y + P.h - 10 - L); c.stroke();
    });
    c.restore();

    /* --- neon bite arcs (only where they meet a half) --- */
    c.save();
    c.beginPath(); rr(c, g.L.x, g.L.y, g.L.w, g.L.h, rad); rr(c, g.R.x, g.R.y, g.R.w, g.R.h, rad); c.clip();
    [[10, 0.08], [5, 0.18], [1.6, 0.95]].forEach(function (L) {
      c.strokeStyle = NC.rgba(C.p, L[1] * (L[0] > 2 ? k : 1)); c.lineWidth = L[0];
      c.beginPath(); c.arc(cx, cy, g.Rb, 0, Math.PI * 2); c.stroke();
    });
    c.restore();

    /* --- big ring segments top & bottom (complete the circle between halves) --- */
    c.setLineDash([2, 7]); c.strokeStyle = NC.rgba(C.p, 0.35); c.lineWidth = 1.5;
    c.beginPath(); c.arc(cx, cy, g.Rb, Math.PI * 1.25, Math.PI * 1.75); c.stroke();
    c.setLineDash([]);

    /* --- dial disc + bezel --- */
    var dg = c.createRadialGradient(cx, cy - g.Rd * 0.3, g.Rd * 0.1, cx, cy, g.Rd);
    dg.addColorStop(0, NC.rgba(C.p, 0.09)); dg.addColorStop(0.7, NC.rgba(C.bg, 0.88)); dg.addColorStop(1, NC.rgba(C.bg, 0.96));
    c.fillStyle = dg; c.beginPath(); c.arc(cx, cy, g.Rd, 0, Math.PI * 2); c.fill();
    c.strokeStyle = NC.rgba(C.p, 0.3); c.lineWidth = 1.2; c.stroke();
    // minute ticks on the bezel
    for (var i = 0; i < 120; i++) {
      var a = i / 120 * Math.PI * 2, maj = i % 10 === 0, r1 = g.Rd + 3, r2 = g.Rd + (maj ? 9 : 5);
      c.strokeStyle = NC.rgba(C.p, maj ? 0.6 : 0.2); c.lineWidth = maj ? 1.6 : 1;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); c.stroke();
    }
    // top glint
    var gl = c.createLinearGradient(cx - g.Rd, 0, cx + g.Rd, 0);
    gl.addColorStop(0, NC.rgba(C.p, 0)); gl.addColorStop(0.5, NC.rgba(C.p, 0.9 * k)); gl.addColorStop(1, NC.rgba(C.p, 0));
    c.strokeStyle = gl; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, g.Rd, Math.PI * 1.32, Math.PI * 1.68); c.stroke();
  }
  NC.frameLayer = {
    init: function (c) { cv = c; ctx = cv.getContext('2d'); draw(); NC.on('resize', draw); NC.on('look', draw); },
    redraw: function () { if (cv) draw(); }
  };
})();
