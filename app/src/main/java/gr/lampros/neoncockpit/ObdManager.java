package gr.lampros.neoncockpit;

import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothSocket;
import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/**
 * ELM327 over Bluetooth classic (SPP). Generic OBD-II mode 01 PIDs, mode 03/07 for trouble
 * codes, mode 04 to clear. Auto-protocol (ATSP0) — a 2007 European Auris answers on
 * ISO 15765-4 CAN or ISO 9141 depending on build; both are handled.
 * Runs on its own thread and keeps reconnecting while enabled (car off → on).
 */
public class ObdManager {

    private static final UUID SPP = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private final Context ctx;
    private volatile Thread th;
    private volatile boolean run;
    private volatile String addr;
    private BluetoothSocket sock;
    private InputStream in;
    private OutputStream out;
    private volatile String pendingOp;

    // live values (NaN = unknown)
    volatile String state = "off", msg = "", proto = "";
    volatile double rpm = Double.NaN, spd = Double.NaN, cool = Double.NaN, volt = Double.NaN, maf = Double.NaN,
            map = Double.NaN, iat = Double.NaN, load = Double.NaN, thr = Double.NaN;
    volatile boolean mil; volatile int dtcN;
    private boolean hasMaf = true, hasMap = true, can = true;

    ObdManager(Context c) { ctx = c; }

    boolean isRunning() { return run; }

    synchronized void connect(String address) {
        if (address == null || address.trim().isEmpty()) return;
        if (run && address.equalsIgnoreCase(addr)) return;
        stop();
        addr = address.trim().toUpperCase(Locale.US);
        run = true;
        th = new Thread(new Runnable() { @Override public void run() { loop(); } }, "obd");
        th.start();
    }

    synchronized void stop() {
        run = false;
        closeQuietly();
        if (th != null) th.interrupt();
        th = null;
        state = "off";
    }

    void request(String op) { pendingOp = op; if (!"live".equals(state)) App.get().push("dtc", "{\"ok\":false,\"msg\":\"OBD is not connected\"}"); }

    /* ---------------- main loop ---------------- */
    private void loop() {
        int backoff = 2000;
        while (run) {
            try {
                state = "connecting"; msg = "";
                open();
                state = "init";
                init();
                state = "live"; backoff = 2000;
                poll();
            } catch (Exception e) {
                msg = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                state = run ? "error" : "off";
                closeQuietly();
                clearValues();
                sleep(backoff);
                backoff = Math.min(30000, backoff * 2);
            }
        }
        closeQuietly();
    }

    private void open() throws IOException {
        BluetoothAdapter ad = BluetoothAdapter.getDefaultAdapter();
        if (ad == null) throw new IOException("No Bluetooth adapter");
        // On Microntek units the BT module owns the OBD link: ask it to connect first.
        try { App.get().bt.connectObd(addr.replace(":", "")); } catch (Exception ignored) { }
        try { ad.cancelDiscovery(); } catch (SecurityException ignored) { }
        BluetoothDevice d = ad.getRemoteDevice(addr);
        IOException last = null;
        for (int attempt = 0; attempt < 3 && run; attempt++) {
            try {
                if (attempt == 0) sock = d.createRfcommSocketToServiceRecord(SPP);
                else if (attempt == 1) sock = d.createInsecureRfcommSocketToServiceRecord(SPP);
                else {   // channel-1 fallback for cheap clones with a broken SDP record
                    Method m = d.getClass().getMethod("createRfcommSocket", int.class);
                    sock = (BluetoothSocket) m.invoke(d, 1);
                }
                sock.connect();
                in = sock.getInputStream();
                out = sock.getOutputStream();
                return;
            } catch (SecurityException e) {
                throw new IOException("Bluetooth permission missing");
            } catch (IOException e) {
                last = e; closeQuietly();
            } catch (Exception e) {
                last = new IOException(e.getMessage()); closeQuietly();
            }
        }
        throw last != null ? last : new IOException("Could not connect");
    }

