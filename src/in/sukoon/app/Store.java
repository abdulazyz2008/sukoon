package in.sukoon.app;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.*;
import java.text.SimpleDateFormat;
import java.util.*;

/** Settings, masjid list and activity log. Everything stays in the app's private storage. */
final class Store {
    final Context c; final SharedPreferences p;
    Store(Context c) { this.c = c.getApplicationContext(); p = c.getSharedPreferences("s", 0); }

    boolean on() { return p.getBoolean("on", false); }
    boolean silentMode() { return p.getBoolean("silent", false); }
    boolean hanafi() { return p.getBoolean("hanafi", true); }
    int radius() { return p.getInt("radius", 60); }
    boolean hasPlace() { return p.contains("lat"); }
    double lat() { return Double.parseDouble(p.getString("lat", "17.385")); }
    double lon() { return Double.parseDouble(p.getString("lon", "78.4867")); }
    void place(double la, double lo) { p.edit().putString("lat", "" + la).putString("lon", "" + lo).apply(); }
    boolean allDay() { return p.getBoolean("allday", false); }
    /** What to watch now: the open prayer window, or simply "today" when watching all day. */
    PrayerTimes.Window current() {
        if (allDay()) { long t = System.currentTimeMillis(); return new PrayerTimes.Window("today", t, t + 86400000L); } return PrayerTimes.current(System.currentTimeMillis(), TimeZone.getDefault(), lat(), lon(), hanafi()); }
    PrayerTimes.Window next() { return PrayerTimes.next(System.currentTimeMillis(), TimeZone.getDefault(), lat(), lon(), hanafi()); }

    Set<String> ignored() { return new HashSet<String>(p.getStringSet("ignored", new HashSet<String>())); }
    void ignore(String id, boolean yes) { Set<String> s = ignored(); if (yes) s.add(id); else s.remove(id); p.edit().putStringSet("ignored", s).apply(); }

    synchronized List<Masjid> masjids() {
        List<Masjid> out = new ArrayList<Masjid>(); read("mine.tsv", out); read("osm.tsv", out); return out;
    }
    private void read(String f, List<Masjid> out) {
        try {
            BufferedReader r = new BufferedReader(new InputStreamReader(c.openFileInput(f), "UTF-8"));
            try { String l; while ((l = r.readLine()) != null) { Masjid m = Masjid.parse(l); if (m != null) out.add(m); } } finally { r.close(); }
        } catch (IOException none) { /* nothing saved yet */ }
    }
    /** Adds newly found masjids to the ones already saved. The newest finds win when the list gets very long. */
    synchronized void merge(List<Masjid> fresh) throws IOException {
        Map<String, Masjid> all = new LinkedHashMap<String, Masjid>();
        for (Masjid m : fresh) all.put(m.id, m);
        List<Masjid> old = new ArrayList<Masjid>(); read("osm.tsv", old); read("mine.tsv", old);
        for (Masjid m : old) if (!all.containsKey(m.id) && all.size() < 15000) all.put(m.id, m);
        write("osm.tsv", new ArrayList<Masjid>(all.values()), 0);
    }
    private void write(String f, List<Masjid> l, int mode) throws IOException {
        Writer w = new OutputStreamWriter(c.openFileOutput(f, mode), "UTF-8");
        try { for (Masjid m : l) w.write(m.line() + "\n"); } finally { w.close(); }
    }

    Masjid nearest(List<Masjid> l, Set<String> skip, double la, double lo) {
        Masjid b = null; double d = 1e12;
        for (Masjid m : l) { if (skip.contains(m.id)) continue; double x = m.metresTo(la, lo); if (x < d) { d = x; b = m; } }
        return b;
    }

    void log(String s) {
        String line = new SimpleDateFormat("d MMM, h:mm a", Locale.ENGLISH).format(new Date()) + "  " + s;
        String[] old = p.getString("log", "").split("\n"); StringBuilder b = new StringBuilder(line);
        for (int i = 0; i < old.length && i < 199; i++) if (!old[i].isEmpty()) b.append('\n').append(old[i]);
        p.edit().putString("log", b.toString()).apply();
    }
}
