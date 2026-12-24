// A small map: OpenStreetMap pictures, one road, and pins. Drag, pinch, scroll or use the buttons. The road and pins still show with no signal.
const MapView = (el, onpick) => {
  const R = Math.PI / 180, tiles = new Map(), layer = document.createElement('div'), pinBox = document.createElement('div'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const paths = ['casing', 'road'].map(c => { const p = document.createElementNS(svg.namespaceURI, 'path'); p.setAttribute('class', c); svg.append(p); return p; });
  layer.className = 'tiles'; pinBox.className = 'pins'; svg.setAttribute('aria-hidden', 'true'); el.append(layer, svg, pinBox);
  const at = (la, lo) => [(lo + 180) / 360, (1 - Math.log(Math.tan(la * R) + 1 / Math.cos(la * R)) / Math.PI) / 2];
  let W = 0, H = 0, z = 5, [cx, cy] = at(21, 79), pins = [], line = [], due = 0, waiting = null;
  const soon = () => { due = due || requestAnimationFrame(() => { due = 0; render(); }); };
  function render() {
    if (!W || !H) return;
    z = Math.max(3, Math.min(18, z)); const size = 256 * 2 ** z; cx -= Math.floor(cx); cy = Math.max(0, Math.min(1, cy));
    const ox = cx * size - W / 2, oy = cy * size - H / 2, t = Math.min(18, Math.ceil(z - 0.05)), n = 2 ** t, s = size / n, want = new Set();
    if (!window.PREVIEW) for (let x = Math.floor(ox / s); x <= (ox + W) / s; x++) for (let y = Math.max(0, Math.floor(oy / s)); y <= Math.min(n - 1, (oy + H) / s); y++) {
      const k = t + '/' + (x % n + n) % n + '/' + y; want.add(k); if (tiles.has(k)) continue;
      const i = new Image(256, 256), o = { i, t, x, y, ok: false }; i.alt = ''; i.draggable = false; i.onload = () => { o.ok = true; i.style.opacity = 1; soon(); }; i.onerror = () => { o.ok = true; }; i.src = 'https://tile.openstreetmap.org/' + k + '.png'; tiles.set(k, o); layer.append(i);
    }
    const loading = [...want].some(k => !tiles.get(k).ok);
    for (const [k, o] of tiles) { if (!want.has(k) && (o.t === t || !loading)) { o.i.remove(); tiles.delete(k); continue; } const q = size / 2 ** o.t; o.i.style.transform = `translate(${o.x * q - ox}px,${o.y * q - oy}px) scale(${q / 256 + 0.002})`; }
    const d = line.map(([x, y], i) => (i ? 'L' : 'M') + (x * size - ox).toFixed(1) + ' ' + (y * size - oy).toFixed(1)).join(''); paths.forEach(p => p.setAttribute('d', d));
    for (const p of pins) p.e.style.transform = `translate(${(p.x * size - ox).toFixed(1)}px,${(p.y * size - oy).toFixed(1)}px)`;
  }
  const zoom = (by, x = W / 2, y = H / 2) => { const a = 256 * 2 ** z, nz = Math.max(3, Math.min(18, z + by)), b = 256 * 2 ** nz; cx += (x - W / 2) * (1 / a - 1 / b); cy += (y - H / 2) * (1 / a - 1 / b); z = nz; soon(); };
  // Fingers: one moves the map, two zoom around the point between them. A small movement still counts as a tap.
  const fingers = new Map(); let moved = false, start = null;
  const spot = e => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  el.addEventListener('pointerdown', e => { if (e.button) return; fingers.set(e.pointerId, spot(e)); if (fingers.size === 1) { moved = false; start = spot(e); } });
  addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return; const was = [...fingers.values()], p = spot(e), old = fingers.get(e.pointerId);
    if (!moved && fingers.size === 1 && Math.hypot(p[0] - start[0], p[1] - start[1]) < 6) return;
    moved = true; fingers.set(e.pointerId, p); const size = 256 * 2 ** z;
    if (fingers.size === 1) { cx -= (p[0] - old[0]) / size; cy -= (p[1] - old[1]) / size; soon(); }
    else if (fingers.size === 2) {
      const now = [...fingers.values()], gap = a => Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) || 1, mid = a => [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2], m = mid(now), o = mid(was);
      cx -= (m[0] - o[0]) / size; cy -= (m[1] - o[1]) / size; zoom(Math.log2(gap(now) / gap(was)), ...m);
    }
  });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => fingers.delete(e.pointerId));
  el.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  el.addEventListener('dblclick', e => zoom(1, ...spot(e)));
  el.addEventListener('wheel', e => { e.preventDefault(); zoom(-Math.max(-60, Math.min(60, e.deltaY)) / 120, ...spot(e)); }, { passive: false });
  function fit(points, pad) {
    if (!points.length) return; if (!W || !H) { waiting = [points, pad]; return; }
    const q = points.map(p => at(p[0], p[1])), xs = q.map(p => p[0]), ys = q.map(p => p[1]), lo = [Math.min(...xs), Math.min(...ys)], hi = [Math.max(...xs), Math.max(...ys)], o = { top: 0, right: 0, bottom: 0, left: 0, ...pad };
    const room = (px, span) => Math.log2(Math.max(60, px) / 256 / Math.max(span, 1e-9)); z = Math.max(3, Math.min(o.max || 15, room(W - o.left - o.right, hi[0] - lo[0]), room(H - o.top - o.bottom, hi[1] - lo[1])));
    const size = 256 * 2 ** z; cx = (lo[0] + hi[0]) / 2 - (o.left - o.right) / 2 / size; cy = (lo[1] + hi[1]) / 2 - (o.top - o.bottom) / 2 / size; render();
  }
  new ResizeObserver(() => { W = el.clientWidth; H = el.clientHeight; if (waiting && W && H) { const w = waiting; waiting = null; fit(...w); } else render(); }).observe(el);
  return {
    fit, zoom,
    show(road, list) {
      line = road.map(p => at(p[0], p[1]));
      pins = list.map(p => { const e = document.createElement(p.pick ? 'button' : 'span'); e.className = 'pin ' + p.kind; if (p.color) e.style.setProperty('--c', p.color); if (p.pick) { e.type = 'button'; e.setAttribute('aria-label', p.say); if (p.kind === 'dot') e.tabIndex = -1; e.onclick = () => onpick(p.pick); } const i = document.createElement('i'); i.textContent = p.label || ''; e.append(i); const [x, y] = at(p.lat, p.lon); return { e, x, y }; });
      pinBox.replaceChildren(...pins.map(p => p.e)); render();
    },
  };
};
