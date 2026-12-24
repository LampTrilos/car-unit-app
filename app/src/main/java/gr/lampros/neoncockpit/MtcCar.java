package gr.lampros.neoncockpit;

import android.os.Binder;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Parcel;

import org.json.JSONArray;
import org.json.JSONObject;

import java.lang.reflect.Method;
import java.util.ArrayDeque;
import java.util.Iterator;

/**
 * Client for the Microntek "carservice" (android.microntek.ICarService), via raw binder.
 * On PX5 the MCU reports steering-wheel / panel keys through this service's callback
 * ("KeyDown" → bundle type=key, value=code) rather than (only) the irkeyDown broadcast,
 * and getStringState("av_channel") tells which source owns the audio (fm, music, gsm_bt, sys…).
 * Transaction codes follow f1xpl/MtcdTools (android.microntek.ICarService).
 */
public class MtcCar {

    private static final String DESC = "android.microntek.ICarService";
    private static final String CB_DESC = "android.microntek.ICarManageCallback";
    private static final int T_GET_STRING_STATE = 11, T_REGISTER_CALLBACK = 15, T_SET_PARAMETERS = 17, T_GET_PARAMETERS = 18;

    private final App app;
    private IBinder svc;
    /** Last events from the service, for the radio diagnostics screen. */
    private final ArrayDeque<String> log = new ArrayDeque<>();

    MtcCar(App a) { app = a; }

    private final Binder callback = new Binder() {
        @Override
        protected boolean onTransact(int code, Parcel data, Parcel reply, int flags) {
            if (code == IBinder.INTERFACE_TRANSACTION) { reply.writeString(CB_DESC); return true; }
            if (code != 1) return false;
            try {
                data.enforceInterface(CB_DESC);
                String type = data.readString();
                Bundle b = data.readInt() != 0 ? Bundle.CREATOR.createFromParcel(data) : null;
                onStatus(type, b);
            } catch (Exception ignored) { }
            return true;
        }
    };

    void start() {
        try {
            Class<?> sm = Class.forName("android.os.ServiceManager");
            Method get = sm.getMethod("getService", String.class);
            svc = (IBinder) get.invoke(null, "carservice");
            if (svc == null) return;
            Parcel d = Parcel.obtain(), r = Parcel.obtain();
            try {
                d.writeInterfaceToken(DESC);
                d.writeStrongBinder(callback);
                svc.transact(T_REGISTER_CALLBACK, d, r, 0);
                r.readException();
            } finally { d.recycle(); r.recycle(); }
        } catch (Throwable ignored) {
            svc = null;   // not a Microntek unit, or the service refused us: broadcasts still work
        }
    }

    boolean available() { return svc != null; }

    String getString(String key) {
        IBinder s = svc;
        if (s == null) return null;
        Parcel d = Parcel.obtain(), r = Parcel.obtain();
        try {
            d.writeInterfaceToken(DESC);
            d.writeString(key);
            s.transact(T_GET_STRING_STATE, d, r, 0);
            r.readException();
            return r.readString();
        } catch (Throwable e) {
            return null;
        } finally { d.recycle(); r.recycle(); }
    }

    /** CarManager.setParameters("key=value") — how MTC apps drive the radio tuner and switch audio sources. */
    void setParam(String kv) {
        IBinder s = svc;
        if (!kv.startsWith("ctl_radio_tune=")) remember("set", kv);   // tuning walks send hundreds of these
        if (s != null) {
            Parcel d = Parcel.obtain(), r = Parcel.obtain();
            try {
                d.writeInterfaceToken(DESC);
                d.writeString(kv);
                s.transact(T_SET_PARAMETERS, d, r, 0);
                r.readException();
                return;
            } catch (Throwable ignored) {
            } finally { d.recycle(); r.recycle(); }
        }
        // no car service: the audio HAL accepts the same strings on most MTC firmwares
        try { ((android.media.AudioManager) app.getSystemService(android.content.Context.AUDIO_SERVICE)).setParameters(kv); } catch (Throwable ignored) { }
    }

    String getParam(String key) {
        IBinder s = svc;
        if (s == null) return null;
        Parcel d = Parcel.obtain(), r = Parcel.obtain();
        try {
            d.writeInterfaceToken(DESC);
            d.writeString(key);
            s.transact(T_GET_PARAMETERS, d, r, 0);
            r.readException();
            return r.readString();
        } catch (Throwable e) {
            return null;
        } finally { d.recycle(); r.recycle(); }
    }

    /** Which source owns the audio right now ("fm", "music", "gsm_bt", "sys", …), or "" if unknown. */
    String avChannel() { String s = getString("av_channel"); return s == null ? "" : s; }

    private void onStatus(String type, Bundle b) {
        if (type == null) return;
        if (!"CarEvent".equals(type)) remember(type, b);   // screen touches flooded the log
        if ("KeyDown".equals(type) && b != null && "key".equals(b.getString("type"))) {
            app.keys.onKey(b.getInt("value", -1), "car");
            return;
        }
        if ("Radio".equals(type)) { app.radio.onCarRadio(b); return; }
        // other firmwares: accept RDS under whatever name they use
        if (b != null && (type.toLowerCase().contains("radio") || type.toLowerCase().contains("rds"))) app.radio.takeRds(b);
    }

    /** Free-text line in the diagnostics log. */
    void note(String text) { remember("note", text); }

    private synchronized void remember(String type, String text) {
        log.addLast(type + ' ' + text);
        while (log.size() > 80) log.removeFirst();
    }

    private synchronized void remember(String type, Bundle b) {
        StringBuilder sb = new StringBuilder(type);
        if (b != null) for (String k : b.keySet()) {
            Object v = b.get(k);
            sb.append(' ').append(k).append('=').append(v instanceof byte[] ? new String((byte[]) v, java.nio.charset.Charset.forName("ISO-8859-1")).trim() : String.valueOf(v));
        }
        log.addLast(sb.toString());
        while (log.size() > 80) log.removeFirst();
    }

    synchronized JSONArray logJson() {
        JSONArray a = new JSONArray();
        Iterator<String> it = log.descendingIterator();
        while (it.hasNext()) a.put(it.next());
        return a;
    }

    JSONObject info() {
        try { return new JSONObject().put("car", available()).put("av", avChannel()); } catch (Exception e) { return new JSONObject(); }
    }
}
