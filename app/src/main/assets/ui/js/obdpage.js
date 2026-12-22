/* ============================================================
   DARTH LAUNCHER — OBD page (full screen, opened from the OBD
   button, the Engine panel/page and the check-engine alert).
   Tabs: LIVE (gauges + chosen tiles) · FUEL MIX (trims graph)
         HEALTH (codes, readiness) · PERFORMANCE (power, 0–100, G)
   ============================================================ */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };

  function obd() { return NC.st.obd || {}; }
  function live() { return obd().state === 'live'; }
  function x(k) { var e = obd().ext; return e && e[k] != null ? e[k] : null; }
  function price() { return +((NC.S.obd || {}).price) || 0; }
  function hpNow() { var o = obd(); return o.maf != null ? o.maf * 1.3 : null; }   // ≈1.3 hp per g/s of air on a petrol engine
  function fuelL100() { var o = obd(), l = NC.eng.lph; if (!live() || !l) return null; var s = o.spd || 0; return s > 5 ? l / s * 100 : null; }

  var FUELSYS = { 1: 'Open · warming up', 2: 'Closed loop', 4: 'Open · load / decel', 8: 'Open · fault', 16: 'Closed · sensor fault' };
  function hms(s) { s = Math.round(s); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? h + ':' + ('0' + m).slice(-2) + 'h' : m + ':' + ('0' + s % 60).slice(-2); }

  /* every value the page can show: label, unit, decimals, getter */
  var M = NC.OBD_METRICS = {
    rpm:     { l: 'RPM', u: '', d: 0, g: function (o) { return o.rpm; } },
    spd:     { l: 'SPEED', u: 'KM/H', d: 0, g: function (o) { return o.spd; } },
    cool:    { l: 'COOLANT', u: '°C', d: 0, g: function (o) { return o.cool; } },
    iat:     { l: 'INTAKE AIR', u: '°C', d: 0, g: function (o) { return o.iat; } },
    load:    { l: 'ENGINE LOAD', u: '%', d: 0, g: function (o) { return o.load; } },
    thr:     { l: 'THROTTLE', u: '%', d: 0, g: function (o) { return o.thr; } },
    maf:     { l: 'AIR FLOW', u: 'G/S', d: 1, g: function (o) { return o.maf; } },
    map:     { l: 'INTAKE PRESS.', u: 'KPA', d: 0, g: function (o) { return o.map; } },
    volt:    { l: 'BATTERY', u: 'V', d: 1, g: function (o) { return o.volt; } },
    fuel:    { l: 'FUEL NOW', u: 'L/100', d: 1, g: function () { return fuelL100(); } },
    lph:     { l: 'FUEL FLOW', u: 'L/H', d: 2, g: function () { return live() ? NC.eng.lph : null; } },
    hp:      { l: 'POWER EST.', u: 'HP', d: 0, g: function () { return hpNow(); } },
    cost:    { l: 'COST NOW', u: '€/KM', d: 3, g: function () { var f = fuelL100(); return f != null && price() ? f * price() / 100 : null; } },
    tripCost:{ l: 'DRIVE COST', u: '€', d: 2, g: function () { return price() && NC.trip ? NC.trip.drive.fuel * price() : null; } },
    stft:    { l: 'SHORT TRIM', u: '%', d: 1, g: function () { return x('stft'); } },
    ltft:    { l: 'LONG TRIM', u: '%', d: 1, g: function () { return x('ltft'); } },
    o2s1:    { l: 'O2 SENSOR 1', u: 'V', d: 2, g: function () { return x('o2s1'); } },
    o2s2:    { l: 'O2 SENSOR 2', u: 'V', d: 2, g: function () { return x('o2s2'); } },
    afr:     { l: 'TARGET AFR', u: ':1', d: 1, g: function () { var v = x('lambda'); return v != null ? v * 14.7 : null; } },
    loop:    { l: 'FUEL SYSTEM', u: '', d: 0, txt: true, g: function () { var v = x('fuelsys'); return v != null ? (FUELSYS[v] || '—') : null; } },
    timing:  { l: 'TIMING ADV.', u: '°', d: 1, g: function () { return x('timing'); } },
    absLoad: { l: 'ABS. LOAD', u: '%', d: 0, g: function () { return x('absLoad'); } },
    relThr:  { l: 'REL. THROTTLE', u: '%', d: 0, g: function () { return x('relThr'); } },
    pedal:   { l: 'PEDAL', u: '%', d: 0, g: function () { return x('pedal'); } },
    baro:    { l: 'BAROMETRIC', u: 'KPA', d: 0, g: function () { return x('baro'); } },
    ecuV:    { l: 'ECU VOLTAGE', u: 'V', d: 2, g: function () { return x('ecuV'); } },
    ambient: { l: 'OUTSIDE AIR', u: '°C', d: 0, g: function () { return x('ambient'); } },
    fuelLvl: { l: 'FUEL LEVEL', u: '%', d: 0, g: function () { return x('fuelLvl'); } },
    catT:    { l: 'CATALYST', u: '°C', d: 0, g: function () { return x('catT'); } },
    runtime: { l: 'RUN TIME', u: '', d: 0, txt: true, g: function () { var v = x('runtime'); return v != null ? hms(v) : null; } },
    distMil: { l: 'KM WITH MIL ON', u: 'KM', d: 0, g: function () { return x('distMil'); } },
    distClr: { l: 'KM SINCE CLEAR', u: 'KM', d: 0, g: function () { return x('distClr'); } },
    warmups: { l: 'WARM-UPS', u: '', d: 0, g: function () { return x('warmups'); } }
  };
  NC.OBD_DEFAULT = ['load', 'thr', 'iat', 'volt', 'maf', 'timing', 'stft', 'ltft', 'fuel', 'hp', 'cost', 'fuelLvl'];
  var FUEL_TILES = ['stft', 'ltft', 'o2s1', 'o2s2', 'loop', 'afr', 'fuel', 'lph', 'cost', 'tripCost'];
  var HEALTH_TILES = ['distMil', 'distClr', 'warmups', 'runtime', 'volt', 'ecuV', 'cool', 'catT'];
  var PERF_TILES = ['rpm', 'spd', 'load', 'absLoad', 'thr', 'pedal', 'relThr', 'baro'];

  /* ---------- min / max for this drive ---------- */
  var stats = {}, wasLive = false;
  function resetStats() { stats = {}; peak = { hp: 0, g: 0, brake: 0 }; }
  function sample() {
    var o = obd(), on = live();
    if (on && !wasLive) resetStats();               // new connection = new drive
    wasLive = on;
    if (!on) return;
    for (var k in M) {
      if (M[k].txt) continue;
      var v = M[k].g(o); if (v == null || isNaN(v)) continue;
      var s = stats[k] || (stats[k] = { min: v, max: v });
      if (v < s.min) s.min = v; if (v > s.max) s.max = v;
    }
    graphPush(x('stft'), x('ltft'), x('o2s1'));
    perfTick(o);
  }

  /* ---------- fuel-mix graph: last ~60 s ---------- */
  var G = { a: [], b: [], c: [] }, GN = 200;
  function graphPush(a, b, c) { G.a.push(a); G.b.push(b); G.c.push(c); if (G.a.length > GN) { G.a.shift(); G.b.shift(); G.c.shift(); } }
  function drawGraph() {
    var cv = $('#obdGraph'), f = NC.fitCanvas(cv), w = f.w, h = f.h, d = f.dpr, c = cv.getContext('2d'), C = NC.col;
    c.clearRect(0, 0, w, h);
    var pad = 8 * d, mid = h / 2;
    c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 1;
    [-20, -10, 0, 10, 20].forEach(function (p) { var y = mid - p / 25 * (h / 2 - pad); c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); });
    c.fillStyle = 'rgba(255,255,255,.35)'; c.font = (11 * d) + 'px Txt';
    c.fillText('+20%', 4 * d, mid - 20 / 25 * (h / 2 - pad) - 3 * d); c.fillText('−20%', 4 * d, mid + 20 / 25 * (h / 2 - pad) - 3 * d); c.fillText('0', 4 * d, mid - 3 * d);
    function line(arr, col, toY) {
      c.strokeStyle = col; c.lineWidth = 2.2 * d; c.beginPath(); var st = false;
      for (var i = 0; i < arr.length; i++) {
        if (arr[i] == null) { st = false; continue; }
        var X = w - (arr.length - 1 - i) / (GN - 1) * w, Y = toY(arr[i]);
        if (!st) { c.moveTo(X, Y); st = true; } else c.lineTo(X, Y);
      }
      c.stroke();
    }
    var trim = function (v) { return mid - NC.clamp(v, -25, 25) / 25 * (h / 2 - pad); };
    line(G.c, NC.rgba(C.ok, 0.75), function (v) { return h - pad - NC.clamp(v, 0, 1.1) / 1.1 * (h - pad * 2); });
    line(G.b, C.a, trim);
    line(G.a, C.p, trim);
  }

  /* ---------- performance: power, 0–100, G ---------- */
  var peak = { hp: 0, g: 0, brake: 0 }, run100 = { st: 'idle', t0: 0, last: null }, gEma = 0, lastV = null, lastT = 0;
  function perfTick(o) {
    var now = Date.now(), v = o.spd != null ? o.spd : NC.speedNow(), hp = hpNow();
    if (hp != null && hp > peak.hp) peak.hp = hp;
    // longitudinal G from the speed change (OBD speed is whole km/h a few times a second, so it is smoothed)
    if (lastV != null && now - lastT > 150) {
      var a = (v - lastV) / 3.6 / ((now - lastT) / 1000) / 9.81;
      gEma += (NC.clamp(a, -1.2, 1.2) - gEma) * 0.35;
      if (gEma > peak.g) peak.g = gEma; if (-gEma > peak.brake) peak.brake = -gEma;
      lastV = v; lastT = now;
    } else if (lastV == null) { lastV = v; lastT = now; }
    // 0–100 timer: arm when stopped, start on the first movement, stop at 100
    if (v < 1) { if (run100.st !== 'armed') run100.st = 'armed'; }
    else if (run100.st === 'armed') { run100.st = 'run'; run100.t0 = now; }
    if (run100.st === 'run') {
      if (v >= 100) {
        run100.last = (now - run100.t0) / 1000; run100.st = 'done';
        var S = NC.S.obd; if (!S.best100 || run100.last < S.best100) { S.best100 = +run100.last.toFixed(1); NC.save(); NC.toast('engine', 'New best 0–100', run100.last.toFixed(1) + ' s', 'ok'); }
      } else if (now - run100.t0 > 40000) run100.st = 'idle';
    }
  }
  function drawG() {
    var cv = $('#pfG'), f = NC.fitCanvas(cv), w = f.w, h = f.h, d = f.dpr, c = cv.getContext('2d'), C = NC.col;
    c.clearRect(0, 0, w, h);
    var cx = w / 2, R = Math.min(w / 2, h) - 10 * d, cy = h - 4 * d;
    c.lineWidth = 12 * d; c.lineCap = 'round';
    c.strokeStyle = 'rgba(255,255,255,.08)'; c.beginPath(); c.arc(cx, cy, R, Math.PI, 0); c.stroke();
    var frac = NC.clamp(gEma / 0.6, -1, 1), a0 = -Math.PI / 2, a1 = a0 + frac * Math.PI / 2;
    c.strokeStyle = gEma >= 0 ? C.p : C.d; c.beginPath(); c.arc(cx, cy, R, Math.min(a0, a1), Math.max(a0, a1)); c.stroke();
    c.fillStyle = '#fff'; c.font = '700 ' + (30 * d) + 'px Orb'; c.textAlign = 'center';
    c.fillText((gEma >= 0 ? '+' : '−') + Math.abs(gEma).toFixed(2), cx, cy - R * 0.35);
    c.font = (12 * d) + 'px Orb'; c.fillStyle = 'rgba(255,255,255,.5)'; c.fillText('G', cx, cy - R * 0.1);
  }

  /* ---------- round gauges ---------- */
  function gauge(cv, v, lo, hi, label, unit, warn) {
    var f = NC.fitCanvas(cv), w = f.w, h = f.h, d = f.dpr, c = cv.getContext('2d'), C = NC.col;
    c.clearRect(0, 0, w, h);
    var R = Math.min(w, h) / 2 - 10 * d, cx = w / 2, cy = h / 2 + 6 * d, A0 = Math.PI * 0.75, A1 = Math.PI * 2.25;
    c.lineCap = 'round'; c.lineWidth = 11 * d;
    c.strokeStyle = 'rgba(255,255,255,.07)'; c.beginPath(); c.arc(cx, cy, R, A0, A1); c.stroke();
    if (warn != null) { c.strokeStyle = NC.rgba(C.d, 0.35); c.beginPath(); c.arc(cx, cy, R, A0 + (warn - lo) / (hi - lo) * (A1 - A0), A1); c.stroke(); }
    if (v != null && !isNaN(v)) {
      var fr = NC.clamp((v - lo) / (hi - lo), 0, 1), hot = warn != null && v >= warn;
      var gr = c.createLinearGradient(cx - R, 0, cx + R, 0); gr.addColorStop(0, NC.rgba(C.p, 0.6)); gr.addColorStop(1, hot ? C.d : C.p);
      c.strokeStyle = gr; c.shadowColor = hot ? C.d : C.p; c.shadowBlur = 14 * d * NC.glowK();
      c.beginPath(); c.arc(cx, cy, R, A0, A0 + fr * (A1 - A0)); c.stroke(); c.shadowBlur = 0;
    }
    c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = '700 ' + Math.round(R * 0.42) + 'px Orb';
    c.fillText(v == null || isNaN(v) ? '--' : Math.round(v), cx, cy + R * 0.12);
    c.font = Math.round(R * 0.14) + 'px Orb'; c.fillStyle = NC.rgba(C.p, 0.9); c.fillText(unit, cx, cy + R * 0.38);
    c.fillStyle = 'rgba(255,255,255,.55)'; c.fillText(label, cx, cy + R * 0.75);
  }

  /* ---------- tiles ---------- */
  function fmt(m, v) { if (v == null || (typeof v === 'number' && isNaN(v))) return '--'; return m.txt ? v : (+v).toFixed(m.d); }
  function tiles(el, ids, withStats) {
    var o = obd(), h = '';
    ids.forEach(function (id) {
      var m = M[id]; if (!m) return;
      var v = live() || id === 'tripCost' ? m.g(o) : null, s = stats[id];
      h += '<div class="ot' + (v == null ? ' na' : '') + (m.txt ? ' otx' : '') + '"><span>' + m.l + '</span><b>' + fmt(m, v) + '<small>' + m.u + '</small></b>' +
        (withStats && s && !m.txt ? '<i>' + fmt(m, s.min) + ' · ' + fmt(m, s.max) + '</i>' : '') + '</div>';
    });
    if (el._h !== h) { el._h = h; el.innerHTML = h; }
  }

  /* ---------- render whichever tab is showing ---------- */
  var tab = 'live';
  function render() {
    var ov = $('#ovEngine'); if (!ov || ov.classList.contains('hidden')) return;
    var o = obd(), on = live(), S = NC.S;
    var c = $('#obdChip2'); c.textContent = on ? 'LIVE · ' + (o.proto || 'OBD-II') : (o.state || 'OFF').toUpperCase(); c.className = 'chip ' + (on ? 'live' : '');
    var rec = o.rec || {}, rb = $('#obdRec'); rb.classList.toggle('on', !!rec.on); rb.textContent = rec.on ? '■ STOP · ' + rec.rows : '● REC';
    if (tab === 'live') {
      gauge($('#obdG1'), on ? o.rpm : null, 0, S.gauge.rpmMax || 7000, 'RPM', '', S.alerts.shift.rpm);
      gauge($('#obdG2'), on ? o.spd : null, 0, 200, 'SPEED', 'KM/H', null);
      gauge($('#obdG3'), on ? o.cool : null, 40, 120, 'COOLANT', '°C', S.alerts.hot ? S.alerts.hot.temp : 105);
      tiles($('#obdTiles'), (S.obd.items && S.obd.items.length ? S.obd.items : NC.OBD_DEFAULT), true);
    } else if (tab === 'fuel') {
      drawGraph(); tiles($('#obdFuelTiles'), FUEL_TILES, true);
    } else if (tab === 'health') {
      var mil = $('#milState');
      mil.className = 'mil ' + (on ? (o.mil ? 'on' : 'okk') : ''); mil.innerHTML = NC.svg('engine') + (on ? (o.mil ? 'Check-engine light ON · ' + (o.dtcN || '?') + ' code(s)' : 'Check-engine light off') : 'Connect OBD to read codes');
      var mon = on && o.mon ? o.mon : [], done = mon.filter(function (m) { return m.done; }).length;
      $('#obdMonSum').textContent = mon.length ? done + ' / ' + mon.length + ' ready' + (done === mon.length ? ' · emissions test OK' : '') : '';
      var mh = mon.map(function (m) { return '<div class="mo ' + (m.done ? 'ok' : 'no') + '"><i></i>' + NC.esc(m.n) + '<small>' + (m.done ? 'READY' : 'NOT READY') + '</small></div>'; }).join('') || '<div class="muted">' + (on ? 'Reading…' : 'Connect OBD') + '</div>';
      var me = $('#obdMon'); if (me._h !== mh) { me._h = mh; me.innerHTML = mh; }
      tiles($('#obdHealthTiles'), HEALTH_TILES, false);
    } else if (tab === 'perf') {
      var hp = on ? hpNow() : null;
      $('#pfHp').textContent = hp != null ? Math.round(hp) : '--';
      $('#pfHpPeak').textContent = peak.hp ? 'Peak this drive: ' + Math.round(peak.hp) + ' hp' : (on && o.maf == null ? 'Needs the air-flow (MAF) sensor' : '');
      var st = run100.st, b100 = S.obd.best100;
      $('#pf100').textContent = st === 'run' ? ((Date.now() - run100.t0) / 1000).toFixed(1) : run100.last != null ? run100.last.toFixed(1) : '--.-';
      $('#pf100St').textContent = st === 'armed' ? 'Ready · timing starts when you move' : st === 'run' ? 'Timing…' : st === 'done' ? 'Done · stop to arm again' : 'Stop the car to arm the timer';
      $('#pf100Best').textContent = b100 ? 'Best: ' + b100.toFixed(1) + ' s' : '';
      drawG(); $('#pfGPeak').textContent = 'Peak +' + peak.g.toFixed(2) + ' g  ·  braking −' + peak.brake.toFixed(2) + ' g';
      tiles($('#obdPerfTiles'), PERF_TILES, true);
    }
  }

  function setTab(t) {
    tab = t;
    Array.prototype.forEach.call(document.querySelectorAll('#obdTabs button'), function (b) { b.classList.toggle('on', b.dataset.t === t); });
    Array.prototype.forEach.call(document.querySelectorAll('.obd-tab'), function (p) { p.classList.toggle('hidden', p.dataset.t !== t); });
    $('#obdTiles')._h = $('#obdFuelTiles')._h = $('#obdHealthTiles')._h = $('#obdPerfTiles')._h = null;
    render();
  }

  NC.obdPage = { render: render, reset: resetStats, tab: setTab };

  document.addEventListener('DOMContentLoaded', function () {
    $('#obdTabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setTab(b.dataset.t); });
    $('#obdRec').addEventListener('click', function () {
      var on = !(obd().rec || {}).on, f = NC.call('obdRecord', on ? '1' : '0') || '';
      if (f === 'ask') { NC.toast('engine', 'Allow storage access', 'So drive logs can go to your Download folder — then tap REC again', 'a', { ms: 8000 }); return; }
      var where = function (p) { return p.indexOf('/Download/') >= 0 ? p.replace(/^.*\/Download\//, 'Download/') : p.replace(/^.*\/Android\//, 'Android/'); };
      if (on) NC.toast('engine', 'Recording the drive', 'Saving to ' + where(f).replace(/[^\/]*$/, '') + ' — tap REC again to stop', 'ok', { ms: 6000 });
      else NC.toast('engine', 'Recording saved', where(f), 'p', { ms: 8000 });
      setTimeout(render, 300);
    });
    // long-press the tiles to reset min / max
    NC.longPress($('#obdTiles'), '.ot', function () { resetStats(); NC.toast('engine', 'Min / max reset', 'Starts again from now', 'p'); });
    setInterval(sample, 300);
    setInterval(render, 300);
  });
})();
