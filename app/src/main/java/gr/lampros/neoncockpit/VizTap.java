package gr.lampros.neoncockpit;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.media.audiofx.Visualizer;

/**
 * Real-audio spectrum for the visualizer: android.media.audiofx.Visualizer on the global
 * output mix (session 0). Needs RECORD_AUDIO. Started lazily when the UI asks for data and
 * released after 4 s without requests, so it costs nothing when no visualizer is on screen.
 */
public class VizTap {

    private static final int BANDS = 48;
    private Visualizer vis;
    private final float[] bands = new float[BANDS];
    private volatile long lastAsk;
    private volatile boolean failed;
    private final StringBuilder sb = new StringBuilder(BANDS * 6);

    synchronized String fft(Context ctx) {
        lastAsk = System.currentTimeMillis();
        if (vis == null) {
            if (failed || ctx.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return "";
            try {
                vis = new Visualizer(0);
                vis.setEnabled(false);
                int[] range = Visualizer.getCaptureSizeRange();
                vis.setCaptureSize(Math.min(1024, range[1]));
                vis.setDataCaptureListener(new Visualizer.OnDataCaptureListener() {
                    @Override public void onWaveFormDataCapture(Visualizer v, byte[] w, int rate) { }
                    @Override public void onFftDataCapture(Visualizer v, byte[] f, int rate) { analyse(f); }
                }, Math.min(Visualizer.getMaxCaptureRate(), 30000), false, true);
                vis.setEnabled(true);
                App.get().main.postDelayed(watchdog, 4000);
            } catch (Throwable t) {
                failed = true;           // some firmwares block session 0; the UI falls back to synthetic
                vis = null;
                return "";
            }
        }
        sb.setLength(0);
        synchronized (bands) {
            for (int i = 0; i < BANDS; i++) { if (i > 0) sb.append(','); sb.append(Math.round(bands[i] * 1000) / 1000f); }
        }
        return sb.toString();
    }

    private final Runnable watchdog = new Runnable() {
        @Override public void run() {
            synchronized (VizTap.this) {
                if (System.currentTimeMillis() - lastAsk > 4000) {
                    if (vis != null) { try { vis.setEnabled(false); vis.release(); } catch (Throwable ignored) { } vis = null; }
                } else App.get().main.postDelayed(this, 2000);
            }
        }
    };

    /** FFT bytes → 48 log-spaced bands, dB-scaled to 0..1. */
    private void analyse(byte[] f) {
        int n = f.length / 2;
        if (n < 8) return;
        float[] out = new float[BANDS];
        double minF = 1, maxF = n - 1;
        for (int b = 0; b < BANDS; b++) {
            int lo = (int) Math.floor(minF * Math.pow(maxF / minF, b / (double) BANDS));
            int hi = (int) Math.ceil(minF * Math.pow(maxF / minF, (b + 1) / (double) BANDS));
            lo = Math.max(1, Math.min(lo, n - 1)); hi = Math.max(lo + 1, Math.min(hi, n));
            double sum = 0;
            for (int k = lo; k < hi; k++) {
                double re = f[2 * k], im = f[2 * k + 1];
                sum += Math.hypot(re, im);
            }
            double mag = sum / (hi - lo);
            double db = 20 * Math.log10(mag + 1);           // 0 … ~45
            out[b] = (float) Math.max(0, Math.min(1, (db - 8) / 34));
        }
        synchronized (bands) { System.arraycopy(out, 0, bands, 0, BANDS); }
    }
}
