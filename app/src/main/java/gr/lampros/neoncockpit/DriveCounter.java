package gr.lampros.neoncockpit;

/**
 * GPS distance and driving time "since the car started". Plain Java (no Android classes) so it can be tested on a PC.
 *
 * A new drive starts when the unit has been off (or asleep) for longer than the set time (30 minutes by default); shorter stops continue the count.
 * Within one run of the app that gap is measured with the uptime clock. After a restart it needs the wall clock, which on
 * head units can be wrong until GPS sets it, so the decision waits until the time makes sense.
 */
final class DriveCounter {

    private volatile long newDriveMs = 30 * 60_000L;      // Settings → drive counter
    void setStopMinutes(int m) { newDriveMs = Math.max(1, m) * 60_000L; }
    private static final long PAUSE_MS = 180_000L;        // standing longer than this is a stop, not driving time
    private static final long TUNNEL_MS = 10 * 60_000L;   // longest loss of signal that still counts as one stretch
    private static final long CLOCK_WAIT_MS = 5 * 60_000L;
    private static final double PARKED_MAX_M = 5000;      // from the parking spot to the first fix of the next start

    // saved
    private long id, lastOnWall;
    private double metres, seconds, lat, lon;
    private boolean anchor;
    // this run only
    private boolean decided;
    private long bornAt = -1, lastOnAt = -1, lastFixAt = -1, lastMoveAt = -1;
    private int rejected;

    synchronized void load(String s) {
        try {
            String[] p = s.split(";");
            id = Long.parseLong(p[0]); lastOnWall = Long.parseLong(p[1]);
            savedM = Double.parseDouble(p[2]); savedS = Double.parseDouble(p[3]);
            anchor = "1".equals(p[4]); lat = Double.parseDouble(p[5]); lon = Double.parseDouble(p[6]);
        } catch (Exception e) { id = 0; lastOnWall = 0; savedM = savedS = 0; anchor = false; }
    }
    private double savedM, savedS;   // the earlier drive, until it is decided whether it continues

    synchronized String save() {
        return decided ? id + ";" + lastOnWall + ";" + metres + ";" + seconds + ";" + (anchor ? 1 : 0) + ";" + lat + ";" + lon : null;
    }

    synchronized boolean decided() { return decided; }
    synchronized long id() { return decided ? id : 0; }
    synchronized double metres() { return metres; }
    synchronized double seconds() { return seconds; }

    /** Call every few seconds and with each fix. now: uptime incl. sleep; wall: clock; on: screen on or car moving. */
    synchronized void tick(long now, long wall, boolean on) {
        if (bornAt < 0) bornAt = now;
        if (!on) return;
        if (!decided) {
            boolean clockOk = wall >= lastOnWall;
            if (!clockOk && now - bornAt < CLOCK_WAIT_MS) return;
            // the time already spent in this run doesn't count as "off"
            boolean same = id != 0 && clockOk && wall - (now - bornAt) - lastOnWall <= newDriveMs;
            if (same) { metres += savedM; seconds += savedS; } else id = Math.max(1, wall);
            decided = true;
        } else if (now - lastOnAt > newDriveMs) {
            id = Math.max(id + 1, wall); metres = seconds = 0; lastMoveAt = -1;
        }
        lastOnAt = now; lastOnWall = wall;
    }

    /** One GPS fix. kmh: the speed the launcher shows (0 while standing). */
    synchronized void fix(long now, double la, double lo, double acc, double kmh) {
        if (acc > 50) return;
        if (!anchor) { set(la, lo); lastFixAt = now; return; }
        boolean fresh = lastFixAt < 0 || now - lastFixAt > TUNNEL_MS;   // first fix after a start
        long gap = fresh ? 0 : now - lastFixAt;
        double d = dist(lat, lon, la, lo);
        if (fresh) {
            if (acc > 25) return;                                        // wait for a good one
            if (d >= Math.max(30, 2 * acc) && d <= PARKED_MAX_M) metres += d;
            set(la, lo); lastFixAt = now; if (kmh > 2) lastMoveAt = now;
            return;
        }
        if (d > 70.0 * gap / 1000 + 60) {                                // impossible jump: ignore it unless it persists
            if (++rejected >= 5) { set(la, lo); lastFixAt = now; rejected = 0; }
            return;
        }
        rejected = 0; lastFixAt = now;
        double step = kmh > 0 ? Math.max(10, Math.min(acc, 25)) : Math.max(25, 2 * acc);
        if (d < step) { if (kmh > 2 && lastMoveAt < 0) lastMoveAt = now; return; }
        metres += d; set(la, lo);
        if (lastMoveAt >= 0) {
            long t = now - lastMoveAt;
            // no signal for longer than that: a tunnel if ground was covered meanwhile, otherwise a stop
            if (t <= PAUSE_MS || d / (gap / 1000.0) > 3 && gap > 10_000) seconds += Math.min(t, TUNNEL_MS) / 1000.0;
        }
        lastMoveAt = now;
    }

    private void set(double la, double lo) { lat = la; lon = lo; anchor = true; }

    static double dist(double a1, double o1, double a2, double o2) {
        double r = Math.PI / 180, s = Math.sin((a2 - a1) * r / 2), t = Math.sin((o2 - o1) * r / 2);
        double h = s * s + Math.cos(a1 * r) * Math.cos(a2 * r) * t * t;
        return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
    }
}
