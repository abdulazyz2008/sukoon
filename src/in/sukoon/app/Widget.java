package in.sukoon.app;

import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;
import java.util.TimeZone;

/** The home screen widget: the next prayer and, on a journey, the next stop. It never touches the ringer. */
public class Widget extends AppWidgetProvider {
    private static final String TICK = "in.sukoon.WIDGET";

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { refresh(c); }
    @Override public void onDisabled(Context c) { am(c).cancel(tick(c)); }
    @Override public void onReceive(Context c, Intent i) { if (TICK.equals(i.getAction())) refresh(c); else super.onReceive(c, i); }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c); ComponentName me = new ComponentName(c, Widget.class);
        if (m == null || m.getAppWidgetIds(me).length == 0) return;
        Store s = new Store(c); long now = System.currentTimeMillis();
        NextUp n = NextUp.of(now, TimeZone.getDefault(), s.hasPlace(), s.lat(), s.lon(), s.hanafi(), s.p.getString("stops", ""));
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        v.setTextViewText(R.id.w_title, n.title); v.setTextViewText(R.id.w_note, n.note);
        v.setOnClickPendingIntent(R.id.w_box, PendingIntent.getActivity(c, 3, new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        m.updateAppWidget(me, v);
        // Does not wake the phone: the text only matters once someone looks. Android also refreshes it every 30 minutes.
        if (n.changes != Long.MAX_VALUE) am(c).set(AlarmManager.RTC, n.changes + 1000, tick(c));
    }
    private static AlarmManager am(Context c) { return (AlarmManager) c.getSystemService(Context.ALARM_SERVICE); }
    private static PendingIntent tick(Context c) { return PendingIntent.getBroadcast(c, 4, new Intent(c, Widget.class).setAction(TICK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
}
