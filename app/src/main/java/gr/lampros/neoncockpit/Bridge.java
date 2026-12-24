package gr.lampros.neoncockpit;

import android.Manifest;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.net.URLEncoder;
import java.util.List;

/**
 * Everything the UI can ask the car for. Called from the WebView's JS bridge thread;
 * all methods return strings (JSON or "1"/"0").
 */
public class Bridge {

    private final MainActivity act;
    private final App app;

    Bridge(MainActivity a) { act = a; app = App.get(); }

    /* ---------------- storage ---------------- */
    @JavascriptInterface public String prefGet(String k) { return app.prefs.getString(k, null); }
    @JavascriptInterface public String prefSet(String k, String v) {
        app.prefs.edit().putString(k, v).apply();
        if ("settings".equals(k)) applySettingsSideEffects(v);
        return "1";
    }
    private void applySettingsSideEffects(String json) {
        try {
            JSONObject o = new JSONObject(json);
            app.radio.bgStart = o.optJSONObject("radio") == null || o.optJSONObject("radio").optBoolean("bgStart", true);
        } catch (Exception ignored) { }
    }
    /** Compatibility rendering: draw the whole page on the CPU (cures GPU flicker on some head units). */
    boolean compatPref() {
        try { return new JSONObject(app.prefs.getString("settings", "{}")).optBoolean("compatRender", false); } catch (Exception e) { return false; }
    }
    @JavascriptInterface public String setCompat(String on) { act.applyCompat("1".equals(on)); return "1"; }

    boolean fullscreenPref() {
        try { return new JSONObject(app.prefs.getString("settings", "{}")).optBoolean("fullscreen", false); } catch (Exception e) { return false; }
    }

    /* ---------------- apps ---------------- */
    @JavascriptInterface public String apps() {
        JSONArray a = new JSONArray();
        try {
            PackageManager pm = act.getPackageManager();
            Intent i = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
            List<ResolveInfo> list = pm.queryIntentActivities(i, 0);
            java.util.HashSet<String> seen = new java.util.HashSet<>();
            for (ResolveInfo r : list) {
                String pkg = r.activityInfo.packageName;
                if (pkg.equals(act.getPackageName()) || !seen.add(pkg)) continue;
                a.put(new JSONObject().put("pkg", pkg).put("label", String.valueOf(r.loadLabel(pm))));
            }
        } catch (Exception ignored) { }
        return a.toString();
    }

    @JavascriptInterface public String launch(String pkg) { return Util.launch(act, pkg) ? "1" : "0"; }

