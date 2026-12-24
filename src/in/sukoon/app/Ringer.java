package in.sukoon.app;

import android.app.NotificationManager;
import android.content.Context;
import android.media.AudioManager;

/** Quietens the phone and gives the sound back. Never unmutes a phone that its owner had already muted. */
final class Ringer {
    static boolean dndAllowed(Context c) { return ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).isNotificationPolicyAccessGranted(); }

    static boolean active(Store s) { return s.p.getBoolean("active", false); }

    static void quiet(Store s, String where, long failsafe) {
        AudioManager a = (AudioManager) s.c.getSystemService(Context.AUDIO_SERVICE);
        if (!active(s)) {
            if (a.getRingerMode() != AudioManager.RINGER_MODE_NORMAL) { s.log("At " + where + ". Phone was already quiet, left as it was"); return; }
            int mode = s.silentMode() && dndAllowed(s.c) ? AudioManager.RINGER_MODE_SILENT : AudioManager.RINGER_MODE_VIBRATE;
            s.p.edit().putBoolean("active", true).putInt("mode", mode).putString("where", where).commit();
            try { a.setRingerMode(mode); s.log((mode == AudioManager.RINGER_MODE_SILENT ? "Silenced at " : "Vibrate at ") + where); }
            catch (SecurityException e) { s.p.edit().putBoolean("active", false).commit(); s.log("Android blocked the change at " + where); return; }
        }
        Scheduler.failsafe(s.c, failsafe);
    }

    static void restore(Store s, String why) {
        if (!active(s)) return;
        AudioManager a = (AudioManager) s.c.getSystemService(Context.AUDIO_SERVICE);
        int mode = s.p.getInt("mode", AudioManager.RINGER_MODE_VIBRATE);
        try {
            if (a.getRingerMode() == mode) { a.setRingerMode(AudioManager.RINGER_MODE_NORMAL); s.log("Sound back on: " + why); }
            else s.log("You changed the sound yourself, left as it was");
            s.p.edit().putBoolean("active", false).commit();
            Scheduler.cancelFailsafe(s.c);
        } catch (SecurityException e) {
            s.log("Android blocked turning sound back on. Will retry in 5 minutes");
            Scheduler.failsafe(s.c, System.currentTimeMillis() + 300000);
        }
    }
}
