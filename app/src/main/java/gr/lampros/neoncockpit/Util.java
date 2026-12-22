package gr.lampros.neoncockpit;

import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.provider.Settings;

import java.io.ByteArrayOutputStream;

final class Util {
    private Util() { }

    static boolean installed(Context c, String pkg) {
        try { c.getPackageManager().getPackageInfo(pkg, 0); return true; } catch (Exception e) { return false; }
    }

    static boolean launch(Context c, String pkg) {
        try {
            Intent i = c.getPackageManager().getLaunchIntentForPackage(pkg);
            if (i == null) return false;
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
            c.startActivity(i);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    /** Bring the launcher back to the front (e.g. after starting the radio in the background). */
    static void home(Context c, String extraKeyAction) {
        Intent i = new Intent(c, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        if (extraKeyAction != null) i.putExtra("keyaction", extraKeyAction);
        c.startActivity(i);
    }

    static boolean notificationAccess(Context c) {
        String s = Settings.Secure.getString(c.getContentResolver(), "enabled_notification_listeners");
        return s != null && s.contains(c.getPackageName());
    }

    static byte[] png(Bitmap b, int max) {
        if (b == null) return null;
        try {
            int w = b.getWidth(), h = b.getHeight();
            if (w > max || h > max) {
                float k = Math.min(max / (float) w, max / (float) h);
                b = Bitmap.createScaledBitmap(b, Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)), true);
            }
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.PNG, 100, o);
            return o.toByteArray();
        } catch (Exception e) {
            return null;
        }
    }

    static String digits(String s) { return s == null ? "" : s.replaceAll("[^0-9+]", ""); }

    /** Last 9 digits, so "+30 694 412 3456" and "6944123456" match. */
    static String phoneKey(String s) {
        String d = s == null ? "" : s.replaceAll("[^0-9]", "");
        return d.length() > 9 ? d.substring(d.length() - 9) : d;
    }
}
