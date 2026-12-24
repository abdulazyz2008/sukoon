package in.sukoon.app;

import android.app.*;
import android.content.Context;

/** Notification channels came in Android 8; called by name so the app also compiles against older SDK files. */
final class Compat {
    static void channel(Context c) { channel(c, "watch", "Prayer time watch", 2); channel(c, "trip", "Journey reminders", 4); }
    private static void channel(Context c, String id, String name, int importance) {
        try {
            Class<?> k = Class.forName("android.app.NotificationChannel");
            Object ch = k.getConstructor(String.class, CharSequence.class, int.class).newInstance(id, name, importance);
            NotificationManager.class.getMethod("createNotificationChannel", k).invoke(c.getSystemService(Context.NOTIFICATION_SERVICE), ch);
        } catch (Exception e) { throw new IllegalStateException(e); }
    }
    static Notification.Builder builder(Context c, String id) {
        channel(c);
        try { return Notification.Builder.class.getConstructor(Context.class, String.class).newInstance(c, id); }
        catch (Exception e) { throw new IllegalStateException(e); }
    }
}
