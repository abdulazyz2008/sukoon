process.env.TZ = 'Asia/Kolkata';
const C = require('../web/core.js'); let bad = 0; const ok = (b, s) => { console.log((b ? 'ok   ' : 'FAIL ') + s); if (!b) bad++; };
const at = (h, m, d = 23) => new Date(2026, 11, d, h, m).getTime(), hm = t => new Date(t).toTimeString().slice(0, 5), near = (t, h, m) => Math.abs(t - at(h, m)) <= 120000;
const t = C.times(at(9, 0), 17.385, 78.4867, true); [[5,25],[6,42],[12,16],[16,12],[17,48],[19,6]].forEach((w, i) => ok(near(t[i], ...w), 'published ' + w.join(':') + ' got ' + hm(t[i])));
ok(near(C.times(at(9,0),17.385,78.4867,false)[3],15,26),"Shafi'i Asr matches");
ok(C.now(at(2, 0), 17.4, 78.5, true).name === 'Isha', '2am is still Isha'); ok(C.now(at(9, 0), 17.4, 78.5, true) === null, '9am: no prayer in'); ok(C.next(at(22, 0), 17.4, 78.5, true).name === 'Fajr', 'after Isha comes Fajr');
// straight road north, 200 km, 3 h, leaving 3 pm
const pts = Array.from({ length: 201 }, (_, i) => [16 + i * 0.009, 78, i * 54]);
const M = (id, i, off) => ({ id, name: id, lat: 16 + i * 0.009, lon: 78 + off / 107000 });
const ms = [M('w1', 90, 300), M('w2', 95, 1200), M('w3', 100, 5000), M('w4', 180, 100), M('w5', 10, 100)];
let r = C.plan({ pts, depart: at(15, 0), masjids: ms, jamaats: {}, hanafi: true });
ok(r.prayers.map(p => p.name).join() === 'Dhuhr,Asr,Maghrib', 'journey crosses ' + r.prayers.map(p => p.name));
const asr = r.prayers[1]; ok(asr.stops.length === 2 && asr.stops[0].m.id === 'w1', 'Asr: close one first, 5 km away one left out'); ok(near(asr.stops[0].eta, 16, 22), 'reach at ' + hm(asr.stops[0].eta));
ok(r.prayers[0].before > 60 && r.prayers[0].stops[0].m.id === 'w5', 'Dhuhr can be prayed before leaving'); ok(r.prayers[2].after > 30, 'Maghrib is still in on arrival');
r = C.plan({ pts, depart: at(15, 0), masjids: ms, jamaats: { w2: { a: '16:45' }, w1: { a: '16:10' } }, hanafi: true });
ok(r.prayers[1].stops[0].m.id === 'w2' && Math.round(r.prayers[1].stops[0].wait) > 10, 'a jamaat you can catch beats a nearer one you would miss');
ok(r.prayers[1].stops[1].wait < 0, 'missed jamaat is reported as missed');
const fri = C.periods(at(9, 0, 25), 17.4, 78.5, true)[1]; ok(hm(C.jamaat({ d: '13:30', j: '14:00' }, fri)) === '14:00', "Friday uses the Jumu'ah time");
ok(hm(C.jamaat({ m: 5 }, C.periods(at(9, 0), 17.385, 78.4867, true)[3])) === '17:53', 'Maghrib is minutes after sunset');
ok(C.jamaat({}, fri) === null, 'unknown stays unknown');
r = C.plan({ pts, depart: at(21, 0), masjids: [M('w9', 199, 0)], jamaats: {}, hanafi: true }); ok(r.prayers.length === 1 && r.prayers[0].name === 'Isha' && r.prayers[0].stops.length === 1, 'overnight trip past midnight is one Isha');
r = C.plan({ pts, depart: at(15, 0), masjids: [], jamaats: {}, hanafi: true }); ok(r.prayers.length === 3 && r.prayers.every(p => !p.stops.length), 'no masjids mapped: prayers still listed');
ok(C.parseOsm('node\t1\t17\t78\tA\nway\t2\t17.1\t78\t\n<html>\nnode\t3\tx\ty\tB').length === 2, 'map rows parsed, junk skipped');
const s = C.cleanShared('hello [{"id":"n1","lat":17,"lon":78,"name":"A","on":"2026-12-01","f":"05:45","a":"99:99","m":500,"x":"<b>"},{"id":"<script>","lat":1,"lon":1,"on":"2026-12-01"}] bye'); ok(s.length === 1 && s[0].f && !s[0].a && s[0].m === undefined && !s[0].x, 'pasted times are checked');
// Real rows from the live map, Dec 2026: type, id, lat, lon, name, name:en, building, place_of_worship
const row = (id, name, en = '', b = '', w = '', lat = 17 + id / 100, type = 'node') => [type, id, lat, 78, name, en, b, w].join('\t'), names = (...l) => C.parseOsm(l.join('\n')).map(m => m.name);
for (const n of ['Dargah', 'Hazrath Wahed Shah Qadri Shaheb Dargha', 'Darga kamli wale shah sahab', 'Eidgah', 'بادشاہی عاشور خوانہ', 'Badshaahi Ashoor Khana', 'Aza Khana E Zehra', 'Ghouse- Ka-Chillah', 'Shia Imami Ismaili Jamat Khana', 'Dargah Abdul Majid']) ok(names(row(1, n)).length === 0, 'not listed as a masjid: ' + n);
ok(names(row(1, 'Baba', '', '', 'shrine')).length === 0, 'a place the map marks as a shrine is left out');
for (const n of ['Masjid e Khurd', 'Massjid Noor', 'Madina masjud', 'Mohammedia Masid', 'Majid -e-Aqsa', 'Khairatabad Mosque', 'مسجد حسینی', 'Amberpet Mosque - Darga Amber Baba']) { const [m] = C.parseOsm(row(1, n)); ok(m && m.sure && m.name === n, 'kept as a masjid: ' + n); }
ok(C.parseOsm(row(1, 'Alamgiri'))[0].sure === false && C.parseOsm(row(1, ''))[0].sure === false, 'unclear or unnamed place is kept but marked unconfirmed');
ok(C.parseOsm(row(1, '', '', 'mosque'))[0].sure === true, 'an unnamed mosque building is a masjid');
ok(names(row(1, '', 'Masjid e Lashkar Jung'))[0] === 'Masjid e Lashkar Jung', 'English name used when it is the only one');
ok(names(row(1, 'مسجد حسینی', 'Masjid-e-Hussaini'))[0] === 'Masjid-e-Hussaini (مسجد حسینی)', 'both names shown when the map has both');
ok(names(row(1, 'مسجد ایک مینار', 'Masjid Ek Minar', '', '', 17), row(2, '', 'Ek Minar Masjid', '', '', 17.0005, 'way')).length === 1, 'same masjid mapped twice is listed once');
ok(names(row(1, 'Masjid', '', '', '', 17), row(2, 'Noor masjid', '', '', '', 17.0002)).join() === 'Noor masjid', 'of a named and an unnamed copy, the named one is kept');
ok(names(row(1, 'Jamia Masjid', '', '', '', 17), row(2, 'Jamia Masjid', '', '', '', 17.02)).length === 2, 'same name 2 km apart stays two masjids');
ok(names(row(1, 'Noor masjid', '', '', '', 17), row(2, 'Masjid Bilal', '', '', '', 17.0002)).length === 2, 'different names close together stay two masjids');
r = C.plan({ pts, depart: at(15, 0), masjids: [{ ...M('u', 90, 50), sure: false }, { ...M('k', 92, 400), sure: true }], jamaats: {}, hanafi: true });
ok(r.prayers[1].stops[0].m.id === 'k', 'a confirmed masjid is suggested before a slightly nearer unconfirmed place');
// every masjid on the road, in the order you pass it
r = C.plan({ pts, depart: at(9, 0), masjids: [M('b', 150, 100), M('a', 20, 300), M('far', 60, 5000)], jamaats: { b: { d: '13:30' } }, hanafi: true });
ok(r.all?.map(s => s.m.id).join() === 'a,b', 'all masjids listed in road order, far ones left out');
ok(r.all?.[0].p === null && near(r.all[0].eta, 9, 18), 'a masjid passed when no prayer is in still shows when you reach it');
r = C.plan({ pts, depart: at(11, 0), masjids: [M('b', 150, 100)], jamaats: { b: { d: '13:30' } }, hanafi: true });
ok(r.all?.[0].p?.name === 'Dhuhr' && hm(r.all[0].jamaat) === '13:30', 'the full list carries the prayer and its jamaat time');
r = C.plan({ pts, depart: at(15, 0), masjids: Array.from({ length: 20 }, (_, i) => M('z' + i, 90 + i / 10, 100)), jamaats: {}, hanafi: true });
ok(r.prayers[1].stops.length === 20, 'no masjid is hidden from a prayer');
r = C.plan({ pts, depart: at(15, 0), masjids: [M('off', 0, 1900), M('on', 0, 50)], jamaats: {}, hanafi: true }); ok(r.all.map(s => s.m.id).join() === 'on,off', 'the full list is in order of the time shown');
// calendar file: how an iPhone gets alerts
const cal = C.calendar?.([{ id: 'n1', at: at(16, 30), title: 'Asr at Masjid A, B; C', text: 'line1\nline2', lat: 17.1, lon: 78.2 }], at(9, 0)) || '';
ok(cal.startsWith('BEGIN:VCALENDAR\r\n') && cal.endsWith('END:VCALENDAR\r\n') && !/[^\r]\n/.test(cal), 'calendar file is well formed');
ok(cal.includes('DTSTART:20261223T110000Z') && cal.includes('TRIGGER:-PT15M'), 'alert is 15 minutes before you reach the masjid');
ok(cal.includes('SUMMARY:Asr at Masjid A\\, B\\; C') && cal.includes('line1\\nline2'), 'names from the map cannot break the calendar file');
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad);
