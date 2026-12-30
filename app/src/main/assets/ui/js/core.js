/* ============================================================
   DARTH LAUNCHER — core: settings, bridge, palette, utils
   ============================================================ */
(function () {
  'use strict';
  var NC = window.NC = {};

  /* ---------- tiny helpers ---------- */
  NC.$ = function (s, r) { return (r || document).querySelector(s); };
  NC.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  NC.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  NC.lerp = function (a, b, t) { return a + (b - a) * t; };
  NC.el = function (tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  NC.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  NC.deep = function (o) { return JSON.parse(JSON.stringify(o)); };
  NC.merge = function (base, over) {
    if (!over || typeof over !== 'object') return base;
    Object.keys(over).forEach(function (k) {
      var v = over[k];
      if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) NC.merge(base[k], v);
      else base[k] = v;
    });
    return base;
  };
  NC.hex2rgb = function (h) {
    h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&');
    var n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  NC.rgb2hex = function (r, g, b) { return '#' + [r, g, b].map(function (x) { return ('0' + Math.round(x).toString(16)).slice(-2); }).join('').toUpperCase(); };
  NC.rgba = function (hex, a) { var c = NC.hex2rgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; };
  NC.fmtTime = function (sec) {
    sec = Math.max(0, Math.floor(sec || 0)); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return h ? h + ':' + ('0' + m).slice(-2) + ':' + ('0' + s).slice(-2) : m + ':' + ('0' + s).slice(-2);
  };
  NC.fmtHM = function (sec) { sec = Math.max(0, Math.floor(sec || 0)); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60); return h + ':' + ('0' + m).slice(-2); };

  /* ---------- event bus ---------- */
  var subs = {};
  NC.on = function (ev, fn) { (subs[ev] = subs[ev] || []).push(fn); };
  NC.emit = function (ev, data) { (subs[ev] || []).forEach(function (fn) { try { fn(data); } catch (e) { console.error(ev, e); } }); };
  /* native → JS async channel */
  window.NC_onNative = function (type, json) {
    var d = json; try { d = typeof json === 'string' ? JSON.parse(json) : json; } catch (e) {}
    NC.emit('native:' + type, d);
  };

  /* ---------- bridge (Java CarBridge or browser mock) ---------- */
  NC.native = !!window.CarBridge;
  function B() { return window.CarBridge || window.MockBridge; }
  NC.call = function (fn) {
    var b = B(); if (!b || typeof b[fn] !== 'function') return null;
    var args = Array.prototype.slice.call(arguments, 1);
    try { return b[fn].apply(b, args); } catch (e) { console.warn('bridge ' + fn, e); return null; }
  };
  NC.callJ = function () {
    var r = NC.call.apply(null, arguments);
    if (r == null || r === '') return null;
    try { return JSON.parse(r); } catch (e) { return null; }
  };

  /* ---------- palettes ---------- */
  NC.PALETTES = {
    ice:   { name: 'Ice & Amber', p: '#4FC3FF', a: '#FFB300', d: '#FF3D57', ok: '#3DFFB0', bg: '#040810', tx: '#E2F4FF' },
    synth: { name: 'Synthwave',   p: '#00F0FF', a: '#FF2EC4', d: '#FF3B3B', ok: '#7CFFCB', bg: '#0A0418', tx: '#F2E9FF' },
    tron:  { name: 'Tron Green',  p: '#39FF14', a: '#E8FFE0', d: '#FF3D3D', ok: '#39FF14', bg: '#020502', tx: '#E6FFE6' },
    red:   { name: 'Red Alert',   p: '#FF1744', a: '#FFFFFF', d: '#FFC400', ok: '#FF8A9B', bg: '#080203', tx: '#FFECEF' },
    aurora:{ name: 'Aurora',      p: '#7C5CFF', a: '#2EF5C9', d: '#FF4F81', ok: '#2EF5C9', bg: '#05040F', tx: '#ECE9FF' },
    gold:  { name: 'Black Gold',  p: '#FFC857', a: '#FF7A1A', d: '#FF3D3D', ok: '#B8FF6B', bg: '#070604', tx: '#FFF6E3' },
    leather: { name: 'Black Leather', p: '#FF7A1A', a: '#FF9A3C', d: '#FF3B30', ok: '#8BE36A', bg: '#121212', tx: '#F4F1EE', tex: 'leather' },
    fireice: { name: 'Fire & Frost', p: '#9ADCFF', a: '#FF7A1A', d: '#FF3B30', ok: '#7CFFB2', bg: '#0B0710', tx: '#F3ECFF', wall: 'wallpapers/fire-and-frost.jpg', dual: true, fx: 'embers',
      split: { L: { f: [0.44, 0.30], at: [0.16, 0.40], z: 1.25 }, R: { f: [0.72, 0.42], at: [0.86, 0.47], z: 1.5 }, glow: [0.686, 0.278] } }
  };

  /* ---------- default settings ---------- */
  NC.DEFAULTS = {
    v: 1,
    name: 'Lampros',
    palette: 'ice',
    colors: NC.deep(NC.PALETTES.ice),
    glow: 1,
    scanlines: false,
    motionGrid: true,
    perf: 'smooth',                    // smooth | balanced | lite
    uiScale: 1.25, dialSize: 0.6, compatRender: false,
    clock24: true,
    night: { mode: 'auto', dim: 0.28 },  // auto | on | off
    intro: {
      style: 'synthwave',              // synthwave | sweep | hud | neon | random
      when: 'wake',                    // wake | cold | off
      dur: 5, speed: 1,
      word: 'AURIS',
      greet: { morning: 'Kalimera, {name}', afternoon: 'Good afternoon, {name}', evening: 'Kalispera, {name}', night: 'Drive safe, {name}' },
      sub: '{date} · {temp}'
    },
    viz: { style: 'mirror', reactive: true, sens: 1 },
    gauge: { max: 200, rpmMax: 7000, redline: 6200 },
    engine: { preset: '1.4 VVT-i (4ZZ-FE)', disp: 1.398, fuel: 'petrol', ve: 0.85 },
    obd: { addr: '', name: '', auto: true, price: 1.85, items: [], best100: 0 },
    limits: [30, 50, 70, 90, 110, 130],
    limitIdx: 3,
    limitOn: true,
    alerts: {
      overspeed: { on: true, tol: 3, chime: true },
      shift:     { on: true, rpm: 5500, chime: false },
      overrev:   { on: true, chime: true },
      cold:      { on: true, temp: 75 },
      hot:       { on: true, temp: 105, chime: true },
      voltLow:   { on: true, run: 13.2, off: 12.2, chime: true },
      voltHigh:  { on: true, v: 15.2, chime: true },
      mil:       { on: true, chime: true },
      iat:       { on: false, temp: 60, chime: false },
      obdLost:   { on: true, chime: false },
      fatigue:   { on: true, mins: 120, chime: true }
    },
    places: { home: '', work: '', navApp: 'com.waze' },
    /* halves: ordered panel lists, swipe up/down to cycle */
    halves: { L: ['radio', 'nowplaying', 'nav', 'shortcuts'], R: ['bt', 'engine', 'trip', 'nowplaying'], li: 0, ri: 0 },
    /* centre dial pages + smart auto */
    dial: { pages: ['speed', 'clock', 'nav', 'engine', 'music'], idx: 0, auto: true, holdMin: 2, parkSec: 45 },
    trip: { stopMin: 30 },   // the drive counter continues after stops shorter than this
    music: { pkg: 'com.spotify.music', offline: 'com.microntek.music', checkNet: true },
    radio: {
      pkg: 'com.microntek.radio', bgStart: true,
      seekNext: 300, seekPrev: 299,           // MTC IR codes (PX5); 46/45 on older firmware
      presets: [{ f: '', n: '' }, { f: '', n: '' }, { f: '', n: '' }, { f: '', n: '' }, { f: '', n: '' }, { f: '', n: '' },
        { f: '', n: '' }, { f: '', n: '' }, { f: '', n: '' }, { f: '', n: '' }, { f: '', n: '' }, { f: '', n: '' }]
    },
    /* fast calls: ten one-tap contacts in the Bluetooth panel */
    fast: [{ n: '', num: '' }, { n: '', num: '' }, { n: '', num: '' }, { n: '', num: '' }, { n: '', num: '' },
      { n: '', num: '' }, { n: '', num: '' }, { n: '', num: '' }, { n: '', num: '' }, { n: '', num: '' }],
    /* steering-wheel keys (com.microntek.irkeyDown codes) → action, routed by the Java service */
    keys: { on: true, map: { '3': 'playpause', '46': 'next', '45': 'prev', '300': 'next', '299': 'prev', '276': 'next', '278': 'prev' }, skipWhenRadio: true },
    shortcuts: [
      { t: 'app', pkg: 'com.waze' }, { t: 'app', pkg: 'com.google.android.apps.maps' }, { t: 'app', pkg: 'com.microntek.dvr' },
      { t: 'app', pkg: 'com.android.chrome' }, { t: 'app', pkg: 'com.microntek.avin' }, { t: 'app', pkg: 'com.android.settings' }
    ],
    wall: { mode: 'theme', dim: 0.3, fx: true, v: 0 },   // background image: theme | none | custom
    wxCity: ''
  };

  /* ---------- settings persistence ---------- */
  NC.load = function (key, def) {
    var raw = NC.call('prefGet', key);
    if (raw == null) { try { raw = localStorage.getItem('nc.' + key); } catch (e) {} }
    if (raw == null || raw === '') return def;
    try { return JSON.parse(raw); } catch (e) { return def; }
  };
  NC.store = function (key, val) {
    var s = JSON.stringify(val);
    if (NC.call('prefSet', key, s) == null) { try { localStorage.setItem('nc.' + key, s); } catch (e) {} }
  };
  NC.S = NC.merge(NC.deep(NC.DEFAULTS), NC.load('settings', {}));
  // 9 presets (3×3). Stations saved in old slots 10–12 move into empty slots instead of being lost.
  (function (ps) {
    var extra = ps.slice(9).filter(function (p) { return p && p.f; });
    ps.length = Math.min(ps.length, 9);
    while (ps.length < 9) ps.push({ f: '', n: '' });
    for (var i = 0; i < 9 && extra.length; i++) if (!ps[i].f) ps[i] = extra.shift();
  })(NC.S.radio.presets);
  if (!NC.S.mig2) { NC.S.mig2 = 1; NC.S.scanlines = false; if (NC.S.perf === 'balanced') NC.S.perf = 'smooth'; NC.store('settings', NC.S); }
  var saveT = 0;
  NC.save = function () { clearTimeout(saveT); saveT = setTimeout(function () { NC.store('settings', NC.S); }, 250); NC.emit('settings', NC.S); };
  NC.resetSettings = function () { NC.S = NC.deep(NC.DEFAULTS); NC.store('settings', NC.S); NC.applyLook(); NC.emit('settings', NC.S); };

  /* ---------- look: palette + glow + perf ---------- */
  NC.col = {};  // resolved hex colors, for canvas
  NC.applyLook = function () {
    var S = NC.S, c = S.colors, root = document.documentElement.style;
    ['p', 'a', 'd', 'ok', 'bg', 'tx'].forEach(function (k) { root.setProperty('--' + k, NC.hex2rgb(c[k]).join(',')); NC.col[k] = c[k]; });
    var night = document.body.classList.contains('night'), tex = c.tex || '';
    document.body.classList.toggle('tex-leather', tex === 'leather');
    document.body.classList.toggle('dual', !!c.dual);
    /* dual themes: the left half takes the accent (fire), the right keeps the primary (frost) */
    var hl = document.getElementById('halfL');
    if (hl) { if (c.dual) { hl.style.setProperty('--p', NC.hex2rgb(c.a).join(',')); hl.style.setProperty('--a', '255,200,120'); } else { hl.style.removeProperty('--p'); hl.style.removeProperty('--a'); } }
    document.body.classList.toggle('has-wall', !!(c.wall || (S.wall && S.wall.mode === 'custom')) && !(S.wall && S.wall.mode === 'none'));
    root.setProperty('--glow', String(S.glow * (night ? 0.6 : 1) * (tex ? 0.55 : 1)));
    root.setProperty('--nightDim', String(S.night.dim));
    document.body.classList.toggle('lite', S.perf === 'lite');
    var sc = document.getElementById('scan'); if (sc) sc.style.display = S.scanlines && S.perf !== 'lite' ? '' : 'none';
    NC.emit('look');
  };
  NC.glowK = function () { return NC.S.glow * (document.body.classList.contains('night') ? 0.6 : 1) * (NC.S.colors.tex ? 0.55 : 1); };

  /* ---------- responsive scaling: 1rem = 10px @ 1024×600 ---------- */
  NC.scale = 1;
  /* layout geometry (CSS px): centre dial, crescent halves, menu */
  NC.geo = {};
  function fit() {
    var w = window.innerWidth, h = window.innerHeight, base = Math.min(w / 1024, h / 600);
    var K = NC.clamp(+NC.S.uiScale || 1.25, 0.9, 1.7);          // text size of the side panels and overlays
    NC.scale = base * K;
    document.documentElement.style.fontSize = (10 * NC.scale) + 'px';
    var g = NC.geo, m = Math.max(4, Math.round(h * 0.012));   // tight outer margin
    g.W = w; g.H = h; g.cx = w / 2;
    var band = h * 0.034, ringGap = h * 0.007, gapB = h * 0.012;
    // the centre dial (60% of its earlier size); its contents are drawn at the original design size and scaled down
    var dialPct = NC.clamp(+NC.S.dialSize || 0.6, 0.45, 1);
    g.Rd = h * 0.372 * dialPct;
    g.ringIn = g.Rd + ringGap; g.ringOut = g.ringIn + band;   // full decorative ring around the dial
    g.Rb = g.ringOut + gapB;                                  // bite radius (gap between ring and halves)
    g.pTop = m; g.pBot = h - m;
    g.cy = h * 0.5;
    g.dialL = 2 * h * 0.372 * K;                              // logical size of the dial's contents (design size in the new rem)
    g.dialF = 2 * g.Rd / g.dialL;                             // …and the scale that fits it into the dial
    // Apps / Music / Settings cradle: top follows the ring, reaches down to the screen's bottom edge
    g.bIn = g.ringOut + gapB; g.bOut = g.pBot - g.cy;
    g.bW = Math.min(g.bIn * 0.82, g.bIn - gapB * 2); g.bGap = Math.max(2, h * 0.005); g.bFl = h * 0.008;
    g.bSeg = (g.bW - g.bGap) / 1.5;
    g.bCut = g.bOut + gapB;
    // strip above the dial (radio RDS / navigation): a mirror image of the cradle below it
    g.tsTop = g.pTop; g.tsInner = g.cy - g.bIn - g.bGap;                          // flat-bottomed content area above the ring
    g.tsW = Math.min(g.bW * 1.1, g.bIn - gapB);                                  // 10% wider than the cradle, for the RDS text
    g.tsBot = g.cy - Math.sqrt(Math.max(0, g.bIn * g.bIn - g.tsW * g.tsW));         // where its outer edges meet the ring
    g.tsHW = g.tsW + g.bFl;
    g.arcA = 56;
    // strip above the dial (radio RDS / navigation), shown only when there is something to show
    g.pInner = g.Rd * 0.42;           // how far the half tucks under the dial (from centre)
    g.L = { x: m, y: g.pTop, w: g.cx - g.pInner - m, h: g.pBot - g.pTop };
    g.R = { x: g.cx + g.pInner, y: g.pTop, w: g.cx - g.pInner - m, h: g.pBot - g.pTop };
    var pad = h * 0.022, inner = g.cx - g.Rb - h * 0.012;
    g.sL = { x: m + pad * 0.5, y: g.pTop + pad, w: inner - m - pad * 0.5, h: g.pBot - g.pTop - pad * 2 };
    g.sR = { x: w - inner, y: g.pTop + pad, w: inner - m - pad * 0.5, h: g.pBot - g.pTop - pad * 2 };

    NC.emit('resize');
  }
  NC.fit = fit;
  window.addEventListener('resize', fit);
  fit();

  /* ---------- canvas helper (DPR aware) ---------- */
  NC.zoomDial = 'zoom' in document.documentElement.style;
  NC.fitCanvas = function (cv) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2), rw, rh;
    if (cv._inDial === undefined) cv._inDial = !!(cv.closest && cv.closest('#dial'));
    if (cv._inDial && NC.zoomDial) {
      // inside the zoomed dial: browsers disagree on what getBoundingClientRect returns there, layout size × zoom doesn't
      rw = cv.offsetWidth * NC.geo.dialF; rh = cv.offsetHeight * NC.geo.dialF;
    } else { var r = cv.getBoundingClientRect(); rw = r.width; rh = r.height; }
    var w = Math.max(1, Math.round(rw * dpr)), h = Math.max(1, Math.round(rh * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    return { w: w, h: h, dpr: dpr };
  };

  /* ---------- still layers ----------
     Full-screen canvases are what the PX5's GPU keeps corrupting (black frames, coloured speckles all over the screen
     when the layout changes). Whatever doesn't animate is drawn off-screen and shown as a plain image instead.
     The new image is decoded before it replaces the old one, so a redraw never flashes. */
  NC.stillLayer = function (el, type) {
    var url = null, serial = 0;
    function put(u, n) {
      var im = new Image();
      im.onload = function () {
        if (n !== serial) { if (u.indexOf('blob:') === 0) URL.revokeObjectURL(u); return; }
        el.style.backgroundImage = 'url(' + u + ')';
        if (url && url.indexOf('blob:') === 0) { var old = url; setTimeout(function () { URL.revokeObjectURL(old); }, 1000); }
        url = u;
      };
      im.src = u;
    }
    return {
      show: function (canvas) {
        var n = ++serial;
        try {
          if (canvas.toBlob && window.URL && URL.createObjectURL) {
            canvas.toBlob(function (b) { if (b) put(URL.createObjectURL(b), n); }, type || 'image/png', 0.92);
          } else put(canvas.toDataURL(type || 'image/png', 0.92), n);
          return true;
        } catch (e) { return false; }
      },
      clear: function () { serial++; el.style.backgroundImage = ''; if (url && url.indexOf('blob:') === 0) URL.revokeObjectURL(url); url = null; }
    };
  };
  NC.screenPx = function () {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    return { w: Math.max(1, Math.round(window.innerWidth * dpr)), h: Math.max(1, Math.round(window.innerHeight * dpr)), dpr: dpr };
  };

  /* ---------- frame scheduler respecting perf mode ---------- */
  var tasks = [], lastT = 0;
  NC.frame = function (fn) { tasks.push(fn); };
  function loop(t) {
    requestAnimationFrame(loop);
    var minDt = NC.S.perf === 'smooth' ? 0 : NC.S.perf === 'balanced' ? 31 : 48;
    if (t - lastT < minDt) return;
    var dt = Math.min(0.1, (t - lastT) / 1000 || 0.016); lastT = t;
    for (var i = 0; i < tasks.length; i++) { try { tasks[i](dt, t); } catch (e) { console.error(e); } }
  }
  requestAnimationFrame(loop);

  /* ---------- greeting/time ---------- */
  NC.dayPart = function (d) { var h = (d || new Date()).getHours(); return h < 5 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : h < 22 ? 'evening' : 'night'; };
  NC.DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  NC.MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  NC.dateStr = function (d) { d = d || new Date(); return NC.DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + NC.MONTHS[d.getMonth()]; };
  NC.fillTpl = function (s) {
    var w = NC.weather;
    return String(s || '').replace(/\{name\}/g, NC.S.name || '').replace(/\{date\}/g, NC.dateStr())
      .replace(/\{temp\}/g, w && w.temp != null ? Math.round(w.temp) + '°C' : '')
      .replace(/\{time\}/g, NC.clockStr()).replace(/\s*·\s*$/, '').replace(/^\s*·\s*/, '');
  };
  NC.clockStr = function (d) {
    d = d || new Date(); var h = d.getHours(), m = ('0' + d.getMinutes()).slice(-2);
    if (!NC.S.clock24) { h = h % 12 || 12; }
    return (NC.S.clock24 ? ('0' + h).slice(-2) : h) + ':' + m;
  };

  /* ---------- icons (SVG paths, 24×24) ---------- */
  NC.ICONS = {
    home: 'M12 3 2 11h3v9h5v-6h4v6h5v-9h3z',
    work: 'M10 3h4a2 2 0 0 1 2 2v2h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4V5a2 2 0 0 1 2-2zm0 2v2h4V5zm-5 4v3h14V9zm6 4v2h2v-2z',
    call: 'M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11.4 11.4 0 0 0 .57 3.6 1 1 0 0 1-.25 1z',
    bt: 'M17.7 7.7 12 2h-1v7.6L6.4 5 5 6.4l5.6 5.6L5 17.6 6.4 19l4.6-4.6V22h1l5.7-5.7-4.3-4.3zM13 5.8l1.9 1.9L13 9.6zm1.9 10.5L13 18.2v-3.8z',
    wifi: 'M12 21l3.6-4.5a6 6 0 0 0-7.2 0zM1 9l2 2.5a14 14 0 0 1 18 0L23 9a17 17 0 0 0-22 0zm4 5 2 2.5a8 8 0 0 1 10 0L19 14a11 11 0 0 0-14 0z',
    settings: 'M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3.3h-4l-.4 2.6a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.5 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.4 7.4 0 0 0 1.7 1l.4 2.6h4l.4-2.6a7.4 7.4 0 0 0 1.7-1l2.5 1 2-3.5zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z',
    grid: 'M4 4h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4zM4 10h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4zM4 16h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4z',
    radio: 'M3.2 6.2 17 1l.7 1.9L8.5 6.3H20a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7.2a1 1 0 0 1 .2-1zM5 12h14V8.3H5zm2.5 2.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6zM13 9h2v2h-2z',
    music: 'M12 3v10.6A4 4 0 1 0 14 17V7h4V3z',
    nav: 'M21 3 3 10.5v1l7 2.5 2.5 7h1z',
    android: 'M17.6 9.5 19.4 6.4l-.9-.5-1.8 3.1A11 11 0 0 0 12 8a11 11 0 0 0-4.7 1L5.5 5.9l-.9.5 1.8 3.1A8.6 8.6 0 0 0 2 16h20a8.6 8.6 0 0 0-4.4-6.5zM7 13.3a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm10 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2z',
    sound: 'M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z',
    cam: 'M15 8v8H5V8zm1-2H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4V7a1 1 0 0 0-1-1z',
    trip: 'M13 2 4.5 13.5H11L10 22l8.5-11.5H12z',
    engine: 'M7 4h10v2h-3v2h3l2 2h2v-2h2v8h-2v-2h-2v3h-3l-2 2H8v-3H6v-3H4v3H2V9h2v3h2V8h4V6H7z',
    eye: 'M12 5C6.5 5 2.7 8.6 1 12c1.7 3.4 5.5 7 11 7s9.3-3.6 11-7c-1.7-3.4-5.5-7-11-7zm0 11.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9zm0-7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
    palette: 'M12 3a9 9 0 0 0 0 18 1.5 1.5 0 0 0 1.1-2.5 1.5 1.5 0 0 1 1.1-2.5H16a5 5 0 0 0 5-5c0-4.4-4-8-9-8zM6.5 12a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z',
    play: 'M8 5v14l11-7z',
    bell: 'M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6V11a6 6 0 0 0-5-5.9V4a1 1 0 0 0-2 0v1.1A6 6 0 0 0 6 11v5l-2 2v1h16v-1z',
    dock: 'M3 15h18v5H3zm2-11h6v8H5zm8 0h6v8h-6z',
    pin: 'M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z',
    info: 'M11 7h2v2h-2zm0 4h2v6h-2zm1-9a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',
    warn: 'M1 21h22L12 2zm12-3h-2v-2h2zm0-4h-2v-4h2z',
    temp: 'M10 3h4v9.3a4.5 4.5 0 1 1-4 0zm1 5v5.1a2.5 2.5 0 1 0 2 0V8z',
    batt: 'M5 7h3V5h2v2h4V5h2v2h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zm2 5v2h4v-2zm7 0v-2h-1v2h-2v1h2v2h1v-2h2v-1z',
    speed: 'M12 4a9 9 0 0 0-9 9 9 9 0 0 0 2.6 6.4l1.4-1.4A7 7 0 1 1 19 13a7 7 0 0 1-2 5l1.4 1.4A9 9 0 0 0 12 4zm4.2 4.4-5 4.2a1.5 1.5 0 1 0 2.1 2.1z',
    coffee: 'M3 19h16v2H3zM5 4h12v1h1a3 3 0 0 1 0 6h-1.2A6 6 0 0 1 5 9zm12 3v2h1a1 1 0 0 0 0-2z',
    snow: 'M11 2h2v5.2l3-1.8 1 1.7-4 2.4V11h1.6l2.4-4 1.7 1-1.8 3H22v2h-5.2l1.8 3-1.7 1-2.4-4H13v1.5l4 2.4-1 1.7-3-1.8V22h-2v-5.2l-3 1.8-1-1.7 4-2.4V13H9.5l-2.4 4-1.7-1 1.8-3H2v-2h5.2l-1.8-3 1.7-1 2.4 4H11V9.5L7 7.1l1-1.7 3 1.8z',
    up: 'M12 6 5 13l1.4 1.4L12 8.8l5.6 5.6L19 13z',
    down: 'M12 18l7-7-1.4-1.4-5.6 5.6-5.6-5.6L5 11z',
    folder: 'M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z',
    back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
    close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    note: 'M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z',
    trash: 'M7 6h10l-1 15H8zm3-3h4l1 1h4v2H5V4h4z',
    plus: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z'
  };
  NC.svg = function (name, cls) { return '<svg viewBox="0 0 24 24"' + (cls ? ' class="' + cls + '"' : '') + '><path d="' + (NC.ICONS[name] || NC.ICONS.grid) + '"/></svg>'; };

  /* ---------- WMO weather code → icon & text ---------- */
  NC.wxIcon = function (code, isDay) {
    var sun = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5"/><path d="M11 1h2v3h-2zm0 19h2v3h-2zM1 11h3v2H1zm19 0h3v2h-3zM4.2 5.6l1.4-1.4 2.1 2.1-1.4 1.4zm12.1 12.1 1.4-1.4 2.1 2.1-1.4 1.4zM4.2 18.4l2.1-2.1 1.4 1.4-2.1 2.1zM16.3 6.3l2.1-2.1 1.4 1.4-2.1 2.1z"/></svg>';
    var moon = '<svg viewBox="0 0 24 24"><path d="M20 15.3A8.5 8.5 0 0 1 8.7 4a8.5 8.5 0 1 0 11.3 11.3z"/></svg>';
    var cloud = '<svg viewBox="0 0 24 24"><path d="M6.5 19a4.5 4.5 0 0 1-.5-9 6.5 6.5 0 0 1 12.4 1.5A3.75 3.75 0 0 1 18 19z"/></svg>';
    var part = '<svg viewBox="0 0 24 24"><path d="M8 2h1.6v2.3H8zM2.3 8.1h2.3v1.6H2.3zM3.6 3.9l1.1-1.1 1.6 1.6-1.1 1.1zM8.8 5.5a3.5 3.5 0 0 0-3 5.2 5 5 0 0 1 4.6-3.5 3.5 3.5 0 0 0-1.6-1.7z" opacity=".9"/><path d="M8.5 21a4 4 0 0 1-.4-8 5.8 5.8 0 0 1 11 1.3A3.4 3.4 0 0 1 18.8 21z"/></svg>';
    var rain = '<svg viewBox="0 0 24 24"><path d="M6.5 15a4.5 4.5 0 0 1-.5-9 6.5 6.5 0 0 1 12.4 1.5A3.75 3.75 0 0 1 18 15zM8 17h2l-1.5 5h-2zm5 0h2l-1.5 5h-2zm5 0h2l-1.5 5h-2z"/></svg>';
    var snow = '<svg viewBox="0 0 24 24"><path d="M6.5 15a4.5 4.5 0 0 1-.5-9 6.5 6.5 0 0 1 12.4 1.5A3.75 3.75 0 0 1 18 15zM8 18h2v2H8zm4 2h2v2h-2zm4-2h2v2h-2z"/></svg>';
    var storm = '<svg viewBox="0 0 24 24"><path d="M6.5 15a4.5 4.5 0 0 1-.5-9 6.5 6.5 0 0 1 12.4 1.5A3.75 3.75 0 0 1 18 15h-2.5l1-2h-4l-2 4h3l-1.5 5 5-7h-3l.5-1z"/></svg>';
    var fog = '<svg viewBox="0 0 24 24"><path d="M3 8h18v2H3zm2 4h14v2H5zm-2 4h18v2H3z"/></svg>';
    if (code == null) return cloud;
    if (code === 0 || code === 1) return isDay ? sun : moon;
    if (code === 2) return part;
    if (code === 3) return cloud;
    if (code === 45 || code === 48) return fog;
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return rain;
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return snow;
    if (code >= 95) return storm;
    return cloud;
  };

  NC.applyLook();
})();
