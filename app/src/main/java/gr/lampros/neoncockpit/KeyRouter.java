package gr.lampros.neoncockpit;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;

import org.json.JSONObject;

import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;

/**
 * Steering-wheel keys. Wheelkey Study teaches the MCU your buttons; the Microntek service
 * then broadcasts each press as com.microntek.irkeyDown(keyCode). The stock radio/music/BT
 * apps react only when they are the active source — this router adds the missing part:
 * controlling Spotify and any other media-session player, even while the launcher is hidden.
 */
public class KeyRouter {

    private final App app;
    private final Map<Integer, String> map = new HashMap<>();
    private volatile boolean on = true, skipWhenRadio = true;
    volatile boolean learn;
    volatile String[] presets = new String[0];   // preset frequencies, for the unit's preset buttons

    KeyRouter(App a) { app = a; }

    void register() {
        IntentFilter f = new IntentFilter("com.microntek.irkeyDown");
        app.registerReceiver(new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) { onKey(i.getIntExtra("keyCode", -1), "broadcast"); }
        }, f);
    }

    void loadFromPrefs() {
        String s = app.prefs.getString("keys", null);
        if (s != null) configure(s);
        else { map.put(3, "playpause"); map.put(46, "next"); map.put(45, "prev"); map.put(300, "next"); map.put(299, "prev"); map.put(276, "next"); map.put(278, "prev"); }
    }

    synchronized void configure(String json) {
        try {
            JSONObject o = new JSONObject(json);
            on = o.optBoolean("on", true);
            skipWhenRadio = o.optBoolean("skipWhenRadio", true);
            JSONObject m = o.optJSONObject("map");
            map.clear();
            if (m != null) {
                Iterator<String> it = m.keys();
                while (it.hasNext()) { String k = it.next(); try { map.put(Integer.parseInt(k), m.getString(k)); } catch (Exception ignored) { } }
            }
            app.radio.seekNext = o.optInt("seekNext", 300);
            app.radio.seekPrev = o.optInt("seekPrev", 299);
            String rp = o.optString("radioPkg", ""); if (!rp.isEmpty()) app.radio.pkg = rp;
            org.json.JSONArray pa = o.optJSONArray("presets");
            if (pa != null) { String[] p = new String[pa.length()]; for (int i = 0; i < p.length; i++) p[i] = pa.optString(i, ""); presets = p; }
        } catch (Exception ignored) { }
    }

    private long lastAt; private int lastCode = -1;

    /** Keys arrive from the irkeyDown broadcast and/or the car-service callback (PX5); the same press may come twice. */
    synchronized void onKey(int code, String source) {
        if (code < 0) return;
        long now = System.currentTimeMillis();
        if (code == lastCode && now - lastAt < 150) return;
        lastCode = code; lastAt = now;
        // Our own seek broadcasts for the radio come back here too — ignore those.
        if (code == app.radio.sentCode && System.currentTimeMillis() - app.radio.sentAt < 600) return;

        if (learn) { learn = false; app.push("key", "{\"code\":" + code + "}"); return; }
        // the radio's own keys (tuning knob, seek, preset buttons) while FM plays — we run the tuner now
        if (app.radio.onKey(code, presets)) return;
        if (!on) return;
        String a;
        synchronized (this) { a = map.get(code); }
        if (a == null || "none".equals(a)) return;

        switch (a) {
            case "playpause": case "next": case "prev":
                String av = app.car.avChannel();
                // FM is the active source: wheel next/prev seek stations, play/pause switches the radio off.
                if (app.radio.active() && (av.contains("fm") || (av.isEmpty() && !app.media.otherPlaying()))) {
                    app.radio.command("playpause".equals(a) ? "toggle" : a);
                    app.push("radio", app.radio.stateJson());
                    return;
                }
                // Phone Bluetooth audio is the source: the MTC BT app handles its own keys.
                if (av.contains("bt") || (av.isEmpty() && app.bt.av == 2 && !app.media.otherPlaying())) return;
                if (!app.media.otherPlaying() && app.media.lastPlayingPkg() == null) return;
                app.media.command("playpause".equals(a) ? "toggle" : a);
                break;
            case "home":
                Util.home(app, null);
                break;
            default:   // dialnext, radio, music → handled by the UI
                Util.home(app, a);
                break;
        }
    }
}