    @JavascriptInterface public String action(String json) {
        try {
            JSONObject o = new JSONObject(json);
            String type = o.optString("type");
            if ("nav".equals(type)) {
                String q = o.optString("q"), pkg = o.optString("app");
                Intent i;
                if ("com.waze".equals(pkg)) i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://waze.com/ul?q=" + URLEncoder.encode(q, "UTF-8") + "&navigate=yes"));
                else if ("com.google.android.apps.maps".equals(pkg)) i = new Intent(Intent.ACTION_VIEW, Uri.parse("google.navigation:q=" + URLEncoder.encode(q, "UTF-8")));
                else i = new Intent(Intent.ACTION_VIEW, Uri.parse("geo:0,0?q=" + URLEncoder.encode(q, "UTF-8")));
                if (!pkg.isEmpty() && Util.installed(act, pkg)) i.setPackage(pkg);
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                act.startActivity(i);
            } else if ("settings".equals(type)) {
                String w = o.optString("which");
                String a = "bt".equals(w) ? Settings.ACTION_BLUETOOTH_SETTINGS : "wifi".equals(w) ? Settings.ACTION_WIFI_SETTINGS
                        : "sound".equals(w) ? Settings.ACTION_SOUND_SETTINGS : "display".equals(w) ? Settings.ACTION_DISPLAY_SETTINGS : Settings.ACTION_SETTINGS;
                act.startActivity(new Intent(a).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            }
            return "1";
        } catch (Exception e) {
            return "0";
        }
    }

    /* ---------------- media ---------------- */
    @JavascriptInterface public String media() { return app.media.stateJson(); }
    @JavascriptInterface public String mediaCmd(String c) { app.media.command(c); return "1"; }
    @JavascriptInterface public String nav() { return app.media.navJson(); }
    @JavascriptInterface public String fft() { return app.viz.fft(act); }
    @JavascriptInterface public String vizEnable(String on) { return "1"; }

    /* ---------------- radio ---------------- */
    @JavascriptInterface public String radio() { return app.radio.stateJson(); }
    @JavascriptInterface public String radioCmd(String c) { app.radio.command(c); return "1"; }
    /** What the radio and the car service have been saying — helps find RDS field names on a given firmware. */
    @JavascriptInterface public String radioDiag() {
        try { return app.car.info().put("radio", app.radio.logJson()).put("carLog", app.car.logJson()).toString(); } catch (Exception e) { return "{}"; }
    }

    /** Copy the stock radio app's APK to Download/DarthLauncher, so its tuning commands can be read off it. */
    @JavascriptInterface public String radioExport() {
        try {
            if (Build.VERSION.SDK_INT < 29 && !granted(Manifest.permission.WRITE_EXTERNAL_STORAGE)) { perm("storage"); return "ask"; }
            java.io.File dir = new java.io.File(android.os.Environment.getExternalStoragePublicDirectory(android.os.Environment.DIRECTORY_DOWNLOADS), "DarthLauncher");
            if (!dir.exists() && !dir.mkdirs()) return "";
            String out = "";
            for (String p : new String[]{"com.microntek.radio", "android.microntek.service", "android.microntek.carservice"}) {
                try {
                    android.content.pm.ApplicationInfo ai = app.getPackageManager().getApplicationInfo(p, 0);
                    java.io.File to = new java.io.File(dir, p + ".apk");
                    if (ObdManager.copy(new java.io.File(ai.sourceDir), to)) {
                        try { android.media.MediaScannerConnection.scanFile(app, new String[]{to.getAbsolutePath()}, null, null); } catch (Exception ignored) { }
                        out += (out.isEmpty() ? "" : "\n") + to.getAbsolutePath();
                    }
                } catch (Exception ignored) { }
            }
            return out;
        } catch (Exception e) { return ""; }
    }

    /* ---------------- bluetooth phone ---------------- */
    @JavascriptInterface public String bt() { return app.bt.stateJson(); }
    @JavascriptInterface public String btHistory() { return app.bt.historyJson(); }
    @JavascriptInterface public String btBook() { return app.bt.phonebookJson(); }
    @JavascriptInterface public String btDial(String num) { return app.bt.dial(num) ? "1" : "0"; }
    @JavascriptInterface public String btCmd(String c) { app.bt.command(c); return "1"; }

    /* ---------------- gps / weather ---------------- */
    @JavascriptInterface public String gps() { return app.gps.stateJson(); }
    @JavascriptInterface public String weather(String lat, String lon) {
        try { Weather.fetch(act, Double.parseDouble(lat), Double.parseDouble(lon)); } catch (Exception ignored) { }
        return "1";
    }

    /* ---------------- OBD ---------------- */
    @JavascriptInterface public String obd() { return app.obd.stateJson(); }
    @JavascriptInterface public String obdDevices() { return app.obd.devicesJson(act); }
    @JavascriptInterface public String obdConnect(String addr) { app.obd.connect(addr); return "1"; }
    @JavascriptInterface public String obdDisconnect() { app.obd.stop(); return "1"; }
    @JavascriptInterface public String obdDtc() { app.obd.request("dtc"); return "1"; }
    /** Folder browsing in a player (Poweramp…); results arrive as "browse" events. */
    @JavascriptInterface public String browse(String pkg, String id) { app.browse.open(pkg, id); return "1"; }
    @JavascriptInterface public String browsePlay(String id) { app.browse.play(id); return "1"; }

    @JavascriptInterface public String obdClear() { app.obd.request("clear"); return "1"; }
    /** Start / stop logging the drive to a CSV file; returns the file path. */
    @JavascriptInterface public String obdRecord(String on) {
        boolean start = "1".equals(on);
        // first recording: ask once for storage so the file can go to Download/DarthLauncher (else the app's own folder)
        if (start && Build.VERSION.SDK_INT < 29 && !granted(Manifest.permission.WRITE_EXTERNAL_STORAGE) && !app.prefs.getBoolean("askedStorage", false)) {
            app.prefs.edit().putBoolean("askedStorage", true).apply();
            perm("storage");
            return "ask";
        }
        return app.obd.record(start);
    }

    /* ---------------- wheel keys ---------------- */
    @JavascriptInterface public String setKeys(String json) { app.keys.configure(json); app.prefs.edit().putString("keys", json).apply(); return "1"; }
    @JavascriptInterface public String keyLearn(String on) { app.keys.learn = "1".equals(on); return "1"; }

    /* ---------------- system ---------------- */
    @JavascriptInterface public String net() {
        try {
            ConnectivityManager cm = (ConnectivityManager) act.getSystemService(android.content.Context.CONNECTIVITY_SERVICE);
            NetworkInfo ni = cm.getActiveNetworkInfo();
            return ni != null && ni.isConnected() ? "1" : "0";
        } catch (Exception e) { return "1"; }
    }

    /** Opens the system picker; the chosen image is copied in-app and announced as native:wallpaper. */
    @JavascriptInterface public String pickWallpaper() { act.pickWallpaper(); return "1"; }

    @JavascriptInterface public String wake() { String w = app.pendingWake; app.pendingWake = ""; return w == null ? "" : w; }

    @JavascriptInterface public String setFullscreen(String on) { act.applyFullscreen("1".equals(on)); return "1"; }

    @JavascriptInterface public String chime(String kind) {
        try {
            final ToneGenerator tg = new ToneGenerator(AudioManager.STREAM_MUSIC, 85);
            int tone = "crit".equals(kind) ? ToneGenerator.TONE_CDMA_ALERT_CALL_GUARD
                    : "shift".equals(kind) ? ToneGenerator.TONE_PROP_BEEP : ToneGenerator.TONE_PROP_BEEP2;
            tg.startTone(tone, "crit".equals(kind) ? 600 : 250);
            app.main.postDelayed(new Runnable() { @Override public void run() { tg.release(); } }, 1200);
        } catch (Exception ignored) { }
        return "1";
    }

    @JavascriptInterface public String perms() {
        try {
            JSONObject o = new JSONObject();
            o.put("loc", granted(Manifest.permission.ACCESS_FINE_LOCATION));
            o.put("mic", granted(Manifest.permission.RECORD_AUDIO));
            o.put("bt", Build.VERSION.SDK_INT < 31 || granted("android.permission.BLUETOOTH_CONNECT"));
            o.put("notif", Util.notificationAccess(act));
            o.put("storage", Build.VERSION.SDK_INT >= 29 || granted(Manifest.permission.WRITE_EXTERNAL_STORAGE));
            o.put("home", isDefaultHome());
            return o.toString();
        } catch (Exception e) { return "{}"; }
    }

    @JavascriptInterface public String perm(String which) {
        if ("notif".equals(which)) {
            act.startActivity(new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return "1";
        }
        final String[] p;
        if ("loc".equals(which)) p = new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION};
        else if ("mic".equals(which)) p = new String[]{Manifest.permission.RECORD_AUDIO};
        else if ("bt".equals(which) && Build.VERSION.SDK_INT >= 31) p = new String[]{"android.permission.BLUETOOTH_CONNECT"};
        else if ("storage".equals(which) && Build.VERSION.SDK_INT < 29) p = new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE};
        else return "1";
        act.runOnUiThread(new Runnable() { @Override public void run() { act.requestPermissions(p, 7); } });
        return "1";
    }