    private void init() throws IOException {
        cmd("ATZ", 2500);
        sleep(300);
        cmd("ATE0", 1000); cmd("ATL0", 1000); cmd("ATS0", 1000); cmd("ATH0", 1000);
        cmd("ATAT1", 1000); cmd("ATSP0", 1000);
        String r = cmd("0100", 10000);                 // first request triggers protocol search
        if (r.contains("UNABLETOCONNECT") || r.contains("NODATA") || !r.contains("4100")) {
            r = cmd("0100", 10000);
            if (!r.contains("4100")) throw new IOException("ECU not responding — ignition on?");
        }
        long sup = 0;
        try { int k = r.indexOf("4100"); sup = Long.parseLong(r.substring(k + 4, k + 12), 16); } catch (Exception ignored) { }
        if (sup != 0) {
            hasMaf = (sup & (1L << (32 - 0x10))) != 0;
            hasMap = (sup & (1L << (32 - 0x0B))) != 0;
        }
        String dp = cmd("ATDPN", 1000).replace("A", "");
        int pn = 0; try { pn = Integer.parseInt(dp.substring(0, 1), 16); } catch (Exception ignored) { }
        can = pn >= 6 && pn <= 9;
        String[] names = {"Auto", "SAE J1850 PWM", "SAE J1850 VPW", "ISO 9141-2", "ISO 14230-4 KWP", "ISO 14230-4 KWP fast",
                "ISO 15765-4 CAN 11/500", "ISO 15765-4 CAN 29/500", "ISO 15765-4 CAN 11/250", "ISO 15765-4 CAN 29/250"};
        proto = pn >= 0 && pn < names.length ? names[pn] : "OBD-II";
    }

    private void poll() throws IOException {
        long n = 0;
        while (run) {
            String op = pendingOp;
            if (op != null) { pendingOp = null; doDtc("clear".equals(op)); }
            rpm = pid("010C", 2) ;
            if (!Double.isNaN(rpm)) rpm = rpm / 4.0;
            double s = pid("010D", 1); spd = s;
            if (hasMaf) { double m = pid("0110", 2); maf = Double.isNaN(m) ? m : m / 100.0; }
            else if (hasMap) map = pid("010B", 1);
            if (n % 3 == 0) {
                double c = pid("0105", 1); cool = Double.isNaN(c) ? c : c - 40;
                double l = pid("0104", 1); load = Double.isNaN(l) ? l : l * 100 / 255.0;
                double t = pid("0111", 1); thr = Double.isNaN(t) ? t : t * 100 / 255.0;
                double ia = pid("010F", 1); iat = Double.isNaN(ia) ? ia : ia - 40;
                if (!hasMaf && !hasMap) map = pid("010B", 1);
            }
            if (n % 10 == 0) {
                String v = cmd("ATRV", 1500).replace("V", "");
                try { volt = Double.parseDouble(v); } catch (Exception ignored) { }
                double st = pid("0101", 4);
                if (!Double.isNaN(st)) { long a = ((long) st >> 24) & 0xFF; mil = (a & 0x80) != 0; dtcN = (int) (a & 0x7F); }
            }
            n++;
        }
    }

    /** Send a mode-01 PID and return the first `bytes` data bytes as one number (NaN if unsupported). */
    private double pid(String p, int bytes) throws IOException {
        String r = cmd(p, 1500);
        String key = "4" + p.substring(1);
        int k = r.indexOf(key);
        if (k < 0) return Double.NaN;
        try {
            String hex = r.substring(k + 4, k + 4 + bytes * 2);
            return Long.parseLong(hex, 16);
        } catch (Exception e) { return Double.NaN; }
    }

