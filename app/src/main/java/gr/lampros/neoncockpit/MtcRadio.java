package gr.lampros.neoncockpit;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;

import org.json.JSONObject;

/**
 * Microntek (MTCD/MTCE, PX5) stock radio integration — the same channel Agama uses.
 *
 *  Listen:  com.microntek.radio.report  type=content → freq = (band << 28) | frequency, channel = preset
 *                                       type=power   → state = on/off
 *           com.microntek.canbusdisplay type=radio   → fre, index (backup source)
 *  Control: com.microntek.irkeyDown keyCode = seek next/prev (PX5: 300/299)
 *           hct.radio.power.switch  → toggles the radio on/off (mute)
 *
 * The physical tuning knob is handled by the MCU + radio service directly, so it keeps
 * working; every change it makes arrives here as a report and the UI follows live.
 */
public class MtcRadio {

    private final Context ctx;
    volatile boolean ok;          // we have heard from the radio at least once
    volatile boolean on;
    volatile double freq;         // MHz
    volatile int channel;
    volatile long ts;
    volatile boolean bgStart = true;
    volatile int seekNext = 300, seekPrev = 299;
    volatile String pkg = "com.microntek.radio";

    MtcRadio(Context c) { ctx = c; }

    void register() {
        IntentFilter f = new IntentFilter();
        f.addAction("com.microntek.radio.report");
        f.addAction("com.microntek.canbusdisplay");
        ctx.registerReceiver(new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) { onReport(i); }
        }, f);
    }

    private void onReport(Intent i) {
        String type = i.getStringExtra("type");
        if ("com.microntek.radio.report".equals(i.getAction())) {
            if ("power".equals(type)) {
                on = "on".equalsIgnoreCase(String.valueOf(i.getStringExtra("state")));
                ok = true;
            } else if ("content".equals(type)) {
                int raw = i.getIntExtra("freq", 0);
                double f = decode(raw);
                if (f > 0) { freq = f; ok = true; on = true; }
                channel = i.getIntExtra("channel", channel);
            }
        } else if ("radio".equals(type)) {               // canbus mirror
            int fre = i.getIntExtra("fre", 0);
            double f = decode(fre);
            if (f > 0) { freq = f; ok = true; on = true; }
            channel = i.getByteExtra("index", (byte) channel);
        } else if ("radio-on".equals(type)) {
            on = true; ok = true;
        }
        ts = System.currentTimeMillis();
    }

    /** Frequency arrives in Hz, kHz or 10 kHz units depending on firmware; normalise to MHz (FM only). */
    static double decode(int raw) {
        int v = raw & 0x0FFFFFFF;
        double mhz;
        if (v >= 10_000_000) mhz = v / 1_000_000.0;          // Hz
        else if (v >= 10_000) mhz = v / 1000.0;             // kHz
        else if (v >= 870) mhz = v / 10.0;                  // 100 kHz units (995 → 99.5)
        else mhz = v;
        if (mhz < 64 || mhz > 108.5) return 0;              // AM or garbage — FM only
        return Math.round(mhz * 10) / 10.0;
    }

    String stateJson() {
        try {
            JSONObject o = new JSONObject();
            o.put("ok", ok).put("on", on).put("band", "FM").put("ch", channel).put("ts", ts);
            if (freq > 0) o.put("freq", freq);
            return o.toString();
        } catch (Exception e) { return "{}"; }
    }

    void command(String c) {
        if ("next".equals(c)) irkey(seekNext);
        else if ("prev".equals(c)) irkey(seekPrev);
        else if ("toggle".equals(c)) ctx.sendBroadcast(new Intent("hct.radio.power.switch"));
        else if ("open".equals(c)) Util.launch(ctx, pkg);
        else if ("start".equals(c)) start();
    }

    /** Power the stock radio on. Its activity must run once; then we hop back home if asked. */
    private void start() {
        if (Util.launch(ctx, pkg) && bgStart) {
            App.get().main.postDelayed(new Runnable() {
                @Override public void run() { Util.home(ctx, null); }
            }, 1800);
        }
    }

    volatile long sentAt; volatile int sentCode = -1;

    void irkey(int code) {
        sentCode = code; sentAt = System.currentTimeMillis();
        Intent i = new Intent("com.microntek.irkeyDown");
        i.putExtra("keyCode", code);
        ctx.sendBroadcast(i);
    }

    /** Radio is the active audio source (used to leave wheel keys to the radio app). */
    boolean active() { return ok && on; }
}
