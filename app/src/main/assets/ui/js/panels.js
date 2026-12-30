/* ============================================================
   Half panels: radio | bt | nowplaying | engine | trip |
   shortcuts | nav.  Each panel: build(el) → update(st) fn.
   ============================================================ */
(function () {
  'use strict';
  var I = NC.ICONS;
  I.seekL = 'M11 18V6l-8.5 6zm.5-6 8.5 6V6z';
  I.seekR = 'M4 18l8.5-6L4 6zm9-12v12l8.5-6z';
  I.power = 'M13 3h-2v10h2zm4.8 2.2-1.4 1.4A7 7 0 1 1 7.6 6.6L6.2 5.2A9 9 0 1 0 17.8 5.2z';
  I.keypad = 'M6 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM6 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM6 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6-6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z';
  I.contacts = 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-4 0-8 2-8 4.5V21h16v-2.5c0-2.5-4-4.5-8-4.5z';
  I.redial = 'M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z';
  I.callOut = 'M9 5v2h6.6L4 18.6 5.4 20 17 8.4V15h2V5z';
  I.callIn = 'M20 5.4 18.6 4 7 15.6V9H5v10h10v-2H8.4z';
  I.callMiss = 'M19.6 7.4 12 15 5.6 8.6V13H4V6h7v1.6H6.4L12 13.2l6.2-6.2z';
  I.hang = 'M12 9c-1.6 0-3.2.3-4.6.7v3.1a1 1 0 0 1-.6.9 11.5 11.5 0 0 0-2.7 1.9 1 1 0 0 1-1.4 0L.3 13.2a1 1 0 0 1 0-1.4A17 17 0 0 1 12 7a17 17 0 0 1 11.7 4.8 1 1 0 0 1 0 1.4l-2.4 2.4a1 1 0 0 1-1.4 0 11.5 11.5 0 0 0-2.7-1.9 1 1 0 0 1-.6-.9V9.7A15 15 0 0 0 12 9z';
  I.star = 'M12 2.5l2.9 6.2 6.8.8-5 4.6 1.3 6.7L12 17.5l-6 3.3 1.3-6.7-5-4.6 6.8-.8z';
  I.prev = 'M6 5h2v14H6zm3.5 7L19 5v14z';
  I.next = 'M16 5h2v14h-2zM5 5l9.5 7L5 19z';
  I.pause = 'M7 5h4v14H7zm6 0h4v14h-4z';
  I.wazeish = 'M12 3a8 8 0 0 0-8 8c0 2 .7 3.3 1.5 4.2-.6.4-1 1.1-1 1.8a2 2 0 0 0 3.8.9 13 13 0 0 0 5.4.1 2 2 0 0 0 3.8-.8c0-.3 0-.6-.2-.9A8 8 0 0 0 12 3zm-2.5 7a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm5 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm-5.3 2.3h1.4a1.5 1.5 0 0 0 2.8 0h1.4a2.9 2.9 0 0 1-5.6 0z';

  function head(title, right) { return '<div class="pn-head"><span class="label">' + title + '</span>' + (right || '') + '</div>'; }
  function q(el, s) { return el.querySelector(s); }
  function playIcons() { return '<svg class="i-play" viewBox="0 0 24 24"><path d="' + I.play + '"/></svg><svg class="i-pause" viewBox="0 0 24 24"><path d="' + I.pause + '"/></svg>'; }
  function iconHTML(item) {
    if (item.t === 'app') return '<div class="ic"><img src="' + NC.iconUrl(item.pkg) + '" onerror="this.style.opacity=0"></div>';
    return '<div class="ic glyph">' + NC.svg(item.icon || 'grid') + '</div>';
  }

  var P = NC.PANELS = {};
  NC.PANEL_NAMES = { radio: 'FM Radio', bt: 'Bluetooth', nowplaying: 'Now playing', engine: 'Engine (OBD)', trip: 'Trip + weather', shortcuts: 'Shortcuts', nav: 'Navigation' };

  /* ---------------- RADIO ---------------- */
  P.radio = function (el) {
    el.innerHTML = head('FM RADIO', '<span class="chip" id="rChip">OFF</span>') +
      '<div class="r-main"><div class="r-freq"><b class="rF">--.-</b><small>MHz</small></div><div class="r-name rN">&nbsp;</div></div>' +
      '<canvas class="tuner"></canvas>' +
      '<div class="row-c r-ctl"><button class="ib" data-r="prev">' + NC.svg('seekL') + '</button><button class="ib big rP">' + NC.svg('power') + '</button><button class="ib" data-r="next">' + NC.svg('seekR') + '</button></div>' +
      '<div class="presets grow"></div>';
    var tuner = q(el, '.tuner'), tctx = tuner.getContext('2d'), presetsEl = q(el, '.presets'), lastF = null, lastDraw = '';
    // tap the tuning scale: jump to the frequency under the finger
    tuner.addEventListener('click', function (e) {
      var r = tuner.getBoundingClientRect(), pad = 14, x = NC.clamp((e.clientX - r.left - pad) / (r.width - pad * 2), 0, 1);
      NC.radio.tune(Math.round((87.5 + x * (108 - 87.5)) * 10) / 10);
    });
    /* the 12 buttons are built once and updated in place: rebuilding them while a finger is on one swallowed the tap */
    var pBtns = [];
    for (var pi = 0; pi < 9; pi++) { var pb = document.createElement('button'); pb.setAttribute('data-pi', pi); pb.innerHTML = '<b></b><small></small>'; presetsEl.appendChild(pb); pBtns.push(pb); }
    function presetF(p) { return p && p.f ? parseFloat(String(p.f).replace(',', '.')) : NaN; }
    function renderPresets(cur) {
      var ps = NC.S.radio.presets;
      for (var i = 0; i < 9; i++) {
        var p = ps[i] || {}, f = presetF(p), b = pBtns[i], on = p.f && cur && Math.abs(f - cur) < 0.05;
        var cls = p.f ? (on ? 'on' : '') : 'empty'; if (b.className.indexOf('saving') >= 0) cls += ' saving';
        if (b.className !== cls) b.className = cls;
        var t = p.f || 'P' + (i + 1), n = p.f ? (p.n || 'FM') : '';
        if (b.firstChild.textContent !== t) b.firstChild.textContent = t;
        if (b.lastChild.textContent !== n) b.lastChild.textContent = n;
      }
    }
    renderPresets(null);
    NC.on('settings', function () { renderPresets(lastF); });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.r) NC.radio.seek(b.dataset.r);
      else if (b.classList.contains('rP')) NC.radio.power();
      else if (b.dataset.pi != null && !b._long) { var p = NC.S.radio.presets[+b.dataset.pi]; if (p && p.f) NC.radio.tune(presetF(p)); }
      if (b) b._long = false;
    });
    NC.longPress(presetsEl, 'button', function (b) {
      b._long = true;
      var st = NC.st.radio; if (!st || !st.freq) { NC.toast('info', 'No station', 'Tune the radio first, then hold a preset to save it', 'p'); return; }
      NC.S.radio.presets[+b.dataset.pi] = { f: st.freq.toFixed(1), n: (NC.S.radio.presets[+b.dataset.pi] || {}).n || '' };
      NC.save(); b.classList.add('saving'); setTimeout(function () { b.classList.remove('saving'); }, 1200); NC.toast('radio', 'Preset ' + (+b.dataset.pi + 1) + ' saved', st.freq.toFixed(1) + ' MHz', 'ok');
    });
    function drawTuner(f) {
      var fc = NC.fitCanvas(tuner), w = fc.w, h = fc.h, C = NC.col, k = NC.glowK(), d = fc.dpr;
      tctx.clearRect(0, 0, w, h);
      var x0 = 14 * d, x1 = w - 14 * d, X = function (v) { return x0 + (v - 87.5) / (108 - 87.5) * (x1 - x0); };
      for (var v = 88; v <= 108; v += 0.5) {
        var maj = v % 2 === 0, x = X(v);
        tctx.fillStyle = NC.rgba(C.tx, maj ? 0.5 : 0.18); tctx.fillRect(x, h * (maj ? 0.35 : 0.5), d, h * (maj ? 0.3 : 0.15));
        if (maj && v % 4 === 0) { tctx.fillStyle = NC.rgba(C.tx, 0.35); tctx.font = '500 ' + Math.round(h * 0.26) + 'px Orb'; tctx.textAlign = 'center'; tctx.fillText(String(v), x, h * 0.98); }
      }
      NC.S.radio.presets.forEach(function (p) { if (p.f) { tctx.fillStyle = NC.rgba(C.a, 0.8); tctx.fillRect(X(parseFloat(p.f)) - d, 0, 2 * d, h * 0.2); } });
      if (f) {
        var nx = X(f), gg = tctx.createLinearGradient(nx - 30 * d, 0, nx + 30 * d, 0);
        gg.addColorStop(0, NC.rgba(C.a, 0)); gg.addColorStop(0.5, NC.rgba(C.a, 0.35 * k)); gg.addColorStop(1, NC.rgba(C.a, 0));
        tctx.fillStyle = gg; tctx.fillRect(nx - 30 * d, 0, 60 * d, h * 0.72);
        tctx.fillStyle = '#fff'; tctx.fillRect(nx - d, 0, 2 * d, h * 0.72);
      }
    }
    return function (st) {
      var r = st.radio || {}, on = !!(r.ok && r.on), f = r.freq || null;
      el.classList.toggle('r-off', !on);
      q(el, '.rF').textContent = f ? f.toFixed(1) : '--.-';
      var pre = null; NC.S.radio.presets.forEach(function (p) { if (p.f && f && Math.abs(parseFloat(p.f) - f) < 0.05) pre = p; });
      // your own preset name wins; the firmware's placeholder "Preset-6" style names are not a station name
      var rps = r.ps && !/^preset[\s_-]*\d+$/i.test(r.ps) ? r.ps : '';
      q(el, '.rN').textContent = r.tuning ? 'Tuning…' : (pre && pre.n) || rps || (on ? 'FM' : 'Radio is off');
      q(el, '.rP').classList.toggle('on', on);   // power button lit while the radio plays
      var chip = q(el, '#rChip'); chip.textContent = on && r.seeking ? 'SEEKING' : on ? (r.st ? 'STEREO' : 'ON AIR') : 'OFF'; chip.className = 'chip ' + (on && r.seeking ? 'busy' : on ? 'live' : '');
      var key = f + '|' + NC.S.radio.presets.map(function (p) { return p.f; }).join(',') + '|' + NC.scale;
      if (key !== lastDraw) { drawTuner(f); lastDraw = key; }
      if (f !== lastF) { lastF = f; renderPresets(f); }
    };
  };

  /* ---------------- BLUETOOTH ---------------- */
  P.bt = function (el) {
    el.innerHTML = '<div class="pn-head"><div class="seg btSeg wide"><button data-s="fast" class="on">' + NC.svg('star') + 'FAST</button><button data-s="calls">' + NC.svg('call') + 'CALLS</button><button data-s="music">' + NC.svg('music') + 'MUSIC</button></div></div>' +
      '<div class="bt-dev"><i></i><span class="btName">Not connected</span></div><div class="bt-pages grow"></div>';
    var pages = q(el, '.bt-pages'), SUBS = ['fast', 'calls', 'music'], sub = 'fast', lastHist = '', lastFast = '', fastEl, callsEl, musicEl, callEl;
    pages.style.display = 'flex'; pages.style.flexDirection = 'column';
    pages.innerHTML = '<div class="bt-fast scrolly lowswipe grow"></div><div class="bt-calls hidden grow"><div class="calls scrolly lowswipe grow"></div><div class="row-c bt-actions">' +
      '<button class="ib" data-a="pad">' + NC.svg('keypad') + '</button><button class="ib" data-a="book">' + NC.svg('contacts') + '</button><button class="ib" data-a="redial">' + NC.svg('redial') + '</button><button class="ib" data-a="app">' + NC.svg('bt') + '</button></div></div>' +
      '<div class="bt-music hidden grow"><div class="np-top"><div class="np-art">' + NC.svg('music') + '</div><div class="np-meta"><div class="np-t btT">—</div><div class="np-a btA">Phone audio</div><div class="np-app">BLUETOOTH AUDIO</div></div></div>' +
      '<div class="row-c" style="margin-top:2.4rem"><button class="ib" data-m="prev">' + NC.svg('prev') + '</button><button class="ib big btPlay" data-m="toggle">' + playIcons() + '</button><button class="ib" data-m="next">' + NC.svg('next') + '</button></div></div>' +
      '<div class="bt-incall hidden in-call grow"><div class="st icS">CALLING</div><div class="who icW"></div><div class="num icN"></div><div class="tm icT">0:00</div>' +
      '<div class="row-c"><button class="ib big green icAns hidden" data-c="answer">' + NC.svg('call') + '</button><button class="ib big red" data-c="hangup">' + NC.svg('hang') + '</button></div></div>';
    fastEl = q(el, '.bt-fast'); callsEl = q(el, '.bt-calls'); musicEl = q(el, '.bt-music'); callEl = q(el, '.bt-incall');
    function setSub(s) { sub = s; NC.$$('.btSeg button', el).forEach(function (b) { b.classList.toggle('on', b.dataset.s === s); }); if (NC.tick) NC.tick(true); }
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'), c = e.target.closest('.call');
      if (c && c._long) { c._long = false; return; }
      if (c) { NC.phone.call(c.dataset.num, c.dataset.name); return; }
      if (!b) return;
      if (b.dataset.fi != null) { if (b._long) b._long = false; else NC.fast.tap(+b.dataset.fi); return; }
      if (b.dataset.s) setSub(b.dataset.s);
      if (b.dataset.a === 'pad') NC.phone.open('pad');
      if (b.dataset.a === 'book') NC.phone.open('book');
      if (b.dataset.a === 'redial') NC.call('btCmd', 'redial');
      if (b.dataset.a === 'app') NC.call('launch', 'com.microntek.bluetooth');
      if (b.dataset.m) NC.call('btCmd', 'music_' + b.dataset.m);
      if (b.dataset.c) NC.call('btCmd', b.dataset.c);
    });
    NC.swipeH(pages, function (dir) { setSub(SUBS[NC.clamp(SUBS.indexOf(sub) - dir, 0, SUBS.length - 1)]); });
    // hold a fast call to change it; hold a recent call to save it as a fast call
    NC.longPress(fastEl, '.fc', function (b) { b._long = true; NC.fast.edit(+b.dataset.fi); });
    NC.longPress(callsEl, '.call', function (c) { c._long = true; NC.fast.add(c.dataset.name, c.dataset.num); });
    // first name on one line, the rest under it; whatever doesn't fit ends in …
    function fcName(s) { var m = /^(\S+)\s+(.+)$/.exec(String(s).trim()); return m ? '<span>' + NC.esc(m[1]) + '</span><span>' + NC.esc(m[2]) + '</span>' : '<span>' + NC.esc(s) + '</span>'; }
    function rel(day, time) { return (day || '') + (time ? '  ' + time : ''); }
    return function (st) {
      var bt = st.bt || {}, conn = bt.state >= 1 && bt.ok !== false && bt.name;
      var dev = q(el, '.bt-dev'); dev.classList.toggle('on', !!conn);
      q(el, '.btName').textContent = conn ? bt.name : bt.ok === false ? 'Bluetooth service unavailable' : 'No phone connected';
      var inCall = bt.call && bt.call.state > 0;
      callEl.classList.toggle('hidden', !inCall);
      fastEl.classList.toggle('hidden', inCall || sub !== 'fast');
      var fk = JSON.stringify(NC.S.fast);
      if (fk !== lastFast) {
        lastFast = fk; var fh = '';
        for (var fi = 0; fi < 10; fi++) {
          var fc = NC.S.fast[fi] || {};
          fh += '<button class="fc' + (fc.num ? '' : ' empty') + '" data-fi="' + fi + '">' + (fc.num ? fcName(fc.n || fc.num) : '<span>+</span>') + '</button>';
        }
        fastEl.innerHTML = fh;
      }
      callsEl.classList.toggle('hidden', inCall || sub !== 'calls');
      musicEl.classList.toggle('hidden', inCall || sub !== 'music');
      if (inCall) {
        var c = bt.call; q(el, '.icS').textContent = c.state === 3 ? 'INCOMING CALL' : c.state === 2 ? 'CALLING…' : 'ON CALL';
        q(el, '.icW').textContent = c.name || c.num || 'Unknown'; q(el, '.icN').textContent = c.name ? c.num : '';
        q(el, '.icT').textContent = c.talk ? NC.fmtTime(c.talk) : '';
        var ans = q(el, '.icAns'); ans.classList.toggle('hidden', c.state !== 3); ans.classList.toggle('ring-pulse', c.state === 3);
      }
      var hist = (st.btHist || []).slice(0, 60), key = JSON.stringify(hist);
      if (key !== lastHist) {
        lastHist = key;
        q(el, '.calls').innerHTML = hist.length ? hist.map(function (h) {
          var cls = h.type === 3 ? 'miss' : h.type === 2 ? 'in' : 'out', ic = h.type === 3 ? 'callMiss' : h.type === 2 ? 'callIn' : 'callOut';
          return '<div class="call ' + cls + '" data-num="' + NC.esc(h.num) + '" data-name="' + NC.esc(h.name || '') + '"><div class="ct ' + cls + '">' + NC.svg(ic) + '</div>' +
            '<div class="cn"><b>' + NC.esc(h.name || h.num) + '</b><small>' + NC.esc(rel(h.day, h.time)) + '</small></div><div class="cc">' + NC.svg('call') + '</div></div>';
        }).join('') : '<div class="muted" style="font-size:1.6rem;padding:2rem 0;text-align:center">No recent calls</div>';
      }
      var m = bt.music || {};
      q(el, '.btT').textContent = m.title || (conn ? 'Phone audio' : '—');
      q(el, '.btA').textContent = m.artist || (conn ? bt.name : 'Connect your phone');
      q(el, '.btPlay').parentNode.classList.toggle('is-playing', !!m.playing);
    };
  };

  /* ---------------- NOW PLAYING ---------------- */
  P.nowplaying = function (el) {
    el.innerHTML = head('NOW PLAYING', '<span class="chip npChip">—</span>') +
      '<div class="np-top"><div class="np-art">' + NC.svg('music') + '</div><div class="np-meta"><div class="np-t">Nothing playing</div><div class="np-a">Tap MUSIC to start</div></div><div class="np-bar"><div class="prog"><i></i></div><div class="times"><span class="npPos">0:00</span> / <span class="npDur">0:00</span></div></div></div>' +
      '<canvas class="vizc grow"></canvas>' +
      '<div class="np-browse hidden grow"><div class="nb-head"><button class="ib sm nbBack">' + NC.svg('back') + '</button><span class="nb-title">FOLDERS</span><button class="ib sm nbClose">' + NC.svg('close') + '</button></div><div class="nb-list scrolly"></div></div>' +
      '<div class="row-c np-ctl"><button class="ib" data-cmd="prev">' + NC.svg('prev') + '</button><button class="ib big npPlay" data-cmd="toggle">' + playIcons() + '</button><button class="ib" data-cmd="next">' + NC.svg('next') + '</button><button class="ib npBrowse" title="Folders">' + NC.svg('folder') + '</button></div>';
    NC.viz.attach(q(el, '.vizc'), function () { var s = NC.S.viz.style; return s === 'ring' ? 'mirror' : s; });
    /* ---- folder browsing (Poweramp and other players that share their library; the visualizer hides meanwhile) ---- */
    var nb = q(el, '.np-browse'), nbList = q(el, '.nb-list'), stack = [], bPkg = '', autoDir = false;
    function browsePkg() { var m = NC.st.media || {}, p = m.pkg || ''; return p && p.indexOf('spotify') < 0 ? p : (NC.S.music.offline || p); }
    function browseOpen(on) { nb.classList.toggle('hidden', !on); q(el, '.vizc').classList.toggle('hidden', on); el.classList.toggle('browsing', on); }
    function browseGo(id, title) { nbList.innerHTML = '<div class="muted nb-wait">Loading…</div>'; q(el, '.nb-title').textContent = title || 'FOLDERS'; NC.call('browse', bPkg, id || ''); }
    function foldersIn(items) {
      var dirs = items.filter(function (it) { return it.dir; });
      function find(re, k) { return dirs.filter(function (it) { return re.test(String(it[k] || '').trim()); })[0]; }
      return find(/^(folders|φάκελοι)$/i, 't') || find(/^(folders|φάκελοι)/i, 't') || find(/(^|[\/:.])folders?([\/?]|$)/i, 'id');
    }
    NC.on('native:browse', function (r) {
      if (!r || r.pkg !== bPkg || nb.classList.contains('hidden')) return;
      if (r.error) {
        var why = r.error === 'nobrowse' || r.error === 'refused' ? NC.appLabel(bPkg) + ' doesn\'t share its folders with other apps' : r.error === 'noplayer' ? 'Start a player first' : 'Nothing here';
        nbList.innerHTML = '<div class="muted nb-wait">' + NC.esc(why) + '</div>'; return;
      }
      if (r.root) {
        stack = [{ id: r.id, t: 'LIBRARY' }]; q(el, '.nb-title').textContent = 'LIBRARY';
        // opening the browser goes straight into the player's "Folders" (back still reaches the full library)
        var fd = autoDir && foldersIn(r.items || []); autoDir = false;
        if (fd) { stack.push({ id: fd.id, t: fd.t }); browseGo(fd.id, fd.t); return; }
      }
      q(el, '.nbBack').style.visibility = stack.length > 1 ? 'visible' : 'hidden';
      nbList.innerHTML = (r.items || []).map(function (it) {
        return '<div class="nb-it' + (it.dir ? ' dir' : '') + '" data-id="' + NC.esc(it.id) + '" data-dir="' + (it.dir ? 1 : 0) + '" data-t="' + NC.esc(it.t) + '"><i>' + NC.svg(it.dir ? 'folder' : 'note') + '</i><div><b>' + NC.esc(it.t) + '</b>' + (it.s ? '<small>' + NC.esc(it.s) + '</small>' : '') + '</div></div>';
      }).join('') || '<div class="muted nb-wait">Empty</div>';
      nbList.scrollTop = 0;
    });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'), it = e.target.closest('.nb-it');
      if (it) {
        if (it.dataset.dir === '1') { stack.push({ id: it.dataset.id, t: it.dataset.t }); browseGo(it.dataset.id, it.dataset.t); }
        else { NC.call('browsePlay', it.dataset.id); NC.toast('music', 'Playing', it.dataset.t, 'p', { ms: 2500 }); }
        return;
      }
      if (b && b.classList.contains('npBrowse')) {
        if (!nb.classList.contains('hidden')) { browseOpen(false); return; }
        bPkg = browsePkg();
        if (bPkg.indexOf('spotify') >= 0) { NC.toast('music', 'Spotify can\'t be browsed', 'Spotify only shares its library with approved apps — Poweramp works', 'a', { ms: 5000 }); return; }
        stack = []; autoDir = true; browseOpen(true); browseGo('', 'FOLDERS'); return;
      }
      if (b && b.classList.contains('nbClose')) { browseOpen(false); return; }
      if (b && b.classList.contains('nbBack')) { if (stack.length > 1) { stack.pop(); var top = stack[stack.length - 1]; browseGo(top.id, top.t); } return; }
      if (b && b.dataset.cmd) NC.media.cmd(b.dataset.cmd);
      else if (e.target.closest('.np-art, .np-meta')) NC.music.open();   // Spotify if online, else the offline player
    });
    // swipe left / right: next / previous track (not while the folder list is open)
    NC.swipeH(el, function (dir) {
      if (el.classList.contains('browsing')) return;
      var c = dir < 0 ? 'next' : 'prev', b = q(el, '[data-cmd="' + c + '"]');
      NC.media.cmd(c); b.classList.add('hit'); setTimeout(function () { b.classList.remove('hit'); }, 350);
    });
    var lastArt = '';
    return function (st) {
      var m = st.media || {};
      q(el, '.np-t').textContent = m.title || 'Nothing playing';
      q(el, '.np-a').textContent = m.artist || (m.ok === false ? 'Allow notification access in Settings' : 'Tap MUSIC to start');
      q(el, '.npChip').textContent = m.app || '—';
      var art = q(el, '.np-art'), url = m.artUrl || (m.artV ? NC.ORIGIN + 'art?v=' + m.artV : '');
      if (url !== lastArt) { lastArt = url; art.style.backgroundImage = url ? 'url("' + url + '")' : ''; art.classList.toggle('has', !!url); }
      var pos = m.pos ? m.pos + (m.playing ? Date.now() - (m.ts || Date.now()) : 0) : 0;
      q(el, '.prog i').style.width = (m.dur ? NC.clamp(pos / m.dur, 0, 1) * 100 : 0) + '%';
      q(el, '.npPos').textContent = NC.fmtTime(pos / 1000); q(el, '.npDur').textContent = NC.fmtTime((m.dur || 0) / 1000);
      q(el, '.npPlay').parentNode.classList.toggle('is-playing', !!m.playing);
    };
  };

  /* ---------------- ENGINE ---------------- */
  P.engine = function (el) {
    el.innerHTML = head('ENGINE', '<span class="chip eChip">OFFLINE</span>') +
      '<div class="tiles grow">' +
      '<div class="tile tCool"><b><span class="v">--</span><small>°C</small></b><span>COOLANT</span><div class="bar"><i></i></div></div>' +
      '<div class="tile tVolt"><b><span class="v">--.-</span><small>V</small></b><span class="l">BATTERY</span><div class="bar"><i></i></div></div>' +
      '<div class="tile tFuel"><b><span class="v">--.-</span><small class="u">L/100</small></b><span>FUEL NOW</span><div class="bar"><i></i></div></div>' +
      '<div class="tile tLoad"><b><span class="v">--</span><small>%</small></b><span>LOAD</span><div class="bar"><i></i></div></div></div>' +
      '<div class="mil-line"></div><div class="obd-cta hidden"><button class="btn-neon sm">CONNECT OBD</button></div>';
    el.addEventListener('click', function (e) { if (e.target.closest('.obd-cta button')) NC.obd.connect(); else NC.overlay.open('ovEngine'); });
    function tile(cls, v, frac, state) { var t = q(el, cls); q(t, '.v').textContent = v; q(t, '.bar i').style.width = NC.clamp(frac, 0, 1) * 100 + '%'; t.className = 'tile ' + cls.slice(1) + (state ? ' ' + state : ''); }
    return function (st) {
      var o = st.obd || {}, live = o.state === 'live', E = NC.eng;
      var chip = q(el, '.eChip'); chip.textContent = live ? 'LIVE' : o.state === 'connecting' || o.state === 'init' ? 'LINKING' : o.state === 'error' ? 'ERROR' : 'OFFLINE';
      chip.className = 'chip eChip ' + (live ? 'live' : o.state === 'connecting' || o.state === 'init' ? 'busy' : o.state === 'error' ? 'err' : '');
      q(el, '.obd-cta').classList.toggle('hidden', live || o.state === 'connecting' || o.state === 'init');
      if (live) {
        tile('.tCool', Math.round(o.cool), (o.cool - 40) / 80, E.coolState);
        tile('.tVolt', o.volt != null ? o.volt.toFixed(1) : '--.-', (o.volt - 11) / 4, E.voltState);
        q(el, '.tVolt .l').textContent = o.rpm > 400 ? 'CHARGING' : 'BATTERY';
        tile('.tFuel', E.fuelTxt, E.fuelFrac, '');
        q(el, '.tFuel .u').textContent = E.fuelUnit;
        tile('.tLoad', Math.round(o.load || 0), (o.load || 0) / 100, '');
      }
      var mil = q(el, '.mil-line');
      if (live && o.mil) { mil.className = 'mil-line on'; mil.innerHTML = NC.svg('engine') + 'Check engine · ' + (o.dtcN || '?') + ' code(s)'; }
      else if (live) { mil.className = 'mil-line okk'; mil.innerHTML = NC.svg('engine') + 'No fault codes'; }
      else { mil.className = 'mil-line'; mil.innerHTML = NC.svg('engine') + (NC.S.obd.addr ? 'ELM327 · ' + (NC.S.obd.name || NC.S.obd.addr) : 'No OBD dongle chosen'); }
    };
  };

  /* ---------------- TRIP + WEATHER ---------------- */
  P.trip = function (el) {
    el.innerHTML = head('TRIP', '<span class="chip tHd">—</span>') +
      '<div class="wx-big"><div class="ico wxI"></div><div><b class="wxT">--°</b><small class="wxC">Weather</small></div></div>' +
      '<div class="tiles grow">' +
      '<div class="tile"><b><span class="tD">0.0</span><small>KM</small></b><span>THIS DRIVE</span></div>' +
      '<div class="tile"><b><span class="tTm">0:00</span></b><span>DRIVE TIME</span></div>' +
      '<div class="tile"><b><span class="tAs">--</span><small>KM/H</small></b><span>AVG SPEED</span></div>' +
      '<div class="tile"><b><span class="tAc">--.-</span><small>L/100</small></b><span>AVG FUEL</span></div></div>';
    el.addEventListener('click', function () { NC.overlay.open('ovTrip'); });
    return function (st) {
      var w = NC.weather, T = NC.trip.drive;
      q(el, '.wxI').innerHTML = NC.wxIcon(w && w.code, w ? w.isDay : 1);
      q(el, '.wxT').textContent = w && w.temp != null ? Math.round(w.temp) + '°' : '--°';
      q(el, '.wxC').textContent = (NC.S.wxCity || (w && w.city) || 'Weather') + (w && w.desc ? ' · ' + w.desc : '');
      q(el, '.tD').textContent = T.dist < 100 ? T.dist.toFixed(1) : Math.round(T.dist); q(el, '.tTm').textContent = NC.fmtHM(T.time);
      q(el, '.tAs').textContent = T.time > 30 ? Math.round(T.dist / (T.time / 3600)) : '--';
      q(el, '.tAc').textContent = T.dist > 0.3 && T.fuel > 0 ? (T.fuel / T.dist * 100).toFixed(1) : '--.-';
      var g = st.gps || {}; q(el, '.tHd').textContent = g.fix ? NC.compass(g.brg) + ' ' + Math.round(g.brg) + '°' : 'NO GPS';
    };
  };

  /* ---------------- SHORTCUTS ---------------- */
  P.shortcuts = function (el) {
    function render() {
      el.innerHTML = head('SHORTCUTS') + '<div class="sc-grid grow">' + NC.S.shortcuts.slice(0, 6).map(function (it, i) {
        return '<button class="sc" data-i="' + i + '">' + iconHTML(it) + '<span>' + NC.esc(NC.itemLabel(it)) + '</span></button>';
      }).join('') + '</div>';
    }
    render(); NC.on('settings', render); NC.on('apps', render);
    el.addEventListener('click', function (e) { var b = e.target.closest('.sc'); if (b) NC.runItem(NC.S.shortcuts[+b.dataset.i]); });
    return function () {};
  };

  /* ---------------- NAVIGATION ---------------- */
  P.nav = function (el) {
    el.innerHTML = head('NAVIGATION', '<span class="chip nvChip">—</span>') +
      '<div class="nav-turn hidden"><div class="arw">' + NC.svg('nav') + '</div><div style="min-width:0"><b class="nvD"></b><small class="nvR"></small></div></div>' +
      '<div class="nav-fill grow">' +
      '<button class="big-btn" data-n="home"><span class="ic">' + NC.svg('home') + '</span><span><span class="nvHome">Home</span><small>Navigate home</small></span></button>' +
      '<button class="big-btn" data-n="work"><span class="ic">' + NC.svg('work') + '</span><span><span>Work</span><small>Navigate to work</small></span></button>' +
      '<button class="big-btn" data-n="open"><span class="ic">' + NC.svg('nav') + '</span><span><span class="nvApp">Open Waze</span><small>Last route & search</small></span></button></div>';
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-n]'), t = e.target.closest('.nav-turn');
      if (t) { NC.call('launch', (NC.st.nav && NC.st.nav.pkg) || NC.S.places.navApp); return; }
      if (!b) return; NC.navigate(b.dataset.n);
    });
    return function (st) {
      var n = st.nav || {}, t = q(el, '.nav-turn');
      t.classList.toggle('hidden', !n.active);
      if (n.active) { q(el, '.nvD').textContent = n.title || ''; q(el, '.nvR').textContent = n.text || ''; var arw = q(el, '.arw'); if (n.iconV) { arw.innerHTML = ''; arw.style.backgroundImage = 'url("' + NC.ORIGIN + 'navicon?v=' + n.iconV + '")'; } }
      q(el, '.nvChip').textContent = n.active ? 'GUIDING' : 'IDLE'; q(el, '.nvChip').className = 'chip nvChip ' + (n.active ? 'live' : '');
      q(el, '.nvApp').textContent = 'Open ' + NC.appLabel(NC.S.places.navApp);
    };
  };
})();
