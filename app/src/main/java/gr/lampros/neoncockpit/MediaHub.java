package gr.lampros.neoncockpit;

import android.content.ComponentName;
import android.content.Context;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.os.SystemClock;
import android.view.KeyEvent;

import org.json.JSONObject;

import java.util.List;

/**
 * Follows whichever player is active (Spotify, YouTube Music, the stock player…) through
 * MediaSessionManager (requires notification access) and exposes title/artist/art/progress
 * plus transport controls. Also stores the latest navigation notification (Waze / Maps)
 * captured by {@link MediaListener}.
 */
public class MediaHub {

    private final Context ctx;
    private MediaSessionManager msm;
    private volatile MediaController cur;
    private volatile String lastPlayingPkg;
    private volatile byte[] artPng;
    private volatile int artVer;
    private String artKey = "";

    // navigation notification
    volatile boolean navActive;
    volatile String navPkg = "", navTitle = "", navText = "", navSub = "";
    private volatile byte[] navIcon;
    volatile int navIconVer;

    MediaHub(Context c) { ctx = c; }

    private boolean listening;

    synchronized void start() {
        if (listening) return;
        try {
            msm = (MediaSessionManager) ctx.getSystemService(Context.MEDIA_SESSION_SERVICE);
            msm.addOnActiveSessionsChangedListener(new MediaSessionManager.OnActiveSessionsChangedListener() {
                @Override public void onActiveSessionsChanged(List<MediaController> list) { pick(list); }
            }, new ComponentName(ctx, MediaListener.class));
            pick(msm.getActiveSessions(new ComponentName(ctx, MediaListener.class)));
            listening = true;
        } catch (SecurityException e) {
            // Notification access not granted yet — MediaListener calls start() again once it connects.
        } catch (Exception ignored) { }
    }

    private volatile String lastPlayer = "";   // the last app that actually played (Poweramp…)

    /* The player to show and control: one that is playing; otherwise keep the last one that played, rather than
       whichever session happens to be listed first (after the radio that was the Microntek radio's own session, so
       PLAY went nowhere). */
    private void pick(List<MediaController> list) {
        if (list == null || list.isEmpty()) return;
        MediaController playing = null, last = null, any = null;
        for (MediaController c : list) {
            String p = c.getPackageName();
            if (p.equals(ctx.getPackageName())) continue;
            PlaybackState s = c.getPlaybackState();
            if (s != null && s.getState() == PlaybackState.STATE_PLAYING) { playing = c; break; }
            if (p.equals(lastPlayer)) last = c;
            if (any == null && !p.startsWith("com.microntek.radio")) any = c;
        }
        if (playing != null) { cur = playing; if (!playing.getPackageName().startsWith("com.microntek.radio")) lastPlayer = playing.getPackageName(); }
        else if (last != null) cur = last;
        else if (cur == null || !list.contains(cur)) { if (any != null) cur = any; }
    }

