{
const $ = s => document.querySelector(s), A = window.Android || null, MIN = 60000;
const h = (tag, p = {}, ...kids) => { const e = document.createElement(tag); for (const k in p) k.startsWith('on') ? e.addEventListener(k.slice(2), p[k]) : k === 'class' ? e.className = p[k] : k === 'style' || k.includes('-') ? e.setAttribute(k, p[k]) : e[k] = p[k]; e.append(...kids.flat(9).filter(x => x != null && x !== false)); return e; };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: kept for this visit only */ } };
const st = { tab: load('tab', 'trip'), hanafi: load('hanafi', true), jam: load('jam', {}), trip: load('trip', null), pos: load('pos', null), near: load('near', []), recent: load('recent', []), to: '', from: '', leave: '', busy: '', err: '', pick: 'best', snap: 'half' };
st.view = st.trip ? 'trip' : 'home';
const clock = t => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase().replace(/\s/g, ' ');
const dist = m => m < 950 ? Math.max(50, Math.round(m / 50) * 50) + ' m' : (m / 1000).toFixed(1) + ' km';
const dur = m => { m = Math.round(m); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : ''); };
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
// Drawings for buttons. Each sits beside words or on a button with a spoken name, so screen readers skip them.
const ART = { search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20.5 20.5 16 16', back: 'M19 12H5M11 5l-7 7 7 7', bell: 'M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9M10 20a2.2 2.2 0 0 0 4 0', check: 'M5 12.5 10 17.5 19.5 7', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5V12l3 2', road: 'M8 3 4 21M16 3l4 18M12 4v3M12 10.5v3M12 17v3', here: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 2v3M12 19v3M2 12h3M19 12h3', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', trip: 'M6 20a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18 9v3.5a3 3 0 0 1-3 3H8.5', near: 'M4 21v-9c0-4.5 5-6 8-9 3 3 8 4.5 8 9v9zM9.5 21v-4c0-2 1.500-2.500 2.500-3.500 1 1 2.500 1.500 2.500 3.500v4', quiet: 'M6 9a6 6 0 0 1 9.500-4.900M18 10c.3 4.500 2.500 6 2.500 6H7M3.500 16S6 15 6 9M10 20a2.200 2.200 0 0 0 4 0M3 3l18 18', go: 'M21 3 3 10.500l7.500 3L13.500 21z' };
const ic = k => { const e = h('span', { class: 'ic', 'aria-hidden': 'true' }); e.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + ART[k] + '"/></svg>'; return e; };
const maps = m => 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + m.lat + ',' + m.lon;
const dirs = m => h('a', { class: 'btn go', href: maps(m), target: '_blank', rel: 'noopener' }, ic('go'), 'Directions');

/* ---- outside services ---- */
const DEMO = 'This is a preview, so live maps and location are off. The full app has them.';
const locate = () => new Promise((ok, no) => {
  if (window.PREVIEW) return no(new Error(DEMO));
  if (!navigator.geolocation) return no(new Error('This browser can\'t share your location. Type your starting place instead.'));
  navigator.geolocation.getCurrentPosition(p => { st.pos = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }; save('pos', st.pos); if (A) A.place(st.pos.lat, st.pos.lon); ok(st.pos); },
    e => no(new Error(e.code === 1 ? 'Location is turned off for this app. Allow it in your phone\'s settings, or type your starting place.' : 'Couldn\'t find your location. Go near a window and try again, or type your starting place.')), { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 });
});
async function get(url, opt, what) {
  if (window.PREVIEW) throw new Error(DEMO);
  let r; try { r = await fetch(url, { ...opt, signal: AbortSignal.timeout?.(20000) }); } catch { throw new Error('Couldn\'t reach ' + what + '. Check your internet and try again.'); }
  if (!r.ok) throw new Error(what[0].toUpperCase() + what.slice(1) + (r.status === 429 || r.status === 504 ? ' is busy. Wait a minute and try again.' : ' didn\'t answer properly. Try again shortly.')); return r;
}
async function place(q) {
  const near = st.pos ? '&viewbox=' + [st.pos.lon - 5, st.pos.lat + 5, st.pos.lon + 5, st.pos.lat - 5].map(x => x.toFixed(1)) : '';
  const a = await (await get('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=' + encodeURIComponent(q) + near, {}, 'the place search')).json();
  if (!a.length) throw new Error('No place found for "' + q + '". Try adding the city or state.');
  const l = a.map(x => ({ lat: +x.lat, lon: +x.lon, name: x.display_name.split(',')[0], full: x.display_name }));
  if (l.length === 1) return l[0];
  return new Promise((ok, no) => { let done = false; open('Which ' + q + '?', l.map(x => h('div', { class: 'item' }, h('div', {}, h('b', {}, x.name), h('div', { class: 's soft' }, x.full)), h('button', { onclick: () => { done = true; shut(); ok(x); } }, 'Choose')))); $('#dlg').onclose = () => { if (!done) no(null); }; });
}
async function route(a, b) {
  const j = await (await get(`https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=full&geometries=geojson&annotations=duration`, {}, 'the route planner')).json();
  if (j.code !== 'Ok') throw new Error('No road route found between those two places.');
  const r = j.routes[0], c = r.geometry.coordinates, seg = r.legs.flatMap(l => l.annotation?.duration || []), even = seg.length !== c.length - 1; let t = 0;
  // The free planner knows roads, not traffic, so 20% is added.
  const pts = c.map(([lo, la], i) => { if (i) t += (even ? r.duration / (c.length - 1) : seg[i - 1]) * 1.2; return [la, lo, t]; });
  return { pts: Core.thin(pts, 400), metres: r.distance };
}
async function overpass(q) {
  const body = 'data=' + encodeURIComponent('[out:csv(::type,::id,::lat,::lon,name,"name:en",building,place_of_worship;false;"\\t")][timeout:25];nwr[amenity=place_of_worship][religion=muslim](around:' + q + ');out center;'), BUSY = 'The masjid map is busy. Wait a minute and try again.'; let last;
  // These free servers often refuse one request and accept the next, so each is tried up to three times.
  for (let n = 0, t0 = Date.now(); n < 3 && Date.now() - t0 < 45000; n++) { if (n) await new Promise(r => setTimeout(r, n * 4000)); for (const host of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'])
    try { const t = await (await get(host, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }, 'the masjid map')).text(); if (/<html|error:/i.test(t.slice(0, 600)) && !Core.parseOsm(t).length) throw new Error(BUSY); return Core.parseOsm(t); } catch (e) { last = e; } }
  // A busy server often looks like a lost connection, so only blame the internet when the phone says it is offline.
  throw navigator.onLine === false ? last : new Error(BUSY);
}
const mine = () => load('mine', []);
const withMine = l => { const ids = new Set(l.map(m => m.id)); return [...l, ...[...mine(), ...Object.entries(st.jam).map(([id, r]) => ({ id, lat: r.lat, lon: r.lon, name: r.name }))].filter(m => !ids.has(m.id) && ids.add(m.id))]; };
const unsure = m => m.sure === false && 'The map doesn\'t say what this is. It may not be a masjid, so check first.';
const keep = l => { if (A && l.length) A.saveMasjids(l.map(m => [m.id, m.lat, m.lon, m.name.replace(/[\t\n]/g, ' ')].join('\t')).join('\n')); };

