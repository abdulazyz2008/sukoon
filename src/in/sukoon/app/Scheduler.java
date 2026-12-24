package in.sukoon.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;

/** Wakes the app at each prayer window, so location is off for the rest of the day. */
final class Scheduler {
    static final String START = "in.sukoon.START", RESTORE = "in.sukoon.RESTORE", REMIND = "in.sukoon.REMIND";

    private static PendingIntent pi(Context c, String action, int code) {
        return PendingIntent.getBroadcast(c, code, new Intent(c, AlarmReceiver.class).setAction(action), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    private static AlarmManager am(Context c) { return (AlarmManager) c.getSystemService(Context.ALARM_SERVICE); }
    private static void set(Context c, long t, PendingIntent p) { am(c).setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, p); }

    static void next(Store s) {
        am(s.c).cancel(pi(s.c, START, 1));
        if (!s.on()) return;
        PrayerTimes.Window w = s.next();
        if (w != null) set(s.c, w.start, pi(s.c, START, 1));
    }
    static void remind(Context c, long t, String title, String text, double lat, double lon) {
        Intent i = new Intent(c, AlarmReceiver.class).setAction(REMIND).putExtra("title", title).putExtra("text", text).putExtra("lat", lat).putExtra("lon", lon);
        set(c, t, PendingIntent.getBroadcast(c, 1000 + (title + lat + lon).hashCode() % 100000, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    }
    static void failsafe(Context c, long t) { set(c, t, pi(c, RESTORE, 2)); }
    static void cancelFailsafe(Context c) { am(c).cancel(pi(c, RESTORE, 2)); }

    /** Starts watching if a prayer window is open now, and always sets the next alarm. */
    static void kick(Store s) {
        next(s);
        if (s.on() && s.current() != null) startWatch(s);
    }
    static void startWatch(Store s) {
        try { Context.class.getMethod("startForegroundService", Intent.class).invoke(s.c, new Intent(s.c, WatchService.class)); }
        catch (Exception e) { s.log("Android did not let the app start watching. Check the setup steps"); }
    }
}
