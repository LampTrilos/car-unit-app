package gr.lampros.neoncockpit;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Looper;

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

    @Override public void onLocationChanged(Location l) {
        // Prefer GPS; accept network fixes only when GPS is stale (used for weather/night mode).
        if (LocationManager.GPS_PROVIDER.equals(l.getProvider()) || System.currentTimeMillis() - lastFixAt > 30000) {
            last = l;
            if (LocationManager.GPS_PROVIDER.equals(l.getProvider())) lastFixAt = System.currentTimeMillis();
        }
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
                o.put("spd", fix && l.hasSpeed() ? l.getSpeed() * 3.6 : 0);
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
