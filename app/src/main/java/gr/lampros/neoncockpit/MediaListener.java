package gr.lampros.neoncockpit;

import android.app.Notification;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.Icon;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * Notification access gives us (1) media sessions of every player and
 * (2) turn-by-turn info from navigation apps' ongoing notifications.
 */
public class MediaListener extends NotificationListenerService {

    private static final Set<String> NAV = new HashSet<>(Arrays.asList(
            "com.waze", "com.google.android.apps.maps", "com.sygic.aura", "net.osmand", "net.osmand.plus",
            "com.here.app.maps", "cz.aponia.bor3", "com.tomtom.gplay.navapp", "ru.yandex.yandexnavi"));

    @Override
    public void onListenerConnected() {
        App.get().media.start();
        try {
            for (StatusBarNotification sbn : getActiveNotifications()) onNotificationPosted(sbn);
        } catch (Exception ignored) { }
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (!NAV.contains(sbn.getPackageName())) { legacyPlayer(sbn); return; }
        Notification n = sbn.getNotification();
        boolean nav = (n.flags & Notification.FLAG_ONGOING_EVENT) != 0
                || Notification.CATEGORY_NAVIGATION.equals(n.category);
        if (!nav) return;
        Bundle e = n.extras;
        CharSequence title = e.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence text = e.getCharSequence(Notification.EXTRA_TEXT);
        CharSequence sub = e.getCharSequence(Notification.EXTRA_SUB_TEXT);
        if (sub == null) sub = e.getCharSequence(Notification.EXTRA_INFO_TEXT);
        Bitmap icon = null;
        try {
            Icon li = n.getLargeIcon();
            if (li != null) icon = draw(li.loadDrawable(this));
        } catch (Exception ignored) { }
        App.get().media.setNav(true, sbn.getPackageName(), str(title), str(text), str(sub), icon);
        App.get().push("nav", App.get().media.navJson());
    }

    /** A music app that shows an ongoing notification but has no media session (e.g. Winamp). */
    private void legacyPlayer(StatusBarNotification sbn) {
        try {
            String pkg = sbn.getPackageName();
            if (pkg.equals(getPackageName()) || pkg.equals("android") || pkg.startsWith("com.android") || pkg.startsWith("com.microntek")) return;
            Notification n = sbn.getNotification();
            if ((n.flags & Notification.FLAG_ONGOING_EVENT) == 0) return;
            Bundle e = n.extras;
            if (e != null && e.get(Notification.EXTRA_MEDIA_SESSION) != null) return;   // has a session: MediaHub reads it directly
            String tpl = e == null ? null : e.getString(Notification.EXTRA_TEMPLATE);
            String p = pkg.toLowerCase();
            boolean player = Notification.CATEGORY_TRANSPORT.equals(n.category) || (tpl != null && tpl.contains("MediaStyle"))
                    || p.contains("winamp") || p.contains("music") || p.contains("player") || p.contains("audio") || p.contains("mp3") || p.contains("poweramp");
            if (!player || e == null) return;
            String title = str(e.getCharSequence(Notification.EXTRA_TITLE)), text = str(e.getCharSequence(Notification.EXTRA_TEXT));
            if (title.isEmpty() && text.isEmpty()) return;
            Bitmap icon = null;
            try { Icon li = n.getLargeIcon(); if (li != null) icon = draw(li.loadDrawable(this)); } catch (Exception ignored) { }
            App.get().media.setLegacy(pkg, title, text, icon);
        } catch (Exception ignored) { }
    }

    @Override
    public void onNotificationRemoved(StatusBarNotification sbn) {
        App.get().media.clearLegacy(sbn.getPackageName());
        if (NAV.contains(sbn.getPackageName()) && sbn.getPackageName().equals(App.get().media.navPkg)) {
            App.get().media.setNav(false, null, null, null, null, null);
            App.get().push("nav", App.get().media.navJson());
        }
    }

    private static String str(CharSequence c) { return c == null ? "" : c.toString(); }

    private static Bitmap draw(Drawable d) {
        if (d == null) return null;
        int w = Math.max(1, Math.min(256, d.getIntrinsicWidth() > 0 ? d.getIntrinsicWidth() : 128));
        int h = Math.max(1, Math.min(256, d.getIntrinsicHeight() > 0 ? d.getIntrinsicHeight() : 128));
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        d.setBounds(0, 0, w, h);
        d.draw(c);
        return b;
    }
}
