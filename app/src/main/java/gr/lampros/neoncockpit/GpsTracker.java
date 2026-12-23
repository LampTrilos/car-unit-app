package gr.lampros.neoncockpit;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Looper;
import android.os.SystemClock;

import org.json.JSONObject;

/** Plain LocationManager GPS (no Google Play services needed on the head unit). */
public class GpsTracker implements LocationListener {

    private final Context ctx;
    private volatile Location last;
    private volatile long lastFixAt;
    private boolean started;

    GpsTracker(Context c) { ctx = c; }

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
            if (gps) { lastFixAt = System.currentTimeMillis(); speed(l); }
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
