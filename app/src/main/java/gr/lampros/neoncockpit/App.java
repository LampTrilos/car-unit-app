package gr.lampros.neoncockpit;

import android.app.Application;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONObject;

/**
 * Process-wide singletons. Everything that must keep working while another app
 * (Spotify, Waze…) is in the foreground lives here: steering-wheel key routing,
 * the Microntek radio/Bluetooth listeners, OBD link, GPS and media sessions.
 */
public class App extends Application {

    private static App instance;
    public static App get() { return instance; }

    public final Handler main = new Handler(Looper.getMainLooper());
    public SharedPreferences prefs;
    public GpsTracker gps;
    public ObdManager obd;
    public MtcRadio radio;
    public MtcBt bt;
    public MediaHub media; MediaBrowse browse;
    public KeyRouter keys;
    public VizTap viz;
    public MtcCar car;

    /** "cold" after process start, "wake" after the screen comes back on, consumed by the UI. */
    public volatile String pendingWake = "cold";
    /** Set by MainActivity so native events can reach the WebView. */
    public volatile MainActivity activity;

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        prefs = getSharedPreferences("nc", MODE_PRIVATE);
        gps = new GpsTracker(this);
        obd = new ObdManager(this);
        radio = new MtcRadio(this);
        bt = new MtcBt(this);
        media = new MediaHub(this);
        browse = new MediaBrowse(this);
        keys = new KeyRouter(this);
        viz = new VizTap();
        car = new MtcCar(this);

        radio.register();
        bt.register();
        keys.register();
        keys.loadFromPrefs();
        car.start();             // PX5: keys + active-source info from the Microntek car service
        gps.startDrive();
        gps.start();
        media.start();

        IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_ON);
        registerReceiver(new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) {
                pendingWake = "wake";
                push("wake", "{}");
                gps.start();
                String addr = obdAddrFromPrefs();
                if (addr != null && !obd.isRunning()) obd.connect(addr);
            }
        }, f);

        CockpitService.start(this);
    }

    /** Native → JS event. Silently dropped if the launcher UI is not alive. */
    public void push(final String type, final String json) {
        final MainActivity a = activity;
        if (a != null) main.post(new Runnable() { @Override public void run() { a.pushToJs(type, json); } });
    }

    public void push(String type, JSONObject o) { push(type, o.toString()); }

    /** OBD address saved by the UI settings (settings JSON → obd.addr), if auto-connect is on. */
    public String obdAddrFromPrefs() {
        try {
            String s = prefs.getString("settings", null);
            if (s == null) return null;
            JSONObject o = new JSONObject(s).optJSONObject("obd");
            if (o == null || !o.optBoolean("auto", true)) return null;
            String a = o.optString("addr", "");
            return a.isEmpty() ? null : a;
        } catch (Exception e) {
            return null;
        }
    }
}
