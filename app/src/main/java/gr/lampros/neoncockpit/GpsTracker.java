package gr.lampros.neoncockpit;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;

import org.json.JSONObject;

/** Plain LocationManager GPS (no Google Play services needed on the head unit). */
public class GpsTracker implements LocationListener {

    private final Context ctx;
    private volatile Location last;
    private volatile long lastFixAt;
    private boolean started;

    GpsTracker(Context c) { ctx = c; }

    /* ---- distance since the car started: runs here, not in the UI, so it keeps counting behind Waze or Maps ---- */
    private final DriveCounter drive = new DriveCounter();
    private Handler tick; private long savedAt; private String saved = "";

    /** Once, from App.onCreate. */
    void startDrive() {
        String s = App.get().prefs.getString("gpsDrive", null);
        if (s != null) drive.load(s);
        tick = new Handler(Looper.getMainLooper());
        tick.post(new Runnable() { @Override public void run() { driveTick(0); tick.postDelayed(this, 5000); } });
    }

    private String cfg;
    /** "New drive after a stop of" from the UI settings; parsed again only when they change. */
    private void readStopSetting() {
        String s = App.get().prefs.getString("settings", "{}");
        if (s.equals(cfg)) return;
        cfg = s; int min = 30;
        try { JSONObject t = new JSONObject(s).optJSONObject("trip"); if (t != null) min = t.optInt("stopMin", 30); } catch (Exception ignored) { }
        drive.setStopMinutes(min);
    }

    private void driveTick(double v) {
        readStopSetting();
        PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
        long now = SystemClock.elapsedRealtime();
        drive.tick(now, wallNow(now), pm == null || pm.isInteractive() || v > 8);
        if (now - savedAt >= 10000) {
            String s = drive.save();
            if (s != null && !s.equals(saved)) { saved = s; savedAt = now; App.get().prefs.edit().putString("gpsDrive", s).apply(); }
        }
    }

    /** The unit's clock, or the time from GPS while the clock is behind it (it can be wrong right after a start). */
    private long gpsTime, gpsTimeAt;
    private long wallNow(long now) {
        long w = System.currentTimeMillis();
        return gpsTime > 0 ? Math.max(w, gpsTime + now - gpsTimeAt) : w;
    }

    private void driveFix(Location l) {
        long now = SystemClock.elapsedRealtime();
        if (l.getTime() > 1735689600000L) { gpsTime = l.getTime(); gpsTimeAt = now; }   // older dates: receiver without a valid date
        driveTick(kmh);
        drive.fix(now, l.getLatitude(), l.getLongitude(), l.hasAccuracy() ? l.getAccuracy() : 10, kmh);
    }

    synchronized void start() {
        if (started) return;
        if (ctx.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) return;
        try {
            LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
            if (lm.getAllProviders().contains(LocationManager.GPS_PROVIDER))
                lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 400, 0, this, Looper.getMainLooper());
            if (lm.getAllProviders().contains(LocationManager.NETWORK_PROVIDER))
                lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 60000, 200, this, Looper.getMainLooper());
            Location l = lm.getLastKnownLocation(LocationManager.GPS_PROVIDER);
            if (l == null) l = lm.getLastKnownLocation(LocationManager.NETWORK_PROVIDER);
            if (l != null) last = l;
            started = true;
        } catch (SecurityException ignored) { }
    }

    /* Many head-unit GPS modules send fixes without a speed (hasSpeed() false, or always 0). Then the speed is worked out
       from the distance between consecutive fixes, timed by when they arrived (their own timestamps are often wrong). */
    private Location prevGps; private long prevAt;
    private volatile double kmh; private volatile String spdSrc = "";

    @Override public void onLocationChanged(Location l) {
        boolean gps = LocationManager.GPS_PROVIDER.equals(l.getProvider());
        // Prefer GPS; accept network fixes only when GPS is stale (used for weather/night mode).
        if (gps || System.currentTimeMillis() - lastFixAt > 30000) {
            last = l;
            if (gps) { lastFixAt = System.currentTimeMillis(); speed(l); driveFix(l); }
        }
    }

    private void speed(Location l) {
        long now = SystemClock.elapsedRealtime();
        double v = -1;
        if (l.hasSpeed() && l.getSpeed() > 0.3f) { v = l.getSpeed() * 3.6; spdSrc = "fix"; }
        else if (prevGps != null) {
            double dt = (now - prevAt) / 1000.0, d = l.distanceTo(prevGps);
            float acc = l.hasAccuracy() ? l.getAccuracy() : 10;
            if (dt >= 0.3 && dt <= 5) {
                v = d < Math.max(1.5, acc * 0.3) ? 0 : d / dt * 3.6;   // jitter while standing still counts as 0
                spdSrc = l.hasSpeed() ? "calc0" : "calc";
                v = kmh + (v - kmh) * 0.5;                               // calm the jumps a little
            }
        } else if (l.hasSpeed()) { v = 0; spdSrc = "fix"; }
        if (v >= 0) kmh = v < 2 ? 0 : Math.min(v, 300);
        prevGps = l; prevAt = now;
    }
    @Override public void onStatusChanged(String p, int s, Bundle b) { }
    @Override public void onProviderEnabled(String p) { }
    @Override public void onProviderDisabled(String p) { }

    String stateJson() {
        try {
            JSONObject o = new JSONObject();
            Location l = last;
            boolean fix = l != null && System.currentTimeMillis() - lastFixAt < 5000;
            o.put("ok", started).put("fix", fix);
            if (started) o.put("drive", new JSONObject().put("id", drive.id()).put("m", Math.round(drive.metres())).put("s", Math.round(drive.seconds())));
            if (l != null) {
                o.put("lat", l.getLatitude()).put("lon", l.getLongitude());
                o.put("spd", fix ? kmh : 0).put("spdSrc", spdSrc);
                o.put("brg", l.hasBearing() ? l.getBearing() : 0);
                o.put("alt", l.hasAltitude() ? l.getAltitude() : 0);
                o.put("acc", l.hasAccuracy() ? l.getAccuracy() : 0);
                o.put("ts", l.getTime());
            }
            // Position is still useful for weather even without a live fix.
            if (!fix && l != null) o.put("stale", true);
            return o.toString();
        } catch (Exception e) { return "{}"; }
    }
}
