package gr.lampros.neoncockpit;

import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.ServiceConnection;
import android.media.AudioManager;
import android.os.IBinder;
import android.os.Parcel;
import android.provider.Settings;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Microntek Bluetooth module (phone + BT audio). The module is not the Android Bluetooth
 * stack: it is driven by the system service android.microntek.mtcser (interface
 * BTServiceInf). We talk to it with raw binder transactions — codes taken from the
 * service's interface (see f1xpl/MtcDialer, asb72/Microntek.Bluetooth).
 *
 * Call history is also mirrored by the firmware in Settings.System "MTC.BT.logList":
 *   one record per line → "MAC^number^date^time^...type"   (type: 1 out, 2 in, 3 missed)
 * bt.report broadcast: connect_state (0 off, 1 connected, 2 dialing, 3 ringing, 4/5 talking),
 *   connect_avstate, phone_number, talking_time, connected_mac, phonebook_record/_end.
 */
public class MtcBt {

    private static final String DESC = "android.microntek.mtcser.BTServiceInf";
    private static final int T_GET_BT_STATE = 2, T_GET_AV_STATE = 3, T_DIAL_OUT_NUM = 4, T_CALL_IN_NUM = 5, T_PHONE_NUM = 6,
            T_NOW_DEV_NAME = 8, T_AV_PLAY_PAUSE = 9, T_AV_PREV = 11, T_AV_NEXT = 12, T_ANSWER = 13, T_HANGUP = 14,
            T_REJECT = 15, T_SYNC_PHONEBOOK = 17, T_CONNECT_OBD = 28, T_HISTORY = 35, T_PHONEBOOK = 36,
            T_DIAL_OUT = 44, T_REDIAL = 46, T_MUSIC_INFO = 47;

    private final Context ctx;
    private volatile IBinder binder;
    volatile int hf, av, talk;
    volatile String num = "", name = "", mac = "";
    private final Map<String, String> names = new HashMap<>();      // phoneKey → contact name
    private long bookAt;
    private boolean avPlaying;
    private final List<String> incoming = new ArrayList<>();   // phonebook_record lines during a sync
    private boolean syncAsked;

    MtcBt(Context c) { ctx = c; }

