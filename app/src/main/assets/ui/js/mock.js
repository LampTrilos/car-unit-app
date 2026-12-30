/* ============================================================
   Browser preview bridge — only used when CarBridge (Java) is
   absent. Simulates a drive so the UI can be previewed on a PC.
   ============================================================ */
(function () {
  'use strict';
  if (window.CarBridge) return;
  var t0 = Date.now();
  function t() { return (Date.now() - t0) / 1000; }
  var prefs = {};
  var playing = true, track = 0, trackStart = Date.now();
  var TRACKS = [
    { title: 'Nightcall', artist: 'Kavinsky', album: 'OutRun', dur: 258, hue: 200 },
    { title: 'Resonance', artist: 'HOME', album: 'Odyssey', dur: 212, hue: 290 },
    { title: 'Turbo Killer', artist: 'Carpenter Brut', album: 'Trilogy', dur: 201, hue: 340 }
  ];
  var radio = { on: true, band: 'FM', freq: 99.5, ch: 3 };
  var dtcs = ['P0171', 'P0420'];
  var rec = false, obdState = 'live';

  function artURL(h) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="hsl(' + h + ',90%,55%)"/><stop offset="1" stop-color="hsl(' + (h + 60) + ',80%,18%)"/></linearGradient></defs>' +
      '<rect width="200" height="200" fill="url(#g)"/><circle cx="100" cy="118" r="46" fill="hsl(' + (h + 30) + ',100%,70%)" opacity=".85"/>' +
      '<g stroke="hsl(' + h + ',100%,80%)" stroke-width="2" opacity=".55">' + [0, 1, 2, 3, 4, 5].map(function (i) { return '<line x1="0" y1="' + (150 + i * 10) + '" x2="200" y2="' + (150 + i * 10) + '"/>'; }).join('') + '</g></svg>';
    return 'data:image/svg+xml;base64,' + btoa(svg);
  }
  var APPS = [
    ['com.waze', 'Waze', '#33CCFF'], ['com.google.android.apps.maps', 'Maps', '#34A853'], ['com.spotify.music', 'Spotify', '#1DB954'],
    ['com.google.android.youtube', 'YouTube', '#FF0000'], ['com.microntek.radio', 'Radio', '#FFB300'], ['com.microntek.bluetooth', 'Bluetooth', '#2979FF'],
    ['com.microntek.music', 'Music', '#FF4081'], ['com.android.chrome', 'Chrome', '#FBBC05'], ['com.android.settings', 'Settings', '#90A4AE'],
    ['com.microntek.avin', 'AV In', '#7E57C2'], ['com.microntek.dvr', 'Dashcam', '#26A69A'], ['org.prowl.torque', 'Torque', '#E53935'],
    ['com.google.android.apps.youtube.music', 'YT Music', '#FF3D00'], ['com.android.vending', 'Play Store', '#00C853'], ['com.microntek.carsettings', 'Car Settings', '#78909C'],
    ['com.estrongs.android.pop', 'Files', '#FFA000'], ['com.google.android.gm', 'Gmail', '#EA4335'], ['com.android.calculator2', 'Calculator', '#5C6BC0']
  ];
  window.MOCK_ICON = function (pkg) {
    var a = APPS.filter(function (x) { return x[0] === pkg; })[0]; if (!a) return null;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + a[2] + '"/><stop offset="1" stop-color="' + a[2] + '" stop-opacity=".65"/></linearGradient></defs>' +
      '<rect x="6" y="6" width="84" height="84" rx="22" fill="url(#g)"/><text x="48" y="62" font-family="Arial" font-weight="bold" font-size="40" text-anchor="middle" fill="#fff">' + a[1][0] + '</text></svg>';
    return 'data:image/svg+xml;base64,' + btoa(svg);
  };

  function speedAt(s) { // a looping fake drive: city → highway → city
    var c = s % 160;
    if (c < 8) return 0;
    if (c < 40) return 48 + 10 * Math.sin(c / 3);
    if (c < 60) return 48 + (c - 40) * 4.4;
    if (c < 110) return 128 + 9 * Math.sin(c / 4);
    if (c < 130) return 128 - (c - 110) * 4;
    return Math.max(0, 48 - (c - 130) * 1.8);
  }

  window.MockBridge = {
    prefGet: function (k) { return prefs[k] != null ? prefs[k] : (function () { try { return localStorage.getItem('nc.' + k); } catch (e) { return null; } })(); },
    prefSet: function (k, v) { prefs[k] = v; try { localStorage.setItem('nc.' + k, v); } catch (e) {} return '1'; },
    apps: function () { return JSON.stringify(APPS.map(function (a) { return { pkg: a[0], label: a[1] }; })); },
    launch: function (p) { console.log('launch', p); return '1'; },
    action: function (j) { console.log('action', j); return '1'; },
    media: function () {
      var tr = TRACKS[track], pos = playing ? (Date.now() - trackStart) / 1000 : 0;
      if (pos > tr.dur) { track = (track + 1) % TRACKS.length; trackStart = Date.now(); pos = 0; tr = TRACKS[track]; }
      return JSON.stringify({ ok: true, pkg: 'com.spotify.music', app: 'Spotify', title: tr.title, artist: tr.artist, album: tr.album, playing: playing, pos: pos * 1000, dur: tr.dur * 1000, artV: track + 1, artUrl: artURL(tr.hue) });
    },
    mediaCmd: function (c) {
      if (c === 'toggle') playing = !playing; else if (c === 'next') { track = (track + 1) % 3; trackStart = Date.now(); } else if (c === 'prev') { track = (track + 2) % 3; trackStart = Date.now(); }
      return '1';
    },
    radio: function () { return JSON.stringify({ ok: true, on: radio.on, band: radio.band, freq: radio.freq, ch: radio.ch, ps: radio.freq === 99.5 ? 'RYTHMOS' : '', rt: radio.freq === 99.5 ? 'Now playing: Pyx Lax - Moro Mou — 949 traffic news at 10:30' : '', ts: Date.now() }); },
    radioCmd: function (c) {
      if (c === 'next') radio.freq = Math.min(108, +(radio.freq + 0.7).toFixed(1));
      if (c === 'prev') radio.freq = Math.max(87.5, +(radio.freq - 0.7).toFixed(1));
      if (c === 'toggle') radio.on = !radio.on;
      if (c === 'on') radio.on = true; if (c === 'off') radio.on = false;
      if (c === 'up') radio.freq = Math.min(108, +(radio.freq + 0.1).toFixed(1)); if (c === 'down') radio.freq = Math.max(87.5, +(radio.freq - 0.1).toFixed(1));
      if (c.indexOf('tune:') === 0) { radio.freq = parseFloat(c.slice(5)); radio.on = true; }
      return '1';
    },
    fft: function () {
      if (!playing) return '';
      var s = t(), out = [], beat = Math.pow(Math.max(0, Math.sin(s * Math.PI * 2 * 2.05)), 8);
      for (var i = 0; i < 48; i++) {
        var f = i / 47, base = 0.85 * Math.exp(-f * 2.2) + 0.15;
        var v = base * (0.55 + 0.25 * Math.sin(s * 3.1 + i * 0.7) + 0.2 * Math.sin(s * 7.3 + i * 1.9)) + beat * (1 - f) * 0.45;
        out.push(Math.max(0, Math.min(1, v)).toFixed(3));
      }
      return out.join(',');
    },
    vizEnable: function () { return '1'; },
    gps: function () {
      var s = t(), spd = speedAt(s);
      return JSON.stringify({ ok: true, fix: true, spd: spd, brg: (40 + s * 2) % 360, alt: 142 + 20 * Math.sin(s / 30), lat: 37.9838, lon: 23.7275, acc: 4, ts: Date.now(), drive: { id: 1, m: 12400 + s * 12, s: 1500 + s } });
    },
    obd: function () {
      if (obdState !== 'live') return JSON.stringify({ state: obdState, msg: '' });
      var s = t(), spd = speedAt(s), rpm = spd < 1 ? 780 + 30 * Math.sin(s * 3) : 1100 + (spd % 42) * 95 + 400 * Math.sin(s * .9);
      if (s % 160 > 40 && s % 160 < 47) rpm = 2500 + (s % 160 - 40) * 520; // simulate a hard pull to show shift lights
      var cool = Math.min(89, 40 + s * 1.2);
      return JSON.stringify({ state: 'live', proto: 'ISO 15765-4 CAN', rpm: rpm, spd: spd, cool: cool, volt: 14.1 + .1 * Math.sin(s), maf: rpm / 800 * 2.6 * (spd > 1 ? 1.4 : 1), map: 35 + rpm / 120, iat: 24, load: 22 + (spd % 30), thr: 14 + (spd % 20), mil: true, dtcN: 2, ts: Date.now(),
        ext: { stft: 3 * Math.sin(s * 1.3) + (Math.random() - .5) * 2, ltft: 4.7, timing: 8 + (spd % 20) / 2, o2s1: .45 + .4 * Math.sin(s * 5), o2s2: .68, fuelsys: cool > 60 ? 2 : 1, absLoad: 25 + (spd % 30), lambda: 1, relThr: 9 + (spd % 20), pedal: 15 + (spd % 20), baro: 101, ecuV: 14.05, fuelLvl: 62, catT: 540, runtime: s, distMil: 37, distClr: 1840, warmups: 41 },
        mon: [{ n: 'Misfire', done: true }, { n: 'Fuel system', done: true }, { n: 'Components', done: true }, { n: 'Catalyst', done: true }, { n: 'Evaporative system', done: false }, { n: 'O2 sensor', done: true }, { n: 'O2 sensor heater', done: true }, { n: 'EGR / VVT', done: true }],
        rec: { on: rec, file: '', rows: rec ? Math.round(s * 3) : 0 } });
    },
    obdRecord: function (on) { rec = on === '1'; return '/storage/emulated/0/Android/data/gr.lampros.neoncockpit/files/obd-logs/drive-2026-12-22_19-30.csv'; },
    obdDevices: function () { return JSON.stringify([{ name: 'OBDII', addr: '00:1D:A5:68:98:8B' }, { name: 'Galaxy S23', addr: 'A4:C6:9A:11:22:33' }]); },
    obdConnect: function () { obdState = 'connecting'; setTimeout(function () { obdState = 'live'; }, 2500); return '1'; },
    obdDisconnect: function () { obdState = 'off'; return '1'; },
    obdDtc: function () { setTimeout(function () { window.NC_onNative('dtc', JSON.stringify({ ok: true, stored: dtcs, pending: ['P0300'] })); }, 900); return '1'; },
    browse: function (pkg, id) {
      setTimeout(function () {
        var root = !id || id === 'root', items = root ? [{ id: 'r:all', t: 'All Songs', dir: true }, { id: 'r:hier', t: 'Folders Hierarchy', dir: true }, { id: 'r:folders', t: 'Folders', dir: true }, { id: 'r:pl', t: 'Playlists', dir: true }] : id === 'r:folders' ? [{ id: 'f:Music', t: 'Music', dir: true, s: '412 tracks' }, { id: 'f:Rock', t: 'Rock Classics', dir: true, s: '96 tracks' }, { id: 'f:Greek', t: 'Ελληνικά', dir: true, s: '133 tracks' }, { id: 'p:fav', t: 'Favourites', dir: true, s: 'Playlist' }]
          : [{ id: 't1', t: 'Rasputin', s: 'Boney M.', play: true }, { id: 't2', t: 'Ma Baker', s: 'Boney M.', play: true }, { id: 't3', t: 'Sunny', s: 'Boney M.', play: true }, { id: 'f:sub', t: 'Live 1978', dir: true, s: '12 tracks' }];
        window.NC_onNative('browse', JSON.stringify({ pkg: pkg, id: id || 'root', root: root, items: items }));
      }, 250); return '1';
    },
    browsePlay: function () { return '1'; },
    obdClear: function () { dtcs = []; setTimeout(function () { window.NC_onNative('dtc', JSON.stringify({ ok: true, cleared: true, stored: [], pending: [] })); }, 900); return '1'; },
    weather: function () { setTimeout(function () { window.NC_onNative('weather', JSON.stringify({ temp: 13.4, code: 2, isDay: 1, city: 'Athens', sunrise: '2026-12-22T07:36', sunset: '2026-12-22T17:11' })); }, 400); return '1'; },
    perms: function () { return JSON.stringify({ loc: true, mic: true, notif: true, bt: true, home: false }); },
    perm: function () { return '1'; },
    chooseHome: function () { return '1'; },
    chime: function (k) { console.log('chime', k); return '1'; },
    wake: function () { return 'cold'; },
    bt: function () {
      return JSON.stringify({ ok: true, state: 1, name: 'Galaxy S23', mac: 'A4C69A112233', call: { state: 0 },
        music: { title: 'Heroes', artist: 'David Bowie', playing: false } });
    },
    btHistory: function () {
      return JSON.stringify([
        { num: '6944123456', name: 'Μαρία', day: 'Today', time: '08:12', type: 2 },
        { num: '2101234567', name: 'Office', day: 'Today', time: '07:40', type: 1 },
        { num: '6977000111', name: 'Nikos', day: 'Yesterday', time: '19:05', type: 3 },
        { num: '6900111222', name: '', day: 'Yesterday', time: '14:22', type: 2 },
        { num: '6981234000', name: 'Mom', day: 'Mon', time: '11:47', type: 1 }]);
    },
    btBook: function () { return JSON.stringify([{ name: 'Mom', num: '6981234000' }, { name: 'Μαρία', num: '6944123456' }, { name: 'Nikos', num: '6977000111' }, { name: 'Office', num: '2101234567' }]); },
    btDial: function (n) { console.log('dial', n); return '1'; },
    btCmd: function (c) { console.log('bt', c); return '1'; },
    nav: function () {
      var s = t() % 160; if (s < 60 || s > 120) return JSON.stringify({ active: false });
      return JSON.stringify({ active: true, pkg: 'com.waze', title: (Math.max(0.1, (120 - s) / 20)).toFixed(1) + ' km', text: 'Turn right onto Leof. Kifisias', sub: 'ETA 08:47 · 14 min' });
    },
    net: function () { return '1'; },
    setKeys: function () { return '1'; },
    keyLearn: function (on) { if (on === '1') setTimeout(function () { window.NC_onNative('key', JSON.stringify({ code: 276 })); }, 1500); return '1'; },
    setFullscreen: function () { return '1'; },
    info: function () { return JSON.stringify({ android: 'Preview', model: 'Browser', webview: navigator.userAgent.replace(/.*Chrome\/(\d+).*/, '$1'), ver: '1.0' }); }
  };
})();
