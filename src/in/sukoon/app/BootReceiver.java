package in.sukoon.app;

import android.content.*;

public class BootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        Store s = new Store(c);
        String a = i.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) Ringer.restore(s, "phone or app restarted");
        Scheduler.kick(s); Widget.refresh(c);
    }
}
