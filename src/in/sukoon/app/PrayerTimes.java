package in.sukoon.app;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.TimeZone;

/** Prayer times (University of Karachi angles, 18/18) and the watch windows built on them. No Android code. */
public final class PrayerTimes {
    public static final class Window {
        public final String name; public final long start, end;
        Window(String n, long s, long e) { name = n; start = s; end = e; }
    }
    private static final long MIN = 60000L;

    /** Hours after local midnight: fajr, sunrise, dhuhr, asr, maghrib, isha. NaN where the sun never reaches the angle. */
    static double[] hours(int y, int m, int d, double lat, double lon, double tz, boolean hanafi) {
        double jd = julian(y, m, d) - lon / 360.0;
        double[] t = {5, 6, 12, 13, 18, 19};
        for (int pass = 0; pass < 3; pass++) {
            double[] n = new double[6];
            n[0] = noon(jd, t[0]) - arc(18, decl(jd, t[0]), lat);
            n[1] = noon(jd, t[1]) - arc(0.833, decl(jd, t[1]), lat);
            n[2] = noon(jd, t[2]);
            double dc = decl(jd, t[3]);
            double alt = Math.toDegrees(Math.atan(1.0 / ((hanafi ? 2 : 1) + Math.tan(Math.toRadians(Math.abs(lat - dc))))));
            n[3] = noon(jd, t[3]) + arc(-alt, dc, lat);
            n[4] = noon(jd, t[4]) + arc(0.833, decl(jd, t[4]), lat);
            n[5] = noon(jd, t[5]) + arc(18, decl(jd, t[5]), lat);
            for (int i = 0; i < 6; i++) if (!Double.isNaN(n[i])) t[i] = n[i]; else if (pass == 2) t[i] = Double.NaN;
        }
        for (int i = 0; i < 6; i++) t[i] += tz - lon / 15.0;
        return t;
    }

    public static List<Window> forDay(Calendar day, double lat, double lon, boolean hanafi) {
        Calendar c = (Calendar) day.clone();
        c.set(Calendar.HOUR_OF_DAY, 0); c.set(Calendar.MINUTE, 0); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
        long mid = c.getTimeInMillis();
        double tz = c.getTimeZone().getOffset(mid + 12 * 60 * MIN) / 3600000.0;
        double[] h = hours(c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH), lat, lon, tz, hanafi);
        List<Window> w = new ArrayList<Window>();
        add(w, "Fajr", mid, h[0], -5, h[1], 0);
        add(w, "Dhuhr", mid, h[2], -5, h[2], 135);
        add(w, "Asr", mid, h[3], -5, h[3], 80);
        add(w, "Maghrib", mid, h[4], -10, h[4], 45);
        add(w, "Isha", mid, h[5], -5, h[5], 180);
        return w;
    }

    private static void add(List<Window> w, String n, long mid, double s, int sm, double e, int em) {
        if (Double.isNaN(s) || Double.isNaN(e)) return;
        w.add(new Window(n, mid + Math.round(s * 60) * MIN + sm * MIN, mid + Math.round(e * 60) * MIN + em * MIN));
    }

    /** The window containing now, or null. A later prayer wins where two overlap. */
    public static Window current(long now, TimeZone z, double lat, double lon, boolean hanafi) {
        Window hit = null;
        for (int off = -1; off <= 0; off++)
            for (Window x : forDay(at(now, z, off), lat, lon, hanafi)) if (now >= x.start && now < x.end) hit = x;
        return hit;
    }

    public static Window next(long now, TimeZone z, double lat, double lon, boolean hanafi) {
        for (int off = 0; off <= 2; off++)
            for (Window x : forDay(at(now, z, off), lat, lon, hanafi)) if (x.start > now) return x;
        return null;
    }

    private static Calendar at(long now, TimeZone z, int off) {
        Calendar c = Calendar.getInstance(z); c.setTimeInMillis(now); c.add(Calendar.DAY_OF_MONTH, off); return c;
    }
    private static double julian(int y, int m, int d) {
        if (m <= 2) { y--; m += 12; }
        double a = Math.floor(y / 100.0);
        return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + 2 - a + Math.floor(a / 4) - 1524.5;
    }
    private static double[] sun(double jd) {
        double D = jd - 2451545.0, g = Math.toRadians(fix(357.529 + 0.98560028 * D, 360)), q = fix(280.459 + 0.98564736 * D, 360);
        double L = Math.toRadians(fix(q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g), 360)), e = Math.toRadians(23.439 - 0.00000036 * D);
        double ra = fix(Math.toDegrees(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L))) / 15, 24);
        double eq = q / 15 - ra; if (eq > 12) eq -= 24; if (eq < -12) eq += 24;
        return new double[]{Math.toDegrees(Math.asin(Math.sin(e) * Math.sin(L))), eq};
    }
    private static double decl(double jd, double h) { return sun(jd + h / 24)[0]; }
    private static double noon(double jd, double h) { return 12 - sun(jd + h / 24)[1]; }
    private static double arc(double ang, double dc, double lat) {
        double a = Math.toRadians(lat), b = Math.toRadians(dc);
        return Math.toDegrees(Math.acos((-Math.sin(Math.toRadians(ang)) - Math.sin(b) * Math.sin(a)) / (Math.cos(b) * Math.cos(a)))) / 15;
    }
    private static double fix(double v, double m) { v = v % m; return v < 0 ? v + m : v; }
}
