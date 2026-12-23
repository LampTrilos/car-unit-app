/* ============================================================
   Music visualizer — 4 styles: mirror | ring | scope | mountains
   Data: 48 log bands 0..1 from Java (android Visualizer) when
   permitted, otherwise a smooth synthetic groove while playing.
   ============================================================ */
(function () {
  'use strict';
  var cv, ctx, N = 48, bands = new Float32Array(N), peaks = new Float32Array(N), synth = 0;
  var art = new Image(), artOK = false, artSrc = '', spin = 0, idleT = 0, emptyN = 0;
  art.onload = function () { artOK = true; };

  NC.viz = {
    playing: false,
    setArt: function (src) {
      if (src) {
        emptyN = 0;
        if (src === artSrc) return;
        artSrc = src;
        var next = new Image();
        next.onload = function () { if (artSrc === src) { art = next; artOK = true; } };
        next.src = src;                        // the old cover stays on screen until this one is ready
      } else if (++emptyN >= 4) { artSrc = ''; artOK = false; }   // only drop it if it's really gone
    },
    /* attach a canvas; style() returns the style name to draw */
    attach: function (canvas, style) { items.push({ cv: canvas, ctx: canvas.getContext('2d'), style: style }); }
  };
  var items = [];
  NC.frame(frame);

  function pull(dt) {
    var raw = NC.viz.playing && NC.S.viz.reactive ? NC.call('fft') : '';
    var arr = raw ? raw.split(',') : null, sens = NC.S.viz.sens || 1;
    synth += dt;
    for (var i = 0; i < N; i++) {
      var v;
      if (!NC.viz.playing) v = 0;
      else if (arr && arr.length >= N) v = NC.clamp(parseFloat(arr[i]) * sens, 0, 1);
      else { // synthetic groove (no audio permission / not supported)
        var f = i / (N - 1), beat = Math.pow(Math.max(0, Math.sin(synth * Math.PI * 2 * 1.98)), 6);
        v = (0.7 * Math.exp(-f * 2) + 0.12) * (0.55 + 0.25 * Math.sin(synth * 2.7 + i * 0.55) + 0.2 * Math.sin(synth * 6.1 + i * 1.7)) + beat * (1 - f) * 0.35;
      }
      var a = v > bands[i] ? 0.55 : 0.16;      // fast attack, slow release
      bands[i] += (v - bands[i]) * a;
      peaks[i] = Math.max(bands[i], peaks[i] - dt * 0.35);
    }
  }

  function grad(c, x0, y0, x1, y1, k) {
    var g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, NC.rgba(NC.col.p, k)); g.addColorStop(1, NC.rgba(NC.col.a, k)); return g;
  }

  function mirror(w, h, k) {
    var n = 32, gap = w * 0.006, bw = (w - gap * (n - 1)) / n, base = h * 0.66;
    var g = grad(ctx, 0, base, 0, base - h * 0.6, 1);
    for (var i = 0; i < n; i++) {
      var v = bands[Math.floor(i * N / n)], bh = Math.max(h * 0.025, v * h * 0.62), x = i * (bw + gap);
      ctx.fillStyle = g; ctx.globalAlpha = 0.95; roundTop(x, base - bh, bw, bh, bw * 0.4);
      ctx.globalAlpha = 0.22 * k; ctx.fillRect(x, base + h * 0.03, bw, bh * 0.45);  // reflection
      var py = base - Math.max(h * 0.025, peaks[Math.floor(i * N / n)] * h * 0.62) - h * 0.04;
      ctx.globalAlpha = 0.85; ctx.fillStyle = '#fff'; ctx.fillRect(x, py, bw, Math.max(1, h * 0.018));
    }
    ctx.globalAlpha = 1;
    var fade = ctx.createLinearGradient(0, base, 0, h); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, NC.rgba(NC.col.bg, 1));
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = fade; ctx.fillRect(0, base, w, h - base); ctx.globalCompositeOperation = 'source-over';
  }
  function roundTop(x, y, w, h, r) {
    r = Math.min(r, h / 2, w / 2); ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
  }

  function ring(w, h, k, dt, dialMode) {
    var cx = w / 2, cy = h * (dialMode ? 0.43 : 0.5), r0 = h * (dialMode ? 0.19 : 0.27), n = 64;
    var bass = (bands[0] + bands[1] + bands[2]) / 3;
    // glow core
    var gg = ctx.createRadialGradient(cx, cy, r0 * 0.5, cx, cy, r0 * 2.2);
    gg.addColorStop(0, NC.rgba(NC.col.p, 0.35 * k * (0.4 + bass))); gg.addColorStop(1, NC.rgba(NC.col.p, 0));
    ctx.fillStyle = gg; ctx.fillRect(0, 0, w, h);
    ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.5, w * 0.0065);
    for (var i = 0; i < n; i++) {
      var bi = i < n / 2 ? i : n - 1 - i, v = bands[Math.floor(bi * N / (n / 2)) % N];
      var a = -Math.PI / 2 + i / n * Math.PI * 2, r1 = r0 * 1.12, r2 = r1 + v * h * 0.24 + 2;
      ctx.strokeStyle = NC.rgba(i % 2 ? NC.col.a : NC.col.p, 0.9);
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); ctx.stroke();
    }
    // spinning disc with art
    if (NC.viz.playing) spin += dt * 0.8;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(spin);
    ctx.beginPath(); ctx.arc(0, 0, r0 * (1 + bass * 0.06), 0, Math.PI * 2); ctx.closePath(); ctx.clip();
    if (artOK) ctx.drawImage(art, -r0, -r0, r0 * 2, r0 * 2);
    else { ctx.fillStyle = grad(ctx, -r0, -r0, r0, r0, 0.6); ctx.fillRect(-r0, -r0, r0 * 2, r0 * 2); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, r0 * (1 + bass * 0.06), 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = NC.rgba(NC.col.bg, 0.9); ctx.beginPath(); ctx.arc(cx, cy, r0 * 0.16, 0, Math.PI * 2); ctx.fill();
  }

  function scope(w, h, k) {
    var mid = h / 2, pts = 120;
    function path(off) {
      ctx.beginPath();
      for (var x = 0; x <= pts; x++) {
        var u = x / pts, y = 0;
        for (var b = 0; b < 8; b++) y += bands[b * 5] * Math.sin(u * Math.PI * 2 * (b + 1.5) + synth * (2 + b * 1.3) + off) / (1 + b * 0.35);
        var env = Math.sin(u * Math.PI);
        var py = mid + y * h * 0.22 * env;
        if (x === 0) ctx.moveTo(0, py); else ctx.lineTo(u * w, py);
      }
    }
    ctx.lineJoin = 'round';
    ctx.strokeStyle = NC.rgba(NC.col.a, 0.35 * k); ctx.lineWidth = 6; path(0.9); ctx.stroke();
    ctx.strokeStyle = NC.rgba(NC.col.p, 0.25 * k); ctx.lineWidth = 9; path(0); ctx.stroke();
    ctx.strokeStyle = NC.col.p; ctx.lineWidth = 2.4; path(0); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1; path(0); ctx.stroke();
    // graticule
    ctx.strokeStyle = NC.rgba(NC.col.tx, 0.06); ctx.lineWidth = 1;
    for (var i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(w * i / 8, 0); ctx.lineTo(w * i / 8, h); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(0, mid); ctx.lineTo(w, mid); ctx.stroke();
  }

  function mountains(w, h, k) {
    var layers = [[0.45, NC.col.a, 0.35, 0.0], [0.7, NC.col.p, 0.55, 1.7], [1, NC.col.p, 1, 3.1]];
    // synth sun
    var sx = w * 0.5, sy = h * 0.62, sr = h * 0.33, sg = ctx.createLinearGradient(0, sy - sr, 0, sy + sr);
    sg.addColorStop(0, NC.rgba(NC.col.a, 0.55 * k)); sg.addColorStop(1, NC.rgba(NC.col.d, 0.15 * k));
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, sr * (1 + bands[1] * 0.12), Math.PI, 0); ctx.fill();
    layers.forEach(function (L, li) {
      var scale = L[0], col = L[1], alpha = L[2], off = L[3], base = h * (0.62 + li * 0.13);
      ctx.beginPath(); ctx.moveTo(0, h);
      var n = 24;
      for (var i = 0; i <= n; i++) {
        var b = bands[Math.floor(((i + off * 3) % n) * N / n) % N];
        var x = i / n * w, y = base - (b * h * 0.55 * scale + Math.sin(i * 1.3 + off) * h * 0.04);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h); ctx.closePath();
      var fg = ctx.createLinearGradient(0, base - h * 0.5, 0, h); fg.addColorStop(0, NC.rgba(col, 0.28 * alpha)); fg.addColorStop(1, NC.rgba(NC.col.bg, 0.9));
      ctx.fillStyle = fg; ctx.fill();
      ctx.strokeStyle = NC.rgba(col, alpha); ctx.lineWidth = li === 2 ? 2 : 1.2; ctx.stroke();
    });
  }

  function idle(w, h, k, dt) {
    idleT += dt; var y = h * 0.62, a = 0.35 + 0.25 * Math.sin(idleT * 1.6);
    var g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, NC.rgba(NC.col.p, 0)); g.addColorStop(0.5, NC.rgba(NC.col.p, a * k)); g.addColorStop(1, NC.rgba(NC.col.p, 0));
    ctx.fillStyle = g; ctx.fillRect(0, y - 1, w, 2);
  }

  var styles = { mirror: mirror, ring: ring, ringdial: function (w, h, k, dt) { ring(w, h, k, dt, true); }, scope: scope, mountains: mountains };
  var lastPull = 0;
  function visible(el) {
    if (el.offsetParent === null) return false;
    var r = el.getBoundingClientRect(), box = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
    var p = el.parentNode;
    while (p && p !== document.body) {
      if (p.classList && p.classList.contains('dp') && !p.classList.contains('on')) return false;
      if (p.id === 'dial') return el.offsetWidth > 0;   // the current dial page is always fully in view
      if (p.classList && p.classList.contains('half')) { box = p.getBoundingClientRect(); break; }
      p = p.parentNode;
    }
    var ix = Math.min(r.right, box.right) - Math.max(r.left, box.left), iy = Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top);
    return r.width > 0 && ix > r.width * 0.5 && iy > r.height * 0.5;
  }
  function frame(dt, t) {
    var any = false;
    for (var j = 0; j < items.length; j++) if (visible(items[j].cv)) { any = true; break; }
    if (!any) return;
    if (t - lastPull > 30) { pull(Math.min(0.1, (t - lastPull) / 1000)); lastPull = t; }
    var energy = 0; for (var i = 0; i < N; i++) energy += bands[i];
    for (j = 0; j < items.length; j++) {
      var it = items[j]; if (!visible(it.cv)) continue;
      cv = it.cv; ctx = it.ctx;
      var f = NC.fitCanvas(cv), w = f.w, h = f.h, k = NC.glowK(), st = it.style();
      ctx.clearRect(0, 0, w, h);
      if (!NC.viz.playing && energy < 0.5 && st.indexOf('ring') < 0) { idle(w, h, k, dt); continue; }
      (styles[st] || mirror)(w, h, k, dt);
    }
  }
})();
