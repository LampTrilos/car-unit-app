/* ============================================================
   Center gauge: speed ring + segmented RPM ring
   Static layer is cached to an offscreen canvas; each frame
   only the live arcs are drawn.
   ============================================================ */
(function () {
  'use strict';
  var A0 = Math.PI * 0.75, SWEEP = Math.PI * 1.5;   // 135° → 405°
  var cv, ctx, stat, sctx, W = 0, H = 0, dpr = 1, dirty = true, since = 0;
  var shown = { spd: 0, rpm: 0 }, target = { spd: 0, rpm: 0, limit: 90, limitOn: true, obd: false };

  function ang(frac) { return A0 + SWEEP * NC.clamp(frac, 0, 1); }

  function buildStatic() {
    var S = Math.min(W, H), cx = W / 2, cy = H / 2, R = S * 0.47, C = NC.col, g = NC.S.gauge;
    stat.width = W; stat.height = H; sctx.clearRect(0, 0, W, H);
    var c = sctx;

    // inner disc
    var disc = c.createRadialGradient(cx, cy - R * 0.2, R * 0.05, cx, cy, R * 0.9);
    disc.addColorStop(0, NC.rgba(C.p, 0.10)); disc.addColorStop(0.55, NC.rgba(C.bg, 0.55)); disc.addColorStop(1, NC.rgba(C.bg, 0));
    c.fillStyle = disc; c.beginPath(); c.arc(cx, cy, R * 0.9, 0, Math.PI * 2); c.fill();

    // outer bezel rings
    c.lineWidth = Math.max(1, S * 0.003);
    c.strokeStyle = NC.rgba(C.p, 0.22); c.beginPath(); c.arc(cx, cy, R * 1.0, A0 - 0.06, A0 + SWEEP + 0.06); c.stroke();
    c.strokeStyle = NC.rgba(C.p, 0.10); c.beginPath(); c.arc(cx, cy, R * 0.70, A0 - 0.04, A0 + SWEEP + 0.04); c.stroke();
    c.setLineDash([S * 0.004, S * 0.012]);
    c.strokeStyle = NC.rgba(C.tx, 0.12); c.beginPath(); c.arc(cx, cy, R * 0.56, 0, Math.PI * 2); c.stroke();
    c.setLineDash([]);

    // speed track
    var tw = S * 0.034;
    c.lineCap = 'butt'; c.lineWidth = tw; c.strokeStyle = NC.rgba(C.tx, 0.06);
    c.beginPath(); c.arc(cx, cy, R * 0.92, A0, A0 + SWEEP); c.stroke();

    // speed ticks + labels
    var max = g.max;
    for (var v = 0; v <= max; v += 5) {
      var a = ang(v / max), major = v % 20 === 0, mid = v % 10 === 0;
      var r1 = R * (major ? 0.835 : mid ? 0.85 : 0.86), r2 = R * 0.875;
      c.strokeStyle = major ? NC.rgba(C.tx, 0.85) : NC.rgba(C.tx, mid ? 0.35 : 0.18);
      c.lineWidth = major ? S * 0.006 : S * 0.003;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); c.stroke();
      if (major) {
        c.fillStyle = NC.rgba(C.tx, 0.6); c.font = '700 ' + Math.round(S * 0.034) + 'px Orb'; c.textAlign = 'center'; c.textBaseline = 'middle';
        var rl = R * 0.765; c.fillText(String(v), cx + Math.cos(a) * rl, cy + Math.sin(a) * rl);
      }
    }

    // rpm track (segments)
    var segs = 56, rr = R * 0.645, rw = S * 0.022, gapA = (SWEEP / segs) * 0.28;
    for (var i = 0; i < segs; i++) {
      var f0 = i / segs, aa = A0 + SWEEP * f0, rpmAt = f0 * g.rpmMax;
      c.strokeStyle = rpmAt >= g.redline ? NC.rgba(C.d, 0.22) : NC.rgba(C.tx, 0.06);
      c.lineWidth = rw; c.beginPath(); c.arc(cx, cy, rr, aa + gapA / 2, aa + SWEEP / segs - gapA / 2); c.stroke();
    }
    // rpm numerals
    c.font = '500 ' + Math.round(S * 0.024) + 'px Orb'; c.fillStyle = NC.rgba(C.tx, 0.35);
    for (var k = 0; k <= g.rpmMax / 1000; k++) {
      var ak = ang(k * 1000 / g.rpmMax), rk = R * 0.585;
      c.fillStyle = k * 1000 >= g.redline ? NC.rgba(C.d, 0.7) : NC.rgba(C.tx, 0.35);
      c.fillText(String(k), cx + Math.cos(ak) * rk, cy + Math.sin(ak) * rk);
    }
    c.font = '500 ' + Math.round(S * 0.02) + 'px Orb'; c.fillStyle = NC.rgba(C.tx, 0.3);
    c.fillText('×1000 RPM', cx, cy + R * 0.47);
    dirty = false;
  }

  function arcGlow(c, cx, cy, r, a1, a2, w, col, k) {
    c.lineCap = 'round';
    c.strokeStyle = NC.rgba(col, 0.10 * k); c.lineWidth = w * 3.2; c.beginPath(); c.arc(cx, cy, r, a1, a2); c.stroke();
    c.strokeStyle = NC.rgba(col, 0.22 * k); c.lineWidth = w * 1.9; c.beginPath(); c.arc(cx, cy, r, a1, a2); c.stroke();
    c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(cx, cy, r, a1, a2); c.stroke();
  }

  function draw(dt) {
    if (!cv || (NC.dialCur && NC.dialCur !== 'speed')) return;
    var f = NC.fitCanvas(cv);
    if (f.w !== W || f.h !== H) { W = f.w; H = f.h; dirty = true; }
    // smooth
    var ks = 1 - Math.pow(0.0015, dt), kr = 1 - Math.pow(0.0002, dt);
    var ns = NC.lerp(shown.spd, target.spd, ks), nr = NC.lerp(shown.rpm, target.rpm, kr);
    var changed = dirty || Math.abs(ns - shown.spd) > 0.02 || Math.abs(nr - shown.rpm) > 1;
    shown.spd = ns; shown.rpm = nr;
    // repaint at least every 1.5 s even when nothing moves: the PX5's GPU sometimes loses an idle canvas and shows garbage
    since += dt; if (since > 1.5) changed = true;
    if (!changed) return;
    since = 0;
    if (dirty) buildStatic();

    var S = Math.min(W, H), cx = W / 2, cy = H / 2, R = S * 0.47, C = NC.col, g = NC.S.gauge, k = NC.glowK();
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(stat, 0, 0);

    // speed limit zone tint
    if (target.limitOn && target.limit) {
      var la = ang(target.limit / g.max);
      ctx.lineCap = 'butt'; ctx.lineWidth = S * 0.034; ctx.strokeStyle = NC.rgba(C.a, 0.12);
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.92, la, A0 + SWEEP); ctx.stroke();
      ctx.strokeStyle = NC.rgba(C.a, 0.9); ctx.lineWidth = S * 0.006;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(la) * R * 0.885, cy + Math.sin(la) * R * 0.885); ctx.lineTo(cx + Math.cos(la) * R * 0.97, cy + Math.sin(la) * R * 0.97); ctx.stroke();
    }

    // speed arc
    var sf = shown.spd / g.max, a2 = ang(sf);
    var over = target.limitOn && target.limit && shown.spd > target.limit + NC.S.alerts.overspeed.tol;
    var scol = over ? (shown.spd > target.limit + 10 ? C.d : C.a) : C.p;
    if (sf > 0.002) {
      arcGlow(ctx, cx, cy, R * 0.92, A0, a2, S * 0.026, scol, k);
      // hot tip
      var tx = cx + Math.cos(a2) * R * 0.92, ty = cy + Math.sin(a2) * R * 0.92;
      var tg = ctx.createRadialGradient(tx, ty, 0, tx, ty, S * 0.06);
      tg.addColorStop(0, 'rgba(255,255,255,' + (0.9 * k) + ')'); tg.addColorStop(0.25, NC.rgba(scol, 0.55 * k)); tg.addColorStop(1, NC.rgba(scol, 0));
      ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(tx, ty, S * 0.06, 0, Math.PI * 2); ctx.fill();
      // needle line toward center
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = S * 0.006; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a2) * R * 0.80, cy + Math.sin(a2) * R * 0.80); ctx.lineTo(cx + Math.cos(a2) * R * 0.98, cy + Math.sin(a2) * R * 0.98); ctx.stroke();
    }

    // rpm segments
    if (target.obd) {
      var segs = 56, rr = R * 0.645, rw = S * 0.022, gapA = (SWEEP / segs) * 0.28, lit = shown.rpm / g.rpmMax * segs;
      var shift = NC.S.alerts.shift.rpm;
      for (var i = 0; i < segs && i < lit; i++) {
        var rpmAt = (i / segs) * g.rpmMax, aa = A0 + SWEEP * i / segs;
        var col = rpmAt >= g.redline ? C.d : rpmAt >= shift - 800 ? C.a : C.p;
        var alpha = i + 1 > lit ? lit - i : 1;
        ctx.lineCap = 'butt';
        ctx.strokeStyle = NC.rgba(col, 0.25 * alpha * k); ctx.lineWidth = rw * 2;
        ctx.beginPath(); ctx.arc(cx, cy, rr, aa + gapA / 2, aa + SWEEP / segs - gapA / 2); ctx.stroke();
        ctx.strokeStyle = NC.rgba(col, alpha); ctx.lineWidth = rw;
        ctx.beginPath(); ctx.arc(cx, cy, rr, aa + gapA / 2, aa + SWEEP / segs - gapA / 2); ctx.stroke();
      }
    }
  }

  NC.gauge = {
    init: function (canvas) {
      cv = canvas; ctx = cv.getContext('2d'); stat = document.createElement('canvas'); sctx = stat.getContext('2d');
      NC.frame(draw);
      NC.on('look', function () { dirty = true; }); NC.on('resize', function () { dirty = true; }); NC.on('settings', function () { dirty = true; }); NC.on('dialpage', function () { dirty = true; });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { dirty = true; });
    },
    set: function (o) { for (var k in o) target[k] = o[k]; },
    shown: shown
  };
})();
