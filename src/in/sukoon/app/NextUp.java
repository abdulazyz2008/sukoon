package in.sukoon.app;

import java.text.SimpleDateFormat;
import java.util.*;

/** What the home screen widget says. No Android code. */
public final class NextUp {
    /** changes: when this text stops being right. */
    public final String title, note; public final long changes;
    private NextUp(String t, String n, long c) { title = t; note = n; changes = c; }

    /** @param stops the journey's best stops, one a line: when you reach it, name, jamaat (0 if not known), 1 if surely a masjid */
    public static NextUp of(long now, TimeZone z, boolean known, double lat, double lon, boolean hanafi, String stops) {
        String title = "Prayer times", note = known ? "Tap to plan a journey" : "Tap to open Sukoon and share your location"; long changes = Long.MAX_VALUE;
        if (known) {
            String[] names = {"Fajr", null, "Dhuhr", "Asr", "Maghrib", "Isha"};    // 1 is sunrise
            for (int day = 0; day <= 1 && changes == Long.MAX_VALUE; day++) {
                Calendar c = Calendar.getInstance(z); c.setTimeInMillis(now); c.add(Calendar.DAY_OF_MONTH, day);
                c.set(Calendar.HOUR_OF_DAY, 0); c.set(Calendar.MINUTE, 0); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
                long mid = c.getTimeInMillis();
                double[] h = PrayerTimes.hours(c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH), lat, lon, z.getOffset(mid + 43200000L) / 3600000.0, hanafi);
                for (int i = 0; i < 6; i++) {
                    if (names[i] == null || Double.isNaN(h[i])) continue;
                    long t = mid + Math.round(h[i] * 60) * 60000L;
                    if (t > now && t < changes) { changes = t; title = names[i] + " " + clock(t, z); }
                }
            }
        }
        long best = Long.MAX_VALUE;
        for (String l : stops.split("\n")) {
            String[] p = l.split("\t", -1);
            if (p.length < 4) continue;
            try {
                long at = Long.parseLong(p[0]), jamaat = Long.parseLong(p[2]);
                if (at <= now || at >= best) continue;
                best = at;
                note = "Next stop " + clock(at, z) + ": " + p[1] + ". " + (p[3].equals("0") ? "It may not be a masjid. " : "") + (jamaat > 0 ? "Jamaat " + clock(jamaat, z) : "Jamaat time not known");
            } catch (NumberFormatException e) { /* not a stop */ }
        }
        return new NextUp(title, note, Math.min(changes, best));
    }
    private static String clock(long t, TimeZone z) { SimpleDateFormat f = new SimpleDateFormat("h:mm a", Locale.ENGLISH); f.setTimeZone(z); return f.format(new Date(t)); }
}
