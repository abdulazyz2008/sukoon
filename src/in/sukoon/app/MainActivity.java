package in.sukoon.app;

import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.webkit.*;
import java.io.*;
import java.text.SimpleDateFormat;
import java.util.*;
import org.json.*;

/** Shows the shared interface (assets/index.html) and gives it the few things only a real app can do. */
public class MainActivity extends Activity {
    private static final String HOME = "https://appassets.androidplatform.net/";
    private static final String FINE = "android.permission.ACCESS_FINE_LOCATION", BG = "android.permission.ACCESS_BACKGROUND_LOCATION";
    private Store s; private WebView web; private GeolocationPermissions.Callback waiting; private String waitingFor;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); s = new Store(this); Compat.channel(this);
        web = new WebView(this); web.setBackgroundColor(0xFF0B4F5A);
        WebSettings w = web.getSettings(); w.setJavaScriptEnabled(true); w.setDomStorageEnabled(true); w.setGeolocationEnabled(true); w.setAllowFileAccess(false); w.setAllowContentAccess(false);
        w.setUserAgentString(w.getUserAgentString() + " Sukoon/0.2");
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (!r.getUrl().toString().startsWith(HOME)) return null;
                try { if ("/".equals(r.getUrl().getPath())) return new WebResourceResponse("text/html", "utf-8", getAssets().open("index.html")); } catch (IOException e) { /* falls through to empty */ }
                return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
            }
            // Only our own page ever loads in here; every other link opens in its own app.
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
                if (url.startsWith(HOME)) return false;
                if (url.startsWith("https://")) open(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                if (has(FINE)) { cb.invoke(origin, true, false); return; }
                waiting = cb; waitingFor = origin; ask();
            }
        });
        setContentView(web); web.loadUrl(HOME);
    }
    @Override protected void onResume() { super.onResume(); web.onResume(); Scheduler.kick(s); refresh(); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
    @Override public void onRequestPermissionsResult(int r, String[] p, int[] g) {
        if (waiting != null) { waiting.invoke(waitingFor, has(FINE), false); waiting = null; }
        Scheduler.kick(s); refresh();
    }

    private void refresh() { web.evaluateJavascript("window.sukoonRefresh && !document.getElementById('dlg').open && document.querySelector('#nav [aria-current]').dataset.t === 'quiet' && sukoonRefresh()", null); }
    private boolean has(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }
    private void ask() { requestPermissions(Build.VERSION.SDK_INT == 29 ? new String[]{FINE, BG} : new String[]{FINE}, 1); }
    private void open(Intent i) { try { startActivity(i); } catch (ActivityNotFoundException e) { if (!Intent.ACTION_VIEW.equals(i.getAction())) startActivity(new Intent(Settings.ACTION_SETTINGS)); } }

    /** Called from the page on a background thread. Anything touching the screen goes through runOnUiThread. */
    public final class Bridge {
        @JavascriptInterface public String state() {
            try {
                PrayerTimes.Window n = s.next(); boolean active = Ringer.active(s);
                return new JSONObject().put("on", s.on()).put("active", active).put("where", s.p.getString("where", "a masjid")).put("silent", s.silentMode()).put("allDay", s.allDay()).put("radius", s.radius())
                        .put("dnd", Ringer.dndAllowed(MainActivity.this)).put("fine", has(FINE)).put("always", has(FINE) && (Build.VERSION.SDK_INT < 29 || has(BG)))
                        .put("battery", ((PowerManager) getSystemService(POWER_SERVICE)).isIgnoringBatteryOptimizations(getPackageName())).put("count", s.masjids().size())
                        .put("next", s.allDay() ? "all day" : n == null ? "" : n.name + ", " + new SimpleDateFormat("h:mm a", Locale.ENGLISH).format(new Date(n.start)))
                        .put("ignored", new JSONArray(s.ignored())).put("log", s.p.getString("log", "")).toString();
            } catch (JSONException e) { throw new IllegalStateException(e); }
        }
        @JavascriptInterface public void setOn(final boolean on) { ui(new Runnable() { public void run() {
            s.p.edit().putBoolean("on", on).commit(); s.log(on ? "Turned on" : "Turned off");
            if (on && !has(FINE)) ask();
            if (!on) { stopService(new Intent(MainActivity.this, WatchService.class)); if (!s.p.getBoolean("manual", false)) Ringer.restore(s, "app turned off"); }
            Scheduler.kick(s); } }); }
        @JavascriptInterface public void restore() { s.p.edit().putBoolean("manual", false).commit(); Ringer.restore(s, "you tapped the button"); }
        @JavascriptInterface public void quietHour() { s.p.edit().putBoolean("manual", true).commit(); Ringer.quiet(s, "your request, for 1 hour", System.currentTimeMillis() + 3600000); }
        @JavascriptInterface public void setSilent(boolean v) { s.p.edit().putBoolean("silent", v).commit(); if (v && !Ringer.dndAllowed(MainActivity.this)) setup("dnd"); }
        @JavascriptInterface public void setHanafi(boolean v) { if (v != s.hanafi()) { s.p.edit().putBoolean("hanafi", v).commit(); kick(); Widget.refresh(s.c); } }
        @JavascriptInterface public void setAllDay(boolean v) { s.p.edit().putBoolean("allday", v).commit(); kick(); }
        @JavascriptInterface public void setRadius(int m) { s.p.edit().putInt("radius", Math.max(30, Math.min(200, m))).commit(); }
        @JavascriptInterface public void ignore(String id, boolean yes) { s.ignore(id, yes); kick(); }
        @JavascriptInterface public void saveMasjids(String tsv) {
            List<Masjid> l = new ArrayList<Masjid>(); for (String x : tsv.split("\n")) { Masjid m = Masjid.parse(x); if (m != null) l.add(m); }
            try { s.merge(l); } catch (IOException e) { s.log("Could not save masjids. Is your storage full?"); } kick();
        }
        /** Where the phone is, so prayer times are right before it has ever watched for a masjid. */
        @JavascriptInterface public void place(double lat, double lon) { if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return; s.place(lat, lon); kick(); Widget.refresh(s.c); }
        /** The journey's best stops for the widget; empty when there is no real journey. See NextUp. */
        @JavascriptInterface public void stops(String tsv) { s.p.edit().putString("stops", tsv).commit(); Widget.refresh(s.c); }
        @JavascriptInterface public void remind(String at, String title, String text, double lat, double lon) { Scheduler.remind(s.c, Long.parseLong(at), title, text, lat, lon); }
        @JavascriptInterface public void share(final String t) { ui(new Runnable() { public void run() { startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t), "Share")); } }); }
        @JavascriptInterface public void setup(final String k) { ui(new Runnable() { public void run() {
            Uri me = Uri.parse("package:" + getPackageName());
            if (k.equals("location")) { if (shouldShowRequestPermissionRationale(FINE) || !s.p.getBoolean("asked", false)) { s.p.edit().putBoolean("asked", true).apply(); ask(); } else open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, me)); }
            else if (k.equals("always")) open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, me));
            else if (k.equals("battery")) open(new Intent("android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS", me));
            else if (k.equals("dnd")) open(new Intent("android.settings.NOTIFICATION_POLICY_ACCESS_SETTINGS")); } }); }
        private void kick() { ui(new Runnable() { public void run() { Scheduler.kick(s); } }); }
        private void ui(Runnable r) { runOnUiThread(r); }
    }
}
