package gr.lampros.neoncockpit;

import android.content.Context;
import android.location.Address;
import android.location.Geocoder;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.List;
import java.util.Locale;

/** Current weather from Open-Meteo (free, no API key). Result is pushed to the UI as "weather". */
final class Weather {
    private Weather() { }

    static void fetch(final Context ctx, final double lat, final double lon) {
        new Thread(new Runnable() {
            @Override public void run() {
                HttpURLConnection c = null;
                try {
                    URL u = new URL(String.format(Locale.US,
                            "https://api.open-meteo.com/v1/forecast?latitude=%.4f&longitude=%.4f&current=temperature_2m,weather_code,is_day&daily=sunrise,sunset&timezone=auto&forecast_days=1",
                            lat, lon));
                    c = (HttpURLConnection) u.openConnection();
                    c.setConnectTimeout(8000);
                    c.setReadTimeout(8000);
                    StringBuilder sb = new StringBuilder();
                    BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"));
                    String line;
                    while ((line = r.readLine()) != null) sb.append(line);
                    r.close();
                    JSONObject j = new JSONObject(sb.toString()), cur = j.getJSONObject("current");
                    JSONObject out = new JSONObject();
                    out.put("temp", cur.optDouble("temperature_2m"));
                    out.put("code", cur.optInt("weather_code"));
                    out.put("isDay", cur.optInt("is_day", 1));
                    out.put("desc", describe(cur.optInt("weather_code")));
                    JSONObject daily = j.optJSONObject("daily");
                    if (daily != null) {
                        out.put("sunrise", daily.getJSONArray("sunrise").optString(0));
                        out.put("sunset", daily.getJSONArray("sunset").optString(0));
                    }
                    out.put("city", city(ctx, lat, lon));
                    App.get().push("weather", out);
                } catch (Exception ignored) {
                } finally {
                    if (c != null) c.disconnect();
                }
            }
        }, "weather").start();
    }

    private static String city(Context ctx, double lat, double lon) {
        try {
            if (!Geocoder.isPresent()) return "";
            List<Address> a = new Geocoder(ctx, Locale.getDefault()).getFromLocation(lat, lon, 1);
            if (a == null || a.isEmpty()) return "";
            Address ad = a.get(0);
            String s = ad.getLocality();
            if (s == null) s = ad.getSubAdminArea();
            return s == null ? "" : s;
        } catch (Exception e) {
            return "";
        }
    }

    private static String describe(int code) {
        if (code == 0) return "Clear";
        if (code <= 2) return "Partly cloudy";
        if (code == 3) return "Overcast";
        if (code == 45 || code == 48) return "Fog";
        if (code >= 51 && code <= 57) return "Drizzle";
        if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "Rain";
        if ((code >= 71 && code <= 77) || code == 85 || code == 86) return "Snow";
        if (code >= 95) return "Thunderstorm";
        return "";
    }
}
