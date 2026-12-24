# What to build next
In order. Paste a step's prompt into Claude Code to start it.

1. **Check it with real maps.** Done 23 Dec 2026; results are in `CLAUDE.md` under Facts already checked.
   > Open the website version in a browser with live map services. Plan Hyderabad to Kurnool and Hyderabad to Warangal, look for masjids near Mehdipatnam, and fix whatever breaks. Tell me how many masjids were found on each road.
2. **Put the website online** so it works on an iPhone, with an icon for Add to Home Screen. Started: the icon, offline use and automatic build files are ready. Left: the GitHub repository, going public, and checking on the iPhone.
   > Put this project on my GitHub with an automatic build, then put the website online with GitHub Pages. Ask before making anything public, and walk me through the settings one at a time. Then make it installable on an iPhone and able to open the last journey with no signal.
3. **Move Android to today's tools.** Needed for the Play Store and for new phones.
   > Move the Android part to a Gradle project with the target SDK Google Play requires now, a foreground service of type location, and the notification permission. Build it in GitHub Actions, not on my laptop. Keep every rule in CLAUDE.md.
4. **Test silencing on a real phone** at three masjids, on at least one Xiaomi, Realme or Samsung phone, since those often stop background apps.
   > Write me a one-page test sheet for a friend: what to install, what to switch on, what to do at the masjid and what to send back.
5. **Shared jamaat times.** Anyone suggests a time, a second person confirms it, and every time shows when it was last confirmed.
   > Design the shared jamaat times database: tables, who can change what, how we stop wrong or fake times, and the monthly cost. Show me the plan before building.
6. **Alert when a jamaat will be missed**, with the next one that can be made.
7. **Masjid details:** wudu, women's space, parking, Jumu'ah, Eid, Taraweeh and janazah times.
8. **City packs** for roads with no signal.
9. **Urdu, Hindi and Telugu.**
10. **Later:** train, bus and flight journeys, qibla, missed-prayer tracker, halal food near the masjid, a page for each masjid's committee, travel prayer guidance reviewed by a scholar.

## Decisions waiting for the owner
Who may change jamaat times. The final name. Which language comes first. Whether Hanafi Asr stays the default.