    @JavascriptInterface public String chooseHome() {
        try {
            act.startActivity(new Intent(Settings.ACTION_HOME_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception e) {
            Intent i = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
            act.startActivity(Intent.createChooser(i, "Home app").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
        return "1";
    }

    @JavascriptInterface public String info() {
        try {
            JSONObject o = new JSONObject();
            o.put("android", Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + ")");
            o.put("model", Build.MANUFACTURER + " " + Build.MODEL);
            String wv = "?";
            if (Build.VERSION.SDK_INT >= 26) {
                android.content.pm.PackageInfo pi = WebView.getCurrentWebViewPackage();
                if (pi != null && pi.versionName != null) wv = pi.versionName.split("\\.")[0];
            }
            o.put("webview", wv);
            o.put("ver", act.getPackageManager().getPackageInfo(act.getPackageName(), 0).versionName);
            return o.toString();
        } catch (Exception e) { return "{}"; }
    }

    private boolean granted(String p) { return act.checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }

    private boolean isDefaultHome() {
        Intent i = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
        ResolveInfo r = act.getPackageManager().resolveActivity(i, PackageManager.MATCH_DEFAULT_ONLY);
        return r != null && r.activityInfo != null && act.getPackageName().equals(r.activityInfo.packageName);
    }

    @SuppressWarnings("unused") private static ComponentName cn(String p, String c) { return new ComponentName(p, c); }
}
