package in.sukoon.app;

import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.location.*;
import android.os.*;
import java.util.*;

/** Runs only during a prayer window. Rough location while far from a masjid, GPS once one is close. */
public class WatchService extends Service implements LocationListener {
    private static final long OVERTIME = 90 * 60000L, AFTER_EXIT = 15 * 60000L;
    private Store s; private LocationManager lm; private Decider d; private Masjid at;
    private List<Masjid> all; private Set<String> skip;
    private long end, leftAt; private String prayer = ""; private Boolean near;
    private final Handler h = new Handler();
    private final Runnable tick = new Runnable() { public void run() { if (check()) h.postDelayed(this, 30000); } };

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public void onCreate() {
        super.onCreate();
        s = new Store(this); lm = (LocationManager) getSystemService(LOCATION_SERVICE); d = new Decider(false);
        startForeground(1, note("Watching for a masjid"));
        all = s.masjids(); skip = s.ignored();
    }

    @Override public int onStartCommand(Intent i, int f, int id) {
        startForeground(1, note("Watching for a masjid"));
        PrayerTimes.Window w = s.current();
        if (!s.on() || w == null) { finish("prayer time is over"); return START_NOT_STICKY; }
        if (checkSelfPermission("android.permission.ACCESS_FINE_LOCATION") != PackageManager.PERMISSION_GRANTED) {
            s.log("No location permission, could not watch for " + w.name); finish("location is off"); return START_NOT_STICKY;
        }
        // A quiet left over from a killed service would never see its "left" reading, so give the sound back first.
        if (Ringer.active(s) && !d.inside() && !s.p.getBoolean("manual", false)) Ringer.restore(s, "watching restarted");
        end = w.end; prayer = w.name; leftAt = 0;
        all = s.masjids(); skip = s.ignored();
        if (d.inside() && at != null && skip.contains(at.id)) { d = new Decider(false); at = null; Ringer.restore(s, "you turned silencing off here"); }
        if (near == null) mode(false);
        if (d.inside() && Ringer.active(s) && !s.allDay()) Scheduler.failsafe(this, end + OVERTIME);
        h.removeCallbacks(tick); h.postDelayed(tick, 30000);
        return START_STICKY;
    }

    private void mode(boolean close) {
        if (near != null && near == close) return;
        near = close; lm.removeUpdates(this);
        try {
            boolean net = lm.getAllProviders().contains(LocationManager.NETWORK_PROVIDER);
            if (net) lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, close ? 15000 : 45000, 0, this);
            if ((close || !net) && lm.getAllProviders().contains(LocationManager.GPS_PROVIDER))
                lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, close ? 10000 : 45000, 0, this);
        } catch (SecurityException e) { s.log("Location permission was removed"); }
    }

    @Override public void onLocationChanged(Location l) {
        if (System.currentTimeMillis() - l.getTime() > 120000) return;
        float acc = l.hasAccuracy() ? l.getAccuracy() : 999;
        if (acc < 500) s.place(l.getLatitude(), l.getLongitude());
        Masjid m = d.inside() ? at : s.nearest(all, skip, l.getLatitude(), l.getLongitude());
        if (m == null) return;
        double dist = m.metresTo(l.getLatitude(), l.getLongitude());
        mode(d.inside() || dist - Math.min(acc, 500) < 300);
        int r = d.reading(dist, acc, s.radius(), l.getTime());
        if (r == Decider.ENTER) {
            at = m; leftAt = 0;
            s.p.edit().putBoolean("manual", false).commit();
            Ringer.quiet(s, m.name, s.allDay() ? System.currentTimeMillis() + 4 * 3600000L : end + OVERTIME); show("Quiet at " + m.name);
        } else if (r == Decider.EXIT) {
            Ringer.restore(s, "you left " + m.name); at = null; leftAt = System.currentTimeMillis(); show("Sound is back on");
        }
        check();
    }

    /** False once the service has stopped. */
    private boolean check() {
        long now = System.currentTimeMillis();
        if (!s.on()) { finish("app turned off"); return false; }
        if (d.inside() ? now > end + OVERTIME : now > end) { finish(prayer + " time is over"); return false; }
        if (!s.allDay() && leftAt > 0 && now - leftAt > AFTER_EXIT) { finish("done for " + prayer); return false; }
        return true;
    }

    private void finish(String why) {
        if (!s.p.getBoolean("manual", false)) Ringer.restore(s, why);
        h.removeCallbacks(tick); lm.removeUpdates(this); Scheduler.next(s);
        stopForeground(true); stopSelf();
    }
    @Override public void onDestroy() { h.removeCallbacks(tick); lm.removeUpdates(this); super.onDestroy(); }

    private void show(String t) { ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(1, note(t)); }
    private Notification note(String t) {
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        return Compat.builder(this, "watch").setSmallIcon(R.drawable.ic_stat).setContentTitle(t).setContentText(s.allDay() ? "Watching all day" : "Location is used only around prayer times")
                .setContentIntent(open).setOngoing(true).build();
    }
    @Override public void onStatusChanged(String p, int st, Bundle b) {}
    @Override public void onProviderEnabled(String p) {}
    @Override public void onProviderDisabled(String p) {}
}
