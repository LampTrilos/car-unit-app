/* ============================================================
   DARTH LAUNCHER — main controller
   ============================================================ */
(function () {
  'use strict';
  var $ = NC.$, $$ = NC.$$, S = function () { return NC.S; };
  NC.ORIGIN = NC.native ? 'https://nc.local/' : '';
  NC.st = { gps: {}, obd: { state: 'off' }, media: {}, radio: {}, bt: {}, btHist: [], nav: {} };

  /* ================= helpers ================= */
  NC.iconUrl = function (pkg) { return NC.native ? NC.ORIGIN + 'icon/' + encodeURIComponent(pkg) : (window.MOCK_ICON && MOCK_ICON(pkg)) || ''; };
  NC.apps = [];
  function loadApps() { NC.apps = (NC.callJ('apps') || []).sort(function (a, b) { return a.label.localeCompare(b.label); }); NC.emit('apps'); }
  NC.appLabel = function (pkg) { for (var i = 0; i < NC.apps.length; i++) if (NC.apps[i].pkg === pkg) return NC.apps[i].label; return (pkg || '').split('.').pop(); };
  NC.hasApp = function (pkg) { return NC.apps.some(function (a) { return a.pkg === pkg; }); };
  NC.itemLabel = function (it) { return it.t === 'app' ? NC.appLabel(it.pkg) : it.label || it.id || ''; };
  NC.runItem = function (it) { if (!it) return; if (it.t === 'app') NC.call('launch', it.pkg); else if (it.t === 'nav') NC.navigate(it.id); else if (it.t === 'sys') NC.call('action', JSON.stringify({ type: 'settings', which: it.id })); };
  NC.compass = function (b) { return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(((b || 0) % 360) / 45) % 8]; };
  NC.navigate = function (which) {
    var P = S().places;
    if (which === 'open') { NC.call('launch', P.navApp); return; }
    var addr = P[which];
    if (!addr) { NC.toast('pin', 'Set your ' + which + ' address', 'Settings → Places', 'a'); NC.settings.open('places'); return; }
    NC.call('action', JSON.stringify({ type: 'nav', q: addr, app: P.navApp }));
  };
  NC.speedNow = function () {
    var o = NC.st.obd, g = NC.st.gps;
    if (o.state === 'live' && o.spd != null) return o.spd;
    return g.fix ? g.spd || 0 : 0;
  };

  /* --- toasts --- */
  NC.toast = function (icon, title, text, col, opt) {
    opt = opt || {};
    var colors = { p: NC.col.p, a: NC.col.a, d: NC.col.d, ok: NC.col.ok };
    var wrap = NC.el('div', 'toast-wrap'), t = NC.el('div', 'toast' + (opt.crit ? ' crit' : ''));
    t.style.setProperty('--c', NC.hex2rgb(colors[col] || NC.col.p).join(','));
    t.innerHTML = '<div class="toast-ic">' + NC.svg(icon) + '</div><div><b>' + NC.esc(title) + '</b><span>' + NC.esc(text || '') + '</span></div>' + (opt.btn ? '<button class="tbtn">' + NC.esc(opt.btn) + '</button>' : '');
    wrap.appendChild(t); $('#toasts').appendChild(wrap);
    var done = false;
    function close(cancelled) { if (done) return; done = true; t.classList.add('out'); setTimeout(function () { wrap.remove(); }, 380); if (opt.onClose) opt.onClose(cancelled); }
    t.addEventListener('click', function (e) { if (opt.onTap) opt.onTap(); close(!!e.target.closest('.tbtn')); });
    setTimeout(function () { close(false); }, opt.ms || 4500);
    while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
    return close;
  };

  /* --- gestures --- */
  function pt(e) { var t = e.touches ? e.touches[0] || e.changedTouches[0] : e; return { x: t.clientX, y: t.clientY }; }
  /* generic drag tracker: axis 'x' | 'y'; calls move(d) and end(d, v) */
  function drag(el, axis, h) {
    var s = null, lock = null, last, lastT, vel = 0;
    var sc = null, low = false;
    function down(e) { if (e.button > 0) return; s = pt(e); last = s; lastT = Date.now(); lock = null; vel = 0; sc = e.target.closest ? e.target.closest('.scrolly') : null; if (sc && !el.contains(sc)) sc = null;
      // .lowswipe lists: a swipe that starts in the lower third belongs to the panel, not to the list
      low = false; if (sc && axis === 'y' && sc.classList.contains('lowswipe')) { var r = sc.getBoundingClientRect(); if (s.y > r.bottom - r.height / 3) { sc = null; low = true; } }
    }
    function move(e) {
      if (!s) return; var p = pt(e), dx = p.x - s.x, dy = p.y - s.y;
      if (low && !lock && Math.abs(dy) >= Math.abs(dx) && e.cancelable) e.preventDefault();   // before the browser starts scrolling the list
      if (!lock && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
        lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
        // inside a list that can still scroll this way: leave the gesture to the list
        if (lock === 'y' && sc && ((dy < 0 && sc.scrollTop + sc.clientHeight < sc.scrollHeight - 1) || (dy > 0 && sc.scrollTop > 0))) lock = 'list';
      }
      if (lock === axis) {
        if (e.cancelable) e.preventDefault(); e.stopPropagation();
        var now = Date.now(), d = axis === 'x' ? p.x - last.x : p.y - last.y; vel = d / Math.max(1, now - lastT); last = p; lastT = now;
        h.move && h.move(axis === 'x' ? dx : dy);
      }
    }
    function up(e) { if (!s) return; var p = pt(e), d = axis === 'x' ? p.x - s.x : p.y - s.y; if (lock === axis) { h.end && h.end(d, vel); el._swiped = Date.now(); } else h.cancel && h.cancel(); s = null; }
    el.addEventListener('touchstart', down, { passive: true }); el.addEventListener('touchmove', move, { passive: false }); el.addEventListener('touchend', up); el.addEventListener('touchcancel', up);
    el.addEventListener('mousedown', down); window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
    // swallow the click that follows a swipe
    el.addEventListener('click', function (e) { if (el._swiped && Date.now() - el._swiped < 800) { e.stopPropagation(); e.preventDefault(); } }, true);
  }
  NC.swipeH = function (el, cb) { drag(el, 'x', { end: function (d, v) { if (Math.abs(d) > 40 || Math.abs(v) > 0.5) cb(d < 0 ? -1 : 1); } }); };
  NC.longPress = function (root, sel, cb) {
    var t = null, target = null;
    function start(e) { var b = e.target.closest(sel); if (!b || !root.contains(b)) return; target = b; t = setTimeout(function () { t = null; cb(target); if (navigator.vibrate) navigator.vibrate(30); }, 600); }
    function stop() { if (t) clearTimeout(t); t = null; }
    root.addEventListener('touchstart', start, { passive: true }); root.addEventListener('mousedown', start);
    ['touchend', 'touchmove', 'touchcancel', 'mouseup', 'mouseleave'].forEach(function (ev) { root.addEventListener(ev, stop, { passive: true }); });
  };

  /* ================= layout ================= */
  function layout() {
    var g = NC.geo;
    [['#halfL', g.sL], ['#halfR', g.sR]].forEach(function (a) {
      var el = $(a[0]), r = a[1]; el.style.left = r.x + 'px'; el.style.top = r.y + 'px'; el.style.width = r.w + 'px'; el.style.height = r.h + 'px';
      $$('.pn', el).forEach(function (p) { p.style.height = r.h + 'px'; });
    });
    // the dial's contents keep their design size and are scaled down to the (smaller) dial
    // CSS zoom lays the dial out at its real size (no scaled GPU layer: the PX5's GPU corrupts those — blocks, green smears,
    // the dial vanishing). Lengths on a zoomed element are zoomed too, so its own position is given in its zoomed units.
    var d = $('#dial'), L = g.dialL, F = g.dialF;
    if (NC.zoomDial) {
      d.style.transform = d.style.webkitTransform = ''; d.style.zoom = F;
      d.style.left = ((g.cx - L * F / 2) / F) + 'px'; d.style.top = ((g.cy - L * F / 2) / F) + 'px'; d.style.width = d.style.height = L + 'px';
    } else {
      d.style.left = (g.cx - L / 2) + 'px'; d.style.top = (g.cy - L / 2) + 'px'; d.style.width = d.style.height = L + 'px';
      d.style.transform = d.style.webkitTransform = 'scale(' + F.toFixed(4) + ')';
    }
    // strip above the dial: mirror of the cradle below (flat top edge, flared sides, lower edge follows the ring)
    var ts = $('#topStrip'), W2 = g.tsHW, Hs = g.tsBot - g.tsTop, rc = g.H * 0.014, rI = g.bIn;
    ts.style.left = (g.cx - W2) + 'px'; ts.style.top = g.tsTop + 'px'; ts.style.width = (W2 * 2) + 'px'; ts.style.height = Hs + 'px';
    var X = function (x) { return (W2 + x).toFixed(1); }, Y = function (y) { return (y - g.tsTop).toFixed(1); };   // centre-relative → strip coords
    var yRing = function (x) { return g.cy - Math.sqrt(Math.max(0, rI * rI - x * x)); };
    var d = 'M' + X(-W2 + rc) + ' ' + Y(g.tsTop) + ' L' + X(W2 - rc) + ' ' + Y(g.tsTop) + ' Q' + X(W2) + ' ' + Y(g.tsTop) + ' ' + X(W2) + ' ' + Y(g.tsTop + rc) +
      ' L' + X(g.tsW) + ' ' + Y(yRing(g.tsW)) + ' A' + rI + ' ' + rI + ' 0 0 0 ' + X(-g.tsW) + ' ' + Y(yRing(g.tsW)) +
      ' L' + X(-W2) + ' ' + Y(g.tsTop + rc) + ' Q' + X(-W2) + ' ' + Y(g.tsTop) + ' ' + X(-W2 + rc) + ' ' + Y(g.tsTop) + ' Z';
    var svg = $('.ts-bg', ts); svg.setAttribute('width', W2 * 2); svg.setAttribute('height', Hs); $('path', svg).setAttribute('d', d);
    $('.ts-in', ts).style.height = (g.tsInner - g.tsTop) + 'px';
    stripKey = '';
    buildRing();
    halves.L && halves.L.go(halves.L.i, true); halves.R && halves.R.go(halves.R.i, true); dial.go && dial.go(dial.i, true);
  }

  /* ================= halves ================= */
  var halves = {};
  function buildHalf(side) {
    var root = $(side === 'L' ? '#halfL' : '#halfR'), track = $('.h-track', root), dots = $('.h-dots', root);
    var list = S().halves[side].filter(function (id) { return NC.PANELS[id]; }), ups = [];
    track.innerHTML = ''; dots.innerHTML = '';
    list.forEach(function (id) {
      var el = NC.el('div', 'pn pn-' + id); el.dataset.id = id; track.appendChild(el);
      ups.push(NC.PANELS[id](el)); dots.appendChild(NC.el('i'));
    });
    var H = { side: side, list: list, ups: ups, i: NC.clamp(S().halves[side === 'L' ? 'li' : 'ri'] || 0, 0, Math.max(0, list.length - 1)) };
    H.go = function (i, instant) {
      var n = list.length; if (!n) return; H.i = (i % n + n) % n;
      var h = root.clientHeight; track.classList.toggle('drag', !!instant);
      track.style.transform = track.style.webkitTransform = 'translateY(' + (-H.i * h) + 'px)';
      $$('i', dots).forEach(function (d, k) { d.classList.toggle('on', k === H.i); });
      S().halves[side === 'L' ? 'li' : 'ri'] = H.i; NC.save();
      if (instant) setTimeout(function () { track.classList.remove('drag'); }, 30);
      tick(true);
    };
    H.focus = function (id) { var k = list.indexOf(id); if (k >= 0) H.go(k); return k >= 0; };
    drag(root, 'y', {
      move: function (d) { var h = root.clientHeight; track.classList.add('drag'); var rub = (H.i === 0 && d > 0) || (H.i === list.length - 1 && d < 0) ? 0.35 : 1; track.style.transform = track.style.webkitTransform = 'translateY(' + (-H.i * h + d * rub) + 'px)'; },
      end: function (d, v) { track.classList.remove('drag'); var h = root.clientHeight; if (d < -h * 0.18 || v < -0.5) H.go(H.i + 1); else if (d > h * 0.18 || v > 0.5) H.go(H.i - 1); else H.go(H.i); },
      cancel: function () {}
    });
    halves[side] = H;
  }
  NC.focusPanel = function (id, prefer) {
    var a = halves[prefer || 'L'], b = halves[prefer === 'R' ? 'L' : 'R'];
    if (a && a.list[a.i] === id) return true; if (b && b.list[b.i] === id) return true;
    return (a && a.focus(id)) || (b && b.focus(id));
  };
  function rebuildHalves() { buildHalf('L'); buildHalf('R'); layout(); }

  /* ================= dial ================= */
  var dial = { i: 0, pages: [], ups: [], manualAt: 0, auto: true };
  function buildDial() {
    var track = $('#dTrack'), dots = $('#dDots'); track.innerHTML = ''; dots.innerHTML = '';
    dial.pages = S().dial.pages.filter(function (id) { return NC.DIAL[id]; }); dial.ups = [];
    dial.pages.forEach(function (id) { var el = NC.el('div', 'dp dp-' + id); track.appendChild(el); dial.ups.push(NC.DIAL[id](el)); dots.appendChild(NC.el('i')); });
    dial.i = NC.clamp(S().dial.idx || 0, 0, dial.pages.length - 1);
  }
  dial.go = function (i, instant, fromAuto) {
    var n = dial.pages.length; if (!n) return; dial.i = (i % n + n) % n;
    var tr = $('#dTrack'); tr.classList.toggle('drag', !!instant);
    $$('.dp', tr).forEach(function (p, k) { p.classList.toggle('on', k === dial.i); p.style.opacity = ''; });
    $$('#dDots i').forEach(function (d, k) { d.classList.toggle('on', k === dial.i); });
    NC.dialCur = dial.pages[dial.i]; NC.emit('dialpage', NC.dialCur);
    if (!fromAuto) { S().dial.idx = dial.i; NC.save(); }
    if (instant) setTimeout(function () { tr.classList.remove('drag'); }, 30);
    tick(true);
  };
  function dialGestures() {
    var d = $('#dial');
    drag(d, 'x', {
      move: function (dx) { var w = NC.geo.Rd * 2, tr = $('#dTrack'), cur = $$('.dp', tr)[dial.i]; tr.classList.add('drag'); if (cur) cur.style.opacity = Math.max(0.25, 1 - Math.abs(dx) / w * 1.6); },
      end: function (dx, v) { $('#dTrack').classList.remove('drag'); dial.manualAt = Date.now(); if (dx < -50 || v < -0.5) dial.go(dial.i + 1); else if (dx > 50 || v > 0.5) dial.go(dial.i - 1); else dial.go(dial.i); },
      cancel: function () {}
    });
    NC.longPress(d, '.dp', function () { NC.settings.open('dial'); });
    $('#dial').addEventListener('click', function (e) { if (e.target.closest('button,[data-n]')) return; var id = NC.dialCur; if (id === 'engine') NC.overlay.open('ovEngine'); else if (id === 'speed') NC.overlay.open('ovTrip'); });
  }
  /* smart auto: nav when guiding & moving, speed when driving, clock when parked */
  var parkedSince = Date.now();
  function smartDial() {
    var D = S().dial; if (!D.auto) { $('#dAuto').classList.remove('on'); return; }
    var hold = D.holdMin * 60e3, manual = Date.now() - dial.manualAt < hold;
    $('#dAuto').classList.toggle('on', !manual);
    if (manual || NC.overlay.isOpen()) return;
    var spd = NC.speedNow(); if (spd > 3) parkedSince = Date.now();
    var want = NC.st.nav.active && spd > 3 ? 'nav' : spd > 3 ? 'speed' : (Date.now() - parkedSince > D.parkSec * 1000 ? 'clock' : null);
    if (want === null) return;
    var k = dial.pages.indexOf(want); if (k >= 0 && k !== dial.i) dial.go(k, false, true);
  }

  /* ================= Apps / Music / Settings: a three-part cradle under the dial ================= */
  function buildRing() {
    /* under the dial: Apps | Music | Settings (top edge follows the ring), and a full-width OBD bar along the bottom */
    var g = NC.geo, rI = g.bIn, sw = g.bSeg, gap = g.bGap, wc = sw / 2, wo = g.bW, yB = g.bOut, rc = g.H * 0.014, fl = g.bFl;
    var obdH = Math.round(g.H * 0.085), yS = yB - obdH - gap;            // three buttons end at yS, the OBD bar fills yS+gap … yB
    var R = Math.ceil(Math.max(yB, wo + fl)) + 2, S = R * 2, c = R;
    function yc(x) { return Math.sqrt(Math.max(0, rI * rI - x * x)); }          // circle's lower edge at horizontal offset x
    function pt(x, y) { return (c + x).toFixed(1) + ' ' + (c + y).toFixed(1); }
    var yTopOuter = yc(wo);
    function flareAt(y) { return fl * NC.clamp((y - yTopOuter) / Math.max(1, yB - yTopOuter), 0, 1); }   // sides widen slightly towards the bottom
    function seg(x0, x1, outer) {   // x0 < x1; outer = -1/+1 marks the side that follows the cradle's flared edge
      var bf = flareAt(yS), b0 = outer < 0 ? x0 - bf : x0, b1 = outer > 0 ? x1 + bf : x1;
      return 'M' + pt(x0, yc(x0)) + ' A' + rI + ' ' + rI + ' 0 0 0 ' + pt(x1, yc(x1)) + ' L' + pt(b1, yS) + ' L' + pt(b0, yS) + ' Z';
    }
    function bar() {
      var t = yS + gap, tf = wo + flareAt(t), bf = wo + fl;
      return 'M' + pt(-tf, t) + ' L' + pt(tf, t) + ' L' + pt(bf, yB - rc) + ' Q' + pt(bf, yB) + ' ' + pt(bf - rc, yB) +
        ' L' + pt(-bf + rc, yB) + ' Q' + pt(-bf, yB) + ' ' + pt(-bf, yB - rc) + ' Z';
    }
    var isz = Math.round(Math.min(g.H * 0.046, sw * 0.4)), fs = Math.max(9, Math.min(Math.round(g.H * 0.025), Math.floor(sw * 0.9 / (8 * 0.82))));
    function icon(ic, x, y, sz) { sz = sz || isz; return '<svg x="' + (c + x - sz / 2).toFixed(1) + '" y="' + (c + y - sz / 2).toFixed(1) + '" width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" class="rb-ic"><path d="' + NC.ICONS[ic] + '"/></svg>'; }
    function text(t, x, y, anchor, size) { return '<text class="rb-tx" font-size="' + (size || fs) + '" x="' + (c + x).toFixed(1) + '" y="' + (c + y).toFixed(1) + '" text-anchor="' + (anchor || 'middle') + '" dominant-baseline="central">' + t + '</text>'; }
    function stacked(ic, t, xm) {   // icon over label, centred between the ring and the OBD bar
      var top = yc(Math.abs(xm)), mid = (top + yS) / 2 + g.H * 0.004, gapIL = g.H * 0.006, hh = isz + gapIL + fs;
      return icon(ic, xm, mid - hh / 2 + isz / 2) + text(t, xm, mid + hh / 2 - fs / 2);
    }
    var x1 = wc + gap, xm = x1 + sw * 0.52;
    // OBD bar: engine icon + label side by side
    var bfs = Math.round(Math.min(g.H * 0.03, obdH * 0.38)), bisz = Math.round(obdH * 0.5), bMid = yS + gap + (yB - yS - gap) / 2, tw = 3 * bfs * 0.95, bx0 = -(bisz + bfs * 0.5 + tw) / 2;
    var h = '<svg width="' + S + '" height="' + S + '" viewBox="0 0 ' + S + ' ' + S + '">' +
      '<g class="rb" id="btnApps"><path class="rb-bg" d="' + seg(-wo, -x1, -1) + '"/>' + stacked('grid', 'APPS', -xm) + '</g>' +
      '<g class="rb rb-m" id="btnMusic"><path class="rb-bg" d="' + seg(-wc, wc, 0) + '"/>' + stacked('music', 'MUSIC', 0) + '</g>' +
      '<g class="rb" id="btnSettings"><path class="rb-bg" d="' + seg(x1, wo, 1) + '"/>' + stacked('settings', 'SETTINGS', xm) + '</g>' +
      '<g class="rb rb-obd" id="btnObd"><path class="rb-bg" d="' + bar() + '"/>' + icon('engine', bx0 + bisz / 2, bMid, bisz) + text('OBD', bx0 + bisz + bfs * 0.5, bMid, 'start', bfs) + '</g></svg>';
    var el = $('#ring'); el.innerHTML = h;
    el.style.left = (g.cx - R) + 'px'; el.style.top = (g.cy - R) + 'px'; el.style.width = el.style.height = S + 'px';
  }
  function menu() {
    $('#ring').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.rb') : null;
      if (!b) { var p = e.target; while (p && p !== this && !(p.classList && p.classList.contains('rb'))) p = p.parentNode; b = p !== this ? p : null; }
      if (!b) return;
      if (b.id === 'btnApps') NC.overlay.open('ovApps'); else if (b.id === 'btnMusic') NC.music.open(); else if (b.id === 'btnObd') NC.overlay.open('ovEngine'); else NC.settings.open();
    });
  }
  /* radio shortcut (wheel-key action): show the radio panel and power it on */
  NC.radioFocus = function () {
    if (!NC.focusPanel('radio', 'L')) NC.toast('radio', 'Radio panel hidden', 'Add it to a half in Settings → Halves', 'a');
    if (!(NC.st.radio && NC.st.radio.on)) NC.radio.cmd('on');
  };

  /* ================= music / media ================= */
  NC.media = { cmd: function (c) { NC.call('mediaCmd', c); setTimeout(pollMedia, 250); } };
  NC.music = {
    open: function () {
      var M = S().music, online = !M.checkNet || NC.call('net') !== '0';
      var pkg = online ? M.pkg : M.offline;
      if (!NC.hasApp(pkg) && NC.apps.length) { NC.toast('music', 'App not installed', NC.esc(pkg) + ' — pick another in Settings → Music', 'a'); NC.settings.open('music'); return; }
      if (!online) NC.toast('music', 'No internet', 'Opening ' + NC.appLabel(pkg), 'a', { ms: 2500 });
      NC.call('btCmd', 'release');   // speakers back from Bluetooth audio
      NC.call('launch', pkg);
    }
  };

  /* ================= radio (Microntek) ================= */
  /* native radio: the launcher drives the tuner itself (no stock Radio app) */
  NC.radio = {
    tuning: false,
    cmd: function (c) { NC.call('radioCmd', c); setTimeout(pollFast, 120); },
    seek: function (dir) { NC.radio.cmd(dir === 'next' ? 'next' : 'prev'); },
    step: function (up) { NC.radio.cmd(up ? 'up' : 'down'); },
    power: function () { NC.radio.cmd('toggle'); },
    tune: function (f) {
      if (f >= 87.5 && f <= 108) { NC.radio.cmd('tune:' + f.toFixed(1)); return; }
      NC.toast('radio', 'Preset isn\'t an FM frequency', (isNaN(f) ? 'Empty' : f) + ' — tune the station, then hold the preset to save it again', 'a', { ms: 5000 });
    }
  };

  /* ================= phone (Microntek BT module) ================= */
  var padNum = '', book = null, pick = null;   // pick: fast-call slot waiting for a contact
  NC.fast = {
    set: function (i, name, num) { NC.S.fast[i] = { n: name || '', num: num || '' }; NC.save(); tick(true); },
    tap: function (i) {
      var f = NC.S.fast[i], bt = NC.st.bt || {};
      if (!f || !f.num) { NC.fast.pick(i); return; }
      if (bt.ok === false || !(bt.state >= 1)) { NC.toast('call', 'No phone connected', 'Connect your phone over Bluetooth first', 'a'); return; }
      NC.phone.call(f.num, f.n);
    },
    pick: function (i) { NC.phone.open('book'); pick = i; $('#phoneTitle').textContent = 'FAST CALL ' + (i + 1); },
    add: function (name, num) {
      if (!num) return;
      var F = NC.S.fast, i, key = function (n) { return String(n).replace(/\D/g, '').slice(-10); };
      for (i = 0; i < 10; i++) if (F[i] && F[i].num && key(F[i].num) === key(num)) { NC.toast('star', 'Already a fast call', name || num, 'p'); return; }
      for (i = 0; i < 10; i++) if (!F[i] || !F[i].num) { NC.fast.set(i, name, num); NC.toast('star', 'Fast call ' + (i + 1) + ' saved', name || num, 'ok'); return; }
      NC.toast('star', 'Fast calls are full', 'Hold one in the FAST tab to replace it', 'a');
    },
    edit: function (i) {
      var f = NC.S.fast[i]; if (!f || !f.num) { NC.fast.pick(i); return; }
      var m = $('#modal'), b = $('#modalBox');
      b.innerHTML = '<h3>' + NC.esc(f.n || f.num) + '</h3><p style="font-size:1.7rem;color:rgba(var(--tx),.75)">Fast call ' + (i + 1) + ' · ' + NC.esc(f.num) + '</p><div class="modal-btns"><button class="btn-neon" data-x="0">CANCEL</button><button class="btn-neon warn" data-x="del">REMOVE</button><button class="btn-neon" data-x="new">REPLACE</button></div>';
      m.classList.remove('hidden');
      b.onclick = function (e) { var x = e.target.closest('[data-x]'); if (!x) return; m.classList.add('hidden'); if (x.dataset.x === 'del') NC.fast.set(i, '', ''); else if (x.dataset.x === 'new') NC.fast.pick(i); };
    }
  };
  function picked(name, num) { var i = pick; pick = null; NC.overlay.close(); NC.fast.set(i, name, num); NC.toast('star', 'Fast call ' + (i + 1) + ' saved', name || num, 'ok'); }
  NC.phone = {
    call: function (num, name) {
      if (!num) return;
      var cancelled = false;
      NC.toast('call', 'Calling ' + (name || num), 'in 2 seconds', 'ok', { btn: 'CANCEL', ms: 2200, onClose: function (c) { if (c) cancelled = true; else if (!cancelled) NC.call('btDial', num); } });
    },
    open: function (tab) { pick = null; $('#phoneTitle').textContent = 'PHONE'; NC.overlay.open('ovPhone'); phoneTab(tab || 'pad'); }
  };
  function phoneTab(tab) {
    $$('#phoneSeg button').forEach(function (b) { b.classList.toggle('on', b.dataset.p === tab); });
    var body = $('#phoneBody');
    if (tab === 'pad') {
      var keys = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']];
      body.innerHTML = '<div class="pad-wrap"><div class="pad-num">' + (padNum || '&nbsp;') + '</div><div class="pad">' + keys.map(function (k) { return '<button data-k="' + k[0] + '">' + k[0] + '<small>' + (k[1] || '&nbsp;') + '</small></button>'; }).join('') + '</div>' +
        '<div class="row-c pad-act"><button class="ib" data-k="del">⌫</button><button class="ib big green" data-k="call">' + NC.svg('call') + '</button><button class="ib" data-k="clr">C</button></div></div>';
    } else {
      body.innerHTML = '<div class="book"><div class="row-b" style="margin-bottom:1rem"><input class="search bookQ" style="margin:0" placeholder="Search contacts…"><button class="btn-neon sm" data-k="sync" style="margin-left:1rem">SYNC FROM PHONE</button></div><div class="book-list"></div></div>';
      if (!book || !book.length) book = NC.callJ('btBook') || [];
      var draw = function (qq) {
        qq = (qq || '').toLowerCase();
        $('.book-list', body).innerHTML = book.filter(function (c) { return !qq || c.name.toLowerCase().indexOf(qq) >= 0 || c.num.indexOf(qq) >= 0; }).slice(0, 200).map(function (c) {
          return '<div class="call" data-num="' + NC.esc(c.num) + '" data-name="' + NC.esc(c.name) + '"><div class="ct in">' + NC.svg('contacts') + '</div><div class="cn"><b>' + NC.esc(c.name) + '</b><small>' + NC.esc(c.num) + '</small></div><div class="cc">' + NC.svg('call') + '</div></div>';
        }).join('') || '<div class="muted" style="font-size:1.6rem;padding:2rem">' + (book.length ? 'No matches' : 'Phonebook is empty — sync it from the Bluetooth app') + '</div>';
      };
      draw(''); $('.bookQ', body).addEventListener('input', function (e) { draw(e.target.value); });
    }
  }
  function phoneSetup() {
    NC.longPress($('#phoneBody'), '.call', function (c) { if (pick != null) return; c._long = true; NC.fast.add(c.dataset.name, c.dataset.num); });
    $('#phoneSeg').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) phoneTab(b.dataset.p); });
    $('#phoneBody').addEventListener('click', function (e) {
      var b = e.target.closest('[data-k]'), c = e.target.closest('.call');
      if (c && c._long) { c._long = false; return; }
      if (c && pick != null) { picked(c.dataset.name, c.dataset.num); return; }
      if (c) { NC.overlay.close(); NC.phone.call(c.dataset.num, c.dataset.name); return; }
      if (!b) return; var k = b.dataset.k;
      if (k === 'sync') { NC.call('btCmd', 'sync'); book = null; NC.toast('contacts', 'Syncing phonebook', 'Accept the request on your phone if it asks; names appear when it finishes', 'p', { ms: 6000 }); setTimeout(function () { book = null; if (!$('#ovPhone').classList.contains('hidden')) phoneTab('book'); }, 15000); return; }
      if (k === 'del') padNum = padNum.slice(0, -1); else if (k === 'clr') padNum = ''; else if (k === 'call') { if (padNum && pick != null) { picked('', padNum); padNum = ''; return; } if (padNum) { NC.call('btDial', padNum); NC.overlay.close(); } return; } else if (padNum.length < 18) padNum += k;
      $('.pad-num').innerHTML = padNum || '&nbsp;';
    });
  }

  /* ================= OBD ================= */
  NC.obd = {
    connect: function () {
      var O = S().obd; if (!O.addr) { NC.settings.open('obd'); NC.toast('engine', 'Choose your OBD dongle', 'Pair it in the Bluetooth app → OBD (PIN 1234)', 'a'); return; }
      NC.call('obdConnect', O.addr);
    }
  };
  /* derived engine values */
  NC.eng = { fuelTxt: '--.-', fuelUnit: 'L/100', fuelFrac: 0, coolState: '', voltState: '', lph: 0 };
  function engineCalc() {
    var o = NC.st.obd, E = NC.eng, A = S().alerts, eg = S().engine;
    if (o.state !== 'live') { E.lph = 0; return; }
    var maf = o.maf;
    if ((maf == null || maf <= 0) && o.map && o.rpm) { // speed-density fallback
      maf = (o.map * 1000 * (eg.disp / 1000) * eg.ve * (o.rpm / 120) * 28.97) / (8.314 * ((o.iat || 25) + 273.15)) / 1000;
    }
    var afr = eg.fuel === 'diesel' ? 22 : 14.7, dens = eg.fuel === 'diesel' ? 832 : 745;
    E.lph = maf ? maf / afr / dens * 3600 : 0;
    var spd = NC.speedNow();
    if (spd > 5) { var l100 = E.lph / spd * 100; E.fuelTxt = l100 > 99 ? '99+' : l100.toFixed(1); E.fuelUnit = 'L/100'; E.fuelFrac = l100 / 20; }
    else { E.fuelTxt = E.lph.toFixed(1); E.fuelUnit = 'L/H'; E.fuelFrac = E.lph / 3; }
    E.coolState = o.cool >= A.hot.temp ? 'crit' : o.cool >= A.hot.temp - 6 ? 'warn' : o.cool < A.cold.temp ? 'cold' : 'good';
    var running = o.rpm > 400;
    E.voltState = (running ? o.volt < A.voltLow.run : o.volt < A.voltLow.off) ? 'warn' : o.volt > A.voltHigh.v ? 'crit' : 'good';
  }

  /* ================= trip computer ================= */
  NC.trip = { drive: { dist: 0, time: 0, fuel: 0, max: 0, start: Date.now() }, A: NC.load('tripA', { dist: 0, time: 0, fuel: 0, max: 0, since: Date.now() }), drivingFor: 0 };
  var lastTrip = Date.now(), tripSave = 0, lastD = null;
  function tripTick() {
    var now = Date.now(), dt = Math.min(5, (now - lastTrip) / 1000); lastTrip = now;
    var spd = NC.speedNow(), T = NC.trip, dd = spd / 3600 * dt, moving = spd > 2, running = NC.st.obd.state === 'live' && NC.st.obd.rpm > 400;
    // distance comes from the GPS counter in the background service; the old speed-based sum is only a fallback
    var D = NC.st.gps.drive;
    if (D) {
      if (!lastD || lastD.id !== D.id) {
        var kept = D.id ? NC.load('driveFuel', { id: 0 }) : { id: 0 }, same = kept.id === D.id && D.id;
        if (same) { T.drive.fuel += kept.fuel || 0; T.drive.max = Math.max(T.drive.max, kept.max || 0); }
        else if (lastD && lastD.id) { T.drive.fuel = 0; T.drive.max = 0; }
        dd = 0;
      } else dd = Math.max(0, D.m - lastD.m) / 1000;
      lastD = { id: D.id, m: D.m };
    }
    [T.drive, T.A].forEach(function (t) {
      t.dist += dd; if (moving || running) t.time += dt; t.fuel += NC.eng.lph / 3600 * dt; t.max = Math.max(t.max, spd);
    });
    if (D) { T.drive.dist = D.m / 1000; T.drive.time = D.s; }
    T.drivingFor = moving ? T.drivingFor + dt : Math.max(0, T.drivingFor - dt * 0.2);
    if (now - tripSave > 15000) { tripSave = now; NC.store('tripA', T.A); if (D && D.id) NC.store('driveFuel', { id: D.id, fuel: T.drive.fuel, max: T.drive.max }); }
  }
  function tripOverlay() {
    var T = NC.trip, g = NC.st.gps;
    function col(title, t, btn) {
      return '<div class="trip-col"><h3>' + title + (btn || '') + '</h3>' +
        '<div class="tr-row"><span>Distance</span><b>' + t.dist.toFixed(1) + '<small>KM</small></b></div>' +
        '<div class="tr-row"><span>Driving time</span><b>' + NC.fmtHM(t.time) + '</b></div>' +
        '<div class="tr-row"><span>Average speed</span><b>' + (t.time > 30 ? Math.round(t.dist / (t.time / 3600)) : '--') + '<small>KM/H</small></b></div>' +
        '<div class="tr-row"><span>Max speed</span><b>' + Math.round(t.max) + '<small>KM/H</small></b></div>' +
        '<div class="tr-row"><span>Fuel used</span><b>' + t.fuel.toFixed(2) + '<small>L</small></b></div>' +
        '<div class="tr-row"><span>Average fuel</span><b>' + (t.dist > 0.3 && t.fuel > 0 ? (t.fuel / t.dist * 100).toFixed(1) : '--.-') + '<small>L/100</small></b></div></div>';
    }
    $('#tripCols').innerHTML = col('THIS DRIVE', T.drive) + col('TRIP A', T.A, '<button class="btn-neon sm warn" id="rstA">RESET</button>') +
      '<div class="trip-col"><h3>POSITION</h3>' +
      '<div class="tr-row"><span>Heading</span><b>' + (g.fix ? NC.compass(g.brg) + ' ' + Math.round(g.brg) + '°' : '—') + '</b></div>' +
      '<div class="tr-row"><span>Altitude</span><b>' + (g.fix && g.alt != null ? Math.round(g.alt) : '--') + '<small>M</small></b></div>' +
      '<div class="tr-row"><span>GPS accuracy</span><b>' + (g.fix ? Math.round(g.acc || 0) : '--') + '<small>M</small></b></div>' +
      '<div class="tr-row"><span>Latitude</span><b style="font-size:1.6rem">' + (g.lat ? g.lat.toFixed(5) : '--') + '</b></div>' +
      '<div class="tr-row"><span>Longitude</span><b style="font-size:1.6rem">' + (g.lon ? g.lon.toFixed(5) : '--') + '</b></div>' +
      '<div class="tr-row"><span>Sunset</span><b style="font-size:1.8rem">' + sunStr() + '</b></div></div>';
    var r = $('#rstA'); if (r) r.addEventListener('click', function () { NC.confirm('Reset Trip A?', 'Distance, time and fuel for Trip A go back to zero.', 'RESET', function () { NC.trip.A = { dist: 0, time: 0, fuel: 0, max: 0, since: Date.now() }; NC.store('tripA', NC.trip.A); tripOverlay(); }); });
  }
  function sunStr() { var p = NC.lastPos; if (!p) return '--'; var s = NC.sunTimes(p.lat, p.lon); return s.set ? NC.clockStr(s.set) : '--'; }

  /* ================= alerts ================= */
  var alertState = {}, lastAlert = {};
  function fire(id, icon, title, text, col, opt) {
    opt = opt || {}; var cd = opt.cooldown || 60e3;
    if (lastAlert[id] && Date.now() - lastAlert[id] < cd) return;
    lastAlert[id] = Date.now(); NC.toast(icon, title, text, col, opt);
    if (opt.chime) NC.call('chime', opt.crit ? 'crit' : 'warn');
  }
  function edge(id, cond) { var prev = alertState[id]; alertState[id] = cond; return cond && !prev; }
  function alerts() {
    var A = S().alerts, o = NC.st.obd, live = o.state === 'live', spd = NC.speedNow(), lim = S().limits[S().limitIdx];
    if (A.overspeed.on && S().limitOn) {
      if (edge('over', spd > lim + A.overspeed.tol)) fire('over', 'speed', 'Speed limit ' + lim, Math.round(spd) + ' km/h', spd > lim + 10 ? 'd' : 'a', { chime: A.overspeed.chime, cooldown: 20e3, crit: spd > lim + 10 });
    }
    if (live) {
      if (A.hot.on && edge('hot', o.cool >= A.hot.temp)) fire('hot', 'temp', 'Engine hot', 'Coolant ' + Math.round(o.cool) + '°C — pull over safely if it keeps rising', 'd', { crit: true, chime: A.hot.chime, ms: 9000 });
      var running = o.rpm > 400;
      if (A.voltLow.on && edge('vlow', o.volt > 5 && (running ? o.volt < A.voltLow.run : o.volt < A.voltLow.off))) fire('vlow', 'batt', running ? 'Charging voltage low' : 'Battery low', o.volt.toFixed(1) + ' V — check alternator / battery', 'a', { chime: A.voltLow.chime, cooldown: 300e3 });
      if (A.voltHigh.on && edge('vhigh', o.volt > A.voltHigh.v)) fire('vhigh', 'batt', 'Over-voltage', o.volt.toFixed(1) + ' V — regulator fault?', 'd', { chime: A.voltHigh.chime, crit: true });
      if (A.overrev.on && edge('rev', o.rpm > S().gauge.redline)) fire('rev', 'engine', 'Over-rev', Math.round(o.rpm) + ' RPM', 'd', { chime: A.overrev.chime, cooldown: 10e3 });
      if (A.shift.on && A.shift.chime && edge('shift', o.rpm >= A.shift.rpm)) NC.call('chime', 'shift');
      if (A.mil.on && edge('mil', !!o.mil)) fire('mil', 'engine', 'Check engine light', (o.dtcN || 'Some') + ' fault code(s) stored — tap for details', 'a', { chime: A.mil.chime, onTap: function () { NC.overlay.open('ovEngine'); }, ms: 8000 });
      if (A.iat.on && edge('iat', o.iat >= A.iat.temp)) fire('iat', 'temp', 'Intake air hot', Math.round(o.iat) + '°C', 'a', { chime: A.iat.chime });
      if (A.cold.on && edge('coldrev', o.cool < A.cold.temp && o.rpm > 3500)) fire('coldrev', 'snow', 'Engine still cold', 'Go easy until ' + A.cold.temp + '°C', 'p', { cooldown: 120e3 });
    }
    if (A.obdLost.on && edge('lost', alertState.wasLive && o.state !== 'live')) fire('lost', 'engine', 'OBD link lost', 'Reconnecting…', 'a', { chime: A.obdLost.chime });
    alertState.wasLive = live;
    if (A.fatigue.on && edge('fatigue', NC.trip.drivingFor > A.fatigue.mins * 60)) fire('fatigue', 'coffee', 'Time for a break', 'You have been driving for ' + Math.round(NC.trip.drivingFor / 60) + ' min', 'a', { chime: A.fatigue.chime, ms: 10000, cooldown: 30 * 60e3 });
  }

  /* ================= night + weather ================= */
  NC.lastPos = NC.load('lastPos', null);
  function night() {
    var N = S().night, p = NC.lastPos, dark = N.mode === 'on' ? true : N.mode === 'off' ? false : NC.isDark(p && p.lat, p && p.lon);
    if (document.body.classList.contains('night') !== dark) { document.body.classList.toggle('night', dark); NC.applyLook(); }
  }
  var wxAt = 0;
  function weather(force) {
    var p = NC.lastPos; if (!p) return;
    if (!force && Date.now() - wxAt < 30 * 60e3) return; wxAt = Date.now();
    NC.call('weather', String(p.lat), String(p.lon));
  }
  NC.on('native:weather', function (w) { if (!w || w.temp == null) return; NC.weather = w; NC.store('weather', w); tick(true); });
  NC.weather = NC.load('weather', null);

  /* ================= overlays ================= */
  NC.overlay = {
    open: function (id) {
      $$('.overlay').forEach(function (o) { o.classList.add('hidden'); });
      $('#' + id).classList.remove('hidden');
      if (id === 'ovApps') renderApps('');
      if (id === 'ovEngine') engineOverlay();
      if (id === 'ovTrip') tripOverlay();
    },
    close: function () { var any = false; $$('.overlay').forEach(function (o) { if (!o.classList.contains('hidden')) any = true; o.classList.add('hidden'); }); if (!$('#modal').classList.contains('hidden')) { $('#modal').classList.add('hidden'); any = true; } return any; },
    isOpen: function () { return $$('.overlay').some(function (o) { return !o.classList.contains('hidden'); }); }
  };
  window.NC_back = function () { if (NC.intro.running()) { NC.intro.finish(); return 'true'; } return NC.overlay.close() ? 'true' : 'false'; };
  NC.confirm = function (title, text, ok, cb) {
    var m = $('#modal'), b = $('#modalBox');
    b.innerHTML = '<h3>' + NC.esc(title) + '</h3><p style="font-size:1.7rem;color:rgba(var(--tx),.75)">' + NC.esc(text) + '</p><div class="modal-btns"><button class="btn-neon" data-x="0">CANCEL</button><button class="btn-neon warn" data-x="1">' + NC.esc(ok) + '</button></div>';
    m.classList.remove('hidden');
    b.onclick = function (e) { var x = e.target.closest('[data-x]'); if (!x) return; m.classList.add('hidden'); if (x.dataset.x === '1') cb(); };
  };

  function renderApps(qq) {
    qq = (qq || '').toLowerCase();
    $('#appGrid').innerHTML = NC.apps.filter(function (a) { return !qq || a.label.toLowerCase().indexOf(qq) >= 0; }).map(function (a) {
      return '<button class="sc app" data-pkg="' + NC.esc(a.pkg) + '"><div class="ic"><img src="' + NC.iconUrl(a.pkg) + '" onerror="this.style.opacity=0"></div><span>' + NC.esc(a.label) + '</span></button>';
    }).join('');
  }
  function appsSetup() {
    $('#appSearch').addEventListener('input', function (e) { renderApps(e.target.value); });
    $('#appGrid').addEventListener('click', function (e) { var b = e.target.closest('.app'); if (!b || b._long) { if (b) b._long = false; return; } NC.call('launch', b.dataset.pkg); NC.overlay.close(); });
    NC.longPress($('#appGrid'), '.app', function (b) {
      b._long = true; var sc = S().shortcuts, pkg = b.dataset.pkg;
      if (sc.some(function (x) { return x.pkg === pkg; })) { NC.toast('dock', 'Already in Shortcuts', NC.appLabel(pkg), 'p'); return; }
      if (sc.length >= 6) sc.pop(); sc.unshift({ t: 'app', pkg: pkg }); NC.save(); NC.toast('dock', 'Added to Shortcuts', NC.appLabel(pkg), 'ok');
    });
  }

  function engineOverlay() { if (NC.obdPage) NC.obdPage.render(); }

  function dtcSetup() {
    $('#btnReadDtc').addEventListener('click', function () { $('#dtcList').innerHTML = '<div class="muted">Reading…</div>'; NC.call('obdDtc'); });
    $('#btnClearDtc').addEventListener('click', function () {
      NC.confirm('Clear trouble codes?', 'This turns off the check-engine light and resets readiness monitors. Only do it after the fault is fixed, with the engine off and ignition on.', 'CLEAR', function () { $('#dtcList').innerHTML = '<div class="muted">Clearing…</div>'; NC.call('obdClear'); });
    });
    NC.on('native:dtc', function (d) {
      if (!d || !d.ok) { $('#dtcList').innerHTML = '<div class="muted">' + NC.esc((d && d.msg) || 'No answer from the ECU') + '</div>'; return; }
      var h = '';
      (d.stored || []).forEach(function (c) { h += '<div class="dtc"><code>' + c + '</code><div>' + NC.esc(NC.dtcDesc(c)) + '<small>STORED</small></div></div>'; });
      (d.pending || []).forEach(function (c) { h += '<div class="dtc pend"><code>' + c + '</code><div>' + NC.esc(NC.dtcDesc(c)) + '<small>PENDING</small></div></div>'; });
      $('#dtcList').innerHTML = h || '<div class="muted" style="color:rgb(var(--ok))">' + (d.cleared ? 'Codes cleared.' : 'No trouble codes stored.') + '</div>';
    });
  }

  /* ================= polling ================= */
  function pollFast() {
    var g = NC.callJ('gps'); if (g) NC.st.gps = g;
    var o = NC.callJ('obd'); if (o) NC.st.obd = o;
    var r = NC.callJ('radio'); if (r) { NC.st.radio = r; strip(); }
    NC.bg.speed = NC.speedNow();
    if (g && g.lat != null && (!NC.lastPos || Math.abs(NC.lastPos.lat - g.lat) + Math.abs(NC.lastPos.lon - g.lon) > 0.05)) {
      NC.lastPos = { lat: g.lat, lon: g.lon }; NC.store('lastPos', NC.lastPos); weather(true);
    }
  }
  /* strip above the dial: RDS while the radio plays, navigation while Maps guides (both: two rows) */
  var stripKey = '';
  function strip() {
    var r = NC.st.radio || {}, n = NC.st.nav || {}, radioOn = !!(r.ok && r.on), navOn = !!n.active;
    var el = $('#topStrip'), show = radioOn || navOn;
    if (NC.topStripOn !== show) { NC.topStripOn = show; el.classList.toggle('hidden', !show); NC.emit('frame'); }
    if (!show) { stripKey = ''; return; }
    var pre = null; NC.S.radio.presets.forEach(function (p) { if (p.f && r.freq && Math.abs(parseFloat(String(p.f).replace(',', '.')) - r.freq) < 0.05) pre = p; });
    var rps = r.ps && !/^preset[\s_-]*\d+$/i.test(r.ps) ? r.ps : '';
    var ps = rps || (pre && pre.n) || (r.freq ? r.freq.toFixed(1) + ' FM' : 'FM'), rt = r.rt || (r.freq ? r.freq.toFixed(1) + ' MHz' : '');
    var key = radioOn + '|' + navOn + '|' + ps + '|' + rt + '|' + n.text + '|' + n.sub + '|' + n.iconV;
    if (key === stripKey) return; stripKey = key;
    el.classList.toggle('both', radioOn && navOn);
    $('.ts-radio', el).classList.toggle('hidden', !radioOn); $('.ts-nav', el).classList.toggle('hidden', !navOn);
    if (radioOn) {
      $('.ts-ps', el).textContent = ps;
      var rb = $('.ts-radio', el); rb.style.width = '';
      var box = $('.ts-rt', el), sp = box.firstChild; sp.textContent = rt;
      // 10% wider than its content, within the strip
      rb.style.width = Math.min(rb.offsetWidth * 1.1, $('.ts-in', el).clientWidth - 4) + 'px';
      // long radio text: a second (then a third) line when the strip has it to itself; it only scrolls if that isn't enough
      box.classList.remove('scroll', 'two', 'three'); rb.classList.remove('multi');
      if (!navOn && sp.offsetWidth > box.clientWidth) {
        rb.classList.add('multi'); box.classList.add('two');
        if (sp.offsetHeight > box.clientHeight + 2) { box.classList.add('three'); if (sp.offsetHeight > box.clientHeight + 2) { box.classList.remove('two', 'three'); rb.classList.remove('multi'); } }
      }
      if (!box.classList.contains('two') && sp.offsetWidth > box.clientWidth) { box.classList.add('scroll'); sp.style.setProperty('--mq', (box.clientWidth - sp.offsetWidth) + 'px'); }
    }
    if (navOn) {
      $('.ts-road', el).textContent = n.text || n.title || '';
      $('.ts-eta', el).textContent = (n.sub || '').split(/\s*[·•|]\s*/).filter(Boolean).join('  ·  ');
      var a = $('.ts-arw', el); a.style.backgroundImage = n.iconV ? 'url("' + NC.ORIGIN + 'navicon?v=' + n.iconV + '")' : ''; a.innerHTML = n.iconV ? '' : NC.svg('nav');
    }
  }
  /* call screen: big, centred; the unit's own small call bar can't be hidden from here */
  function callScreen(bt) {
    var c = bt && bt.call, inCall = !!(c && c.state > 0), ov = $('#callOv');
    ov.classList.toggle('hidden', !inCall); if (!inCall) return;
    var ringing = c.state === 3;
    ov.classList.toggle('ringing', ringing);
    $('.cl-st', ov).textContent = ringing ? 'INCOMING CALL' : c.state === 2 ? 'CALLING…' : 'ON CALL';
    $('.cl-who', ov).textContent = c.name || c.num || 'Unknown';
    $('.cl-num', ov).textContent = c.name ? (c.num || '') : '';
    $('.cl-tm', ov).textContent = c.talk ? NC.fmtTime(c.talk) : '';
    $('.cl-b.ans', ov).classList.toggle('hidden', !ringing);
  }
  function pollMedia() {
    var m = NC.callJ('media'); if (m) { m.ts = Date.now(); NC.st.media = m; NC.viz.playing = !!m.playing; NC.viz.setArt(m.artUrl || (m.artV ? NC.ORIGIN + 'art?v=' + m.artV : '')); }
    var b = NC.callJ('bt'); if (b) { NC.st.bt = b; callScreen(b); }
    var n = NC.callJ('nav'); if (n) NC.st.nav = n;
  }
  function pollSlow() { var h = NC.callJ('btHistory'); if (h) NC.st.btHist = h; }

  var lastTick = 0;
  function tick(force) {
    if (!force && Date.now() - lastTick < 200) return; lastTick = Date.now();
    var st = NC.st;
    engineCalc();
    ['L', 'R'].forEach(function (s) { var H = halves[s]; if (!H) return; for (var i = 0; i < H.ups.length; i++) if (i === H.i) { try { H.ups[i](st); } catch (e) { console.error(e); } } });
    if (dial.ups[dial.i]) try { dial.ups[dial.i](st); } catch (e) { console.error(e); }
  }
  NC.tick = tick; NC.halvesRef = halves; NC.dialRef = dial;

  /* ================= intro / wake ================= */
  function maybeIntro(kind) {
    var I = S().intro;
    if (I.when === 'off' || (I.when === 'cold' && kind !== 'cold')) { document.body.classList.remove('booting'); return; }
    NC.introStatus = { gps: NC.st.gps.fix ? 'LOCK' : 'SEARCHING', obd: S().obd.addr ? 'LINKING' : 'STANDBY', mcu: 'MTCE  OK' };
    NC.intro.play();
  }
  NC.on('native:wake', function () { NC.overlay.close(); maybeIntro('wake'); });
  NC.on('native:home', function () { if (!NC.overlay.close()) { dial.manualAt = 0; smartDial(); } });
  NC.on('native:nav', function (n) { if (n) { NC.st.nav = n; tick(true); strip(); } });
  NC.on('native:bt', function (b) { if (b) { NC.st.bt = b; tick(true); } });
  NC.on('native:perms', function () { if (!$('#ovSettings').classList.contains('hidden')) NC.settings.open(); });
  /* actions mapped to wheel keys in Settings → Wheel keys */
  NC.on('native:keyaction', function (k) {
    var a = k && k.a;
    if (a === 'dialnext') { dial.manualAt = Date.now(); dial.go(dial.i + 1); }
    else if (a === 'radio') NC.radioFocus();
    else if (a === 'music') NC.music.open();
  });

  /* ================= boot ================= */
  function boot() {
    loadApps();
    NC.bg.init($('#bg')); NC.frameLayer.init($('#frame'));
    menu(); phoneSetup(); appsSetup(); dtcSetup();
    $$('[data-close]').forEach(function (b) { b.addEventListener('click', function () { NC.overlay.close(); }); });
    buildDial(); dialGestures(); rebuildHalves();
    NC.on('resize', layout);
    NC.on('rebuild', function () { buildDial(); rebuildHalves(); });
    NC.intro.init();
    $('.cl-b.ans').innerHTML = NC.svg('call'); $('.cl-b.hang').innerHTML = NC.svg('hang');
    $('#callOv').addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (b) { NC.call('btCmd', b.dataset.c); setTimeout(pollMedia, 300); } });
    if (S().compatRender) NC.call('setCompat', '1');
    NC.settings.pushKeys();   // key map + preset frequencies for the native radio keys
    pollFast(); pollMedia(); pollSlow(); night(); weather(true);
    setInterval(pollFast, 300);
    setInterval(pollMedia, 1000);
    setInterval(pollSlow, 10000);
    setInterval(function () { tripTick(); alerts(); smartDial(); }, 1000);
    setInterval(function () { night(); weather(false); }, 60e3);
    NC.frame(function () { tick(false); });
    if (S().obd.auto && S().obd.addr) setTimeout(NC.obd.connect, 1500);
    setTimeout(function () {
      var p = NC.callJ('perms') || {};
      if (p.notif === false) NC.toast('music', 'Notification access is off', 'Needed to show what\'s playing and Google Maps directions', 'a', { ms: 12000, btn: 'ALLOW', onTap: function () { NC.call('perm', 'notif'); } });
    }, 9000);
    var wk = NC.call('wake') || 'cold';
    maybeIntro(wk);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { NC.frameLayer.redraw(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