    void register() {
        bind();
        IntentFilter f = new IntentFilter("com.microntek.bt.report");
        ctx.registerReceiver(new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) {
                if (i.hasExtra("connect_state")) {
                    hf = i.getIntExtra("connect_state", hf);
                    av = i.getIntExtra("connect_avstate", av);
                    String n = i.getStringExtra("phone_number");
                    if (n != null) num = n;
                    if (hf <= 1) talk = 0;
                    if (hf == 0) { syncAsked = false; }
                    if (hf >= 1 && names.isEmpty()) ensurePhonebook();
                }
                if (i.hasExtra("phonebook_record")) { synchronized (incoming) { incoming.add(String.valueOf(i.getStringExtra("phonebook_record"))); } }
                if (i.hasExtra("talking_time")) talk = i.getIntExtra("talking_time", talk);
                if (i.hasExtra("connected_mac")) mac = String.valueOf(i.getStringExtra("connected_mac"));
                if (i.hasExtra("phonebook_end")) {
                    List<String> got; synchronized (incoming) { got = new ArrayList<>(incoming); incoming.clear(); }
                    if (!got.isEmpty()) setNames(got);
                    loadPhonebook(true);
                }
                App.get().push("bt", stateJson());
            }
        }, f);
    }

    private void bind() {
        String[] comps = {"android.microntek.mtcser.BTSerialService", "android.microntek.mtcser.BlueToothService"};
        for (String cls : comps) {
            try {
                Intent i = new Intent().setComponent(new ComponentName("android.microntek.mtcser", cls));
                boolean ok = ctx.bindService(i, new ServiceConnection() {
                    @Override public void onServiceConnected(ComponentName n, IBinder b) {
                        binder = b;
                        try { hf = callByte(T_GET_BT_STATE); av = callByte(T_GET_AV_STATE); } catch (Exception ignored) { }
                        if (hf >= 1) ensurePhonebook(); else loadPhonebook(false);
                    }
                    @Override public void onServiceDisconnected(ComponentName n) { binder = null; }
                }, Context.BIND_AUTO_CREATE);
                if (ok) return;
            } catch (Exception ignored) { }
        }
    }

    /* ---------------- raw binder helpers ---------------- */
    private Parcel tx(int code, Object arg) throws Exception {
        IBinder b = binder;
        if (b == null) throw new IllegalStateException("BT service not bound");
        Parcel d = Parcel.obtain(), r = Parcel.obtain();
        try {
            d.writeInterfaceToken(DESC);
            if (arg instanceof String) d.writeString((String) arg);
            b.transact(code, d, r, 0);
            r.readException();
            return r;
        } finally {
            d.recycle();
        }
    }
    private void callVoid(int code, Object arg) { try { tx(code, arg).recycle(); } catch (Exception ignored) { } }
    private String callStr(int code) { try { Parcel r = tx(code, null); String s = r.readString(); r.recycle(); return s; } catch (Exception e) { return null; } }
    private int callByte(int code) throws Exception { Parcel r = tx(code, null); int v = r.readByte(); r.recycle(); return v; }
    private List<String> callList(int code) { try { Parcel r = tx(code, null); List<String> l = r.createStringArrayList(); r.recycle(); return l; } catch (Exception e) { return null; } }

    /* ---------------- phonebook ---------------- */
    private synchronized void loadPhonebook(boolean force) {
        if (!force && System.currentTimeMillis() - bookAt < 600_000 && !names.isEmpty()) return;
        List<String> pb = callList(T_PHONEBOOK);
        if (pb == null || pb.isEmpty()) { if (names.isEmpty()) loadCache(); return; }
        bookAt = System.currentTimeMillis();
        setNames(pb);
    }

    /** Names from "name^number" records; cached per phone so they show instantly next time. */
    private synchronized void setNames(List<String> pb) {
        Map<String, String> m = new HashMap<>();
        for (String rec : pb) {
            String[] p = rec.split("\\^");
            if (p.length >= 2 && !p[0].trim().isEmpty()) m.put(Util.phoneKey(p[1]), p[0].trim().replaceAll(" +", " "));
        }
        if (m.isEmpty()) return;
        names.clear(); names.putAll(m);
        try {
            JSONObject o = new JSONObject();
            for (Map.Entry<String, String> e : m.entrySet()) o.put(e.getKey(), e.getValue());
            App.get().prefs.edit().putString("pb_" + cacheKey(), o.toString()).putString("pb_last", o.toString()).apply();
        } catch (Exception ignored) { }
    }

    private synchronized void loadCache() {
        try {
            String s = App.get().prefs.getString("pb_" + cacheKey(), null);
            if (s == null) s = App.get().prefs.getString("pb_last", null);
            if (s == null) return;
            JSONObject o = new JSONObject(s);
            java.util.Iterator<String> it = o.keys();
            while (it.hasNext()) { String k = it.next(); names.put(k, o.getString(k)); }
        } catch (Exception ignored) { }
    }
    private String cacheKey() { return mac == null || mac.isEmpty() ? "last" : mac.replace(":", ""); }

    /** Phone connected and we know no names yet: use the cache, then ask the module to pull the phonebook (PBAP). */
    private void ensurePhonebook() {
        loadPhonebook(true);
        if (names.isEmpty() && !syncAsked && binder != null) { syncAsked = true; callVoid(T_SYNC_PHONEBOOK, null); }
    }
    private String nameOf(String number) { synchronized (this) { return names.get(Util.phoneKey(number)); } }

    String phonebookJson() {
        JSONArray a = new JSONArray();
        List<String> pb = callList(T_PHONEBOOK);
        if (pb != null) for (String rec : pb) {
            String[] p = rec.split("\\^");
            if (p.length < 2) continue;
            try { a.put(new JSONObject().put("name", p[0].trim().replaceAll(" +", " ")).put("num", p[1].replaceAll("[^0-9+*#]", ""))); } catch (Exception ignored) { }
        }
        return a.toString();
    }

    /* ---------------- history ---------------- */
    String historyJson() {
        List<String> lines = new ArrayList<>();
        String s = null;
        try { s = Settings.System.getString(ctx.getContentResolver(), "MTC.BT.logList"); } catch (Exception ignored) { }
        if (s != null) for (String l : s.split("\n")) if (l.length() > 0) lines.add(l);
        if (lines.isEmpty()) { List<String> l = callList(T_HISTORY); if (l != null) lines.addAll(l); }
        loadPhonebook(false);
        JSONArray a = new JSONArray();
        for (int i = lines.size() - 1; i >= 0 && a.length() < 20; i--) {   // newest last in the firmware list
            String l = lines.get(i);
            String[] p = l.split("\\^");
            if (p.length < 4) continue;
            int type = l.charAt(l.length() - 1) - '0';
            try {
                String n = nameOf(p[1]);
                a.put(new JSONObject().put("num", p[1]).put("name", n == null ? "" : n).put("day", p[2]).put("time", p[3]).put("type", type));
            } catch (Exception ignored) { }
        }
        return a.toString();
    }

    /* ---------------- state ---------------- */
    String stateJson() {
        try {
            JSONObject o = new JSONObject();
            o.put("ok", binder != null).put("state", hf).put("av", av).put("mac", mac);
            String dn = callStr(T_NOW_DEV_NAME);
            if (dn != null) name = dn;
            o.put("name", hf >= 1 ? name : "");
            JSONObject call = new JSONObject();
            int cs = hf == 3 ? 3 : hf == 2 ? 2 : (hf == 4 || hf == 5) ? 1 : 0;
            call.put("state", cs);
            if (cs > 0) {
                String n = num;
                if (n == null || n.isEmpty()) n = cs == 3 ? callStr(T_CALL_IN_NUM) : callStr(T_DIAL_OUT_NUM);
                if (n == null) n = "";
                String nm = nameOf(n);
                call.put("num", n).put("name", nm == null ? "" : nm).put("talk", talk);
            }
            o.put("call", call);
            o.put("music", music());
            return o.toString();
        } catch (Exception e) { return "{\"ok\":false}"; }
    }

    /** getMusicInfo() returns the module's raw "title<sep>artist<sep>album<sep>…" string. */
    private JSONObject music() throws Exception {
        JSONObject m = new JSONObject();
        String s = callStr(T_MUSIC_INFO);
        if (s != null) {
            String[] parts = s.split("[\\x00-\\x1F\\^|\\uFFFD]+");
            List<String> t = new ArrayList<>();
            for (String p : parts) { p = p.trim(); if (p.startsWith("MI")) p = p.substring(2); if (!p.isEmpty()) t.add(p); }
            if (t.size() > 0) m.put("title", t.get(0));
            if (t.size() > 1) m.put("artist", t.get(1));
        }
        m.put("playing", avPlaying || av == 2);
        return m;
    }

    boolean dial(String number) {
        String n = Util.digits(number);
        if (n.isEmpty()) return false;
        if (binder != null) { callVoid(T_DIAL_OUT, n); return true; }
        // Fallback: let the firmware's dialer handle a standard call intent.
        try {
            Intent i = new Intent(Intent.ACTION_CALL, android.net.Uri.parse("tel:" + n)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(i);
            return true;
        } catch (Exception e) {
            return Util.launch(ctx, "com.microntek.bluetooth");
        }
    }

    void command(String c) {
        switch (c) {
            case "answer": callVoid(T_ANSWER, null); break;
            case "hangup": callVoid(hf == 3 ? T_REJECT : T_HANGUP, null); break;
            case "redial": callVoid(T_REDIAL, null); break;
            case "music_toggle": avCmd(T_AV_PLAY_PAUSE); avPlaying = !avPlaying; break;
            case "music_next": avCmd(T_AV_NEXT); break;
            case "music_prev": avCmd(T_AV_PREV); break;
            case "release": releaseForMedia(); break;
            case "sync": syncAsked = true; callVoid(T_SYNC_PHONEBOOK, null); break;
            default: break;
        }
    }

    /* ---- audio routing: the MTC unit only plays phone (A2DP) audio while the "gsm_bt" source is active.
       The stock BT app enters it in onCreate and exits in onDestroy; we do the same around BT music use. ---- */
    private volatile boolean btAudio;
    boolean hasAudio() { return btAudio; }
    void takeAudio() {
        App a = App.get();
        if (btAudio && a.car.avChannel().contains("bt")) return;
        if (a.radio.active()) a.radio.powerOff();        // one source at a time
        // the same route the radio uses (CarManager.setParameters through the car service)
        a.car.setParam("av_focus_gain=gsm_bt");
        a.car.setParam("av_channel_enter=gsm_bt");
        // older firmwares take it through the audio HAL instead (what the stock BT app does)
        try { ((AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE)).setParameters("av_channel_enter=gsm_bt"); } catch (Exception ignored) { }
        btAudio = true;
    }
    /** Phone-audio command; when we first switch the speakers to Bluetooth the module swallows a command sent at the
        same moment (the first press did nothing), so it goes out once the switch has settled. */
    private void avCmd(final int code) {
        boolean entering = !btAudio || !App.get().car.avChannel().contains("bt");
        takeAudio();
        if (!entering) { callVoid(code, null); return; }
        App.get().main.postDelayed(new Runnable() { @Override public void run() { callVoid(code, null); } }, 900);
    }

    /** Another player is starting: leave the Bluetooth source even if the unit entered it by itself. */
    void releaseForMedia() {
        if (btAudio || App.get().car.avChannel().contains("bt")) { btAudio = true; releaseAudio(); }
    }

    void releaseAudio() {
        if (!btAudio) return;
        btAudio = false;
        App.get().car.setParam("av_focus_loss=gsm_bt");
        App.get().car.setParam("av_channel_exit=gsm_bt");
    }

    /** Ask the BT module to link the OBD dongle first (MTC units pair OBD through the module). */
    void connectObd(String mac) { if (binder != null) callVoid(T_CONNECT_OBD, mac); }

    @SuppressWarnings("unused") String phoneNum() { return callStr(T_PHONE_NUM); }
}
