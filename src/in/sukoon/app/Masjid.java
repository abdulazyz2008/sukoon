package in.sukoon.app;

import java.util.ArrayList;
import java.util.List;

/** One masjid, and its one-line text form: id, lat, lon, name. No Android code. */
public final class Masjid {
    public final String id, name; public final double lat, lon;
    public Masjid(String id, double lat, double lon, String name) { this.id = id; this.lat = lat; this.lon = lon; this.name = name; }

    public String line() { return id + "\t" + lat + "\t" + lon + "\t" + name.replace('\t', ' ').replace('\n', ' '); }

    public static Masjid parse(String l) {
        String[] p = l.split("\t", -1);
        if (p.length < 3) return null;
        try {
            double la = Double.parseDouble(p[1]), lo = Double.parseDouble(p[2]);
            if (Math.abs(la) > 90 || Math.abs(lo) > 180) return null;
            String n = p.length > 3 ? p[3].trim() : "";
            return new Masjid(p[0], la, lo, n.isEmpty() ? "Unnamed masjid" : n);
        } catch (NumberFormatException e) { return null; }
    }

    /** OpenStreetMap CSV: type, id, lat, lon, name. */
    public static List<Masjid> fromOsm(String csv) {
        List<Masjid> out = new ArrayList<Masjid>();
        for (String l : csv.split("\n")) {
            int i = l.indexOf('\t');
            if (i <= 0) continue;
            String type = l.substring(0, i);
            if (!type.equals("node") && !type.equals("way") && !type.equals("relation")) continue;
            Masjid m = parse(type.charAt(0) + l.substring(i + 1).trim());
            if (m != null) out.add(m);
        }
        return out;
    }

    public double metresTo(double la, double lo) {
        double r = Math.PI / 180, a = Math.sin((la - lat) * r / 2), b = Math.sin((lo - lon) * r / 2);
        return 12742000 * Math.asin(Math.sqrt(a * a + Math.cos(lat * r) * Math.cos(la * r) * b * b));
    }
}
