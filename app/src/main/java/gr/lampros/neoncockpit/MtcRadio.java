package gr.lampros.neoncockpit;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.media.AudioManager;
import android.os.Bundle;

import org.json.JSONArray;
import org.json.JSONObject;

import java.nio.charset.Charset;
import java.util.ArrayDeque;
import java.util.Iterator;
import java.util.Locale;

/**
 * Native FM radio for Microntek (MTCD/MTCE, PX5) units: we drive the tuner ourselves through the
 * car service, exactly like the replacement radio apps do — the stock Radio app is never opened.
 *
 *  Audio source:  av_focus_gain=fm + av_channel_enter=fm   (off: av_focus_loss=fm + av_channel_exit=fm)
 *  Tuning:        ctl_radio_frequency=<Hz>   e.g. 99.5 MHz → 99500000
 *                 ctl_radio_seek=up|down     ctl_radio_tune=up|down (one 100 kHz step)
 *  Options:       ctl_radio_rds=1  ctl_radio_st=1 (stereo)  ctl_radio_af  ctl_radio_loc  ctl_radio_ta
 *  Reports:       car-service callback type "Radio", bundle type = freq (value Hz) | psn / rt (value byte[])
 *                 | stereo | seek_start / seek_found / seek_end …
 *  Keys:          KeyDown 311/312 = tuning knob down/up, 276/278 = seek down/up, 283…288 = presets 1…6
 *
 * Reports from the stock radio app (com.microntek.radio.report) are still read, so the panel also
 * follows the stock app if someone starts it.
 */
public class MtcRadio {

    private static final Charset LATIN1 = Charset.forName("ISO-8859-1");
    private final Context ctx;
    private final SharedPreferences sp;
    private final AudioManager am;
    volatile boolean ok = true;   // native control is always available on an MTC unit
    volatile boolean on;
    volatile boolean ownFm;       // we entered the fm source ourselves
    volatile boolean stereo;
    volatile boolean seeking;
    volatile double freq;         // MHz
    volatile int channel;
    volatile long ts;
    volatile boolean bgStart = true;
    volatile int seekNext = 300, seekPrev = 299;
    volatile String pkg = "com.microntek.radio";
    volatile String ps = "", rt = "";      // RDS station name and radio text
    volatile int lastRaw;                  // last frequency value the tuner reported (diagnostics)
    private volatile long holdUntil;       // ignore stale tuner reports right after we set a frequency
    private volatile long avCheckedAt;
    private final ArrayDeque<String> log = new ArrayDeque<>();

    MtcRadio(Context c) {
        ctx = c;
        sp = c.getSharedPreferences("radio", Context.MODE_PRIVATE);
        am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
        freq = sp.getFloat("freq", 99.5f);
        freq = Math.round(freq * 10) / 10.0;
    }