    private void doDtc(boolean clear) {
        try {
            JSONObject o = new JSONObject().put("ok", true);
            if (clear) { cmd("04", 5000); o.put("cleared", true); }
            o.put("stored", toJson(decodeDtc(cmd("03", 5000), "43")));
            o.put("pending", toJson(decodeDtc(cmd("07", 5000), "47")));
            App.get().push("dtc", o);
        } catch (Exception e) {
            App.get().push("dtc", "{\"ok\":false,\"msg\":" + JSONObject.quote(String.valueOf(e.getMessage())) + "}");
        }
    }

    private List<String> decodeDtc(String r, String hdr) {
        List<String> codes = new ArrayList<>();
        // The response may contain several ECU lines; split on the mode header.
        String[] parts = r.split(hdr);
        for (int pi = 1; pi < parts.length; pi++) {
            String d = parts[pi];
            if (can && d.length() >= 2) d = d.substring(2);         // CAN: first byte is the DTC count
            for (int i = 0; i + 4 <= d.length(); i += 4) {
                String h = d.substring(i, i + 4);
                if (h.equals("0000")) continue;
                try {
                    int b1 = Integer.parseInt(h.substring(0, 2), 16);
                    char sys = "PCBU".charAt(b1 >> 6);
                    String code = sys + Integer.toString((b1 >> 4) & 3) + h.substring(1).toUpperCase(Locale.US);
                    if (!codes.contains(code)) codes.add(code);
                } catch (Exception ignored) { }
            }
        }
        return codes;
    }

    private static JSONArray toJson(List<String> l) { JSONArray a = new JSONArray(); for (String s : l) a.put(s); return a; }

    /** Write a command, read until the '>' prompt. Returns the reply with spaces/CR removed. */
    private synchronized String cmd(String c, long timeoutMs) throws IOException {
        if (out == null) throw new IOException("closed");
        while (in.available() > 0) in.read();                    // drop stale bytes
        out.write((c + "\r").getBytes("US-ASCII"));
        out.flush();
        StringBuilder sb = new StringBuilder();
        long end = System.currentTimeMillis() + timeoutMs;
        while (System.currentTimeMillis() < end) {
            if (in.available() > 0) {
                int ch = in.read();
                if (ch < 0) throw new IOException("Link closed");
                if (ch == '>') break;
                sb.append((char) ch);
            } else sleep(10);
        }
        return sb.toString().replace("\r", "").replace("\n", "").replace(" ", "").replace("SEARCHING...", "").toUpperCase(Locale.US);
    }

    private void clearValues() {
        rpm = spd = cool = volt = maf = map = iat = load = thr = Double.NaN;
    }

    private void closeQuietly() {
        try { if (sock != null) sock.close(); } catch (Exception ignored) { }
        sock = null; in = null; out = null;
    }

    private static void sleep(long ms) { try { Thread.sleep(ms); } catch (InterruptedException ignored) { } }

    String stateJson() {
        try {
            JSONObject o = new JSONObject().put("state", state).put("msg", msg);
            if ("live".equals(state)) {
                o.put("proto", proto).put("mil", mil).put("dtcN", dtcN);
                put(o, "rpm", rpm); put(o, "spd", spd); put(o, "cool", cool); put(o, "volt", volt); put(o, "maf", maf);
                put(o, "map", map); put(o, "iat", iat); put(o, "load", load); put(o, "thr", thr);
            }
            return o.toString();
        } catch (Exception e) { return "{\"state\":\"off\"}"; }
    }
    private static void put(JSONObject o, String k, double v) throws Exception { if (!Double.isNaN(v)) o.put(k, v); }

    String devicesJson(Context c) {
        JSONArray a = new JSONArray();
        try {
            BluetoothAdapter ad = BluetoothAdapter.getDefaultAdapter();
            if (ad != null) for (BluetoothDevice d : ad.getBondedDevices())
                a.put(new JSONObject().put("name", d.getName() == null ? "" : d.getName()).put("addr", d.getAddress()));
        } catch (Exception ignored) { }
        return a.toString();
    }
}
