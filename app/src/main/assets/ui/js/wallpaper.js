/* ============================================================
   Wallpaper backgrounds
   - a theme can ship one (colors.wall = path inside assets/ui)
   - or the user picks any picture on the head unit (served by
     the Android side at https://nc.local/wallpaper?v=N)
   Image is drawn "cover"-cropped, dimmed, with optional ember /
   frost particles. Falls back silently if the file is missing.
   ============================================================ */
(function () {
  'use strict';
  var img = new Image(), ok = false, src = '', parts = [];
  img.onload = function () { ok = true; NC.emit('look'); };
  var warned = '';
  img.onerror = function () {
    ok = false; NC.emit('look');
    if (warned !== src && NC.toast) { warned = src; NC.toast('wall', 'Background picture didn\'t load', (NC.S.wall || {}).mode === 'custom' ? 'Pick it again in Settings → Look & feel' : 'The theme\'s picture is missing from this build (assets/ui/wallpapers)', 'a', { ms: 7000 }); }
  };

  function wantedSrc() {
    var W = NC.S.wall || {}, mode = W.mode || 'theme';
    if (mode === 'none') return '';
    if (mode === 'custom') return W.v ? (NC.ORIGIN || '') + 'wallpaper?v=' + W.v : '';
    var pal = NC.PALETTES[NC.S.palette];
    return (pal && pal.wall) || NC.S.colors.wall || '';
  }
  function sync() { var s = wantedSrc(); if (s !== src) { src = s; ok = false; if (s) img.src = s; else NC.emit('look'); } }

  /* cover-fit mapping: returns draw rect and a function from image-normalised (u,v) to screen (x,y) */
  function cover(W, H, zoom, fx, fy) {
    zoom = zoom || 1; fx = fx == null ? 0.5 : fx; fy = fy == null ? 0.5 : fy;
    var s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * zoom, dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    var dx = (W - dw) * fx, dy = (H - dh) * fy;
    return { x: dx, y: dy, w: dw, h: dh, at: function (u, v) { return [dx + u * dw, dy + v * dh]; } };
  }

  /* Pre-composed background (image crop(s) + dim + vignette), rebuilt only when size or settings change. */
  var cache = null, cacheKey = '', glowPt = null, spawnBox = null;
  function compose(W, H) {
    var Wl = NC.S.wall || {}, dim = Wl.dim == null ? 0.3 : Wl.dim, split = NC.S.colors.split;
    var key = W + 'x' + H + '|' + src + '|' + dim + '|' + (split ? 1 : 0);
    if (cache && key === cacheKey) return cache;
    cacheKey = key; cache = cache || document.createElement('canvas'); cache.width = W; cache.height = H;
    var c = cache.getContext('2d'), iw = img.naturalWidth, ih = img.naturalHeight;
    c.clearRect(0, 0, W, H);
    if (split) {
      /* two framings of the same picture: each figure placed in the visible area of its side; the seam hides behind the dial */
      var hw = W / 2, seam = W * 0.06;
      var place = function (side) {   // scale + offset so source focus f lands on screen point 'at', image still covering its side
        var sc = side.z * H / ih, dx = side.at[0] * W - side.f[0] * iw * sc, dy = side.at[1] * H - side.f[1] * ih * sc;
        dy = NC.clamp(dy, H - ih * sc, 0);
        return { s: sc, x: dx, y: dy };
      };
      var Lp = place(split.L), Rp = place(split.R);
      Lp.x = NC.clamp(Lp.x, hw + seam - iw * Lp.s, 0);
      Rp.x = NC.clamp(Rp.x, W - iw * Rp.s, hw - seam);
      c.save(); c.beginPath(); c.rect(0, 0, hw + seam, H); c.clip(); c.drawImage(img, Lp.x, Lp.y, iw * Lp.s, ih * Lp.s); c.restore();
      var off = document.createElement('canvas'); off.width = W; off.height = H; var o = off.getContext('2d');
      o.drawImage(img, Rp.x, Rp.y, iw * Rp.s, ih * Rp.s);
      var mk = o.createLinearGradient(hw - seam, 0, hw + seam, 0); mk.addColorStop(0, 'rgba(0,0,0,0)'); mk.addColorStop(1, '#000');
      o.globalCompositeOperation = 'destination-in'; o.fillStyle = mk; o.fillRect(hw - seam, 0, W - hw + seam, H);
      o.globalCompositeOperation = 'destination-out'; o.fillRect(0, 0, hw - seam, H);
      c.drawImage(off, 0, 0);
      glowPt = [Rp.x + split.glow[0] * iw * Rp.s, Rp.y + split.glow[1] * ih * Rp.s];
      spawnBox = { ember: [0, W * 0.45, H * 0.55, H], frost: [W * 0.62, W * 0.98, H * 0.1, H * 0.6] };
    } else {
      var m = cover(W, H, 1.02, 0.5, 0.45);
      c.drawImage(img, m.x, m.y, m.w, m.h);
      glowPt = null;
      spawnBox = { ember: [0, W * 0.5, H * 0.55, H], frost: [W * 0.6, W * 0.95, H * 0.1, H * 0.55] };
    }
    c.fillStyle = 'rgba(0,0,0,' + dim + ')'; c.fillRect(0, 0, W, H);
    var vg = c.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, W * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    parts = [];
    return cache;
  }
  function spawnIn(k) {
    var b = spawnBox[k ? 'frost' : 'ember'], x = b[0] + Math.random() * (b[1] - b[0]), y = b[2] + Math.random() * (b[3] - b[2]);
    return k ? { k: 1, x: x, y: y, vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 10, life: 0, max: 2 + Math.random() * 3, s: 0.8 + Math.random() * 1.4, ph: Math.random() * 6 }
             : { k: 0, x: x, y: y, vx: (Math.random() - 0.3) * 18, vy: -(25 + Math.random() * 55), life: 0, max: 3 + Math.random() * 4, s: 1 + Math.random() * 2.2, ph: Math.random() * 6 };
  }
  var glowT = 0;

  NC.wall = {
    sync: sync,
    active: function () { return ok && !!src; },
    img: function () { return img; },
    cover: cover,
    /* full background draw used by bg.js; returns true if it drew */
    draw: function (ctx, W, H, dt) {
      if (!ok || !src) return false;
      try { ctx.drawImage(compose(W, H), 0, 0); } catch (e) { cache = null; cacheKey = ''; return false; }
      var Wl = NC.S.wall || {};
      if (NC.S.colors.fx === 'embers' && NC.S.perf !== 'lite' && Wl.fx !== false) {
        var dpr = W / Math.max(1, window.innerWidth);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        if (glowPt) {   // the staff's light breathes
          glowT += dt; var gr = H * (0.07 + 0.015 * Math.sin(glowT * 1.7)), ga = 0.55 + 0.25 * Math.sin(glowT * 1.7);
          var gg = ctx.createRadialGradient(glowPt[0], glowPt[1], 0, glowPt[0], glowPt[1], gr * 2.4);
          gg.addColorStop(0, 'rgba(235,250,255,' + ga + ')'); gg.addColorStop(0.25, 'rgba(140,210,255,' + (ga * 0.55) + ')'); gg.addColorStop(1, 'rgba(80,150,255,0)');
          ctx.fillStyle = gg; ctx.fillRect(glowPt[0] - gr * 2.4, glowPt[1] - gr * 2.4, gr * 4.8, gr * 4.8);
        }
        while (parts.length < 46) parts.push(spawnIn(parts.length % 3 === 2 ? 1 : 0));
        for (var i = 0; i < parts.length; i++) {
          var p = parts[i]; p.life += dt;
          if (p.life > p.max || p.y < -10) { parts[i] = spawnIn(p.k); continue; }
          p.x += (p.vx + Math.sin(p.life * 2 + p.ph) * 12) * dt * dpr; p.y += p.vy * dt * dpr;
          var a = Math.sin(Math.PI * p.life / p.max) * (0.6 + 0.4 * Math.sin(p.life * 9 + p.ph)), r = p.s * dpr;
          var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
          if (p.k) { g.addColorStop(0, 'rgba(220,245,255,' + (0.9 * a) + ')'); g.addColorStop(1, 'rgba(120,200,255,0)'); }
          else { g.addColorStop(0, 'rgba(255,220,140,' + a + ')'); g.addColorStop(0.4, 'rgba(255,120,30,' + (0.6 * a) + ')'); g.addColorStop(1, 'rgba(255,60,0,0)'); }
          ctx.fillStyle = g; ctx.fillRect(p.x - r * 4, p.y - r * 4, r * 8, r * 8);
        }
        ctx.restore();
      }
      return true;
    },
    animated: function () { return ok && !!src && NC.S.colors.fx === 'embers' && NC.S.perf !== 'lite' && (NC.S.wall || {}).fx !== false; }
  };
  NC.on('settings', sync); NC.on('look', function () { if (wantedSrc() !== src) sync(); });
  NC.on('native:wallpaper', function (d) { if (d && d.v) { NC.S.wall = NC.S.wall || {}; NC.S.wall.mode = 'custom'; NC.S.wall.v = d.v; NC.save(); sync(); } });
  sync();
})();
