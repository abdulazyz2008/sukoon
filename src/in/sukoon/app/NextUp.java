package in.sukoon.app;

import java.util.TimeZone;

/** What the home screen widget says. No Android code. */
public final class NextUp {
    public final String title, note; public final long changes;
    private NextUp(String t, String n, long c) { title = t; note = n; changes = c; }
    public static NextUp of(long now, TimeZone z, boolean known, double lat, double lon, boolean hanafi, String stops) { return new NextUp("", "", 0); }
}