    void register() {
        IntentFilter f = new IntentFilter();
        f.addAction("com.microntek.radio.report");
        f.addAction("com.microntek.canbusdisplay");
        ctx.registerReceiver(new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) { onReport(i); }
        }, f);
    }

    /* ---------------- control ---------------- */

    private void param(String kv) { App.get().car.setParam(kv); }
    private static int hz(double mhz) { return (int) Math.round(mhz * 10) * 100000; }

    /* Firmwares disagree on the unit of ctl_radio_frequency (RadioSB: Hz; others kHz, 10 kHz or 100 kHz). A value in
       the wrong unit makes the tuner fall back to 87.5. So we try the units in turn, check the frequency the tuner
       reports back, and remember the one that worked. */
    private static final long[] UNIT = {1_000_000, 1_000, 100, 10};   // multiply MHz by this
    private static final String[] UNIT_NAME = {"Hz", "kHz", "10kHz", "100kHz"};
    private volatile double lastReport; private volatile long lastReportAt;
    private int tryUnit = -1, tries;

    private int unit() { return sp.getInt("fUnit", 0); }
    private boolean unitOk() { return sp.getBoolean("fUnitOk", false); }

    /** Jump straight to a frequency (through the car service and, as a second route, the audio HAL). */
    private void setFreq(final double mhz) {
        final int u = tryUnit >= 0 ? tryUnit : unit();
        String kv = "ctl_radio_frequency=" + Math.round(Math.round(mhz * 10) * UNIT[u] / 10.0);
        param(kv);
        try { am.setParameters(kv); } catch (Exception ignored) { }
        if (unitOk()) return;
        final long sent = System.currentTimeMillis();
        App.get().main.postDelayed(new Runnable() {
            @Override public void run() { verify(mhz, u, sent); }
        }, 1300);
    }

    private synchronized void verify(double target, int u, long sent) {
        if (unitOk() || !on) return;
        if (lastReportAt < sent) return;                 // the tuner said nothing: no evidence either way
        if (Math.abs(lastReport - target) < 0.06) {     // it landed where we asked: this is the unit
            sp.edit().putInt("fUnit", u).putBoolean("fUnitOk", true).apply();
            tryUnit = -1; tries = 0;
            App.get().car.note("radio unit = " + UNIT_NAME[u]);
            return;
        }
        if (++tries >= UNIT.length) { tryUnit = -1; tries = 0; App.get().car.note("radio unit: no match"); return; }
        tryUnit = (u + 1) % UNIT.length;
        App.get().car.note("radio unit " + UNIT_NAME[u] + " gave " + lastReport + ", trying " + UNIT_NAME[tryUnit]);
        freq = target; setFreq(target);
    }

    private final AudioManager.OnAudioFocusChangeListener focus = new AudioManager.OnAudioFocusChangeListener() {
        @Override public void onAudioFocusChange(int change) {
            // another player took the speakers for good: step aside like the stock radio does
            if (change == AudioManager.AUDIOFOCUS_LOSS && ownFm) App.get().main.post(new Runnable() { @Override public void run() { powerOff(); } });
        }
    };

    synchronized void powerOn() {
        App.get().bt.releaseAudio();
        try { am.requestAudioFocus(focus, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN); } catch (Exception ignored) { }
        param("av_focus_gain=fm");
        param("av_channel_enter=fm");
        param("ctl_radio_rds=1");
        param("ctl_radio_st=1");
        setFreq(freq);
        ownFm = true; on = true; ts = System.currentTimeMillis(); holdUntil = ts + 2500;
        // if the stock radio service was alive it reacts to losing focus by leaving fm — re-assert once it has
        App.get().main.postDelayed(new Runnable() {
            @Override public void run() { if (ownFm) { param("av_channel_enter=fm"); setFreq(freq); } }
        }, 800);
    }

    synchronized void powerOff() {
        try { am.abandonAudioFocus(focus); } catch (Exception ignored) { }
        param("av_focus_loss=fm");
        param("av_channel_exit=fm");
        ownFm = false; on = false; seeking = false; ts = System.currentTimeMillis();
    }

    void tune(double mhz) {
        if (mhz < 87.5 || mhz > 108) return;
        mhz = Math.round(mhz * 10) / 10.0;
        if (Math.abs(mhz - freq) > 0.05) { ps = ""; rt = ""; }
        freq = mhz; save(); holdUntil = System.currentTimeMillis() + 1500;
        if (!on) powerOn(); else setFreq(mhz);
    }

    void seek(boolean up) {
        if (!on) powerOn();
        seeking = true; ps = ""; rt = "";
        param(up ? "ctl_radio_seek=up" : "ctl_radio_seek=down");
    }

    /** One knob click = one 0.1 MHz step: the tuner's own step is 50 kHz, so we send it twice (the knob's proven route). */
    synchronized void step(boolean up) {
        if (!on) return;
        double f = Math.round((freq + (up ? 0.1 : -0.1)) * 10) / 10.0;
        if (f > 108) f = 87.5; if (f < 87.5) f = 108;
        freq = f; ps = ""; rt = ""; holdUntil = System.currentTimeMillis() + 1200;
        String cmd = up ? "ctl_radio_tune=up" : "ctl_radio_tune=down";
        param(cmd); param(cmd);
        save();
    }

    void command(String c) {
        if (c == null) return;
        if (c.startsWith("tune:")) { try { tune(Double.parseDouble(c.substring(5))); } catch (Exception ignored) { } return; }
        switch (c) {
            case "next": seek(true); break;
            case "prev": seek(false); break;
            case "up": step(true); break;
            case "down": step(false); break;
            case "on": case "start": powerOn(); break;
            case "off": powerOff(); break;
            case "toggle": if (on) powerOff(); else powerOn(); break;
            case "release": releaseForMedia(); break;
            case "open": Util.launch(ctx, pkg); break;   // the stock app, only when asked explicitly
            default: break;
        }
    }

    /** Radio-only keys (tuning knob, panel seek, preset buttons). Returns true if the key was used. */
    boolean onKey(int code, String[] presets) {
        if (!on) return false;
        switch (code) {
            case 311: step(false); return true;    // tuning knob ←
            case 312: step(true); return true;     // tuning knob →
            case 276: seek(false); return true;
            case 278: seek(true); return true;
            default:
                if (code >= 283 && code <= 288 && presets != null) {
                    int i = code - 283;
                    if (i < presets.length && presets[i] != null && !presets[i].isEmpty()) {
                        try { tune(Double.parseDouble(presets[i])); return true; } catch (Exception ignored) { }
                    }
                }
                return false;
        }
    }

    private void save() { sp.edit().putFloat("freq", (float) freq).apply(); }

    /* ---------------- reports ---------------- */

    /** Car-service callback, type "Radio". */
    void onCarRadio(Bundle b) {
        if (b == null) return;
        String t = b.getString("type");
        if (t == null) return;
        ts = System.currentTimeMillis();
        switch (t) {
            case "freq": {
                lastRaw = b.getInt("value", 0);
                double f = decode(lastRaw);
                if (f > 0) { lastReport = f; lastReportAt = System.currentTimeMillis(); on = true; }
                if (f > 0 && (seeking || System.currentTimeMillis() > holdUntil)) {
                    if (Math.abs(f - freq) > 0.05) { ps = ""; rt = ""; }
                    freq = f;
                    if (!seeking) save();
                }
                break;
            }
            case "psn": { String s = text(b); if (s != null) ps = s; break; }
            case "rt": { String s = text(b); if (s != null) rt = s; break; }
            case "stereo": stereo = b.getInt("value", 0) == 1; break;
            case "seek_start": case "seek_start_auto": seeking = true; break;
            case "seek_found": case "seek_end": case "seek_end_auto": case "seek_found_auto": seeking = false; save(); break;
            default: takeRds(b); break;
        }
    }

    private static String text(Bundle b) {
        try {
            Object v = b.get("value");
            String s = v instanceof byte[] ? new String((byte[]) v, LATIN1) : v instanceof String ? (String) v : null;
            if (s == null) return null;
            s = s.replace('\0', ' ').trim();
            return s.isEmpty() ? null : s;
        } catch (Exception e) { return null; }
    }

    private void onReport(Intent i) {
        remember(i);
        String type = i.getStringExtra("type");
        if ("com.microntek.radio.report".equals(i.getAction())) {
            // the stock radio app is running the tuner
            if ("power".equals(type)) {
                on = "on".equalsIgnoreCase(String.valueOf(i.getStringExtra("state"))) || i.getBooleanExtra("state", false);
                if (!on) ownFm = false;
            } else if ("content".equals(type)) {
                double f = decode(i.getIntExtra("freq", 0));
                if (f > 0) { if (Math.abs(f - freq) > 0.05) { ps = ""; rt = ""; } freq = f; on = true; }
                channel = i.getIntExtra("channel", channel);
            }
            takeRds(i.getExtras());
        } else if ("radio".equals(type)) {               // canbus mirror
            double f = decode(i.getIntExtra("fre", 0));
            if (f > 0) freq = f;
        }
        ts = System.currentTimeMillis();
    }

    /** Frequency arrives in Hz, kHz or 10 kHz units depending on firmware; normalise to MHz (FM only). */
    static double decode(int raw) {
        int v = raw & 0x0FFFFFFF;
        double mhz;
        if (v >= 10_000_000) mhz = v / 1_000_000.0;          // Hz
        else if (v >= 87_500) mhz = v / 1000.0;             // kHz
        else if (v >= 8_750) mhz = v / 100.0;               // 10 kHz units (9950 → 99.5)
        else if (v >= 875) mhz = v / 10.0;                  // 100 kHz units (995 → 99.5)
        else mhz = v;
        if (mhz < 87.45 || mhz > 108.05) return 0;          // outside the European FM band: AM or a value we can't read
        return Math.round(mhz * 10) / 10.0;
    }

    /** Pick RDS strings out of any bundle (other firmwares): ps / psname … and rt / radiotext …. */
    void takeRds(Bundle b) {
        if (b == null) return;
        for (String k : b.keySet()) {
            Object v = b.get(k);
            if (!(v instanceof String)) continue;
            String key = k.toLowerCase(Locale.US), s = ((String) v).trim();
            if (s.isEmpty() || key.equals("type") || key.equals("state") || key.equals("class")) continue;
            if (key.equals("ps") || key.contains("psn") || key.contains("psname") || key.contains("ps_name") || key.endsWith("_ps") || key.equals("rdsname"))
                ps = s;
            else if (key.equals("rt") || key.contains("radiotext") || key.contains("radio_text") || key.endsWith("_rt") || key.equals("rdstext"))
                rt = s;
        }
    }

    /** Another source took the speakers (music app, BT, navigation app's own source…)? */
    private void checkSource() {
        long now = System.currentTimeMillis();
        if (now - avCheckedAt < 1500) return;
        avCheckedAt = now;
        String av = App.get().car.avChannel();
        if (av.isEmpty()) return;
        boolean fm = av.contains("fm") || av.contains("radio");
        if (on && !fm && now - ts > 2500) { on = false; ownFm = false; }
        else if (!on && fm) on = true;
    }

    private synchronized void remember(Intent i) {
        StringBuilder sb = new StringBuilder(String.valueOf(i.getAction()).replace("com.microntek.", ""));
        Bundle b = i.getExtras();
        if (b != null) for (String k : b.keySet()) sb.append(' ').append(k).append('=').append(String.valueOf(b.get(k)));
        log.addLast(sb.toString());
        while (log.size() > 40) log.removeFirst();
    }

    synchronized JSONArray logJson() {
        JSONArray a = new JSONArray();
        Iterator<String> it = log.descendingIterator();
        while (it.hasNext()) a.put(it.next());
        return a;
    }

    String stateJson() {
        checkSource();
        try {
            JSONObject o = new JSONObject();
            o.put("ok", ok).put("on", on).put("band", "FM").put("ch", channel).put("ts", ts).put("ps", ps).put("rt", rt)
             .put("st", stereo).put("seeking", seeking).put("native", true).put("raw", lastRaw);
            if (freq > 0) o.put("freq", freq);
            return o.toString();
        } catch (Exception e) { return "{}"; }
    }

    volatile long sentAt; volatile int sentCode = -1;

    /** Another player (Spotify…) is starting: leave the fm source, also when the unit itself started the radio. */
    void releaseForMedia() {
        String av = App.get().car.avChannel();
        if (on || ownFm || av.contains("fm")) powerOff();
    }

    /** Radio is the active audio source. */
    boolean active() { return on; }
}
