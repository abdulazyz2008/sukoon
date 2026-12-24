package in.sukoon.app;

/** Turns a stream of location readings into "arrived" and "left". No Android code. */
public final class Decider {
    public static final int NONE = 0, ENTER = 1, EXIT = 2;
    static final long SETTLE = 20000; static final float MAX_ACC = 80;
    private boolean inside; private long since;
    public Decider(boolean inside) { this.inside = inside; }
    public boolean inside() { return inside; }

    /** @param metres distance to the nearest masjid (or, once inside, to the one that was entered) */
    public int reading(double metres, float accuracy, double radius, long t) {
        if (accuracy > MAX_ACC) return NONE;                       // too vague to act on, also indoors
        boolean flip = inside ? metres > radius + 50 + accuracy / 2 : metres <= radius;
        if (!flip) { since = 0; return NONE; }
        if (since == 0) { since = t; return NONE; }
        if (t - since < SETTLE) return NONE;                       // passing by, or one stray reading
        since = 0; inside = !inside;
        return inside ? ENTER : EXIT;
    }
}
