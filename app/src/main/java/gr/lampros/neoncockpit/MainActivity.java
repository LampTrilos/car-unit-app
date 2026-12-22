package gr.lampros.neoncockpit;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.os.Bundle;
import android.util.LruCache;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Hosts the launcher UI (HTML/canvas in assets/ui) in a WebView.
 * Assets are served from https://nc.local/ so storage, fonts and canvas images behave
 * like a normal web origin, plus a few dynamic routes: /icon/&lt;pkg&gt;, /art, /navicon.
 */
public class MainActivity extends Activity {

    static final String ORIGIN = "https://nc.local/";
    private WebView web;
    private Bridge bridge;
    private final LruCache<String, byte[]> iconCache = new LruCache<String, byte[]>(4 * 1024 * 1024) {
        @Override protected int sizeOf(String k, byte[] v) { return v.length; }
    };

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED);
        App.get().activity = this;
        CockpitService.start(this);

        web = new WebView(this);
        web.setBackgroundColor(0xFF040810);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        if (BuildConfigHelper.debuggable(this)) WebView.setWebContentsDebuggingEnabled(true);

        bridge = new Bridge(this);
        web.addJavascriptInterface(bridge, "CarBridge");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                if (!"nc.local".equals(req.getUrl().getHost())) return null;
                return serve(req.getUrl().getPath() == null ? "/" : req.getUrl().getPath());
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return !"nc.local".equals(req.getUrl().getHost());
            }
        });
        setContentView(web);
        applyFullscreen(bridge.fullscreenPref());
        applyCompat(bridge.compatPref());
        web.loadUrl(ORIGIN + "index.html");
    }

    /* ---------------- local web server ---------------- */
    private WebResourceResponse serve(String path) {
        try {
            if (path.startsWith("/icon/")) return png(icon(java.net.URLDecoder.decode(path.substring(6), "UTF-8")));
            if (path.startsWith("/art")) return png(App.get().media.artPng());
            if (path.startsWith("/navicon")) return png(App.get().media.navIconPng());
            if (path.equals("/wallpaper")) {   // the user's own picture (theme pictures live under /wallpapers/…)
                File f = new File(getFilesDir(), "wallpaper.jpg");
                if (!f.exists()) return png(null);
                WebResourceResponse r = new WebResourceResponse("image/jpeg", null, new FileInputStream(f));
                Map<String, String> h = new HashMap<>(); h.put("Cache-Control", "max-age=31536000"); r.setResponseHeaders(h);
                return r;
            }
            if (path.equals("/") || path.isEmpty()) path = "/index.html";
            InputStream in = getAssets().open("ui" + path);
            WebResourceResponse r = new WebResourceResponse(mime(path), mime(path).startsWith("text") || path.endsWith(".js") ? "utf-8" : null, in);
            Map<String, String> h = new HashMap<>();
            h.put("Access-Control-Allow-Origin", "*");
            h.put("Cache-Control", "no-cache");
            r.setResponseHeaders(h);
            return r;
        } catch (Exception e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
        }
    }

    private static String mime(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".json")) return "application/json";
        return "application/octet-stream";
    }

    private WebResourceResponse png(byte[] b) {
        if (b == null) b = new byte[0];
        WebResourceResponse r = new WebResourceResponse("image/png", null, new ByteArrayInputStream(b));
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", "max-age=86400");
        r.setResponseHeaders(h);
        return r;
    }

    private byte[] icon(String pkg) {
        byte[] c = iconCache.get(pkg);
        if (c != null) return c;
        try {
            PackageManager pm = getPackageManager();
            Drawable d = pm.getApplicationIcon(pkg);
            int size = 144;
            Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
            Canvas cv = new Canvas(bmp);
            d.setBounds(0, 0, size, size);
            d.draw(cv);
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            bmp.compress(Bitmap.CompressFormat.PNG, 100, bo);
            c = bo.toByteArray();
            iconCache.put(pkg, c);
            return c;
        } catch (Exception e) {
            return null;
        }
    }

    /* ---------------- native → JS ---------------- */
    void pushToJs(String type, String json) {
        if (web == null) return;
        web.evaluateJavascript("window.NC_onNative && NC_onNative(" + JSONObject.quote(type) + "," + JSONObject.quote(json) + ")", null);
    }

    void applyCompat(final boolean on) {
        runOnUiThread(new Runnable() {
            @Override public void run() { if (web != null) web.setLayerType(on ? View.LAYER_TYPE_SOFTWARE : View.LAYER_TYPE_HARDWARE, null); }
        });
    }

    void applyFullscreen(final boolean on) {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                View d = getWindow().getDecorView();
                if (on) {
                    d.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
                } else {
                    d.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
                }
            }
        });
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && bridge != null && bridge.fullscreenPref()) applyFullscreen(true);
    }

    /* ---------------- custom wallpaper ---------------- */
    private static final int REQ_WALL = 42;

    void pickWallpaper() {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
                try { startActivityForResult(i, REQ_WALL); }
                catch (Exception e) {   // some head units ship without the documents UI
                    try { startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).setType("image/*"), REQ_WALL); } catch (Exception ignored) { }
                }
            }
        });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQ_WALL || resultCode != RESULT_OK || data == null || data.getData() == null) return;
        final Uri uri = data.getData();
        new Thread(new Runnable() {
            @Override public void run() {
                try {
                    // decode at a sensible size (≤ 2048 px), then store a JPEG copy inside the app
                    BitmapFactory.Options o = new BitmapFactory.Options();
                    o.inJustDecodeBounds = true;
                    InputStream in = getContentResolver().openInputStream(uri);
                    BitmapFactory.decodeStream(in, null, o); in.close();
                    int sample = 1; while (Math.max(o.outWidth, o.outHeight) / sample > 2048) sample *= 2;
                    BitmapFactory.Options o2 = new BitmapFactory.Options(); o2.inSampleSize = sample;
                    in = getContentResolver().openInputStream(uri);
                    Bitmap b = BitmapFactory.decodeStream(in, null, o2); in.close();
                    if (b == null) return;
                    FileOutputStream out = new FileOutputStream(new File(getFilesDir(), "wallpaper.jpg"));
                    b.compress(Bitmap.CompressFormat.JPEG, 90, out); out.close();
                    App.get().push("wallpaper", "{\"v\":" + (System.currentTimeMillis() % 1000000000L) + "}");
                } catch (Exception ignored) { }
            }
        }, "wallpaper").start();
    }

    /* ---------------- lifecycle ---------------- */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String ka = intent.getStringExtra("keyaction");
        if (ka != null) { pushToJs("keyaction", "{\"a\":" + JSONObject.quote(ka) + "}"); return; }
        if (intent.hasCategory(Intent.CATEGORY_HOME)) pushToJs("home", "{}");
    }

    @Override
    protected void onResume() {
        super.onResume();
        App.get().activity = this;
        if (web != null) web.onResume();
        App.get().gps.start();
        if ("wake".equals(App.get().pendingWake)) pushToJs("wake", "{}");
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.onPause();
    }

    @Override
    protected void onDestroy() {
        if (App.get().activity == this) App.get().activity = null;
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        // A launcher never closes itself: Back only closes overlays inside the UI.
        if (web != null) web.evaluateJavascript("window.NC_back && NC_back()", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { /* nothing else to do */ }
        });
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        App.get().gps.start();
        pushToJs("perms", bridge.perms());
    }

    /** Small helper so we don't depend on a generated BuildConfig class. */
    static final class BuildConfigHelper {
        static boolean debuggable(Activity a) {
            return (a.getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        }
    }

    WebView web() { return web; }
    static int sdk() { return Build.VERSION.SDK_INT; }
}
