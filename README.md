# Darth Launcher

A custom, neon-styled Android launcher for a PX5 (MTCE / Microntek) head unit in a 2007 Toyota Auris,
built to replace Agama Car Launcher.

![layout](docs/preview.png)
![Black Leather theme](docs/preview-leather.png)

## Features

**Home screen.** A centre dial sits between two crescent halves. A ring hugs the dial, and its bottom
part holds two curved buttons, Apps and Settings, which meet at the very bottom.

- **Centre dial.** Swipe left or right to change pages: Speed & RPM, Clock & weather,
  Navigation (next turn), Engine gauges, and Music (spinning cover art with a spectrum ring).
  - *Smart auto* shows the next turn while a route is active, speed while driving, and the clock when parked.
  - A manual swipe holds your choice for a few minutes before auto resumes.
- **Halves.** Swipe up or down inside a half to cycle its panels: FM Radio, Bluetooth,
  Now playing, Engine (OBD), Trip + weather, Shortcuts, Navigation. Each half has its own list
  (Settings → Halves).
- **FM radio.** A minimal panel with 9 presets in a 3×3 grid (hold a preset to save the current station),
  seek, power and a tuner strip (tap its left/right side to step 100 kHz).
  - Native: the launcher drives the FM tuner itself through the Microntek car service, so the stock Radio app
    never opens. Presets tune directly, power really switches the radio off, and the tuning knob keeps working.
  - Shows the RDS station name and scrolling radio text whenever the firmware shares them
    (Settings → Radio → *Radio diagnostics* lists everything the radio reports).
  - The tuning knob keeps working, and the panel follows it live.
- **Music.** Tap the cover art or title on the Now playing panel: it opens Spotify when there is internet, otherwise a fallback player you choose.
- **Bluetooth.** A native call screen built on the Microntek BT module:
  - recent calls with names from your phone's contacts (the BT module syncs the phonebook on connect;
    names are cached per phone; *Contacts → SYNC FROM PHONE* refreshes them)
  - tap to call (2-second cancel)
  - keypad and contacts
  - redial, answer and hang up
  - swipe over to BT-music controls
- **OBD page.** The OBD bar under the dial opens a full-screen page with four tabs:
  - *Live:* RPM / speed / coolant gauges and tiles you choose and order (Settings → OBD → OBD page), each with
    the drive's min / max (long-press a tile to reset).
  - *Fuel mix:* live graph of short / long fuel trims and the O2 sensor, open/closed loop, target AFR,
    fuel now, cost per km and the drive's fuel cost (set your petrol price in Settings → OBD).
  - *Health:* check-engine light, read / clear codes, readiness monitors (emissions test), km with the light on,
    km since codes were cleared, run time, voltages.
  - *Performance:* power estimate from air flow, a 0–100 km/h timer (arms when stopped; best time kept), G-force.
  - Only readings the car reports as supported are polled. **REC** logs the drive to a CSV file in
    **Download/DarthLauncher** on the head unit (asks for storage access the first time; logs made before
    that are moved there too). Without the permission they stay in `Android/data/gr.lampros.neoncockpit/files/obd-logs/`.
- **Steering-wheel keys.** Wheelkey Study still learns the buttons. Darth Launcher then routes
  play/pause, next and previous to Spotify or any other player, even in the background.
  - While FM plays: the wheel ◀ ▶ keys seek stations and play/pause switches the radio off.
  - Settings → Wheel keys has *Learn* to map extra buttons.
- **OBD-II (ELM327 Bluetooth).** Coolant, battery/charging voltage, RPM, load, throttle,
  intake air and live fuel use.
  - Fuel use comes from MAF, or MAP (speed-density) when there's no MAF.
  - Reads and clears trouble codes, with descriptions.
  - Reconnects automatically after the car wakes.
- **Alerts.** Each alert can be switched on/off, given a threshold, and given a chime:
  overspeed (tap the speed-limit sign to cycle limits), shift light, over-rev, engine cold/hot,
  charging/battery voltage, over-voltage, check-engine (MIL), intake air temperature,
  OBD link lost, and a break reminder.
- **Startup animations.** Synthwave road, Gauge sweep, HUD boot, Neon trace, Wallpaper reveal (zooms out of darkness with embers and a light flare), or Random.
  - Duration, greeting text (per time of day; Greek works) and when to play are all adjustable.
- **Look & feel.**
  - 7 themes: Ice & Amber (default), Synthwave, Tron Green, Red Alert, Aurora, Black Gold, and **Black Leather**
    (pebbled leather with stitching, a brushed-metal dial rim, a honeycomb dial face and orange highlights).
  - **Fire & Frost**: a wallpaper theme. The demon is framed on the left side and the wizard on the right;
    the left half glows fire, the right half frost, the dial rim blends between them, the staff's light pulses,
    and embers and sparks drift by. Its image lives in `assets/ui/wallpapers/`, which is git-ignored so third-party
    artwork is never published; without the file the theme still works, just without the picture.
  - **Your own background:** Settings → Look & feel → Background image → CHOOSE… picks any picture on the head unit,
    with any theme, plus a darkness slider.
    Every colour stays editable.
  - Glow intensity and scanlines.
  - A background grid that scrolls with your real speed.
  - Night mode that follows local sunset.
  - Performance modes (Balanced = 30 fps, recommended for PX5).
