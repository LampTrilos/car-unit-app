/* ============================================================
   Centre dial pages: speed | clock | nav | engine | music
   ============================================================ */
(function () {
  'use strict';
  function q(el, s) { return el.querySelector(s); }
  var D = NC.DIAL = {};
  NC.DIAL_NAMES = { speed: 'Speed & RPM', clock: 'Clock & weather', nav: 'Navigation', engine: 'Engine gauges', music: 'Music' };

  D.speed = function (el) {
    el.innerHTML = '<canvas class="full gaugeCv"></canvas><div class="leds"></div>' +
      '<div class="ctr"><div class="cold-chip hidden">' + NC.svg('snow') + 'ENGINE COLD</div><div class="spd">0</div><div class="spd-u">KM/H</div><div class="spd-sub">— RPM</div></div>' +
      '<button class="limit">90</button>';
    NC.gauge.init(q(el, '.gaugeCv'));
    var leds = q(el, '.leds'); for (var i = 0; i < 10; i++) leds.appendChild(document.createElement('i'));
    q(el, '.limit').addEventListener('click', function (e) {
      e.stopPropagation();
      var S = NC.S; if (!S.limitOn) { S.limitOn = true; S.limitIdx = 0; } else if (S.limitIdx >= S.limits.length - 1) S.limitOn = false; else S.limitIdx++;
      NC.save();
    });
    return function (st) {
      var spd = NC.speedNow(), o = st.obd || {}, live = o.state === 'live', S = NC.S, lim = S.limits[S.limitIdx];
      NC.gauge.set({ spd: spd, rpm: live ? o.rpm : 0, limit: lim, limitOn: S.limitOn, obd: live });
      q(el, '.spd').textContent = Math.round(NC.gauge.shown.spd);
      var g = st.gps || {};
      q(el, '.spd-sub').textContent = (live ? Math.round(o.rpm) + ' RPM' : g.fix ? 'GPS' : g.ok ? 'NO GPS FIX' : 'GPS OFF') + '  ·  ' + (g.fix ? NC.compass(g.brg) : '—');
      var limB = q(el, '.limit'); limB.textContent = S.limitOn ? lim : 'OFF'; limB.classList.toggle('off', !S.limitOn);
      var over = S.limitOn && spd > lim + S.alerts.overspeed.tol;
      el.classList.toggle('over', over && spd <= lim + 10); el.classList.toggle('over2', over && spd > lim + 10);
      q(el, '.cold-chip').classList.toggle('hidden', !(live && S.alerts.cold.on && o.cool < S.alerts.cold.temp));
      // shift LEDs
      var sh = S.alerts.shift, n = 0, rpm = live ? o.rpm : 0;
      if (sh.on && live) n = NC.clamp(Math.round((rpm - (sh.rpm - 2000)) / 2000 * 10), 0, 10);
      var li = leds.children; for (var j = 0; j < 10; j++) li[j].className = j < n ? (j < 4 ? 'g' : j < 7 ? 'y' : 'r') : '';
      leds.classList.toggle('flash', sh.on && live && rpm >= sh.rpm);
    };
  };

  D.clock = function (el) {
    el.innerHTML = '<canvas class="full secCv"></canvas><div class="ctr"><div class="clk">--:--</div><div class="clk-s"></div><div class="clk-d"></div><div class="clk-t"></div><div class="clk-w"><span class="wi"></span><span class="wt"></span></div></div>';
    var cv = q(el, '.secCv'), ctx = cv.getContext('2d');
    NC.frame(function () {
      if (NC.dialCur !== 'clock') return;
      var f = NC.fitCanvas(cv), w = f.w, h = f.h, C = NC.col, now = new Date(), ms = now.getSeconds() * 1000 + now.getMilliseconds();
      ctx.clearRect(0, 0, w, h);
      var r = Math.min(w, h) * 0.45, cx = w / 2, cy = h / 2, a0 = -Math.PI / 2;
      for (var i = 0; i < 60; i++) {
        var a = a0 + i / 60 * Math.PI * 2, on = i <= now.getSeconds();
        ctx.strokeStyle = on ? NC.rgba(C.p, i === now.getSeconds() ? 1 : 0.55) : NC.rgba(C.tx, 0.08); ctx.lineWidth = i % 5 === 0 ? 3 * f.dpr : 1.5 * f.dpr;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * 0.93, cy + Math.sin(a) * r * 0.93); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke();
      }
      var sa = a0 + ms / 60000 * Math.PI * 2, gx = cx + Math.cos(sa) * r * 0.965, gy = cy + Math.sin(sa) * r * 0.965;
      var gg = ctx.createRadialGradient(gx, gy, 0, gx, gy, 14 * f.dpr); gg.addColorStop(0, '#fff'); gg.addColorStop(0.3, NC.rgba(C.p, 0.8)); gg.addColorStop(1, NC.rgba(C.p, 0));
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(gx, gy, 14 * f.dpr, 0, Math.PI * 2); ctx.fill();
    });
    return function () {
      var d = new Date(), w = NC.weather;
      q(el, '.clk').textContent = NC.clockStr(d);
      q(el, '.clk-s').textContent = NC.dayPart(d).toUpperCase();
      q(el, '.clk-d').textContent = NC.dateStr(d);
      var T = NC.trip.drive; q(el, '.clk-t').innerHTML = (T.dist < 100 ? T.dist.toFixed(1) : Math.round(T.dist)) + '<small>km</small><i>·</i>' + NC.fmtHM(T.time);
      q(el, '.wi').innerHTML = NC.wxIcon(w && w.code, w ? w.isDay : 1);
      q(el, '.wt').textContent = (w && w.temp != null ? Math.round(w.temp) + '°C  ' : '') + (NC.S.wxCity || (w && w.city) || '');
    };
  };

  D.nav = function (el) {
    el.innerHTML = '<div class="ctr dn-act hidden"><div class="dn-arw">' + NC.svg('nav') + '</div><div class="dn-dist"></div><div class="dn-road"></div><div class="dn-eta"></div></div>' +
      '<div class="ctr dn-idle"><div class="dn-arw" style="width:7rem;height:7rem;opacity:.7">' + NC.svg('nav') + '</div><div class="clk-d" style="margin-top:.4rem">NO ACTIVE ROUTE</div><div class="dn-perm hidden">Directions need notification access — <u data-perm="1">allow</u></div>' +
      '<div class="row-c"><button class="big-btn" data-n="home"><span class="ic">' + NC.svg('home') + '</span>Home</button><button class="big-btn" data-n="work"><span class="ic">' + NC.svg('work') + '</span>Work</button></div></div>';
    el.addEventListener('click', function (e) { if (e.target.closest('[data-perm]')) { e.stopPropagation(); NC.call('perm', 'notif'); return; } var b = e.target.closest('[data-n]'); if (b) { e.stopPropagation(); NC.navigate(b.dataset.n); } else if (NC.st.nav && NC.st.nav.active) NC.call('launch', NC.st.nav.pkg); });
    return function (st) {
      var n = st.nav || {};
      q(el, '.dn-act').classList.toggle('hidden', !n.active); q(el, '.dn-idle').classList.toggle('hidden', !!n.active);
      q(el, '.dn-perm').classList.toggle('hidden', !(st.media && st.media.ok === false));
      if (n.active) {
        q(el, '.dn-dist').textContent = n.title || ''; q(el, '.dn-road').textContent = n.text || ''; q(el, '.dn-eta').textContent = n.sub || '';
        var a = q(el, '.dn-arw'); if (n.iconV) { a.innerHTML = ''; a.style.backgroundImage = 'url("' + NC.ORIGIN + 'navicon?v=' + n.iconV + '")'; }
      }
    };
  };

  D.engine = function (el) {
    el.innerHTML = '<canvas class="full engCv"></canvas><div class="ctr"><div class="de-l">FUEL NOW</div><div class="de-v">--.-</div><div class="de-u">L/100 KM</div><div class="spd-sub deS"></div></div>';
    var cv = q(el, '.engCv'), ctx = cv.getContext('2d'), sh = { c: 0, v: 0, l: 0 };
    NC.frame(function (dt) {
      if (NC.dialCur !== 'engine') return;
      var o = NC.st.obd || {}, live = o.state === 'live', f = NC.fitCanvas(cv), w = f.w, h = f.h, C = NC.col, k = NC.glowK();
      var tc = live ? NC.clamp((o.cool - 40) / 80, 0, 1) : 0, tv = live ? NC.clamp((o.volt - 11) / 4, 0, 1) : 0, tl = live ? NC.clamp((o.load || 0) / 100, 0, 1) : 0;
      var kk = 1 - Math.pow(0.01, dt); sh.c += (tc - sh.c) * kk; sh.v += (tv - sh.v) * kk; sh.l += (tl - sh.l) * kk;
      ctx.clearRect(0, 0, w, h);
      var cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.41, lw = Math.min(w, h) * 0.035;
      function arc(a0, a1, frac, col, label, val, flip) {
        ctx.lineCap = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = NC.rgba(C.tx, 0.07);
        ctx.beginPath(); ctx.arc(cx, cy, R, a0, a1, flip); ctx.stroke();
        var e = flip ? a0 - (a0 - a1) * frac : a0 + (a1 - a0) * frac;
        [[lw * 2.4, 0.15 * k], [lw, 1]].forEach(function (L) { ctx.lineWidth = L[0]; ctx.strokeStyle = NC.rgba(col, L[1]); if (frac > 0.005) { ctx.beginPath(); ctx.arc(cx, cy, R, a0, e, flip); ctx.stroke(); } });
        var mid = (a0 + a1) / 2, lr = R * 0.8;
        ctx.fillStyle = NC.rgba(C.tx, 0.45); ctx.font = '500 ' + Math.round(h * 0.03) + 'px Orb'; ctx.textAlign = 'center';
        ctx.fillText(label, cx + Math.cos(mid) * lr, cy + Math.sin(mid) * lr);
        ctx.fillStyle = '#fff'; ctx.font = '700 ' + Math.round(h * 0.05) + 'px Orb';
        ctx.fillText(val, cx + Math.cos(mid) * lr, cy + Math.sin(mid) * lr + h * 0.055);
      }
      var cc = NC.eng.coolState === 'crit' ? C.d : NC.eng.coolState === 'cold' ? '#58B4FF' : C.p;
      arc(Math.PI * 0.62, Math.PI * 1.38, sh.c, cc, 'COOLANT', live ? Math.round(o.cool) + '°' : '--');
      arc(Math.PI * 0.38, -Math.PI * 0.38, sh.v, NC.eng.voltState === 'warn' || NC.eng.voltState === 'crit' ? C.a : C.ok, 'VOLTS', live && o.volt ? o.volt.toFixed(1) : '--', true);
      arc(Math.PI * 1.62, Math.PI * 1.88, sh.l, C.a, 'LOAD', live ? Math.round(o.load || 0) + '%' : '--');
    });
    return function (st) {
      var o = st.obd || {}, live = o.state === 'live';
      q(el, '.de-v').textContent = live ? NC.eng.fuelTxt : '--.-'; q(el, '.de-u').textContent = live ? NC.eng.fuelUnit.replace('/100', '/100 KM') : 'OBD OFFLINE';
      q(el, '.deS').textContent = live ? Math.round(o.rpm) + ' RPM · IAT ' + Math.round(o.iat || 0) + '°' : 'tap to connect';
    };
  };

  D.music = function (el) {
    el.innerHTML = '<canvas class="full mVz"></canvas><div class="dm-meta"><b class="dmT">Nothing playing</b><small class="dmA"></small></div>';
    NC.viz.attach(q(el, '.mVz'), function () { return 'ringdial'; });
    el.addEventListener('click', function () { var m = NC.st.media || {}; if (m.ok === false) NC.call('perm', 'notif'); else NC.media.cmd('toggle'); });
    return function (st) {
      var m = st.media || {}, noAccess = m.ok === false;
      q(el, '.dmT').textContent = noAccess ? 'Can\'t see the player' : (m.title || (m.app ? m.app : 'Nothing playing'));
      q(el, '.dmA').innerHTML = noAccess ? '<span class="dm-perm">Tap to allow notification access</span>' : NC.esc(m.title ? (m.artist || m.app || '') : '');
    };
  };
})();
