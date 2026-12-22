/* ============================================================
   Procedural materials for textured themes (no image files):
   - leather: tileable pebble-grain leather
   - hex:     black honeycomb mesh (dial face)
   Generated once per colour set and cached.
   ============================================================ */
(function () {
  'use strict';
  var cache = {};

  function rand(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

  /* Pebbled leather: jittered cells; each pebble is lit from the top-left and the creases between pebbles are dark. */
  function leather(base) {
    var key = 'l' + base; if (cache[key]) return cache[key];
    var S = 256, N = 44, cv = document.createElement('canvas'); cv.width = cv.height = S;
    var ctx = cv.getContext('2d'), img = ctx.createImageData(S, S), d = img.data, r = rand(7), pts = [];
    for (var gy = 0; gy < N; gy++) for (var gx = 0; gx < N; gx++) pts.push([(gx + 0.15 + r() * 0.7) * S / N, (gy + 0.15 + r() * 0.7) * S / N, 0.85 + r() * 0.3]);
    var c = NC.hex2rgb(base), cell = S / N;
    for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
      var cx = Math.floor(x / cell), cy = Math.floor(y / cell), d1 = 1e9, d2 = 1e9, best = null;
      for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
        var ix = (cx + ox + N) % N, iy = (cy + oy + N) % N, p = pts[iy * N + ix];
        var px = p[0] + (cx + ox < 0 ? -S : cx + ox >= N ? S : 0), py = p[1] + (cy + oy < 0 ? -S : cy + oy >= N ? S : 0);
        var dd = (x - px) * (x - px) + (y - py) * (y - py);
        if (dd < d1) { d2 = d1; d1 = dd; best = [px, py, p[2]]; } else if (dd < d2) d2 = dd;
      }
      var edge = Math.sqrt(d2) - Math.sqrt(d1);                      // distance to the crease
      var crease = Math.min(1, edge / (cell * 0.32));
      var lx = (x - best[0]) / cell, ly = (y - best[1]) / cell;
      var light = 1 + (-lx - ly) * 0.12;                             // dome lit from the top-left
      var v = (0.68 + 0.32 * crease) * light * (0.92 + best[2] * 0.08) * (0.95 + r() * 0.1);
      var o = (y * S + x) * 4;
      d[o] = Math.min(255, c[0] * v); d[o + 1] = Math.min(255, c[1] * v); d[o + 2] = Math.min(255, c[2] * v); d[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return (cache[key] = cv);
  }

  /* Honeycomb mesh, like a speaker grille. */
  function hex(line, fill) {
    var key = 'h' + line + fill; if (cache[key]) return cache[key];
    var R = 9, w = Math.sqrt(3) * R, cv = document.createElement('canvas');
    cv.width = Math.round(w); cv.height = R * 3;
    var c = cv.getContext('2d');
    c.fillStyle = fill; c.fillRect(0, 0, cv.width, cv.height);
    c.strokeStyle = line; c.lineWidth = 1.2;
    function hx(x0, y0) {
      c.beginPath();
      for (var i = 0; i < 6; i++) { var a = Math.PI / 3 * i + Math.PI / 6, x = x0 + Math.cos(a) * (R - 1), y = y0 + Math.sin(a) * (R - 1); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
      c.closePath(); c.stroke();
    }
    hx(w / 2, R); hx(0, R * 2.5); hx(w, R * 2.5); hx(0, -R * 0.5); hx(w, -R * 0.5);
    return (cache[key] = cv);
  }

  NC.tex = {
    is: function (name) { return NC.S.colors.tex === name; },
    leather: leather,
    hex: hex,
    pattern: function (ctx, canvas) { return ctx.createPattern(canvas, 'repeat'); }
  };
})();