/* ---- journey ---- */
async function run(steps) { st.err = ''; try { await steps(); } catch (e) { if (e) st.err = e.message; } st.busy = ''; draw(); }
const say = t => { st.busy = t; draw(); }, view = v => { st.view = v; st.err = ''; st.pick = 'best'; draw(); top(); }, top = () => { $('#body').scrollTop = 0; $('#page').scrollTop = 0; };
const makeTrip = (from, to, depart) => run(async () => {
  if (!from) { say('Finding where you are…'); from = { ...(await locate()), name: 'Your location', me: true }; }
  if (typeof from === 'string') { say('Looking up ' + from + '…'); from = await place(from); }
  if (typeof to === 'string') { say('Looking up ' + to + '…'); to = await place(to); }
  say('Planning the road to ' + to.name + '…'); const r = await route(from, to);
  st.recent = [to, ...st.recent.filter(x => Core.metres(x.lat, x.lon, to.lat, to.lon) > 500)].slice(0, 4); save('recent', st.recent);
  st.trip = { from, to, depart: Math.max(depart || 0, Date.now()), pts: r.pts, metres: r.metres, masjids: [], missing: true }; save('trip', st.trip); st.view = 'trip'; st.pick = 'best'; st.snap = 'half'; top();
  await alongRoad();
});
// Kept apart from the route, so a busy masjid map never costs the person their prayer times.
async function alongRoad() {
  say('Finding masjids along the way…'); const t = st.trip, line = Core.thin(t.pts, Math.max(800, t.metres / 200));
  const l = await overpass('2200,' + line.map(p => p[0].toFixed(4) + ',' + p[1].toFixed(4)).join(','));
  keep(l); t.masjids = l; delete t.missing; save('trip', t);
}
const example = () => {
  const c = [[17.385, 78.4867, 0], [17.26, 78.397, 2200], [17.069, 78.205, 4000], [16.763, 78.144, 5900], [16.376, 77.938, 8000], [16.21, 77.99, 8900], [15.9, 78.08, 10900], [15.8281, 78.0373, 11800]], pts = [];
  c.forEach((p, i) => { if (!i) return pts.push(p); const o = c[i - 1]; for (let k = 1; k <= 20; k++) pts.push(p.map((v, j) => o[j] + (v - o[j]) * k / 20)); });
  const d = new Date(); d.setHours(15, 15, 0, 0); const m = (id, name, k, off) => ({ id: 'x' + id, name, lat: pts[k][0], lon: pts[k][1] + off / 107000, named: true });
  st.trip = { demo: true, from: { name: 'Hyderabad' }, to: { name: 'Kurnool' }, depart: d.getTime(), pts, metres: 212761, masjids: [m(1, 'Example masjid A', 34, 250), m(2, 'Example masjid B', 44, 700), m(3, 'Example masjid C', 50, 1100), m(4, 'Example masjid D', 100, 300), m(5, 'Example masjid E', 106, 150), m(6, 'Example masjid F', 139, 200)] };
  st.snap = 'half'; view('trip');
};
const demoJam = { x2: { a: '16:45', on: today() }, x4: { m: 5, on: today() } };
const jam = m => st.jam[m.id] || (st.trip?.demo && demoJam[m.id]) || null;
const age = r => Math.max(0, Math.round((new Date(today()) - new Date(r.on)) / 864e5));
const checked = r => { const a = age(r); return a > 30 ? h('span', { class: 'warn' }, 'Entered ' + a + ' days ago, may have changed') : 'Entered ' + (a === 0 ? 'today' : a === 1 ? 'yesterday' : a + ' days ago'); };
const hue = i => 'var(--p' + i + ')';
const planned = () => { const t = st.trip; return Core.plan({ pts: t.pts, depart: t.depart, masjids: t.demo ? t.masjids : withMine(t.masjids), jamaats: t.demo ? { ...demoJam, ...st.jam } : st.jam, hanafi: st.hanafi }); };

