# Sukoon
A free app for Muslims. The goal is usefulness, not revenue: no ads, no paywalls, no tracking.
1. **Journey (the main feature).** Going from A to B, a person sees which prayers fall on the way, the masjids near the road, when they would reach each one, and its jamaat time.
2. **Auto-silent.** The phone goes quiet inside a masjid and returns to normal on leaving.

The owner is not a developer. Explain in plain words, do the work rather than describing it, and say honestly what was and wasn't tested. He uses an iPhone 16 Pro, an iPad Pro and a Windows 11 laptop with 8 GB of memory, so avoid heavy local tools such as Android Studio; let GitHub Actions build the Android app.

**Do not use Lovable** for any part of this: not for building, hosting or the database.

## Layout
- `web/core.js` prayer times, route maths, masjid parsing. Pure functions, no screen code.
- `web/app.js` screens. `web/map.js` the map: pictures, road and pins, with no outside library. `web/shell.html` layout and styles.
- Look: map first with a panel that slides up, in the spirit of ride apps such as Rapido, without copying their brand. Yellow (`--go`) marks the one main action on a screen. Each prayer keeps its colour everywhere. Every masjid on the map must also be in the list.
- `web/build.py` joins those into `assets/index.html` (used by the Android app) and `site/` (the website, which adds an icon and offline use from `web/manifest.webmanifest`, `web/sw.js` and `web/icons/`). Never edit either by hand; `site/` is not kept in Git.
- `.github/workflows/build.yml` tests and builds the APK on every push. `website.yml` publishes the website, only when someone presses Run workflow.
- `src/in/sukoon/app/` the Android part (Java): a WebView showing the same page, plus silencing, alarms and reminders.
- The page talks to Android through `window.Android`, defined by `Bridge` in `MainActivity.java`. When it is missing, the page is running as a website.

## Commands
- `python web/build.py` rebuilds the page (`python3` on Mac and Linux).
- `node test/core.test.js` logic tests.
- `python test/ui.py` screen tests. Needs Chrome and `pip install playwright`. Map services are faked. Pictures go to `out/`.
- `python test/site.py` checks the website installs and opens with no signal. Same needs as `test/ui.py`.
- `./build.sh` tests and builds the APK. Linux only; packages are listed at the top of the file.
Run the build, then all three tests, after every change.

## Rules that must not break
- Never un-silence a phone that was already quiet before the app touched it. Always have a time limit that restores sound.
- Never invent a masjid or a jamaat time. If it is unknown, say so. Example data is labelled as an example.
- Prayer times and jamaat times are different things; never show one as the other.
- Text from maps or other users is untrusted: show it as text, never as HTML, and check it with `Core.cleanShared`.
- Location stays on the phone, except the journey search and the map pictures asked from the map services. Do not add analytics.
- For fiqh questions such as qasr, show the schools' positions with sources, have a scholar review them, and issue no rulings.
- iPhone: Apple gives apps no documented way to switch on silent mode. Do not promise it. The app shows how to set up a Focus instead.

## Facts already checked
- Times use the Karachi method (18°/18°) with Hanafi or Shafi Asr, and matched published Hyderabad times for 23 Dec 2026 within a minute.
- No public source of jamaat times was found. LocalMasjid lists about 86 Hyderabad masjids and Mawaqit has its own network; both would need asking.
- Nominatim, the OSRM demo server and Overpass are free shared servers for light use. Replace them before many people use the app.
- Live check, 23 Dec 2026: OpenStreetMap tags dargahs, eidgahs and ashurkhanas exactly like masjids, so `Core.parseOsm` sorts them by name, and marks unclear ones `sure: false` so the screen says they may not be masjids.
- Overpass often answers 502 or 504, then works seconds later. Without its CORS header that looks like a lost connection. The app retries, and keeps the journey and prayer times if it still fails.
- Mapped masjids sit mostly in the cities. Hyderabad to Kurnool had 49 places: 36 in the first 25 km, 5 in the last 25, 8 between. Hyderabad to Warangal had 66: 54, 11 and 1.
- Alerts: the Android app sets phone reminders. A website cannot schedule alerts on an iPhone without a server, so there the app makes a calendar file with an alert 15 minutes before each stop.
- Home screen widgets need a real app. An iPhone website cannot have one. Android can; not built yet.
- The map pictures come from OpenStreetMap's free server: light use only, credit always visible, no bulk download.
- Masjids come from OpenStreetMap (ODbL). Keep the credit visible. Coverage in India is patchy.

## Not checked yet
- There is no GitHub repository yet, so the two workflows in `.github/workflows/` have never run.
- The website has never been opened on a real iPhone, only in Chrome at iPhone size. Check there: pinching the map, dragging the panel, and whether the calendar file opens in Calendar.
- The app has never run on a real Android phone.

What to build next: `docs/ROADMAP.md`.