    /** The radio is starting: pause whatever else plays, so the two aren't heard together. */
    void pauseOthers() {
        try {
            if (msm == null) return;
            for (MediaController c : msm.getActiveSessions(new ComponentName(ctx, MediaListener.class))) {
                String p = c.getPackageName();
                if (p.equals(ctx.getPackageName()) || p.startsWith("com.microntek.radio")) continue;
                PlaybackState s = c.getPlaybackState();
                if (s != null && s.getState() == PlaybackState.STATE_PLAYING) { lastPlayer = p; c.getTransportControls().pause(); }
            }
        } catch (Exception ignored) { }
        if (lgPkg != null) {   // a player without a media session (only seen through its notification): a pause key
            try {
                android.media.AudioManager am = (android.media.AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
                am.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_MEDIA_PAUSE));
                am.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_MEDIA_PAUSE));
            } catch (Exception ignored) { }
        }
    }

    private MediaController controller() {
        try {
            if (msm != null) pick(msm.getActiveSessions(new ComponentName(ctx, MediaListener.class)));
        } catch (Exception ignored) { }
        return cur;
    }

    /** True when some app other than the Microntek radio is actually playing. */
    boolean otherPlaying() {
        MediaController c = controller();
        if (c == null) return false;
        PlaybackState s = c.getPlaybackState();
        return s != null && s.getState() == PlaybackState.STATE_PLAYING && !c.getPackageName().startsWith("com.microntek.radio");
    }
    String lastPlayingPkg() { return lastPlayingPkg; }

    /* ---- players without a media session (older apps such as Winamp): read their ongoing notification ---- */
    private volatile String lgPkg, lgTitle, lgText; private volatile long lgAt;
    synchronized void setLegacy(String pkg, String title, String text, Bitmap icon) {
        lgPkg = pkg; lgTitle = title; lgText = text; lgAt = System.currentTimeMillis();
        String key = "lg|" + pkg + "|" + title;
        if (icon != null && !key.equals(artKey)) { artKey = key; artPng = Util.png(icon, 400); artVer++; }
    }
    synchronized void clearLegacy(String pkg) { if (pkg != null && pkg.equals(lgPkg)) lgPkg = null; }
    private boolean legacyJson(JSONObject o) throws Exception {
        if (lgPkg == null) return false;
        o.put("pkg", lgPkg).put("app", label(lgPkg)).put("playing", true).put("legacy", true)
         .put("title", nz(lgTitle)).put("artist", nz(lgText)).put("album", "").put("dur", 0).put("pos", 0);
        if (artPng != null && artKey != null && artKey.startsWith("lg|" + lgPkg)) o.put("artV", artVer);
        lastPlayingPkg = lgPkg;
        return true;
    }

    String stateJson() {
        try {
            JSONObject o = new JSONObject();
            boolean access = Util.notificationAccess(ctx);
            o.put("ok", access);
            MediaController c = access ? controller() : null;
            boolean sessPlaying = c != null && c.getPlaybackState() != null && c.getPlaybackState().getState() == PlaybackState.STATE_PLAYING;
            if (!sessPlaying && legacyJson(o)) { App.get().bt.releaseAudio(); return o.toString(); }
            if (c == null) return o.toString();
            PlaybackState s = c.getPlaybackState();
            MediaMetadata m = c.getMetadata();
            boolean playing = s != null && s.getState() == PlaybackState.STATE_PLAYING;
            // another player started: hand the speakers back from Bluetooth audio
            if (playing && !c.getPackageName().startsWith("com.microntek")) App.get().bt.releaseAudio();
            if (playing) lastPlayingPkg = c.getPackageName();
            o.put("pkg", c.getPackageName()).put("app", label(c.getPackageName())).put("playing", playing);
            if (m != null) {
                o.put("title", nz(m.getString(MediaMetadata.METADATA_KEY_TITLE)));
                String artist = m.getString(MediaMetadata.METADATA_KEY_ARTIST);
                if (artist == null) artist = m.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST);
                o.put("artist", nz(artist)).put("album", nz(m.getString(MediaMetadata.METADATA_KEY_ALBUM)));
                o.put("dur", m.getLong(MediaMetadata.METADATA_KEY_DURATION));
                String key = c.getPackageName() + "|" + m.getString(MediaMetadata.METADATA_KEY_TITLE) + "|" + m.getString(MediaMetadata.METADATA_KEY_ALBUM);
                if (!key.equals(artKey)) {
                    artKey = key;
                    Bitmap b = m.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART);
                    if (b == null) b = m.getBitmap(MediaMetadata.METADATA_KEY_ART);
                    if (b == null) b = m.getBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON);
                    artPng = Util.png(b, 400);
                    artVer++;
                }
                if (artPng != null) o.put("artV", artVer);
            }
            if (s != null) {
                long pos = s.getPosition();
                if (playing && s.getLastPositionUpdateTime() > 0)
                    pos += (long) ((SystemClock.elapsedRealtime() - s.getLastPositionUpdateTime()) * s.getPlaybackSpeed());
                o.put("pos", Math.max(0, pos));
            }
            return o.toString();
        } catch (Exception e) { return "{\"ok\":false}"; }
    }

    void command(String cmd) {
        MediaController c = controller();
        if (c == null) {
            // No session: fall back to a global media key (the MTC music app listens to these).
            int k = "next".equals(cmd) ? KeyEvent.KEYCODE_MEDIA_NEXT : "prev".equals(cmd) ? KeyEvent.KEYCODE_MEDIA_PREVIOUS : KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE;
            android.media.AudioManager am = (android.media.AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
            am.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, k));
            am.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, k));
            return;
        }
        MediaController.TransportControls t = c.getTransportControls();
        PlaybackState s = c.getPlaybackState();
        boolean playing = s != null && s.getState() == PlaybackState.STATE_PLAYING;
        // starting a phone/streaming player: the unit's own radio / Bluetooth source must let go first, otherwise it
        // takes the speakers back a moment later and the player pauses ("stops after 2 seconds")
        boolean starting = "play".equals(cmd) || "next".equals(cmd) || "prev".equals(cmd) || (("toggle".equals(cmd) || "playpause".equals(cmd)) && !playing);
        if (starting && !c.getPackageName().startsWith("com.microntek")) {
            App.get().radio.releaseForMedia(); App.get().bt.releaseForMedia();
            App.get().car.setParam("av_channel_enter=sys");   // make sure the speakers carry Android audio again
        }
        switch (cmd) {
            case "toggle": case "playpause": if (playing) t.pause(); else t.play(); break;
            case "play": t.play(); break;
            case "pause": t.pause(); break;
            case "next": t.skipToNext(); break;
            case "prev": t.skipToPrevious(); break;
            default: break;
        }
    }

    byte[] artPng() { return artPng; }
    byte[] navIconPng() { return navIcon; }

    void setNav(boolean active, String pkg, String title, String text, String sub, Bitmap icon) {
        navActive = active;
        if (!active) return;
        navPkg = pkg; navTitle = nz(title); navText = nz(text); navSub = nz(sub);
        if (icon != null) { navIcon = Util.png(icon, 256); navIconVer++; }
    }

    String navJson() {
        try {
            JSONObject o = new JSONObject().put("active", navActive);
            if (navActive) {
                o.put("pkg", navPkg).put("title", navTitle).put("text", navText).put("sub", navSub);
                if (navIcon != null) o.put("iconV", navIconVer);
            }
            return o.toString();
        } catch (Exception e) { return "{\"active\":false}"; }
    }

    private String label(String pkg) {
        try {
            PackageManager pm = ctx.getPackageManager();
            return String.valueOf(pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)));
        } catch (Exception e) { return pkg; }
    }
    private static String nz(String s) { return s == null ? "" : s; }
}
