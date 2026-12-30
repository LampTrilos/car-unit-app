/* ============================================================
   Settings panel
   ============================================================ */
(function () {
  'use strict';
  var $ = NC.$, S = function () { return NC.S; }, cur = 'look', learnCb = null;

  /* ---- tiny builders: every control writes back into NC.S via a path ---- */
  function get(path) { return path.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, NC.S); }
  function set(path, v) { var ks = path.split('.'), o = NC.S; for (var i = 0; i < ks.length - 1; i++) o = o[ks[i]]; o[ks[ks.length - 1]] = v; NC.save(); }
  function row(title, sub, ctrl, cls) { return '<div class="row ' + (cls || '') + '"><div class="rl"><b>' + title + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div><div class="rc">' + ctrl + '</div></div>'; }
  function tog(path) { return '<button class="tog' + (get(path) ? ' on' : '') + '" data-tog="' + path + '"></button>'; }
  function opts(path, list) { var v = get(path); return '<div class="opts" data-opts="' + path + '">' + list.map(function (o) { return '<button data-v="' + o[0] + '"' + (String(v) === String(o[0]) ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>'; }
  function rng(path, min, max, step, fmt) { var v = get(path); return '<div class="rng"><input type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + v + '" data-rng="' + path + '" data-fmt="' + (fmt || '') + '"><output>' + fmtv(v, fmt) + '</output></div>'; }
  function fmtv(v, f) { v = parseFloat(v); return f === '%' ? Math.round(v * 100) + '%' : f === 's' ? v + ' s' : f === 'm' ? v + ' min' : f === 'V' ? v.toFixed(1) + ' V' : f === 'C' ? v + '°C' : f === 'k' ? v + ' km/h' : f === 'rpm' ? v + ' rpm' : f === 'x' ? v.toFixed(2) + '×' : f === '€' ? v.toFixed(2) + ' €/L' : String(v); }
  function num(path, step, min, max, fmt) { return '<div class="num" data-num="' + path + '" data-step="' + step + '" data-min="' + min + '" data-max="' + max + '" data-fmt="' + (fmt || '') + '"><button data-d="-1">−</button><span>' + fmtv(get(path), fmt) + '</span><button data-d="1">+</button></div>'; }
  function txt(path, ph, cls) { return '<input class="txt ' + (cls || '') + '" data-txt="' + path + '" value="' + NC.esc(get(path) || '') + '" placeholder="' + NC.esc(ph || '') + '">'; }
  function sec(title, body, note) { return '<div class="set-sec"><h4>' + title + '</h4>' + (note ? '<p class="note">' + note + '</p>' : '') + body + '</div>'; }
  function btn(label, act, cls) { return '<button class="btn-neon sm ' + (cls || '') + '" data-act="' + act + '">' + label + '</button>'; }
  function appPick(path) { var p = get(path); return '<button class="btn-neon sm" data-pick="' + path + '">' + NC.esc(p ? NC.appLabel(p) : 'Choose app') + '</button>'; }

  var SECTIONS = [
    ['look', 'Look & feel', 'palette'], ['dial', 'Centre dial', 'speed'], ['halves', 'Halves', 'dock'], ['intro', 'Startup', 'play'],
    ['music', 'Music', 'music'], ['radio', 'Radio', 'radio'], ['keys', 'Wheel keys', 'keypad'], ['alerts', 'Alerts', 'bell'],
    ['obd', 'Engine & OBD', 'engine'], ['places', 'Places & apps', 'pin'], ['system', 'System', 'android']
  ];

  var R = {};
  R.look = function () {
    var pal = Object.keys(NC.PALETTES).map(function (k) {
      var p = NC.PALETTES[k];
      var bgs = p.wall ? 'linear-gradient(90deg,rgba(0,0,0,.55),rgba(0,0,0,.15)),url(' + p.wall + ') center/cover' : 'linear-gradient(135deg,' + p.bg + ',' + NC.rgba(p.p, 0.25) + ')';
      if (p.tex === 'leather') bgs = 'linear-gradient(135deg,#3a3836,#161514)';
      return '<button class="pal' + (S().palette === k ? ' on' : '') + '" data-pal="' + k + '" style="background:' + bgs + '"><div class="dots"><i style="background:' + p.p + ';box-shadow:0 0 10px ' + p.p + '"></i><i style="background:' + p.a + '"></i><i style="background:' + p.d + '"></i></div><b>' + p.name + '</b></button>';
    }).join('');
    var cols = [['p', 'Primary glow'], ['a', 'Accent'], ['d', 'Danger / alerts'], ['ok', 'Good / live'], ['bg', 'Background'], ['tx', 'Text']].map(function (c) {
      return row(c[1], S().colors[c[0]], '<button class="swatch" data-col="' + c[0] + '" style="background:' + S().colors[c[0]] + ';box-shadow:0 0 14px ' + S().colors[c[0]] + '"></button>');
    }).join('');
    return sec('PALETTE', '<div class="pal-grid">' + pal + '</div>') + sec('CUSTOM COLOURS', cols, 'Tap a swatch to fine-tune any colour. Choosing a palette above resets these.') +
      sec('BACKGROUND IMAGE', row('Background', S().colors.wall ? 'This theme has its own wallpaper' : 'Use a picture from the head unit', opts('wall.mode', [['theme', 'Theme'], ['custom', 'My picture'], ['none', 'None']])) +
        row('Choose a picture', 'Any image on the unit (USB, SD card, Downloads…)', btn('CHOOSE…', 'pickWall')) +
        row('Darken image', 'Keeps panels readable', rng('wall.dim', 0, 0.8, 0.02, '%')) + row('Embers & sparks', 'Animated particles on themes that have them', tog('wall.fx'))) +
      sec('EFFECTS', row('Glow intensity', '', rng('glow', 0.3, 1.6, 0.05, 'x')) + row('Scanlines', 'Subtle CRT texture', tog('scanlines')) + row('Speed-reactive grid', 'Background grid scrolls with your speed', tog('motionGrid')) +
        row('Performance', 'Balanced = 30 fps, best for PX5', opts('perf', [['smooth', 'Smooth'], ['balanced', 'Balanced'], ['lite', 'Lite']]))) +
      sec('NIGHT MODE', row('Night mode', 'Auto follows local sunset/sunrise', opts('night.mode', [['auto', 'Auto'], ['on', 'Always'], ['off', 'Off']])) + row('Night dimming', '', rng('night.dim', 0, 0.6, 0.02, '%')) + row('24-hour clock', '', tog('clock24')));
  };
  R.dial = function () {
    var D = S().dial;
    var list = Object.keys(NC.DIAL).map(function (id) {
      var on = D.pages.indexOf(id) >= 0, idx = D.pages.indexOf(id);
      return '<div class="li"><div class="ic glyph">' + NC.svg({ speed: 'speed', clock: 'info', nav: 'nav', engine: 'engine', music: 'music' }[id]) + '</div><div class="nm">' + NC.DIAL_NAMES[id] + (on ? '<small>Position ' + (idx + 1) + '</small>' : '<small>Hidden</small>') + '</div>' +
        (on ? '<button class="ib sm" data-dmv="' + id + '" data-d="-1">' + NC.svg('up') + '</button><button class="ib sm" data-dmv="' + id + '" data-d="1">' + NC.svg('down') + '</button>' : '') +
        '<button class="tog' + (on ? ' on' : '') + '" data-dtog="' + id + '"></button></div>';
    }).join('');
    return sec('PAGES', list, 'Swipe the centre circle left/right to switch. Long-press it to jump here.') +
      sec('SMART AUTO', row('Smart auto-switch', 'Next turn while guiding · speed while driving · clock when parked', tog('dial.auto')) +
        row('After a manual swipe, wait', '', num('dial.holdMin', 1, 1, 30, 'm')) + row('Show clock after parked for', '', num('dial.parkSec', 15, 15, 600, 's'))) +
      sec('DRIVE COUNTER', row('New drive after a stop of', 'Shorter stops continue the distance and time under the date', num('trip.stopMin', 5, 5, 240, 'm'))) +
      sec('SPEEDOMETER', row('Scale maximum', '', num('gauge.max', 20, 140, 260, 'k')) + row('Speed limits to cycle', 'Tap the sign on the dial to cycle', '<input class="txt" data-limits value="' + S().limits.join(', ') + '">'));
  };
  R.halves = function () {
    function side(s, title) {
      var L = S().halves[s];
      var rows = Object.keys(NC.PANELS).map(function (id) {
        var on = L.indexOf(id) >= 0;
        return '<div class="li"><div class="nm">' + NC.PANEL_NAMES[id] + (on ? '<small>#' + (L.indexOf(id) + 1) + '</small>' : '') + '</div>' +
          (on ? '<button class="ib sm" data-hmv="' + s + ':' + id + '" data-d="-1">' + NC.svg('up') + '</button><button class="ib sm" data-hmv="' + s + ':' + id + '" data-d="1">' + NC.svg('down') + '</button>' : '') +
          '<button class="tog' + (on ? ' on' : '') + '" data-htog="' + s + ':' + id + '"></button></div>';
      }).join('');
      return sec(title, rows);
    }
    return '<p class="note" style="font-size:1.5rem;color:rgba(var(--tx),.55);margin-bottom:1.4rem">Swipe up/down inside a half to cycle its panels. The same panel can live in both halves.</p>' + side('L', 'LEFT HALF') + side('R', 'RIGHT HALF');
  };
  R.intro = function () {
    var I = S().intro;
    return sec('ANIMATION', row('Style', '', opts('intro.style', NC.INTRO_STYLES.concat([['random', 'Random']])), '') + '<div style="text-align:right;margin:-.2rem 0 1rem">' + btn('▶ PREVIEW', 'introPreview') + '</div>' +
      row('Play it', 'Wake = every time the unit wakes with ACC on', opts('intro.when', [['wake', 'Every wake'], ['cold', 'Cold boot only'], ['off', 'Off']])) +
      row('Duration', 'Tap the screen to skip anytime', rng('intro.dur', 2, 8, 0.5, 's')) + row('Neon trace word', 'Used by the Neon trace style', txt('intro.word', 'AURIS', 'sm'))) +
      sec('GREETING', row('Your name', 'Used as {name}', txt('name', 'Lampros')) + row('Morning (5–12)', '', txt('intro.greet.morning')) + row('Afternoon (12–18)', '', txt('intro.greet.afternoon')) +
        row('Evening (18–22)', '', txt('intro.greet.evening')) + row('Night (22–5)', '', txt('intro.greet.night')) + row('Second line', '{date} {time} {temp} {name}', txt('intro.sub')),
        'Greek works too, e.g. "Καλημέρα, {name}".');
  };
  R.music = function () {
    return sec('MUSIC BUTTON', row('Main player', 'Opened when there is internet', appPick('music.pkg')) + row('Offline player', 'Opened when there is no internet', appPick('music.offline')) + row('Check internet first', '', tog('music.checkNet'))) +
      sec('VISUALIZER', row('Style', 'Ring is always used on the centre dial', opts('viz.style', [['mirror', 'Mirror bars'], ['scope', 'Oscilloscope'], ['mountains', 'Neon mountains']])) +
        row('React to real audio', 'Needs microphone/audio permission', tog('viz.reactive') + btn('GRANT', 'permMic')) + row('Sensitivity', '', rng('viz.sens', 0.4, 2.5, 0.1, 'x'))) +
      sec('NOW PLAYING', row('Notification access', 'Needed to show title/art and control any player', btn('OPEN', 'permNotif')));
  };
  R.radio = function () {
    var ps = S().radio.presets.slice(0, 9).map(function (p, i) {
      return '<div class="li"><div class="nm">Preset ' + (i + 1) + '</div><input class="txt sm" data-txt="radio.presets.' + i + '.f" value="' + NC.esc(p.f) + '" placeholder="99.5"><input class="txt" style="width:20rem" data-txt="radio.presets.' + i + '.n" value="' + NC.esc(p.n) + '" placeholder="Station name"></div>';
    }).join('');
    return sec('PRESETS (FM)', ps, 'Hold a preset on the Radio panel to save the current station. Tapping a preset seeks until that frequency is reached.') +
      sec('TUNER', row('Seek', 'Find the next / previous station', btn('◀ SEEK', 'seekPrev') + btn('SEEK ▶', 'seekNext')) + row('Stock Radio app', 'Not needed any more — open it only if you want its own screen', btn('OPEN', 'radioOpen')),
        'The launcher runs the FM tuner itself. While the radio plays: the tuning knob steps the frequency, the wheel ◀ ▶ keys seek, and play/pause switches the radio off.') +
      sec('RDS & DIAGNOSTICS', row('Radio diagnostics', 'Shows what the radio and the car service report — RDS appears automatically when the firmware shares it', btn('SHOW', 'radioDiag')));
  };
  R.keys = function () {
    var M = S().keys.map, acts = [['playpause', 'Play / pause'], ['next', 'Next'], ['prev', 'Previous'], ['dialnext', 'Next dial page'], ['radio', 'Open radio panel'], ['music', 'Music button'], ['home', 'Go home'], ['none', 'Ignore']];
    var rows = Object.keys(M).map(function (code) {
      return '<div class="li"><span class="keycap">' + code + '</span><div class="nm"></div><select class="txt" style="width:22rem" data-keymap="' + code + '">' + acts.map(function (a) { return '<option value="' + a[0] + '"' + (M[code] === a[0] ? ' selected' : '') + '>' + a[1] + '</option>'; }).join('') + '</select><button class="ib sm del" data-keydel="' + code + '">' + NC.svg('trash') + '</button></div>';
    }).join('');
    return sec('STEERING-WHEEL KEYS', row('Handle wheel keys', 'Routes your learned wheel buttons to Spotify & other players, even when the launcher is in the background', tog('keys.on')) +
      'Your Wheelkey Study learning stays as it is. Use LEARN, press a wheel button, then pick what it does.') +
      sec('MAPPINGS', rows + '<div style="text-align:right;margin-top:1rem"><span class="keycap" id="learnCap">—</span> ' + btn('LEARN A KEY', 'learn') + '</div>');
  };
  R.alerts = function () {
    var A = 'alerts.';
    return sec('DRIVING', row('Overspeed warning', 'Uses the speed-limit sign on the dial', tog(A + 'overspeed.on') + num(A + 'overspeed.tol', 1, 0, 15, 'k') + tog(A + 'overspeed.chime')) +
      row('Shift light', 'LED bar + flash', tog(A + 'shift.on') + num(A + 'shift.rpm', 250, 2500, 7000, 'rpm') + tog(A + 'shift.chime')) +
      row('Over-rev', 'Above redline', tog(A + 'overrev.on') + num('gauge.redline', 100, 4000, 8000, 'rpm') + tog(A + 'overrev.chime')) +
      row('Break reminder', 'After continuous driving', tog(A + 'fatigue.on') + num(A + 'fatigue.mins', 15, 30, 300, 'm') + tog(A + 'fatigue.chime')), 'Last switch on each row = chime.') +
      sec('ENGINE (OBD)', row('Engine cold', 'Blue glow until warm', tog(A + 'cold.on') + num(A + 'cold.temp', 5, 40, 90, 'C')) +
        row('Engine hot', '', tog(A + 'hot.on') + num(A + 'hot.temp', 1, 95, 125, 'C') + tog(A + 'hot.chime')) +
        row('Charging voltage low', 'Engine running', tog(A + 'voltLow.on') + num(A + 'voltLow.run', 0.1, 12, 14, 'V') + tog(A + 'voltLow.chime')) +
        row('Battery low', 'Engine off', num(A + 'voltLow.off', 0.1, 11, 13, 'V')) +
        row('Over-voltage', '', tog(A + 'voltHigh.on') + num(A + 'voltHigh.v', 0.1, 14.5, 16.5, 'V') + tog(A + 'voltHigh.chime')) +
        row('Check-engine light (MIL)', 'Any stored DTC', tog(A + 'mil.on') + tog(A + 'mil.chime')) +
        row('Intake air hot', '', tog(A + 'iat.on') + num(A + 'iat.temp', 5, 40, 90, 'C') + tog(A + 'iat.chime')) +
        row('OBD link lost', '', tog(A + 'obdLost.on') + tog(A + 'obdLost.chime')));
  };
  R.obd = function () {
    var devs = NC.callJ('obdDevices') || [], O = S().obd;
    var list = devs.map(function (d) { return '<div class="li"><div class="ic glyph">' + NC.svg('bt') + '</div><div class="nm">' + NC.esc(d.name || 'Unknown') + '<small>' + d.addr + '</small></div>' + (O.addr === d.addr ? '<span class="chip live">SELECTED</span>' : btn('USE', 'obdUse:' + d.addr + '|' + (d.name || ''))) + '</div>'; }).join('') || '<div class="muted" style="font-size:1.6rem">No paired devices found.</div>';
    var presets = [['1.4 VVT-i (4ZZ-FE)', 1.398, 'petrol', 6200], ['1.6 VVT-i (1ZR-FE)', 1.598, 'petrol', 6400], ['1.4 D-4D (1ND-TV)', 1.364, 'diesel', 4800], ['2.0 D-4D (1AD-FTV)', 1.998, 'diesel', 4800]];
    return sec('DONGLE', list + row('Or enter MAC address', 'e.g. 00:1D:A5:68:98:8B', txt('obd.addr', 'MAC address')) + row('Connect automatically', 'On start and after wake', tog('obd.auto')) +
      '<div style="text-align:right">' + btn('CONNECT NOW', 'obdConnect') + ' ' + btn('DISCONNECT', 'obdDisconnect', 'warn') + '</div>',
      'On your PX5, pair the ELM327 in the stock Bluetooth app → OBD page (PIN 1234 or 0000), then pick it here.') +
      sec('ENGINE PROFILE', '<div class="opts" style="text-align:left;max-width:none;margin-bottom:1rem">' + presets.map(function (p) { return '<button data-eng="' + p.join('|') + '"' + (S().engine.preset === p[0] ? ' class="on"' : '') + '>' + p[0] + '</button>'; }).join('') + '</div>' +
        row('Displacement', 'Litres, for fuel estimate when no MAF', num('engine.disp', 0.001, 0.8, 3.5)) + row('Fuel', '', opts('engine.fuel', [['petrol', 'Petrol'], ['diesel', 'Diesel']])) + row('RPM scale', '', num('gauge.rpmMax', 500, 5000, 9000, 'rpm'))) +
      sec('OBD PAGE', row('Fuel price', 'For cost per km and drive cost', num('obd.price', 0.01, 0.5, 4, '€')) +
        row('Best 0–100', O.best100 ? O.best100.toFixed(1) + ' s' : 'No run yet', O.best100 ? btn('RESET', 'best100Reset', 'warn') : '') + obdItems(),
        'Tick the values to show on the LIVE tab and use ▲ to move them up. Long-press the tiles on the OBD page to reset min / max.');
  };
  function obdItems() {
    var O = S().obd, M = NC.OBD_METRICS || {}, cur = O.items && O.items.length ? O.items.slice() : (NC.OBD_DEFAULT || []).slice();
    var rest = Object.keys(M).filter(function (k) { return cur.indexOf(k) < 0 && ['rpm', 'spd', 'cool'].indexOf(k) < 0; });
    return '<div class="obd-items">' + cur.concat(rest).map(function (k, i) {
      var on = cur.indexOf(k) >= 0;
      return '<div class="li"><button class="tog' + (on ? ' on' : '') + '" data-oit="' + k + '"></button><div class="nm">' + NC.esc(M[k].l) + (M[k].u ? '<small>' + NC.esc(M[k].u) + '</small>' : '') + '</div>' +
        (on && i > 0 ? '<button class="ib sm" data-oup="' + k + '">' + NC.svg('up') + '</button>' : '') + '</div>';
    }).join('') + '</div>';
  };
  R.places = function () {
    var navs = [['com.waze', 'Waze'], ['com.google.android.apps.maps', 'Google Maps'], ['com.sygic.aura', 'Sygic'], ['net.osmand', 'OsmAnd']].filter(function (n) { return NC.hasApp(n[0]) || !NC.apps.length; });
    var sc = S().shortcuts.map(function (it, i) { return '<div class="li"><div class="ic"><img src="' + NC.iconUrl(it.pkg) + '"></div><div class="nm">' + NC.esc(NC.itemLabel(it)) + '</div><button class="ib sm" data-scmv="' + i + '" data-d="-1">' + NC.svg('up') + '</button><button class="ib sm del" data-scdel="' + i + '">' + NC.svg('trash') + '</button></div>'; }).join('');
    return sec('NAVIGATION', row('Home address', '', txt('places.home', 'Street, city')) + row('Work address', '', txt('places.work', 'Street, city')) + row('Navigation app', '', opts('places.navApp', navs))) +
      sec('SHORTCUTS PANEL', sc + '<div style="text-align:right;margin-top:.6rem">' + btn('+ ADD APP', 'scAdd') + '</div>', 'You can also long-press any app in the app drawer.') +
      sec('WEATHER', row('City label', 'Leave empty to detect automatically', txt('wxCity', 'Athens')));
  };
  R.system = function () {
    var p = NC.callJ('perms') || {}, info = NC.callJ('info') || {};
    function st(ok) { return ok ? '<span class="chip live">OK</span>' : '<span class="chip err">MISSING</span>'; }
    var wv = parseInt(info.webview, 10);
    return sec('LAUNCHER', row('Default home app', 'Make Darth Launcher open on Home', (p.home ? '<span class="chip live">DEFAULT</span>' : '') + btn('SET', 'home')) +
      row('Hide system bar', 'Full-screen (swipe down from the top to show it)', tog('fullscreen'))) +
      sec('DISPLAY', row('Text size', 'Side panels, menus and messages', num('uiScale', 0.05, 0.9, 1.7, 'x')) +
        row('Centre circle size', 'Smaller leaves more room for the side panels', num('dialSize', 0.05, 0.45, 1, '%')) +
        row('Compatibility rendering', 'Draws on the CPU instead of the graphics chip. Try it if the screen flickers (slower animations)', tog('compatRender'))) +
      sec('PERMISSIONS', row('Location (GPS)', 'Speed, trip, weather, night mode', st(p.loc) + btn('GRANT', 'permLoc')) + row('Notification access', 'Now playing & navigation turns', st(p.notif) + btn('OPEN', 'permNotif')) +
        row('Microphone / audio', 'Real audio visualizer', st(p.mic) + btn('GRANT', 'permMic')) + row('Bluetooth', 'OBD dongle', st(p.bt) + btn('GRANT', 'permBt'))) +
      sec('ABOUT', row('Darth Launcher', 'Version ' + (info.ver || '1.0'), '') + row('Android', NC.esc(info.android || '') + ' · ' + NC.esc(info.model || ''), '') +
        row('WebView', 'Chrome ' + (info.webview || '?') + (wv && wv < 70 ? ' — update "Android System WebView" from Play Store for best results' : ''), '') +
        row('Reset all settings', '', btn('RESET', 'reset', 'warn')));
  };

  function render() {
    $('#setNav').innerHTML = SECTIONS.map(function (s) { return '<button data-sec="' + s[0] + '"' + (s[0] === cur ? ' class="on"' : '') + '>' + NC.svg(s[2]) + s[1] + '</button>'; }).join('');
    var y = $('#setBody').scrollTop; $('#setBody').innerHTML = R[cur](); $('#setBody').scrollTop = y;
  }
  function rebuildAfter(path) {
    if (/^(halves|dial\.pages|shortcuts)/.test(path)) NC.emit('rebuild');
    if (/^(colors|glow|scanlines|perf|night|wall)/.test(path)) { NC.applyLook(); NC.wall.sync(); }
    if (path === 'fullscreen') NC.call('setFullscreen', S().fullscreen ? '1' : '0');
    if (path === 'uiScale' || path === 'dialSize') NC.fit();
    if (path === 'compatRender') NC.call('setCompat', S().compatRender ? '1' : '0');
    if (path === 'keys' || /^keys|^radio\.seek|^radio\.presets/.test(path)) pushKeys();
  }
  function pushKeys() { NC.call('setKeys', JSON.stringify({ on: S().keys.on, map: S().keys.map, skipWhenRadio: S().keys.skipWhenRadio, seekNext: S().radio.seekNext, seekPrev: S().radio.seekPrev, radioPkg: S().radio.pkg, musicPkg: S().music.pkg, presets: S().radio.presets.map(function (p) { return p.f || ''; }) })); }
  NC.pushKeys = pushKeys;

  /* ---- colour picker ---- */
  function hsl2hex(h, s, l) { s /= 100; l /= 100; var k = function (n) { return (n + h / 30) % 12; }, a = s * Math.min(l, 1 - l), f = function (n) { return l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); }; return NC.rgb2hex(255 * f(0), 255 * f(8), 255 * f(4)); }
  function hex2hsl(hex) { var c = NC.hex2rgb(hex).map(function (x) { return x / 255; }), mx = Math.max.apply(0, c), mn = Math.min.apply(0, c), h = 0, s = 0, l = (mx + mn) / 2, d = mx - mn;
    if (d) { s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === c[0] ? (c[1] - c[2]) / d + (c[1] < c[2] ? 6 : 0) : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4; h *= 60; }
    return [Math.round(h), Math.round(s * 100), Math.round(l * 100)]; }
  function colorPicker(key) {
    var orig = S().colors[key], hsl = hex2hsl(orig), m = $('#modal'), b = $('#modalBox');
    var sw = ['#4FC3FF', '#00F0FF', '#39FF14', '#3DFFB0', '#7C5CFF', '#B388FF', '#FF2EC4', '#FF1744', '#FF3D57', '#FF7A1A', '#FFB300', '#FFC857', '#FFEA00', '#E2F4FF', '#FFFFFF', '#040810', '#0A0418', '#020502', '#080203', '#070604'];
    function paint() {
      var hex = hsl2hex(hsl[0], hsl[1], hsl[2]);
      b.querySelector('.cp-prev').style.cssText = 'color:' + hex + ';text-shadow:0 0 18px ' + hex + ';border:1px solid ' + hex;
      b.querySelector('.cp-prev').textContent = hex;
      b.querySelector('[data-c="s"]').style.background = 'linear-gradient(90deg,' + hsl2hex(hsl[0], 0, hsl[2]) + ',' + hsl2hex(hsl[0], 100, hsl[2]) + ')';
      b.querySelector('[data-c="l"]').style.background = 'linear-gradient(90deg,#000,' + hsl2hex(hsl[0], hsl[1], 50) + ',#fff)';
      S().colors[key] = hex; S().palette = 'custom'; NC.applyLook();
    }
    b.innerHTML = '<h3>COLOUR</h3><div class="cp-prev"></div><div class="cp-sw">' + sw.map(function (c) { return '<button data-sw="' + c + '" style="background:' + c + '"></button>'; }).join('') + '</div>' +
      '<div class="cp-sl"><label>HUE</label><input type="range" min="0" max="360" data-c="h" value="' + hsl[0] + '" style="background:linear-gradient(90deg,red,#ff0,lime,cyan,blue,#f0f,red)"></div>' +
      '<div class="cp-sl"><label>SATURATION</label><input type="range" min="0" max="100" data-c="s" value="' + hsl[1] + '"></div>' +
      '<div class="cp-sl"><label>LIGHTNESS</label><input type="range" min="0" max="100" data-c="l" value="' + hsl[2] + '"></div>' +
      '<div class="modal-btns"><button class="btn-neon" data-x="cancel">CANCEL</button><button class="btn-neon solid" data-x="ok">DONE</button></div>';
    m.classList.remove('hidden'); paint();
    b.oninput = function (e) { var c = e.target.dataset.c; if (!c) return; hsl[{ h: 0, s: 1, l: 2 }[c]] = +e.target.value; paint(); };
    b.onclick = function (e) {
      var s = e.target.closest('[data-sw]'); if (s) { hsl = hex2hsl(s.dataset.sw); ['h', 's', 'l'].forEach(function (c, i) { b.querySelector('[data-c="' + c + '"]').value = hsl[i]; }); paint(); return; }
      var x = e.target.closest('[data-x]'); if (!x) return;
      if (x.dataset.x === 'cancel') { S().colors[key] = orig; NC.applyLook(); }
      m.classList.add('hidden'); NC.save(); render();
    };
  }
  function pickApp(title, cb) {
    var m = $('#modal'), b = $('#modalBox');
    b.innerHTML = '<h3>' + title + '</h3><input class="search" style="width:100%;max-width:none;margin-bottom:1rem" placeholder="Search…"><div class="pick-list"></div><div class="modal-btns"><button class="btn-neon" data-x="1">CANCEL</button></div>';
    function draw(qq) { qq = (qq || '').toLowerCase(); b.querySelector('.pick-list').innerHTML = NC.apps.filter(function (a) { return !qq || a.label.toLowerCase().indexOf(qq) >= 0; }).map(function (a) { return '<div class="li" data-p="' + NC.esc(a.pkg) + '"><div class="ic"><img src="' + NC.iconUrl(a.pkg) + '"></div><div class="nm">' + NC.esc(a.label) + '<small>' + NC.esc(a.pkg) + '</small></div></div>'; }).join(''); }
    draw(''); m.classList.remove('hidden');
    b.querySelector('.search').oninput = function (e) { draw(e.target.value); };
    b.onclick = function (e) { var p = e.target.closest('[data-p]'); if (p) { m.classList.add('hidden'); cb(p.dataset.p); } else if (e.target.closest('[data-x]')) m.classList.add('hidden'); };
  }

  function move(arr, item, d) { var i = arr.indexOf(item), j = i + d; if (i < 0 || j < 0 || j >= arr.length) return; arr.splice(i, 1); arr.splice(j, 0, item); }

  function wire() {
    var body = $('#setBody');
    $('#setNav').addEventListener('click', function (e) { var b = e.target.closest('[data-sec]'); if (b) { cur = b.dataset.sec; $('#setBody').scrollTop = 0; render(); } });
    body.addEventListener('click', function (e) {
      var t = e.target.closest('button,[data-p]'); if (!t) return; var d = t.dataset;
      if (d.tog) { set(d.tog, !get(d.tog)); rebuildAfter(d.tog); render(); return; }
      var op = t.parentNode.dataset && t.parentNode.dataset.opts;
      if (op && d.v != null) { var v = d.v; if (v === 'true' || v === 'false') v = v === 'true'; set(op, v); rebuildAfter(op); render(); return; }
      var nm = t.closest('[data-num]');
      if (nm && d.d) { var nd = nm.dataset, step = +nd.step, nv = Math.round((get(nd.num) + step * +d.d) / step) * step; nv = NC.clamp(+nv.toFixed(3), +nd.min, +nd.max); set(nd.num, nv); rebuildAfter(nd.num); render(); return; }
      if (d.pal) { S().palette = d.pal; S().colors = NC.deep(NC.PALETTES[d.pal]); S().wall = S().wall || {}; if (S().colors.wall && (S().wall.mode === 'none' || (S().wall.mode === 'custom' && !S().wall.v))) S().wall.mode = 'theme'; if (d.pal === 'fireice') S().intro.style = 'reveal'; NC.save(); NC.applyLook(); NC.wall.sync(); render(); return; }
      if (d.col) { colorPicker(d.col); return; }
      if (d.pick) { pickApp('CHOOSE APP', function (pkg) { set(d.pick, pkg); rebuildAfter(d.pick); render(); }); return; }
      if (d.dtog) { var P = S().dial.pages, i = P.indexOf(d.dtog); if (i >= 0) { if (P.length > 1) P.splice(i, 1); } else P.push(d.dtog); NC.save(); NC.emit('rebuild'); render(); return; }
      if (d.dmv) { move(S().dial.pages, d.dmv, +d.d); NC.save(); NC.emit('rebuild'); render(); return; }
      if (d.htog) { var hs = d.htog.split(':'), L = S().halves[hs[0]], k = L.indexOf(hs[1]); if (k >= 0) { if (L.length > 1) L.splice(k, 1); } else L.push(hs[1]); NC.save(); NC.emit('rebuild'); render(); return; }
      if (d.hmv) { var hm = d.hmv.split(':'); move(S().halves[hm[0]], hm[1], +d.d); NC.save(); NC.emit('rebuild'); render(); return; }
      if (d.eng) { var e2 = d.eng.split('|'); S().engine.preset = e2[0]; S().engine.disp = +e2[1]; S().engine.fuel = e2[2]; S().gauge.redline = +e2[3]; S().alerts.shift.rpm = Math.min(S().alerts.shift.rpm, +e2[3] - 500); NC.save(); render(); return; }
      if (d.keydel) { delete S().keys.map[d.keydel]; NC.save(); pushKeys(); render(); return; }
      if (d.oit || d.oup) {
        var O = S().obd, cur = O.items && O.items.length ? O.items.slice() : NC.OBD_DEFAULT.slice();
        if (d.oit) { var ix = cur.indexOf(d.oit); if (ix >= 0) cur.splice(ix, 1); else cur.push(d.oit); }
        else { var j = cur.indexOf(d.oup); if (j > 0) { cur.splice(j - 1, 0, cur.splice(j, 1)[0]); } }
        O.items = cur; NC.save(); render(); return;
      }
      if (d.scdel) { S().shortcuts.splice(+d.scdel, 1); NC.save(); NC.emit('rebuild'); render(); return; }
      if (d.scmv) { var sc = S().shortcuts, si = +d.scmv; if (si > 0) { sc.splice(si - 1, 0, sc.splice(si, 1)[0]); NC.save(); NC.emit('rebuild'); render(); } return; }
      if (d.act) act(d.act, t);
    });
    body.addEventListener('input', function (e) {
      var d = e.target.dataset;
      if (d.rng) { set(d.rng, parseFloat(e.target.value)); e.target.nextSibling.textContent = fmtv(e.target.value, d.fmt); rebuildAfter(d.rng); }
    });
    body.addEventListener('change', function (e) {
      var d = e.target.dataset;
      if (d.txt) { var v = e.target.value.trim(); set(d.txt, v); rebuildAfter(d.txt); if (/^radio\.presets/.test(d.txt)) NC.emit('settings'); }
      if (d.limits != null) { var L = e.target.value.split(/[,\s]+/).map(Number).filter(function (x) { return x > 0 && x < 300; }); if (L.length) { S().limits = L; S().limitIdx = Math.min(S().limitIdx, L.length - 1); NC.save(); } }
      if (d.keymap) { S().keys.map[d.keymap] = e.target.value; NC.save(); pushKeys(); }
    });
  }
  function act(a, el) {
    if (a === 'introPreview') { NC.overlay.close(); NC.intro.play(null, function () { NC.settings.open('intro'); }); return; }
    if (a === 'pickWall') { if (NC.call('pickWallpaper') == null) NC.toast('palette', 'Only on the head unit', 'Picking a picture works in the Android app', 'a'); }
    if (a === 'radioDiag') {
      var dg = NC.callJ('radioDiag') || {}, lines = ['— launcher & car service —'].concat(dg.carLog || []).concat(['— stock radio reports —']).concat(dg.radio || []);
      var rs = NC.st.radio || {}, how = rs.jump === 'walk' ? 'stepping (no direct tuning)' : rs.jump ? 'direct (' + rs.jump + ')' : 'not tested yet — runs on the first preset';
      var m = $('#modal'), b = $('#modalBox');
      b.innerHTML = '<h3>RADIO DIAGNOSTICS</h3><p class="note" style="font-size:1.5rem;margin-bottom:1rem">Car service: ' + (dg.car ? 'connected' : 'not available') + ' · active source: <b>' + NC.esc(dg.av || '?') + '</b> · preset tuning: <b>' + how + '</b><br>Tune the radio, then press REFRESH. Screenshot this list if the station name doesn\'t show.</p>' +
        '<pre style="font-size:1.25rem;white-space:pre-wrap;max-height:50vh;overflow:auto;background:rgba(0,0,0,.4);padding:1rem;border-radius:1rem">' + NC.esc(lines.join('\n') || '(nothing received yet)') + '</pre>' +
        '<div class="modal-btns"><button class="btn-neon" data-x="e">EXPORT RADIO APP</button><button class="btn-neon" data-x="t">RE-TEST TUNING</button><button class="btn-neon" data-x="r">REFRESH</button><button class="btn-neon solid" data-x="c">CLOSE</button></div>';
      m.classList.remove('hidden'); b.onclick = function (e) {
        var x = e.target.closest('[data-x]'); if (!x) return; var k = x.dataset.x;
        if (k === 'r') act('radioDiag');
        else if (k === 't') { NC.call('radioCmd', 'jumpreset'); NC.toast('radio', 'Tuning test reset', 'Press a preset to run it — it takes a few seconds', 'p'); setTimeout(function () { act('radioDiag'); }, 300); }
        else if (k === 'e') {
          var r = NC.call('radioExport');
          if (r === 'ask') NC.toast('info', 'Allow storage', 'Then press EXPORT again', 'a');
          else if (r) NC.toast('ok', 'Exported to Download/DarthLauncher', r.split('\n').map(function (p) { return p.split('/').pop(); }).join(', '), 'ok', { ms: 7000 });
          else NC.toast('warn', 'Export failed', 'Couldn\'t copy the radio app', 'd');
        }
        else m.classList.add('hidden');
      };
      return;
    }
    if (a === 'permMic') NC.call('perm', 'mic');
    if (a === 'permNotif') NC.call('perm', 'notif');
    if (a === 'permLoc') NC.call('perm', 'loc');
    if (a === 'permBt') NC.call('perm', 'bt');
    if (a === 'home') NC.call('chooseHome');
    if (a === 'best100Reset') { S().obd.best100 = 0; NC.save(); render(); return; }
    if (a === 'radioOpen') NC.call('radioCmd', 'open');
    if (a === 'seekNext') NC.call('radioCmd', 'next');
    if (a === 'seekPrev') NC.call('radioCmd', 'prev');
    if (a === 'obdConnect') NC.obd.connect();
    if (a === 'obdDisconnect') NC.call('obdDisconnect');
    if (a.indexOf('obdUse:') === 0) { var p = a.slice(7).split('|'); S().obd.addr = p[0]; S().obd.name = p[1]; NC.save(); render(); NC.obd.connect(); }
    if (a === 'scAdd') pickApp('ADD SHORTCUT', function (pkg) { var sc = S().shortcuts; if (sc.length >= 6) sc.pop(); sc.push({ t: 'app', pkg: pkg }); NC.save(); NC.emit('rebuild'); render(); });
    if (a === 'reset') NC.confirm('Reset all settings?', 'Colours, panels, presets, fast calls, key mappings and alerts go back to defaults.', 'RESET', function () { NC.resetSettings(); NC.emit('rebuild'); pushKeys(); render(); });
    if (a === 'learn') {
      var cap = $('#learnCap'); cap.textContent = 'PRESS…'; cap.classList.add('learn'); NC.call('keyLearn', '1');
      learnCb = function (code) { cap.classList.remove('learn'); cap.textContent = code; if (!S().keys.map[code]) S().keys.map[code] = 'none'; NC.save(); pushKeys(); setTimeout(render, 600); };
      setTimeout(function () { if (learnCb) { learnCb = null; cap.classList.remove('learn'); cap.textContent = 'TIMEOUT'; NC.call('keyLearn', '0'); } }, 10000);
    }
  }
  NC.on('native:key', function (k) { if (learnCb && k && k.code != null) { var cb = learnCb; learnCb = null; NC.call('keyLearn', '0'); cb(String(k.code)); } });

  NC.settings = {
    pushKeys: pushKeys,
    open: function (secId) { if (secId) cur = secId; NC.overlay.open('ovSettings'); render(); }
  };
  document.addEventListener('DOMContentLoaded', function () { wire(); pushKeys(); });
  if (document.readyState !== 'loading') { wire(); setTimeout(pushKeys, 0); }
})();
