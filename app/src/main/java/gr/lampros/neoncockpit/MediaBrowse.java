package gr.lampros.neoncockpit;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ResolveInfo;
import android.media.browse.MediaBrowser;
import android.media.session.MediaController;
import android.os.Bundle;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.List;

/**
 * Folder / playlist browsing through a player's MediaBrowserService (Poweramp offers one; Spotify only lets
 * approved apps in). Everything runs on the main thread, as MediaBrowser requires; results are pushed to the
 * page as "browse" events: { pkg, id, title, items:[{id, t, s, dir, play}] } or { pkg, error }.
 */
class MediaBrowse {

    private final Context ctx;
    private MediaBrowser browser;
    private MediaController ctl;
    private String pkg = "", pendingId;

    MediaBrowse(Context c) { ctx = c; }

    void open(final String p, final String id) {
        App.get().main.post(new Runnable() { @Override public void run() { openMain(p, id); } });
    }

    void play(final String id) {
        App.get().main.post(new Runnable() {
            @Override public void run() {
                if (ctl == null) return;
                App.get().radio.releaseForMedia();
                App.get().bt.releaseForMedia();
                try { ctl.getTransportControls().playFromMediaId(id, null); } catch (Exception ignored) { }
            }
        });
    }

    private void openMain(String p, String id) {
        if (p == null || p.isEmpty()) { error(p, "noplayer"); return; }
        if (browser != null && browser.isConnected() && p.equals(pkg)) { list(id); return; }
        close();
        pkg = p; pendingId = id;
        ComponentName cn = service(p);
        if (cn == null) { error(p, "nobrowse"); return; }
        try {
            browser = new MediaBrowser(ctx, cn, new MediaBrowser.ConnectionCallback() {
                @Override public void onConnected() {
                    try { ctl = new MediaController(ctx, browser.getSessionToken()); } catch (Exception ignored) { }
                    list(pendingId);
                }
                @Override public void onConnectionFailed() { error(pkg, "refused"); browser = null; }
                @Override public void onConnectionSuspended() { browser = null; }
            }, null);
            browser.connect();
        } catch (Exception e) { error(p, "refused"); }
    }

    private ComponentName service(String p) {
        try {
            Intent i = new Intent("android.media.browse.MediaBrowserService").setPackage(p);
            List<ResolveInfo> l = ctx.getPackageManager().queryIntentServices(i, 0);
            if (l == null || l.isEmpty()) return null;
            return new ComponentName(l.get(0).serviceInfo.packageName, l.get(0).serviceInfo.name);
        } catch (Exception e) { return null; }
    }

    private void list(String id) {
        if (browser == null || !browser.isConnected()) return;
        final String parent = id == null || id.isEmpty() ? browser.getRoot() : id;
        try {
            browser.subscribe(parent, new MediaBrowser.SubscriptionCallback() {
                @Override public void onChildrenLoaded(String parentId, List<MediaBrowser.MediaItem> children) {
                    try {
                        JSONArray a = new JSONArray();
                        for (MediaBrowser.MediaItem it : children) {
                            JSONObject o = new JSONObject().put("id", it.getMediaId())
                                    .put("t", String.valueOf(it.getDescription().getTitle()))
                                    .put("dir", it.isBrowsable()).put("play", it.isPlayable());
                            CharSequence sub = it.getDescription().getSubtitle();
                            if (sub != null) o.put("s", sub.toString());
                            a.put(o);
                            if (a.length() >= 400) break;
                        }
                        App.get().push("browse", new JSONObject().put("pkg", pkg).put("id", parentId)
                                .put("root", parentId.equals(browser.getRoot())).put("items", a).toString());
                    } catch (Exception ignored) { }
                    try { browser.unsubscribe(parentId); } catch (Exception ignored) { }
                }
                @Override public void onError(String parentId) { error(pkg, "empty"); }
            });
        } catch (Exception e) { error(pkg, "refused"); }
    }

    private void error(String p, String why) {
        try { App.get().push("browse", new JSONObject().put("pkg", p == null ? "" : p).put("error", why).toString()); } catch (Exception ignored) { }
    }

    void close() {
        try { if (browser != null) browser.disconnect(); } catch (Exception ignored) { }
        browser = null; ctl = null;
    }
}
