// Pure logic: prayer times, distances, journey planning. No page or network code, so it can be tested on its own.
const Core = (() => {
  const R = Math.PI / 180, MIN = 60000, NAMES = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  const fix = (v, m) => ((v % m) + m) % m;
  function sun(jd) {
    const D = jd - 2451545, g = fix(357.529 + 0.98560028 * D, 360) * R, q = fix(280.459 + 0.98564736 * D, 360);
    const L = fix(q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g), 360) * R, e = (23.439 - 3.6e-7 * D) * R;
    const ra = fix(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / R / 15, 24);
    let eq = q / 15 - ra; if (eq > 12) eq -= 24; if (eq < -12) eq += 24;
    return [Math.asin(Math.sin(e) * Math.sin(L)) / R, eq];
  }
  // University of Karachi angles (18/18). Returns fajr, sunrise, dhuhr, asr, maghrib, isha as epoch ms.
  function times(dayMs, lat, lon, hanafi) {
    const d = new Date(dayMs), y = d.getFullYear(), m = d.getMonth(), k = d.getDate();
    const mid = new Date(y, m, k).getTime(), tz = -new Date(y, m, k, 12).getTimezoneOffset() / 60;
    const jd = Date.UTC(y, m, k) / 864e5 + 2440587.5 - lon / 360;
    const t = [5, 6, 12, 13, 18, 19], noon = h => 12 - sun(jd + h / 24)[1];
    const arc = (a, h) => { const c = sun(jd + h / 24)[0] * R, l = lat * R; return Math.acos((-Math.sin(a * R) - Math.sin(c) * Math.sin(l)) / (Math.cos(c) * Math.cos(l))) / R / 15; };
    for (let p = 0; p < 3; p++) {
      const alt = Math.atan(1 / ((hanafi ? 2 : 1) + Math.tan(Math.abs(lat - sun(jd + t[3] / 24)[0]) * R))) / R;
      const n = [noon(t[0]) - arc(18, t[0]), noon(t[1]) - arc(0.833, t[1]), noon(t[2]), noon(t[3]) + arc(-alt, t[3]), noon(t[4]) + arc(0.833, t[4]), noon(t[5]) + arc(18, t[5])];
      n.forEach((v, i) => { if (!isNaN(v)) t[i] = v; });
    }
    return t.map(h => mid + Math.round((h + tz - lon / 15) * 60) * MIN);
  }
  // The five prayers of a day with the moment each one ends.
  function periods(dayMs, lat, lon, hanafi) {
    const t = times(dayMs, lat, lon, hanafi), n = times(dayMs + 864e5, lat, lon, hanafi);
    return [[t[0], t[1]], [t[2], t[3]], [t[3], t[4]], [t[4], t[5]], [t[5], n[0]]].map(([start, end], i) => ({ i, name: NAMES[i], start, end, key: new Date(t[2]).toDateString() + i }));
  }
  const around = (ms, lat, lon, h) => [-1, 0, 1].flatMap(o => periods(ms + o * 864e5, lat, lon, h));
  const now = (ms, lat, lon, h) => around(ms, lat, lon, h).find(p => ms >= p.start && ms < p.end) || null;
  const next = (ms, lat, lon, h) => around(ms, lat, lon, h).find(p => p.start > ms);
  function metres(a, b, c, d) {
    const x = Math.sin((c - a) * R / 2), y = Math.sin((d - b) * R / 2);
    return 12742000 * Math.asin(Math.sqrt(x * x + Math.cos(a * R) * Math.cos(c * R) * y * y));
  }
  // Jamaat for one prayer, as epoch ms, or null when nobody has entered it. Friday Dhuhr uses the Jumu'ah time.
  function jamaat(rec, p) {
    if (!rec) return null;
    if (p.i === 3) return rec.m == null ? null : p.start + rec.m * MIN;
    const v = rec[p.i === 1 && new Date(p.start).getDay() === 5 ? 'j' : 'fda_i'[p.i]];
    if (!v) return null;
    const [h, m] = v.split(':').map(Number), d = new Date(p.start); d.setHours(h, m, 0, 0);
    let t = d.getTime(); if (t < p.start - 2 * MIN && p.i === 4) t += 864e5;
    return t;
  }
  // Keeps a point roughly every `gap` metres. pts: [lat, lon, secondsFromStart]
  function thin(pts, gap) {
    const o = [pts[0]]; let run = 0;
    for (let i = 1; i < pts.length; i++) { run += metres(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]); if (run >= gap || i === pts.length - 1) { o.push(pts[i]); run = 0; } }
    return o;
  }
  // Closest approach of the road to a masjid: how far off it is, and when you pass.
  function pass(pts, la, lo) {
    const kx = 111320 * Math.cos(la * R), ky = 110540; let best = [1e12, 0];
    for (let i = 1; i < pts.length; i++) {
      const [a, b, s] = pts[i - 1], [c, d, e] = pts[i], x1 = (b - lo) * kx, y1 = (a - la) * ky, dx = (d - b) * kx, dy = (c - a) * ky;
      const len = dx * dx + dy * dy, u = len ? Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / len)) : 0, q = Math.hypot(x1 + u * dx, y1 + u * dy);
      if (q < best[0]) best = [q, s + u * (e - s)];
    }
    return { off: best[0], sec: best[1] };
  }
  function plan({ pts, depart, masjids, jamaats, hanafi, maxOff = 2000 }) {
    const total = pts[pts.length - 1][2], arrive = depart + total * 1000, seen = new Map();
    for (let s = 0; s <= total + 299; s += 300) {
      const sec = Math.min(s, total), q = pts.find(p => p[2] >= sec) || pts[pts.length - 1], t = depart + sec * 1000, p = now(t, q[0], q[1], hanafi);
      if (p && !seen.has(p.key)) seen.set(p.key, { ...p, stops: [] });
    }
    const A = pts[0], Z = pts[pts.length - 1], all = [];
    for (const m of masjids) {
      const r = pass(pts, m.lat, m.lon); if (r.off > maxOff) continue;
      const extra = r.off * 1.4 / 6, eta = depart + (r.sec + extra) * 1000, p = now(eta, m.lat, m.lon, hanafi);
      const j = p && jamaat(jamaats[m.id], p); all.push({ m, off: r.off, sec: r.sec, eta, p, end: p && p.end, jamaat: j, wait: j == null ? null : (j - eta) / MIN });
      if (!p || !seen.has(p.key) || eta > p.end - 15 * MIN) continue;
      const wait = j == null ? null : (j - eta) / MIN;
      const score = wait != null && wait >= 0 && wait <= 40 ? wait / 2 + extra / 30 : 40 + extra / 20 + Math.abs((eta - p.start) / MIN - 25) / 3 + (wait != null ? 10 : 0) + (m.named === false ? 6 : 0) + (m.sure === false ? 15 : 0);
      seen.get(p.key).stops.push({ m, off: r.off, eta, start: p.start, end: p.end, jamaat: j, wait, score });
    }
    const prayers = [...seen.values()].map(p => {
      p.stops.sort((a, b) => a.score - b.score); p.count = p.stops.length;
      const a = around(depart, A[0], A[1], hanafi).find(x => x.key === p.key), z = around(arrive, Z[0], Z[1], hanafi).find(x => x.key === p.key);
      p.before = depart >= a.start ? (a.end - depart) / MIN : null;       // already in when you set off
      p.after = arrive >= z.start && arrive < z.end ? (z.end - arrive) / MIN : null; // still in when you arrive
      return p;
    });
    return { arrive, prayers, all: all.sort((a, b) => a.eta - b.eta) };
  }
  // The map tags dargahs, eidgahs and ashurkhanas exactly like masjids, so the name has to tell them apart.
  const YES = /mas+j|\bmas+[iu]d\b|mosque|^maji[dt]\b|musall|مسجد|मस्जिद|మసీదు|మస్జిద్/i;
  const NO = /dargh?ah?\b|\bmazar\b|\bchill?ah?\b|eid[ -]?gah?\b|idgah?\b|ash[ou]+ra?[ -]?kh?ana|aza[ -]?kh?ana|imam ?ba[rd]|jama'?a?t[ -]?kh?ana|ismaili|qabr[ai]stan|graveyard|درگاہ|مزار|عیدگاہ|عاشور|عزا ?خان|امام ?بار|दरगाह|ईदगाह|దర్గా/i;
  // The part of a name that sets it apart: 'Ek Minar Masjid' and 'Masjid Ek Minar' give the same answer, plain 'Mosque' gives ''.
  const gist = n => (n.toLowerCase().match(/[\p{L}\p{M}\d]+/gu) || []).filter(w => w.length > 1 && !/^(mas+j.*|mas+[iu]d|mosque|maji[dt]|مسجد|the|al|ul)$/.test(w)).sort().join(' ');
  // Rows: type, id, lat, lon, name, name:en, building, place_of_worship. `sure` is false when nothing says it is a masjid.
  function parseOsm(text) {
    const out = [];
    for (const l of text.split('\n')) {
      const [type, id, la, lo, ...more] = l.split('\t'), lat = parseFloat(la), lon = parseFloat(lo), [local, en, building, kind] = [0, 1, 2, 3].map(i => (more[i] || '').trim());
      if (!/^(node|way|relation)$/.test(type) || isNaN(lat) || isNaN(lon)) continue;
      const both = local + '\n' + en, yes = YES.test(local) || YES.test(en) || building === 'mosque' || kind === 'mosque';
      if (!yes && (NO.test(both) || kind === 'shrine')) continue;
      const g = gist(en || local), name = en && local && en !== local && !/[a-z]/i.test(local) ? en + ' (' + local + ')' : en || local;
      const m = { id: type[0] + id, lat, lon, name: name || (yes ? 'Unnamed masjid' : 'Unnamed place of prayer'), named: !!g, sure: yes };
      // Many masjids are mapped twice, once as a dot and once as a building.
      const k = out.findIndex(o => { const d = metres(o.m.lat, o.m.lon, lat, lon); return o.g && g ? o.g === g && d < 150 : d < 40; });
      if (k < 0) out.push({ m, g }); else { const o = out[k], best = !o.g && g ? { m, g } : o; best.m.sure = o.m.sure || yes; out[k] = best; }
    }
    return out.map(o => o.m);
  }
  // A calendar file with an alert before each stop, for phones where the app itself cannot send reminders.
  function calendar(stops, made) {
    const z = t => new Date(t).toISOString().replace(/[-:]|\.\d+/g, ''), e = t => String(t).replace(/[\\;,]/g, '\\$&').replace(/\r?\n|\r/g, '\\n');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sukoon//Journey//EN', ...stops.flatMap(s => ['BEGIN:VEVENT', 'UID:' + s.id + '-' + s.at + '@sukoon', 'DTSTAMP:' + z(made), 'DTSTART:' + z(s.at), 'DTEND:' + z(s.at + 20 * MIN), 'SUMMARY:' + e(s.title), 'DESCRIPTION:' + e(s.text), 'GEO:' + s.lat + ';' + s.lon,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT15M', 'DESCRIPTION:' + e(s.title), 'END:VALARM', 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n');
  }
  const T = /^([01]?\d|2[0-3]):[0-5]\d$/;
  // Checks times pasted in from someone else before anything is kept.
  function cleanShared(text) {
    const at = text.indexOf('['); if (at < 0) throw new Error('No jamaat times found in that text.');
    let a; try { a = JSON.parse(text.slice(at, text.lastIndexOf(']') + 1)); } catch { throw new Error('That text is incomplete. Ask them to share it again.'); }
    return a.filter(r => r && /^[a-z]\d+$/.test(r.id) && Math.abs(r.lat) <= 90 && Math.abs(r.lon) <= 180 && /^\d{4}-\d\d-\d\d$/.test(r.on)).slice(0, 2000).map(r => {
      const o = { id: r.id, lat: +r.lat, lon: +r.lon, name: String(r.name || 'Unnamed masjid').slice(0, 80), on: r.on };
      for (const k of 'fdaij') if (T.test(r[k])) o[k] = r[k];
      if (Number.isInteger(r.m) && r.m >= 0 && r.m <= 30) o.m = r.m;
      return o;
    });
  }
  return { NAMES, times, periods, now, next, metres, jamaat, thin, pass, plan, parseOsm, cleanShared, calendar };
})();
if (typeof module !== 'undefined') module.exports = Core;
