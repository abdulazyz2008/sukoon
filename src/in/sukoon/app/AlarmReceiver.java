package in.sukoon.app;

import android.app.*;
import android.content.*;
import android.net.Uri;

public class AlarmReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        Store s = new Store(c);
        if (Scheduler.RESTORE.equals(i.getAction())) Ringer.restore(s, "time limit reached");
        else if (Scheduler.REMIND.equals(i.getAction())) {
            int id = 100 + Math.abs(("" + i.getStringExtra("title")).hashCode() % 1000);
            Intent go = new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=" + i.getDoubleExtra("lat", 0) + "," + i.getDoubleExtra("lon", 0)));
            Notification n = Compat.builder(c, "trip").setSmallIcon(R.drawable.ic_stat).setContentTitle(i.getStringExtra("title")).setContentText(i.getStringExtra("text") + ". Tap for directions")
                    .setAutoCancel(true).setContentIntent(PendingIntent.getActivity(c, id, go, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build();
            ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).notify(id, n);
        } else Scheduler.kick(s);
    }
}
