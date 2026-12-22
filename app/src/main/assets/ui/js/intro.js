/* ============================================================
   Startup intros: synthwave | sweep | hud | neon  (+ random)
   Each renderer gets (ctx, w, h, p = 0..1 progress, sec)
   ============================================================ */
(function () {
  'use strict';
  var cv, ctx, run = null, stars = [];
  for (var i = 0; i < 160; i++) stars.push([Math.random(), Math.random() * 0.6, Math.random() * 1.6 + 0.4, Math.random() * 6.28]);
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function eo(t) { return 1 - Math.pow(1 - NC.clamp(t, 0, 1), 3); }
  function seg(p, a, b) { return NC.clamp((p - a) / (b - a), 0, 1); }

  /* ---------- 1. SYNTHWAVE ROAD ---------- */
  function synthwave(c, w, h, p, sec) {
    var C = NC.col, hy = h * 0.6;
    var sky = c.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, '#01020a'); sky.addColorStop(0.6, NC.rgba(C.p, 0.10)); sky.addColorStop(1, NC.rgba(C.a, 0.35));
    c.fillStyle = sky; c.fillRect(0, 0, w, hy);
    c.fillStyle = '#02030a'; c.fillRect(0, hy, w, h - hy);
    // stars
    for (var i = 0; i < stars.length; i++) { var s = stars[i]; c.globalAlpha = (0.3 + 0.7 * Math.abs(Math.sin(sec * 1.5 + s[3]))) * seg(p, 0, 0.2); c.fillStyle = '#fff'; c.fillRect(s[0] * w, s[1] * hy, s[2], s[2]); }
    c.globalAlpha = 1;
    // sun rising
    var sr = h * 0.24, rise = eo(seg(p, 0.05, 0.55)), sy = hy + sr * 0.9 - rise * sr * 1.15;
    c.save(); c.beginPath(); c.rect(0, 0, w, hy); c.clip();
    var glow = c.createRadialGradient(w / 2, sy, sr * 0.6, w / 2, sy, sr * 2.4);
    glow.addColorStop(0, NC.rgba(C.a, 0.45)); glow.addColorStop(1, NC.rgba(C.a, 0));
    c.fillStyle = glow; c.fillRect(0, 0, w, hy);
    var sg = c.createLinearGradient(0, sy - sr, 0, sy + sr);
    sg.addColorStop(0, '#fff3c4'); sg.addColorStop(0.35, C.a); sg.addColorStop(1, C.d);
    c.fillStyle = sg; c.beginPath(); c.arc(w / 2, sy, sr, 0, Math.PI * 2); c.fill();
    // sun slits
    c.fillStyle = 'rgba(4,3,14,.9)';
    for (var k = 0; k < 8; k++) {
      var yy = sy - sr * 0.15 + sr * k * 0.14 + ((sec * 10) % (sr * 0.14)), th = sr * (0.015 + k * 0.012);
      c.fillRect(w / 2 - sr - 2, yy, sr * 2 + 4, th);
    }
    c.restore();
    // mountains
    function mtn(side, seed, col, alpha, scale) {
      c.beginPath(); c.moveTo(side < 0 ? 0 : w, hy);
      var n = 9;
      for (var i = 0; i <= n; i++) {
        var u = i / n, x = side < 0 ? u * w * 0.42 : w - u * w * 0.42;
        var y = hy - (Math.sin(u * 7.1 + seed) * 0.5 + 0.6) * h * 0.13 * scale * (1 - u * 0.75);
        c.lineTo(x, y);
      }
      c.lineTo(side < 0 ? w * 0.42 : w * 0.58, hy); c.closePath();
      c.fillStyle = '#04050d'; c.fill(); c.strokeStyle = NC.rgba(col, alpha); c.lineWidth = 2; c.stroke();
    }
    mtn(-1, 1.2, C.p, 0.9, 1); mtn(1, 4.4, C.p, 0.9, 1.15);
    // grid road
    var spd = 0.6 + ease(seg(p, 0.1, 0.9)) * 5, z = (sec * spd) % 1, vx = w / 2;
    c.lineWidth = 1.6;
    for (var x = -18; x <= 18; x++) {
      var bx = vx + x * w * 0.08, a = x === 0 ? 0 : 0.55;
      c.strokeStyle = NC.rgba(C.p, a); c.beginPath(); c.moveTo(vx + x * w * 0.006, hy); c.lineTo(bx + (bx - vx) * 2, h); c.stroke();
    }
    for (var j = 0; j < 18; j++) {
      var d = (j + 1 - z) / 18, py = hy + (h - hy) * Math.pow(d, 2.4);
      c.strokeStyle = NC.rgba(C.p, 0.15 + 0.75 * d); c.lineWidth = 1 + d * 2;
      c.beginPath(); c.moveTo(0, py); c.lineTo(w, py); c.stroke();
    }
    // road glow + center dashes
    var rg = c.createLinearGradient(0, hy, 0, h); rg.addColorStop(0, NC.rgba(C.a, 0)); rg.addColorStop(1, NC.rgba(C.a, 0.18));
    c.fillStyle = rg; c.beginPath(); c.moveTo(vx - w * 0.01, hy); c.lineTo(vx + w * 0.01, hy); c.lineTo(vx + w * 0.22, h); c.lineTo(vx - w * 0.22, h); c.closePath(); c.fill();
    for (var m = 0; m < 10; m++) {
      var dd = ((m + 1 - (sec * spd * 1.2) % 1) / 10), y1 = hy + (h - hy) * Math.pow(dd, 2.4), y2 = hy + (h - hy) * Math.pow(Math.min(1, dd + 0.04), 2.4);
      c.strokeStyle = NC.rgba(C.a, 0.9); c.lineWidth = 1 + dd * 6; c.beginPath(); c.moveTo(vx, y1); c.lineTo(vx, y2); c.stroke();
    }
    c.fillStyle = NC.rgba(C.a, 0.95); c.fillRect(0, hy - 1, w, 2);
    // light speed streaks near the end
    var ls = seg(p, 0.7, 1);
    if (ls > 0) {
      for (var q = 0; q < 60; q++) {
        var ang = q * 2.399, r = ((q * 37) % 100) / 100 * w * 0.6 * (0.2 + ls), len = ls * w * 0.25;
        c.strokeStyle = NC.rgba(q % 3 ? C.p : C.a, 0.5 * ls); c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(w / 2 + Math.cos(ang) * r, h * 0.5 + Math.sin(ang) * r); c.lineTo(w / 2 + Math.cos(ang) * (r + len), h * 0.5 + Math.sin(ang) * (r + len)); c.stroke();
      }
    }
  }

  /* ---------- 2. GAUGE SWEEP ---------- */
  function sweep(c, w, h, p, sec) {
    var C = NC.col, cx = w / 2, cy = h * 0.44, R = h * 0.33, A0 = Math.PI * 0.75, SW = Math.PI * 1.5;
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    var bg = c.createRadialGradient(cx, cy, 0, cx, cy, R * 1.8); bg.addColorStop(0, NC.rgba(C.p, 0.12)); bg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    var draw = eo(seg(p, 0, 0.3));
    c.lineWidth = 2; c.strokeStyle = NC.rgba(C.p, 0.4);
    c.beginPath(); c.arc(cx, cy, R * 1.08, A0, A0 + SW * draw); c.stroke();
    c.beginPath(); c.arc(cx, cy, R * 0.7, A0 + SW, A0 + SW - SW * draw, true); c.stroke();
    // ticks
    for (var i = 0; i <= 40; i++) {
      if (i / 40 > draw) break;
      var a = A0 + SW * i / 40, major = i % 5 === 0;
      c.strokeStyle = major ? '#fff' : NC.rgba(C.tx, 0.35); c.lineWidth = major ? 3 : 1.5;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * R * (major ? 0.86 : 0.9), cy + Math.sin(a) * R * (major ? 0.86 : 0.9)); c.lineTo(cx + Math.cos(a) * R * 0.97, cy + Math.sin(a) * R * 0.97); c.stroke();
    }
    // needle sweep 0 → max → 0
    var sp = seg(p, 0.3, 0.85), v = sp < 0.5 ? ease(sp * 2) : 1 - ease((sp - 0.5) * 2), na = A0 + SW * v;
    c.lineCap = 'round';
    [[16, 0.12], [8, 0.3], [3.5, 1]].forEach(function (L) { c.strokeStyle = NC.rgba(v > 0.85 ? C.d : C.p, L[1]); c.lineWidth = L[0]; c.beginPath(); c.arc(cx, cy, R, A0, na); c.stroke(); });
    c.strokeStyle = '#fff'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(cx + Math.cos(na) * R * 0.2, cy + Math.sin(na) * R * 0.2); c.lineTo(cx + Math.cos(na) * R * 1.02, cy + Math.sin(na) * R * 1.02); c.stroke();
    c.fillStyle = C.p; c.beginPath(); c.arc(cx, cy, R * 0.06, 0, Math.PI * 2); c.fill();
    c.font = '900 ' + Math.round(h * 0.1) + 'px Orb'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
    c.fillText(String(Math.round(v * NC.S.gauge.max)), cx, cy + R * 0.42);
    // led bar
    var leds = 16, lw = w * 0.022;
    for (var j = 0; j < leds; j++) {
      var on = j / leds < v, col = j > 12 ? C.d : j > 9 ? C.a : C.ok;
      c.fillStyle = on ? col : 'rgba(255,255,255,.06)';
      c.fillRect(cx - (leds * lw * 1.3) / 2 + j * lw * 1.3, cy - R * 1.2, lw, h * 0.012);
    }
  }

  /* ---------- 3. HUD BOOT ---------- */
  function hud(c, w, h, p, sec) {
    var C = NC.col;
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    // grid
    c.strokeStyle = NC.rgba(C.p, 0.07); c.lineWidth = 1;
    for (var x = 0; x < w; x += h / 12) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (var y = 0; y < h; y += h / 12) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    var st = NC.introStatus || {};
    var lines = [
      ['DARTH LAUNCHER // v1.0', ''],
      ['MCU LINK', st.mcu || 'MTCE_MX  OK'],
      ['GPS RECEIVER', st.gps || 'SEARCHING'],
      ['OBD-II  ELM327', st.obd || 'STANDBY'],
      ['AUDIO DSP', 'READY'],
      ['ENGINE PROFILE', (NC.S.engine.preset || '').toUpperCase()],
      ['DISPLAY', Math.round(w / (window.devicePixelRatio || 1)) + '×' + Math.round(h / (window.devicePixelRatio || 1))],
      ['SYSTEM', 'ALL SYSTEMS NOMINAL']
    ];
    var fs = Math.round(h * 0.034), lx = w * 0.07, ly = h * 0.16;
    c.font = '700 ' + fs + 'px Orb'; c.textBaseline = 'top'; c.textAlign = 'left';
    var shown = p * 1.35 * lines.length;
    for (var i = 0; i < lines.length; i++) {
      var lp = NC.clamp(shown - i, 0, 1); if (lp <= 0) break;
      var txt = lines[i][0], val = lines[i][1], full = txt + (val ? '  ' + Array(Math.max(2, 22 - txt.length)).join('.') + '  ' + val : '');
      var n = Math.floor(full.length * lp);
      c.fillStyle = i === 0 ? C.a : i === lines.length - 1 ? C.ok : NC.rgba(C.p, 0.95);
      c.fillText((i ? '› ' : '') + full.slice(0, n) + (lp < 1 && Math.floor(sec * 8) % 2 ? '█' : ''), lx, ly + i * fs * 1.7);
    }
    // progress bar
    var bw = w * 0.4, bx = lx, by = h * 0.66;
    c.strokeStyle = NC.rgba(C.p, 0.6); c.strokeRect(bx, by, bw, h * 0.022);
    c.fillStyle = C.p; c.fillRect(bx + 3, by + 3, (bw - 6) * eo(p), h * 0.022 - 6);
    c.font = '500 ' + Math.round(fs * 0.7) + 'px Orb'; c.fillStyle = NC.rgba(C.tx, 0.6); c.fillText('BOOT ' + Math.round(p * 100) + '%', bx, by + h * 0.04);
    // reticle
    var rx = w * 0.74, ry = h * 0.46, rr = h * 0.25;
    c.save(); c.translate(rx, ry);
    c.strokeStyle = NC.rgba(C.p, 0.8); c.lineWidth = 2;
    c.rotate(sec * 0.6); c.setLineDash([rr * 0.3, rr * 0.12]); c.beginPath(); c.arc(0, 0, rr, 0, Math.PI * 2); c.stroke();
    c.rotate(-sec * 1.5); c.setLineDash([4, 8]); c.strokeStyle = NC.rgba(C.a, 0.8); c.beginPath(); c.arc(0, 0, rr * 0.75, 0, Math.PI * 2); c.stroke();
    c.setLineDash([]); c.rotate(sec * 0.9);
    c.strokeStyle = NC.rgba(C.p, 0.5); c.beginPath(); c.moveTo(-rr * 1.2, 0); c.lineTo(rr * 1.2, 0); c.moveTo(0, -rr * 1.2); c.lineTo(0, rr * 1.2); c.stroke();
    c.restore();
    c.font = '900 ' + Math.round(h * 0.06) + 'px Orb'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = C.p;
    c.fillText(Math.round(eo(p) * 100) + '%', rx, ry);
    // glitch slices
    if (Math.random() < 0.18 + (p > 0.9 ? 0.5 : 0)) {
      for (var g = 0; g < 4; g++) {
        var gy = Math.random() * h, gh = Math.random() * h * 0.05 + 2, dx = (Math.random() - 0.5) * w * 0.06;
        try { c.drawImage(c.canvas, 0, gy, w, gh, dx, gy, w, gh); } catch (e) {}
      }
    }
    // scanline sweep
    var sy = (sec * h * 0.6) % h; var sg = c.createLinearGradient(0, sy - 40, 0, sy);
    sg.addColorStop(0, NC.rgba(C.p, 0)); sg.addColorStop(1, NC.rgba(C.p, 0.12)); c.fillStyle = sg; c.fillRect(0, sy - 40, w, 40);
  }

  /* ---------- 4. NEON TRACE ---------- */
  function neon(c, w, h, p, sec) {
    var C = NC.col, word = (NC.S.intro.word || 'AURIS').toUpperCase().slice(0, 12);
    c.fillStyle = '#030306'; c.fillRect(0, 0, w, h);
    // brick wall hint
    c.strokeStyle = 'rgba(255,255,255,.025)'; c.lineWidth = 1;
    for (var y = 0; y < h; y += h / 18) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); for (var x = (y / (h / 18)) % 2 ? 0 : w / 24; x < w; x += w / 12) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h / 18); c.stroke(); } }
    var fs = Math.min(h * 0.26, w * 1.4 / Math.max(4, word.length)), cy = h * 0.42;
    c.font = '900 ' + Math.round(fs) + 'px Orb'; c.textAlign = 'center'; c.textBaseline = 'middle';
    var tw = c.measureText(word).width, perim = tw * 7;
    var trace = eo(seg(p, 0, 0.45)), lit = seg(p, 0.45, 0.6);
    var flick = lit > 0 && lit < 1 ? (Math.random() > 0.35 ? 1 : 0.15) : lit >= 1 ? 1 : 0;
    var fade = 1 - seg(p, 0.88, 1);
    // traced outline (the light beam)
    c.lineJoin = 'round';
    c.setLineDash([perim * trace, perim]); c.lineDashOffset = 0;
    c.strokeStyle = NC.rgba(C.p, 0.9 * fade); c.lineWidth = Math.max(2, fs * 0.025); c.strokeText(word, w / 2, cy);
    c.setLineDash([]);
    if (flick > 0) {
      c.globalAlpha = flick * fade;
      [[fs * 0.16, 0.10], [fs * 0.08, 0.22], [fs * 0.035, 0.6]].forEach(function (L) { c.strokeStyle = NC.rgba(C.p, L[1]); c.lineWidth = L[0]; c.strokeText(word, w / 2, cy); });
      c.strokeStyle = '#ffffff'; c.lineWidth = Math.max(1.5, fs * 0.012); c.strokeText(word, w / 2, cy);
      // reflection on the floor
      c.save(); c.translate(0, cy * 2 + fs * 0.9); c.scale(1, -1); c.globalAlpha = 0.12 * flick * fade;
      c.strokeStyle = C.p; c.lineWidth = fs * 0.05; c.strokeText(word, w / 2, cy); c.restore();
      c.globalAlpha = 1;
      // underline tube in accent
      var ul = seg(p, 0.55, 0.75);
      c.strokeStyle = NC.rgba(C.a, 0.9 * fade); c.lineWidth = fs * 0.03; c.lineCap = 'round';
      c.beginPath(); c.moveTo(w / 2 - tw / 2 * ul, cy + fs * 0.62); c.lineTo(w / 2 + tw / 2 * ul, cy + fs * 0.62); c.stroke();
      c.strokeStyle = NC.rgba(C.a, 0.2 * fade); c.lineWidth = fs * 0.1; c.stroke();
    }
    // beam spark at the trace head
    if (trace > 0 && trace < 1) {
      var sx = w / 2 - tw / 2 + tw * ((trace * 7) % 1), sy2 = cy + Math.sin(trace * 40) * fs * 0.3;
      var sg = c.createRadialGradient(sx, sy2, 0, sx, sy2, fs * 0.25); sg.addColorStop(0, 'rgba(255,255,255,.95)'); sg.addColorStop(0.3, NC.rgba(C.p, 0.5)); sg.addColorStop(1, NC.rgba(C.p, 0));
      c.fillStyle = sg; c.fillRect(sx - fs * 0.25, sy2 - fs * 0.25, fs * 0.5, fs * 0.5);
    }
    // dissolve into particles
    var ds = seg(p, 0.86, 1);
    if (ds > 0) {
      for (var q = 0; q < 140; q++) {
        var px = w / 2 - tw / 2 + ((q * 97) % 100) / 100 * tw, py = cy + (((q * 53) % 100) / 100 - 0.5) * fs * 0.8 - ds * h * (0.1 + ((q * 31) % 50) / 100);
        c.fillStyle = NC.rgba(q % 4 ? C.p : C.a, (1 - ds) * 0.9); c.fillRect(px, py, 3, 3);
      }
    }
  }

  /* ---------- 5. WALLPAPER REVEAL ---------- */
  var embers = [];
  for (var e = 0; e < 90; e++) embers.push([Math.random(), Math.random(), 0.4 + Math.random() * 0.8, Math.random() * 6.28, Math.random()]);
  function reveal(c, w, h, p, sec) {
    var C = NC.col, has = NC.wall && NC.wall.active();
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    var z = 1.38 - 0.34 * eo(seg(p, 0, 0.85)), light = eo(seg(p, 0.02, 0.4));
    var m = null;
    if (has) {
      m = NC.wall.cover(w, h, z, 0.5, 0.42);
      c.globalAlpha = light; c.drawImage(NC.wall.img(), m.x, m.y, m.w, m.h); c.globalAlpha = 1;
    } else {   // no image: fire on the left, frost on the right
      var gl = c.createLinearGradient(0, 0, w, 0);
      gl.addColorStop(0, NC.rgba(C.a, 0.55 * light)); gl.addColorStop(0.5, 'rgba(20,10,30,' + light + ')'); gl.addColorStop(1, NC.rgba(C.p, 0.45 * light));
      c.fillStyle = gl; c.fillRect(0, 0, w, h);
    }
    // embers rising from the lower left
    c.save(); c.globalCompositeOperation = 'lighter';
    for (var i = 0; i < embers.length; i++) {
      var E = embers[i], t = (sec * E[2] * 0.35 + E[4]) % 1, x = (E[0] * 0.55 + Math.sin(sec * 1.3 + E[3]) * 0.02) * w, y = h * (1.05 - t * 1.1);
      var a = Math.sin(Math.PI * t) * light * (0.6 + 0.4 * Math.sin(sec * 8 + E[3])), r = (1.2 + E[2] * 2) * (h / 600);
      var g = c.createRadialGradient(x, y, 0, x, y, r * 4); g.addColorStop(0, 'rgba(255,215,140,' + a + ')'); g.addColorStop(0.4, 'rgba(255,110,25,' + (0.55 * a) + ')'); g.addColorStop(1, 'rgba(255,50,0,0)');
      c.fillStyle = g; c.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
    }
    // the light flares (at the staff on the theme image, otherwise right of centre)
    var fl = seg(p, 0.38, 0.62), fpos = has && NC.S.colors.fx === 'embers' ? m.at(0.686, 0.278) : [w * 0.7, h * 0.32];
    if (fl > 0) {
      var amp = Math.sin(Math.PI * fl), R = h * (0.08 + 0.9 * eo(fl));
      var gf = c.createRadialGradient(fpos[0], fpos[1], 0, fpos[0], fpos[1], R);
      gf.addColorStop(0, 'rgba(255,255,255,' + (0.95 * amp) + ')'); gf.addColorStop(0.15, 'rgba(170,225,255,' + (0.7 * amp) + ')'); gf.addColorStop(1, 'rgba(80,150,255,0)');
      c.fillStyle = gf; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(200,240,255,' + (0.8 * amp) + ')'; c.lineWidth = 2;          // lens streak
      c.beginPath(); c.moveTo(fpos[0] - w * 0.35 * amp, fpos[1]); c.lineTo(fpos[0] + w * 0.35 * amp, fpos[1]); c.stroke();
    }
    c.restore();
    // settle to the dimmed home-screen look, with a cinematic vignette
    c.fillStyle = 'rgba(0,0,0,' + (0.15 + 0.3 * seg(p, 0.6, 1)) + ')'; c.fillRect(0, 0, w, h);
    var vg = c.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.7)');
    c.fillStyle = vg; c.fillRect(0, 0, w, h);
    var bar = h * 0.08 * (1 - eo(seg(p, 0.75, 1)));                                    // letterbox bars slide away
    c.fillStyle = '#000'; c.fillRect(0, 0, w, bar); c.fillRect(0, h - bar, w, bar);
  }

  var STY = { synthwave: synthwave, sweep: sweep, hud: hud, neon: neon, reveal: reveal };
  var TEXT_POS = { synthwave: '71%', sweep: '80%', hud: '76%', neon: '66%', reveal: '68%' };
  NC.INTRO_STYLES = [['synthwave', 'Synthwave road'], ['sweep', 'Gauge sweep'], ['hud', 'HUD boot'], ['neon', 'Neon trace'], ['reveal', 'Wallpaper reveal']];

  function greeting() {
    var I = NC.S.intro, g = I.greet[NC.dayPart()] || '';
    return '<span>' + NC.esc(NC.fillTpl(g)) + '</span>' + (I.sub ? '<small>' + NC.esc(NC.fillTpl(I.sub)) + '</small>' : '');
  }

  NC.intro = {
    init: function () { cv = NC.$('#introCv'); ctx = cv.getContext('2d'); NC.$('#intro').addEventListener('click', function () { NC.intro.finish(); }); NC.frame(tick); },
    play: function (style, onDone) {
      var I = NC.S.intro;
      style = style || I.style;
      if (style === 'random') style = NC.INTRO_STYLES[Math.floor(Math.random() * NC.INTRO_STYLES.length)][0];
      var el = NC.$('#intro'), tx = NC.$('#introText');
      el.classList.remove('hidden', 'out'); tx.classList.remove('show');
      tx.innerHTML = greeting(); tx.style.top = TEXT_POS[style] || '60%';
      tx.style.textShadow = '0 0 2.4rem ' + NC.rgba(NC.col.p, 0.9) + ',0 0 .4rem ' + NC.rgba(NC.col.p, 1);
      run = { style: style, t0: performance.now(), dur: NC.clamp(I.dur, 2, 8) * 1000 / (I.speed || 1), done: onDone, textAt: style === 'hud' ? 0.15 : style === 'reveal' ? 0.55 : 0.42 };
    },
    finish: function () {
      if (!run) return; var cb = run.done; run = null;
      var el = NC.$('#intro'); el.classList.add('out');
      document.body.classList.remove('booting');
      setTimeout(function () { el.classList.add('hidden'); el.classList.remove('out'); }, 1100);
      if (cb) cb();
    },
    /* for previews: render one frame at progress p */
    renderAt: function (style, p) {
      NC.$('#intro').classList.remove('hidden'); var f = NC.fitCanvas(cv); STY[style](ctx, f.w, f.h, p, p * 5);
      var tx = NC.$('#introText'); tx.innerHTML = greeting(); tx.style.top = TEXT_POS[style]; tx.classList.toggle('show', p > 0.42);
      tx.style.textShadow = '0 0 2.4rem ' + NC.rgba(NC.col.p, 0.9);
    },
    running: function () { return !!run; }
  };

  function tick() {
    if (!run) return;
    var f = NC.fitCanvas(cv), el = (performance.now() - run.t0), p = NC.clamp(el / run.dur, 0, 1);
    STY[run.style](ctx, f.w, f.h, p, el / 1000);
    if (p > run.textAt) NC.$('#introText').classList.add('show');
    if (p >= 1) NC.intro.finish();
  }
})();