// The Android home screen widget shows the next stop. The made-up example is never sent.
let told = null;
function tellWidget(r) {
  if (!A) return;
  const t = st.trip.demo ? '' : r.prayers.filter(p => p.stops[0]).map(({ stops: [s] }) => [Math.round(s.eta), s.m.name.replace(/\s+/g, ' '), s.jamaat || 0, s.m.sure === false ? 0 : 1].join('\t')).join('\n');
  if (t !== told) A.stops(told = t);
}

/* ---- alerts: the Android app sets phone reminders; elsewhere the calendar does it ---- */
const alertable = s => !st.trip.demo && s.eta - 15 * MIN > Date.now();
function alerts(list, btn) {
  if (A) list.forEach(({ p, s }) => A.remind(String(s.eta - 15 * MIN), p.name + ' stop in about 15 min', s.m.name + (s.jamaat ? ', jamaat ' + clock(s.jamaat) : ''), s.m.lat, s.m.lon));
  else {
    const text = Core.calendar(list.map(({ p, s }) => ({ id: s.m.id, at: s.eta, title: p.name + ' at ' + s.m.name, text: (s.jamaat ? 'Jamaat ' + clock(s.jamaat) : 'Jamaat time not known') + '. ' + p.name + ' ends ' + clock(p.end) + '.\n' + maps(s.m), lat: s.m.lat, lon: s.m.lon })), Date.now());
    const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar' })), a = h('a', { href: url, download: 'sukoon-stops.ics' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  btn.replaceChildren(ic('check'), A ? 'Reminder set' : 'Calendar file ready'); btn.disabled = true;
}
const alertBtn = (list, text, cls = '') => list.length > 0 && h('button', { class: cls, onclick: e => alerts(list, e.currentTarget) }, ic('bell'), text);

function stopCard(p, s) {
  const r = jam(s.m), wait = s.wait == null ? null : Math.round(s.wait);
  const note = wait == null ? h('p', { class: 's soft' }, 'You can still pray there until ' + clock(s.end) + '.') : wait >= 0 ? h('p', { class: 's good' }, wait < 3 ? 'You\'d arrive just in time for jamaat' : 'You\'d be ' + wait + ' min early for jamaat') : h('p', { class: 's warn' }, 'You\'d miss jamaat by ' + -wait + ' min. ' + p.name + ' stays in until ' + clock(s.end));
  return h('div', { class: 'stop' }, h('h3', {}, s.m.name), h('p', { class: 's soft' }, dist(s.off) + ' off your road', r && ['. ', checked(r)]), unsure(s.m) && h('p', { class: 's warn' }, unsure(s.m)),
    h('div', { class: 'when' }, h('div', {}, h('span', {}, 'You reach it'), h('b', {}, clock(s.eta))), h('div', {}, h('span', {}, 'Jamaat'), s.jamaat ? h('b', {}, clock(s.jamaat)) : h('b', { class: 'none' }, 'Not known'))), note,
    h('div', { class: 'row' }, dirs(s.m), alertable(s) && alertBtn([{ p, s }], 'Remind me'), h('button', { onclick: () => edit(s.m) }, r ? 'Edit times' : 'Add jamaat times')));
}
// One line for a masjid: when you reach it, its name, and its jamaat or a way to add it.
const line = (s, p, tag) => h('li', { class: 'mj' }, h('button', { class: 'open', onclick: () => detail(s.m, s, p) }, h('span', { class: 't' }, clock(s.eta)), h('span', { class: 'n' }, h('b', {}, s.m.name), h('span', { class: 's soft' }, dist(s.off) + ' off your road' + (tag ? p ? '. ' + p.name : '. No prayer in then' : '')), unsure(s.m) && h('span', { class: 's warn' }, ' May not be a masjid'))),
  s.jamaat ? h('span', { class: 'has' }, 'Jamaat', h('b', { class: s.wait < 0 ? 'warn' : 'good' }, clock(s.jamaat))) : jam(s.m) ? null : h('button', { class: 'add', 'aria-label': 'Add jamaat times for ' + s.m.name, onclick: () => edit(s.m) }, 'Add time'));

function tripView(r) {
  const t = st.trip, sel = r.prayers.find(p => String(p.i) === st.pick), chip = (k, text, i) => h('button', { 'aria-pressed': String(st.pick === k), style: i == null ? '' : '--c:' + hue(i), onclick: () => { st.pick = k; draw(); top(); } }, i != null && h('i'), text);
  const lastCall = p => t.missing ? 'Masjids for this road haven\'t loaded yet.' : p.before != null && r.arrive > p.end - 15 * MIN && p.before < 20 ? 'Too little time left to stop on the road. Pray before you leave.' : 'No masjid is on the map near this part of the road. Plan to pray before, after or at a clean stop.';
  const head = p => [h('h2', {}, p.name), h('p', { class: 'soft' }, clock(p.start) + ' to ' + clock(p.end)), p.before != null && p.before > 15 && h('p', { class: 's' }, 'Already in when you leave. You can pray before setting off.'), p.after != null && p.after > 15 && h('p', { class: 's' }, 'Still in for ' + dur(p.after) + ' after you arrive.')];
  const legs = (sel ? [sel] : r.prayers).map(p => h('section', { class: 'leg', style: '--c:' + hue(p.i) }, head(p), p.stops[0] ? stopCard(p, p.stops[0]) : h('div', { class: 'msg' }, lastCall(p)), !sel && p.stops.length > 1 && h('button', { class: 'link', onclick: () => { st.pick = String(p.i); draw(); top(); } }, 'See all ' + p.count + ' for ' + p.name)));
  const rest = sel && sel.stops.slice(1).sort((a, b) => a.eta - b.eta), all = r.prayers.filter(p => p.stops[0] && alertable(p.stops[0])).map(p => ({ p, s: p.stops[0] }));
  return [h('div', { class: 'chips', role: 'group', 'aria-label': 'What to show' }, chip('best', 'Best stops'), chip('all', 'All masjids ' + r.all.length), r.prayers.map(p => chip(String(p.i), p.name + ' ' + p.count, p.i))), status(),
    t.demo && h('div', { class: 'msg' }, 'This is an example trip. The masjids and jamaat times are made up.'),
    t.missing && !st.busy && h('div', { class: 'row' }, h('button', { class: 'go', onclick: () => run(alongRoad) }, 'Look for masjids again')),
    st.pick === 'all' ? [h('p', { class: 's soft', style: 'margin-bottom:8px' }, r.all.length ? 'In the order you pass them.' : lastCall({})), h('ul', {}, r.all.map(s => line(s, s.p, true)))]
      : [legs.length ? legs : h('div', { class: 'msg' }, 'No prayer time falls during this journey.'), rest?.length > 0 && [h('h3', { style: 'margin-bottom:8px' }, 'Others for ' + sel.name), h('ul', {}, rest.map(s => line(s, sel)))]],
    st.pick === 'best' && all.length > 0 && [alertBtn(all, A ? 'Remind me before each stop' : 'Add stops to my calendar', 'go wide'), h('p', { class: 's soft', style: 'margin-top:6px' }, A ? 'Your phone alerts you 15 minutes before each one.' : 'Your calendar alerts you 15 minutes before each one.')],
    !t.demo && h('div', { class: 'row' }, h('button', { disabled: !!st.busy, onclick: () => makeTrip(null, t.to) }, 'Update from here')),
    h('p', { class: 's soft', style: 'margin-top:14px' }, 'Times allow 20% extra for slow roads but don\'t know live traffic.')];
}
const status = () => st.busy ? h('div', { class: 'msg', role: 'status' }, st.busy) : st.err ? h('div', { class: 'msg warn', role: 'alert' }, st.err) : null;

function prayerNow() {
  const p = st.pos, t = Date.now(); if (!p) return null; const cur = Core.now(t, p.lat, p.lon, st.hanafi), nx = Core.next(t, p.lat, p.lon, st.hanafi);
  return h('div', { class: 'now', style: '--c:' + hue((cur || nx).i) }, h('i'), h('div', {}, h('h2', {}, cur ? cur.name + ' is in until ' + clock(cur.end) : nx.name + ' starts at ' + clock(nx.start)), h('p', { class: 'soft' }, cur ? 'Next: ' + nx.name + ', ' + clock(nx.start) : 'In ' + dur((nx.start - t) / MIN))));
}
const goTo = x => h('button', { class: 'place', disabled: !!st.busy, onclick: () => makeTrip(null, x) }, ic('clock'), h('span', {}, x.name, h('small', {}, (x.full || '').split(', ').slice(1, 4).join(', '))));
function homeView() {
  const t = st.trip && !st.trip.demo && st.trip, r = t && planned(), nx = r && r.arrive > Date.now() && r.prayers.map(p => ({ p, s: p.stops.find(s => s.eta > Date.now()) })).find(x => x.s);
  return [prayerNow() || h('h1', {}, 'Pray on time, wherever the road goes'), h('button', { class: 'go where', id: 'whereto', onclick: () => view('search') }, ic('search'), 'Where to?'), status(),
    t && h('button', { class: 'place', style: 'border:0;margin-top:8px', onclick: () => { st.snap = 'half'; view('trip'); } }, ic('road'), h('span', {}, 'Back to ' + t.to.name, h('small', {}, nx ? 'Next stop: ' + nx.s.m.name + ', ' + nx.p.name + ' ' + clock(nx.s.eta) : 'Your last journey'))),
    st.recent.filter(x => !t || x.name !== t.to.name).slice(0, 3).map(goTo), h('button', { class: 'link', onclick: example }, 'See an example journey')];
}
function searchView() {
  const go = e => { e.preventDefault(); const to = $('#to').value.trim(); if (!to) { st.err = 'Enter where you\'re going.'; draw(); return $('#to').focus(); } makeTrip($('#from').value.trim() || null, to, $('#leave').value ? new Date($('#leave').value).getTime() : 0); };
  const f = (k, lab, p) => h('div', {}, h('label', { htmlFor: k }, lab), h('input', { id: k, value: st[k], oninput: e => { st[k] = e.target.value; }, ...p }));
  return [h('div', { style: 'display:flex;align-items:center;gap:4px;margin-left:-12px' }, h('button', { style: 'background:none;color:inherit;width:48px;padding:0', 'aria-label': 'Back', onclick: () => view('home') }, ic('back')), h('h1', {}, 'Plan a journey')),
    h('form', { onsubmit: go }, h('div', { class: 'route' }, f('from', 'From', { placeholder: 'My location', autocomplete: 'off' }), f('to', 'To', { placeholder: 'City, area or address', autocomplete: 'off', enterKeyHint: 'go' })), f('leave', 'Leave at (empty means now)', { type: 'datetime-local' }),
      h('div', { class: 'row', style: 'margin-top:20px' }, h('button', { class: 'go wide', disabled: !!st.busy }, 'Find masjids on the way'))), status(),
    st.recent.length > 0 && [h('h2', { style: 'margin-bottom:8px' }, 'Recent'), st.recent.map(goTo)], asr()];
}
const asr = () => [h('label', { htmlFor: 'asr', style: 'margin-top:28px' }, 'Asr time'), h('select', { id: 'asr', onchange: e => { st.hanafi = e.target.value === '1'; save('hanafi', st.hanafi); A?.setHanafi(st.hanafi); draw(); } }, h('option', { value: '1', selected: st.hanafi }, 'Hanafi'), h('option', { value: '0', selected: !st.hanafi }, 'Shafi\'i, Maliki, Hanbali'))];

/* ---- nearby ---- */
const findNear = () => run(async () => { say('Finding where you are…'); const p = await locate(); say('Finding masjids near you…'); let l = await overpass('3000,' + p.lat.toFixed(4) + ',' + p.lon.toFixed(4)); if (l.length < 5) l = await overpass('12000,' + p.lat.toFixed(4) + ',' + p.lon.toFixed(4)); st.near = l; save('near', l); keep(l); });
function closest() {
  const p = st.pos, t = Date.now(), cur = p && Core.now(t, p.lat, p.lon, st.hanafi), nx = p && Core.next(t, p.lat, p.lon, st.hanafi);
  return !p ? [] : withMine(st.near).map(m => ({ m, d: Core.metres(p.lat, p.lon, m.lat, m.lon) })).filter(x => x.d < 20000).map(x => {
    const eta = t + x.d * 1.35 / 6 * 1000, c = [cur, nx].filter(Boolean).map(q => ({ q, j: Core.jamaat(jam(x.m), q) })).find(o => o.j && o.j >= eta - 2 * MIN); return { ...x, c, eta };
  }).sort((a, b) => a.d - b.d).slice(0, 40);
}
function nearView(l) {
  const t = Date.now(), n = Object.keys(st.jam).length;
  return [prayerNow() || h('h1', {}, 'Masjids near you'), h('button', { class: l.length ? 'wide' : 'go wide', style: 'margin-top:14px', disabled: !!st.busy, onclick: findNear }, l.length ? 'Refresh' : 'Find masjids near me'), status(),
    l.length > 0 && h('div', { style: 'margin-top:14px' }, l.map(x => h('div', { class: 'item' }, h('div', {}, h('b', {}, x.m.name), h('div', { class: 's' + (x.c ? ' good' : ' soft') }, dist(x.d) + (x.c ? '. ' + x.c.q.name + ' jamaat ' + clock(x.c.j) + ', in ' + dur((x.c.j - t) / MIN) : jam(x.m) ? '. No jamaat you can still catch' : '. Jamaat times not entered')), unsure(x.m) && h('div', { class: 's warn' }, unsure(x.m))), h('button', { onclick: () => detail(x.m) }, 'Open')))),
    st.pos && !l.length && !st.busy && h('p', { class: 'soft', style: 'margin-top:12px' }, 'No masjids saved for this area yet.'),
    h('div', { class: 'row' }, h('button', { onclick: addHere }, 'I\'m at a masjid: add it')),
    h('h2', { style: 'margin-top:28px' }, 'Share jamaat times'), h('p', { class: 'soft' }, n ? n + (n === 1 ? ' masjid has' : ' masjids have') + ' times on this phone. Send them to family and friends, or add theirs.' : 'No jamaat times on this phone yet. Add them at your own masjid, or paste a list a friend sends you.'),
    h('div', { class: 'row' }, n > 0 && h('button', { onclick: shareJam }, 'Share my times'), h('button', { onclick: pasteJam }, 'Paste a friend\'s times'))];
}
const open = (title, ...kids) => { const d = $('#dlg'); d.onclose = null; d.replaceChildren(h('h2', {}, title), ...kids.flat(9).filter(Boolean), h('div', { class: 'row' }, h('button', { onclick: () => shut() }, 'Close'))); if (!d.open) d.showModal(); }, shut = () => $('#dlg').close();
function detail(m, s, p) {
  const r = jam(m), line = (n, v) => h('div', { class: 'item' }, h('span', {}, n), h('b', {}, v || 'Not entered'));
  const f = v => v && clock(new Date(2026, 0, 1, ...v.split(':')).getTime()), off = A && JSON.parse(A.state()).ignored.includes(m.id);
  open(m.name, unsure(m) && h('p', { class: 's warn' }, unsure(m)), s && h('p', {}, 'You reach it at ' + clock(s.eta) + (p ? ', while ' + p.name + ' is in.' : '. No prayer is in then.')), r && h('p', { class: 's soft' }, checked(r)), h('div', { class: 'row', style: 'margin-bottom:12px' }, dirs(m), p && alertable(s) && alertBtn([{ p, s }], 'Remind me')), ['f', 'd', 'a'].map((k, i) => line(Core.NAMES[i], f(r?.[k]))), line('Maghrib', r?.m != null && (r.m ? r.m + ' min after sunset' : 'At sunset')), line('Isha', f(r?.i)), line('Jumu\'ah', f(r?.j)),
    h('div', { class: 'row' }, h('button', { onclick: () => edit(m) }, r ? 'Edit times' : 'Add times')), A && h('div', { class: 'row' }, h('button', { onclick: () => { A.ignore(m.id, !off); shut(); } }, off ? 'Silence my phone here again' : 'Don\'t silence my phone here')));
}
function edit(m) {
  if (m.id[0] === 'x') return open(m.name, h('p', {}, 'This is a made-up masjid in the example journey, so there\'s nothing to edit. Plan a real journey to add times.'));
  const r = st.jam[m.id] || {}, t = (k, n) => h('div', {}, h('label', { htmlFor: 'j' + k }, n), h('input', { id: 'j' + k, type: 'time', value: r[k] || '' }));
  open(m.name, h('p', { class: 's soft' }, 'Enter the time jamaat stands, from the masjid\'s board. Leave blank what you don\'t know.'), h('div', { class: 'two' }, t('f', 'Fajr'), t('d', 'Dhuhr'), t('a', 'Asr'), h('div', {}, h('label', { htmlFor: 'jm' }, 'Maghrib'), h('select', { id: 'jm' }, h('option', { value: '' }, 'Not known'), [0, 3, 5, 7, 10, 15].map(x => h('option', { value: x, selected: r.m === x }, x ? x + ' min after sunset' : 'At sunset')))), t('i', 'Isha'), t('j', 'Jumu\'ah')),
    h('div', { class: 'row' }, h('button', { class: 'go', onclick: () => { const o = { lat: m.lat, lon: m.lon, name: m.name, on: today() }; let n = 0; for (const k of 'fdaij') { const v = $('#j' + k).value; if (v) { o[k] = v; n++; } } if ($('#jm').value !== '') { o.m = +$('#jm').value; n++; } if (n) st.jam[m.id] = o; else delete st.jam[m.id]; save('jam', st.jam); shut(); draw(); } }, 'Save times')));
}
function shareJam() {
  const text = 'Jamaat times from Sukoon. Copy this whole message, then in the app choose Nearby, Paste a friend\'s times.\n' + JSON.stringify(Object.entries(st.jam).map(([id, r]) => ({ id, ...r })));
  if (A) return A.share(text);
  const box = h('textarea', { rows: 6, readOnly: true, value: text }), b = h('button', { class: 'go', onclick: () => navigator.clipboard.writeText(text).then(() => { b.textContent = 'Copied'; }, () => { box.select(); b.textContent = 'Press and hold to copy'; }) }, 'Copy');
  open('Share my times', h('p', { class: 'soft' }, 'Copy this and send it on WhatsApp.'), box, h('div', { class: 'row' }, b));
}
function pasteJam() {
  const box = h('textarea', { rows: 6, id: 'paste' }), out = h('p', { role: 'status' });
  open('Paste a friend\'s times', h('label', { htmlFor: 'paste' }, 'The message they sent'), box, out, h('div', { class: 'row' }, h('button', { class: 'go', onclick: () => { try { let n = 0; for (const { id, ...r } of Core.cleanShared(box.value)) if (!st.jam[id] || r.on > st.jam[id].on) { st.jam[id] = r; n++; } save('jam', st.jam); draw(); out.textContent = n ? n + ' masjids added or updated.' : 'You already have the newest times for all of these.'; } catch (e) { out.textContent = e.message; } } }, 'Add these times')));
}
const addHere = () => run(async () => {
  say('Finding your exact spot…'); const p = await locate(); if (p.acc > 60) throw new Error('Your location is only accurate to ' + Math.round(p.acc) + ' m. Step outside and try again.');
  const name = h('input', { id: 'mname', placeholder: 'Masjid name' });
  open('Add this masjid', h('label', { htmlFor: 'mname' }, 'Name'), name, h('div', { class: 'row' }, h('button', { class: 'go', onclick: () => { const m = { id: 'm' + Date.now(), lat: p.lat, lon: p.lon, name: name.value.trim() || 'My masjid', named: true }; save('mine', [...mine(), m]); keep([m]); draw(); edit(m); } }, 'Add and enter times')));
});

/* ---- silence ---- */
function quietView() {
  const head = (t, s) => [h('h1', {}, t), h('p', { class: 'soft' }, s)];
  if (!A) return [head('Quiet at the masjid', 'On an iPhone, Focus does this. Set it up once.'), h('div', {},
    h('p', {}, 'Apple doesn\'t let apps like this one switch on silent mode by themselves, so your iPhone has to do it.'),
    h('ol', {}, ['Open Settings, then Focus. Tap + and choose Custom. Name it Masjid.', 'Leave people and apps empty, so nobody gets through. Add family if you want them to.', 'Under Set a Schedule, choose Location. Search for your masjid and add it.', 'Repeat the location step for each masjid you go to.', 'Go to one and check the Focus icon appears, then disappears when you leave.'].map(x => h('li', {}, x))),
    h('div', { class: 'msg' }, 'This covers masjids you\'ve added. A new masjid on a journey won\'t trigger it, so turn on silent mode yourself there.'), h('p', { class: 'soft' }, 'On Android, the Sukoon app does this automatically at every masjid it knows.'), h('p', { class: 's soft' }, 'Your journeys and jamaat times stay on this phone. The map, masjid search and routes ask OpenStreetMap services about the area or road you look at.'))];
  const s = JSON.parse(A.state()), b = (t, f, go) => h('button', { class: go ? 'go' : '', onclick: () => { f(); setTimeout(draw, 300); } }, t), pick = (id, lab, opts, cur, f) => [h('label', { htmlFor: id }, lab), h('select', { id, onchange: e => { f(+e.target.value); setTimeout(draw, 300); } }, opts.map(([v, n]) => h('option', { value: v, selected: v === cur }, n)))];
  const todo = [!s.fine && ['Allow location', 'location'], s.fine && !s.always && ['Allow location all the time', 'always', 'Open Permissions, then Location, and choose "Allow all the time". Otherwise it only works while the app is open.'], !s.battery && ['Allow background running', 'battery', 'Some phones stop apps in the background.'], s.silent && !s.dnd && ['Allow Do Not Disturb access', 'dnd', 'Fully silent needs this. Until then it uses vibrate.']].filter(Boolean);
  return [head(s.active ? 'Your phone is quiet' : s.on ? 'Watching for masjids' : 'Quiet at the masjid', s.active ? 'At ' + s.where + '. Sound comes back when you leave.' : s.on ? (s.count ? s.count + ' masjids saved. ' : 'No masjids saved yet. Open Nearby to find some. ') + (s.next ? 'Next check: ' + s.next : '') : 'Your phone goes quiet when you enter, and gets its sound back when you leave.'),
    h('div', {}, h('div', { class: 'row' }, s.active && b('Turn sound back on', () => A.restore(), true), b(s.on ? 'Turn off' : 'Turn on', () => A.setOn(!s.on), !s.on && !s.active), !s.active && b('Quiet for 1 hour', () => A.quietHour())),
      s.on && todo.length > 0 && h('div', { class: 'stop' }, h('h3', {}, 'Finish setup'), todo.map(([t, k, why]) => [why && h('p', { class: 's' }, why), h('div', { class: 'row' }, b(t, () => A.setup(k)))])),
      pick('mode', 'At the masjid, set my phone to', [[0, 'Vibrate'], [1, 'Fully silent']], s.silent ? 1 : 0, v => A.setSilent(!!v)), pick('when', 'Watch for masjids', [[0, 'Around prayer times (saves battery)'], [1, 'All day']], s.allDay ? 1 : 0, v => A.setAllDay(!!v)), pick('rad', 'How close counts as inside', [40, 60, 100, 150].map(x => [x, x + ' metres']), s.radius, v => A.setRadius(v)),
      h('h2', { style: 'margin-top:28px' }, 'Activity'), h('p', { class: 's soft log' }, s.log.split('\n').slice(0, 15).join('\n') || 'Every time your phone goes quiet or gets its sound back, it\'s listed here.'), s.log && b('Share activity', () => A.share(s.log)), h('p', { class: 's soft' }, 'Your location stays on your phone. The map, masjid search and routes ask OpenStreetMap services about the area or road you look at.'))];
}

/* ---- putting it on screen ---- */
const map = MapView($('#map'), id => { const s = shown.find(x => x.m.id === id); if (s) detail(s.m, s.eta && s.off != null ? s : null, s.p); });
let shown = [], fitted = '';
const wide = () => innerWidth >= 760, size = () => ({ peek: '148px', half: '46%', full: '100%' })[st.snap];
// Leaves room for the panel and the title, so the whole road stays in sight.
const frame = (pts, max) => map.fit(pts, wide() ? { left: 460, right: 60, top: 110, bottom: 50, max } : { left: 40, right: 40, top: 150, bottom: Math.min($('#sheet').offsetHeight, $('#stage').clientHeight * 0.6) + 34, max });
const mark = (k, p) => ({ kind: k, lat: p.lat ?? p[0], lon: p.lon ?? p[1] });
function drawMap(v, r, l) {
  const me = st.pos ? [mark('me', st.pos)] : [];
  if (v === 'trip') {
    const t = st.trip, best = new Map(r.prayers.filter(p => p.stops[0] && (st.pick === 'best' || st.pick === 'all' || st.pick === String(p.i))).map(p => [p.stops[0].m.id, p]));
    shown = r.all.filter(s => ['best', 'all'].includes(st.pick) || (s.p && String(s.p.i) === st.pick));
    map.show(t.pts, [mark('start', t.pts[0]), mark('end', t.pts[t.pts.length - 1]), ...shown.map(s => { const p = best.get(s.m.id); return { pick: s.m.id, kind: p ? 'best' : 'dot', lat: s.m.lat, lon: s.m.lon, color: s.p ? hue(s.p.i) : '#7b8b90', label: p && p.name + ' ' + clock(s.eta), say: s.m.name + ', you reach it at ' + clock(s.eta) }; })]);
    const k = 'trip' + t.depart + t.to.name; if (fitted !== k) { fitted = k; frame(t.pts); }
  } else {
    shown = v === 'near' ? l : []; map.show([], [...me, ...shown.map(x => ({ pick: x.m.id, kind: 'dot', lat: x.m.lat, lon: x.m.lon, color: 'var(--road)', say: x.m.name + ', ' + dist(x.d) }))]);
    const k = v + l.length + (st.pos ? st.pos.lat.toFixed(3) + st.pos.lon.toFixed(3) : ''); if (fitted !== k) { fitted = k; frame(st.pos ? [st.pos, ...l.slice(0, 12).map(x => x.m)].map(m => [m.lat, m.lon]) : [[28, 72], [10, 86]], 14); }
  }
}
function draw() {
  const v = st.tab === 'trip' ? st.view : st.tab, full = v === 'search' || v === 'quiet', box = full ? $('#page') : $('#body'), y = box.scrollTop, foc = document.activeElement?.id, r = v === 'trip' && planned(), l = v === 'near' ? closest() : [];
  if (r) tellWidget(r);
  document.body.dataset.view = v; $('#stage').style.setProperty('--h', v === 'home' ? $('#sheet').offsetHeight + 'px' : size());
  const put = (e, kids) => e.replaceChildren(...kids.flat(9).filter(Boolean));
  put($('#page'), full ? [h('div', { class: 'in' }, v === 'search' ? searchView() : quietView())] : []); put($('#body'), full ? [] : v === 'home' ? homeView() : v === 'near' ? nearView(l) : tripView(r));
  put($('#over'), v === 'trip' ? [h('div', { class: 'bar' }, h('button', { class: 'back', 'aria-label': 'New journey', onclick: () => view('home') }, ic('back')), h('div', {}, h('h1', {}, st.trip.from.name + ' to ' + st.trip.to.name), h('p', { class: 's soft' }, Math.round(st.trip.metres / 1000) + ' km. Leave ' + clock(st.trip.depart) + ', arrive about ' + clock(r.arrive))))] : []);
  if (v === 'home') $('#stage').style.setProperty('--h', $('#sheet').offsetHeight + 'px');
  if (!full) drawMap(v, r, l);
  $('#grab').setAttribute('aria-label', st.snap === 'full' ? 'Make this panel smaller' : 'Make this panel bigger'); box.scrollTop = y;
  if (foc) document.getElementById(foc)?.focus({ preventScroll: true });
  document.querySelectorAll('#nav button').forEach(b => b.dataset.t === st.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
}
// The panel: drag its handle, or tap the handle to step through the sizes.
{
  const g = $('#grab'), sheet = $('#sheet'), snap = s => { st.snap = s; $('#stage').style.setProperty('--h', size()); g.setAttribute('aria-label', s === 'full' ? 'Make this panel smaller' : 'Make this panel bigger'); }; let from = null, dragged = false;
  g.addEventListener('pointerdown', e => { from = [e.clientY, sheet.offsetHeight]; dragged = false; g.setPointerCapture(e.pointerId); });
  g.addEventListener('pointermove', e => { if (!from || (!dragged && Math.abs(e.clientY - from[0]) < 6)) return; dragged = true; sheet.classList.add('drag'); $('#stage').style.setProperty('--h', Math.max(100, from[1] + from[0] - e.clientY) + 'px'); });
  const end = () => { if (!from) return; from = null; const f = sheet.offsetHeight / $('#stage').clientHeight; /* measure before the slide animation is back on, or a quick flick reads the old height */ sheet.classList.remove('drag'); if (dragged) { snap(f < 0.32 ? 'peek' : f < 0.7 ? 'half' : 'full'); } };
  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
  g.addEventListener('mousedown', e => e.preventDefault()); // or a mouse picks up the map credit link behind the handle and the browser cancels our drag
  g.addEventListener('click', () => { if (dragged) { dragged = false; return; } snap(st.snap === 'peek' ? 'half' : st.snap === 'half' ? 'full' : 'peek'); });
}
const tool = (k, name, f) => h('button', { 'aria-label': name, onclick: f }, ic(k));
$('#tools').append(tool('plus', 'Zoom in', () => map.zoom(1)), tool('minus', 'Zoom out', () => map.zoom(-1)), tool('here', 'Show where I am', () => locate().then(p => { draw(); frame([[p.lat, p.lon]], 14); }, e => { st.err = e.message; draw(); })));
document.querySelectorAll('#nav button').forEach(b => b.prepend(ic(b.dataset.t)));
$('#nav').addEventListener('click', e => { const t = e.target.closest('button')?.dataset.t; if (!t) return; if (t === 'trip' && st.tab === 'trip' && st.view === 'search') st.view = 'home'; st.tab = t; st.err = ''; fitted = ''; save('tab', t); draw(); top(); });
window.sukoonRefresh = draw;
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('#dlg').open && !(st.tab === 'trip' && st.view === 'search')) draw(); });
A?.setHanafi(st.hanafi);
if (window.PREVIEW && !st.trip) example();
draw();
}