- **Trip computer and weather.** This drive and Trip A, average speed and fuel, heading,
  altitude, and Open-Meteo weather (no API key).

## How it is built

```
app/src/main/
├── assets/ui/            ← the whole UI: HTML + CSS + canvas JS (no frameworks)
│   ├── index.html
│   ├── css/app.css       ← written for old Android 8 WebViews too (no flex-gap / inset / aspect-ratio)
│   ├── fonts/            ← Orbitron, Rajdhani, Jura (Greek) — SIL OFL
│   └── js/
│       ├── core.js       settings, palettes, bridge wrapper, layout geometry
│       ├── frame.js      crescent halves + dial bezel layer
│       ├── texture.js    procedural leather / honeycomb materials
│       ├── wallpaper.js  background images + ember/frost particles
│       ├── gauge.js      speed / RPM dial
│       ├── dialpages.js  centre-dial pages
│       ├── panels.js     half panels (radio, bt, now playing, engine, trip, shortcuts, nav)
│       ├── viz.js        visualizer (mirror, ring, oscilloscope, neon mountains)
│       ├── intro.js      startup animations
│       ├── settings.js   settings screens
│       ├── ui.js         controller: polling, gestures, alerts, trip, overlays
│       └── mock.js       fake car data, used only when opened in a desktop browser
└── java/gr/lampros/neoncockpit/
    ├── MainActivity      WebView host, serves assets from https://nc.local/
    ├── Bridge            JS ↔ Android API (window.CarBridge)
    ├── App               process singletons + screen-on (ACC) handling
    ├── CockpitService    quiet foreground service keeping wheel keys/OBD alive
    ├── MtcRadio          native FM tuner control (car-service parameters), RDS, knob keys
    ├── MtcBt             Microntek BT module via raw binder (android.microntek.mtcser)
    ├── KeyRouter         wheel keys → media session controls
    ├── MtcCar            Microntek car service (PX5 key events, active audio source)
    ├── MediaHub          media sessions + navigation notifications
    ├── MediaListener     NotificationListenerService
    ├── ObdManager        ELM327 over SPP
    ├── GpsTracker, VizTap (audio FFT), Weather
```

The app depends on no libraries beyond the Android framework.

## Build

You need Android Studio (Ladybug 2024.2 or newer), which installs the Android SDK 35 and JDK 17.

1. In Android Studio, choose **File → Open** and pick this folder. Let Gradle sync.
2. Choose **Build → Build App Bundle(s) / APK(s) → Build APK(s)**.
3. The APK appears in `app/build/outputs/apk/debug/app-debug.apk`.

**Without Android Studio:** push the repository and let CI build it.
- **GitHub:** `.github/workflows/build-apk.yml` runs on every push. Download `neon-cockpit-apk` from the run's *Artifacts*.
- **Self-hosted GitLab:** `.gitlab-ci.yml` (Docker runner, `cimg/android` image). The APK is under the job's artifacts.

To build from the command line instead:

```
gradlew assembleDebug
```

## Install on the head unit

1. Copy the APK to a USB stick, open it with the unit's file manager and allow *unknown sources*.
   You can also use `adb install` over USB.
2. Open **Darth Launcher**, then go to **Settings → System**:
   - **Default home app:** tap **SET** and pick Darth Launcher, choosing "Always".
   - **Permissions:** grant Location, Notification access (for now-playing and navigation turns)
     and Microphone (for the real-audio visualizer).
3. **OBD:** pair the ELM327 in the stock **Bluetooth** app → OBD page (PIN `1234` or `0000`).
   Then choose it under Settings → Engine & OBD.
4. **Radio:** if seek doesn't work, try key codes `46`/`45` instead of `300`/`299` under Settings → Radio.
   Each one has a TEST button.
5. **Wheel keys:** if a button does nothing in Spotify, open Settings → Wheel keys, tap **LEARN A KEY**,
   press the wheel button, then choose its action.

To keep Agama as a fallback, just leave it installed. You can switch home apps under Android Settings → Apps → Default apps.

## Preview on a PC

Open `app/src/main/assets/ui/` with any static web server, for example
`python -m http.server` in that folder, then browse to `http://localhost:8000` at 1024×600.
`mock.js` simulates a drive with music, radio, OBD, calls and navigation.

## Notes & limits

- **Radio.** The tuner commands (`av_channel_enter=fm`, `ctl_radio_frequency=<Hz>`, `ctl_radio_seek`, `ctl_radio_tune`,
  RDS reports `psn` / `rt`) are the ones MTC replacement radio apps send through `CarManager.setParameters`.
  Radio diagnostics (Settings → Radio) lists every command sent and every report received.
- **The Microntek BT interface** isn't documented. Transaction codes come from the community projects
  `f1xpl/MtcDialer` and `asb72/Microntek.Bluetooth`.
- **Real-audio visualizer.** Some firmwares block it. The visualizer then animates synthetically,
  so it still moves to the music state.
- **Old WebView.** If animations stutter or the layout looks wrong, update "Android System WebView"
  from the Play Store (Settings → System shows the version).

## Credits

Fonts: Orbitron (Matt McInerney), Rajdhani (Indian Type Foundry), Jura (Daniel Johnson). All are under the SIL Open Font License, packaged by Fontsource.
