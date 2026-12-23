{
const DATA = window.BASARA_DATA;
const fetch = (u, o) => DATA[u] ? Promise.resolve({ ok: true, json: () => Promise.resolve(DATA[u]) }) : window.fetch(u, o);
const $ = i => document.getElementById(i);
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const k in props) k === 'style' ? n.style.cssText = props[k] : k in n ? n[k] = props[k] : n.setAttribute(k, props[k]); n.append(...kids.filter(k => k != null && k !== '')); return n; };
const num = n => n.toLocaleString('en-IN');

// ---------- map ----------
const map = L.map('map', { zoomControl: false, zoomSnap: .25, maxZoom: 20, minZoom: 12, attributionControl: false });
L.control.zoom({ position: 'topright' }).addTo(map); L.control.scale({ imperial: false, position: 'bottomright' }).addTo(map);
// North sign, under the zoom buttons. The map never turns, so north is always straight up.
const north = L.control({ position: 'topright' }); north.onAdd = () => { const d = L.DomUtil.create('div', 'north'); d.setAttribute('role', 'img'); d.setAttribute('aria-label', 'North is up'); d.title = 'North is up';
  d.innerHTML = '<svg viewBox="0 0 24 40" width="24" height="40" aria-hidden="true"><text x="12" y="11" text-anchor="middle">N</text><path d="M12 14 4 38l8-5z" fill="#23303a"/><path d="M12 14l8 24-8-5z" fill="#fff" stroke="#23303a" stroke-width="1.2" stroke-linejoin="round"/></svg>'; return d; }; north.addTo(map);
const AREA = [[18.8605, 77.9335], [18.8855, 77.9655]];
map.fitBounds(AREA); map.setMaxBounds([[18.80, 77.86], [18.95, 78.03]]);
[['base', 300], ['sat', 320], ['contour', 335], ['survey', 340], ['sec', 400], ['net', 405], ['rail', 410], ['nh', 415], ['secroad', 417], ['marks', 610], ['sketch', 640]].forEach(([n, z]) => { map.createPane(n).style.zIndex = z; });
for (const p of ['base', 'sat', 'contour', 'net']) map.getPane(p).style.pointerEvents = 'none';
const G = {}; for (const k of ['water', 'buildings', 'roads', 'rail', 'places', 'cont', 'net', 'netb', 'rail2', 'nh', 'marks', 'mine', 'sketch']) G[k] = L.layerGroup().addTo(map);
const cv = L.canvas({ pane: 'base', padding: .3 });
const say = t => { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(say.t); say.t = setTimeout(() => $('toast').hidden = true, 4500); };
const mid = f => { const b = L.geoJSON(f).getBounds(); if (f.geometry.type === 'Point') return b.getCenter();
  if (f.geometry.type.endsWith('LineString')) { const ls = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates; const c = b.getCenter(); let best, bd = 1e9; ls.flat().forEach(([x, y]) => { const d = (x - c.lng) ** 2 + (y - c.lat) ** 2; if (d < bd) { bd = d; best = [y, x]; } }); return L.latLng(best); }
  return b.getCenter(); };


// ---------- base: only the ground itself ----------
const PLACES = [['Basara', 18.8843, 77.9523, 'town'], ['Godavari', 18.8716, 77.9637, 'river']];
const ll = a => a.map(([x, y]) => [y, x]);
let base = null, close = null;
function drawBase() { const o = { renderer: cv, interactive: false };
  base.water.forEach(w => L.polygon(w.map(ll), { ...o, stroke: false, fillColor: '#cfe6ee', fillOpacity: 1 }).addTo(G.water));
  [...base.roads].sort((a, b) => a[0] - b[0]).forEach(([c, r]) => L.polyline(ll(r), { ...o, color: ['#e6e8e9', '#d9dcde', '#c4c9cc', '#9aa2a6'][c], weight: [1, 1.5, 2.5, 4][c] }).addTo(G.roads));
  base.rail.forEach(r => { L.polyline(ll(r), { ...o, color: '#8b9296', weight: 3 }).addTo(G.rail); L.polyline(ll(r), { ...o, color: '#fff', weight: 1.5, dashArray: '7 7' }).addTo(G.rail); });
  buildings(); }
function buildings() { const z = map.getZoom() >= 15.5; if (!base || z === close) return; close = z; G.buildings.clearLayers(); if (z) base.bld.forEach(b => L.polygon(ll(b), { renderer: cv, interactive: false, stroke: false, fillColor: '#e9ebec', fillOpacity: 1 }).addTo(G.buildings)); }
map.on('zoomend', buildings);
// ---------- labels: the most important one wins where two would overlap; a zone falls back to its code, then hides ----------
const tag = (group, at, text, cls, rank, { short = '', color = '', side = 'center' } = {}) => { const t = el('span', { className: 'tag ' + cls }, text); Object.assign(t.dataset, { full: text, short, rank }); if (color) t.style.setProperty('--c', color);
  const m = L.marker(at, { interactive: false, keyboard: false, icon: L.divIcon({ className: '', iconSize: [0, 0] }) }).bindTooltip(t, { permanent: true, direction: side, className: 'lab', offset: { right: [8, 0], left: [-8, 0], top: [0, -8], bottom: [0, 8] }[side] || [0, 0] }).addTo(group); t.place = () => m.getTooltip().update(); tidy(); };
let tidying = 0;
const tidy = () => { cancelAnimationFrame(tidying); tidying = requestAnimationFrame(() => { const kept = [], hit = b => kept.some(k => b.left < k.right + 3 && b.right > k.left - 3 && b.top < k.bottom + 2 && b.bottom > k.top - 2);
  [...document.querySelectorAll('#map .tag')].sort((a, b) => a.dataset.rank - b.dataset.rank).forEach(t => { t.style.visibility = 'hidden';
    for (const text of [t.dataset.full, t.dataset.short]) { if (!text) continue; if (t.textContent !== text) { t.textContent = text; t.place(); } const b = t.getBoundingClientRect(); if (!hit(b)) { kept.push(b); t.style.visibility = ''; break; } } }); }); };
map.on('zoomend moveend', () => { tidy(); clearTimeout(tidy.t); tidy.t = setTimeout(tidy, 320); }); // again once the zoom has settled
for (const [n, a, o, k] of PLACES) tag(G.places, [a, o], n, k, 0);
const ownImage = L.imageOverlay('satellite.jpg', [[18.832, 77.895], [18.915, 78.0]], { pane: 'sat' }).on('error', () => say('The satellite image did not load. Reopen the page to try again.')).addTo(map);

// ---------- opacity, remembered in this browser ----------
let opac = {}; try { opac = JSON.parse(localStorage.getItem('basara-opacity')) || {}; } catch {}
// Set LAYER_OPACITY to true to bring back a slider on every layer.
const LAYER_OPACITY = false, faded = k => k === 'sat' || LAYER_OPACITY;
const getO = k => faded(k) && Number.isFinite(opac[k]) ? opac[k] : 100;
let lightBase = false; // a Google road map or terrain behind the layers: labels then keep their dark text
const setO = (k, v) => { map.getPane(k).style.opacity = v / 100; if (k === 'sat') document.body.classList.toggle('sat', v >= 45 && !lightBase); };
const slider = (k, name) => { if (!faded(k)) return null; const out = el('span', { className: 'pc' }, getO(k) + '%'); const i = el('input', { type: 'range', min: 0, max: 100, step: 5, value: getO(k), ariaLabel: name + ' opacity', oninput: () => { opac[k] = +i.value; out.textContent = i.value + '%'; setO(k, +i.value); try { localStorage.setItem('basara-opacity', JSON.stringify(opac)); } catch {} } }); setO(k, getO(k)); return el('div', { className: 'op', title: 'Opacity' }, i, out); };

// ---------- one palette for every layer. STYLE can be 'vivid', 'pastel' or 'muted'. ----------
// nhLine and railLine are strokes from bottom to top: [colour, width, opacity, dash]. next colours new layers in turn.
const STYLE = 'vivid';
const C = {
  vivid: { nh: '#ee4f37', rail: '#7a4fd0', road: '#ffffff', casing: '#23303a', bank: '#2bb3e6', bld: '#ffb84d', mark: '#0f7f8c', ring: '#ffffff', sketch: '#ff8f1f',
    nhLine: [['#23303a', 5.5, .6], ['#ffffff', 4.5, 1], ['#ee4f37', 3, 1]], railLine: [['#23303a', 9, .6], ['#ffffff', 7.5, 1], ['#7a4fd0', 5, 1], ['#ffffff', 1.8, 1, '8 9']],
    sectors: ['#e5488f', '#f5bf2b', '#14b8a6', '#3b82e0'], depts: ['#e0523f', '#f0952b', '#e5629f', '#2fa4dc', '#9a5bd0', '#c9762f', '#7da834', '#dfb21f', '#18a596', '#d13f68', '#4a67d6', '#5f9e3a', '#b0489f', '#1f8fb5', '#7566e0', '#a8672a'], survey: '#ffe14d', next: ['#6fae3c', '#a55fd1', '#f0884a', '#2c9fb8', '#d9558b', '#b99a1c'], shape: '#ffffff' },
  pastel: { nh: '#f4a896', rail: '#c3b1e6', road: '#fff6e0', casing: '#4b5060', bank: '#a5d8ec', bld: '#f3c583', mark: '#a6e0c4', ring: '#3a4a52', sketch: '#f7b7cf',
    nhLine: [['#4b5060', 4.5, .85], ['#f4a896', 3, 1]], railLine: [['#4b5060', 7, .85], ['#c3b1e6', 5, 1], ['#4b5060', 1.8, 1, '8 9']],
    sectors: ['#f3b8cc', '#f2d98a', '#9fdcd8', '#a9c4ee'], depts: ['#f0a9a9', '#f6cf9c', '#f3b8cc', '#a9d8ea', '#dcb5e2', '#f5c3a0', '#c9d3a2', '#f2e2a0', '#9fcfd0', '#e6a8c0', '#aeb6e8', '#b9d99a', '#d9b0d6', '#a5cfe0', '#c2b8ee', '#e0bf9c'], survey: '#f7ecae', next: ['#b9d99a', '#dcb5e2', '#f5c3a0', '#c9d3a2', '#e8b4a8', '#b7cfd9'], shape: '#4b5060' },
  muted: { nh: '#b5533c', rail: '#2f3a45', road: '#fbf6ec', casing: '#5b5348', bank: '#7fb0bd', bld: '#c9a978', mark: '#1f4e5f', ring: '#fbf6ec', sketch: '#d9a441',
    nhLine: [['#5b5348', 5, .55], ['#fbf6ec', 4, 1], ['#b5533c', 2.5, 1]], railLine: [['#fbf6ec', 6.5, .8], ['#2f3a45', 4.5, 1], ['#fbf6ec', 2, 1, '8 9']],
    sectors: ['#7a5670', '#b98a3e', '#4f7480', '#5a6b8c'], depts: ['#a8564a', '#b98a3e', '#9a6078', '#4f7f94', '#7a5670', '#a9714a', '#6f7f4f', '#8f7a3a', '#47747a', '#94506a', '#5a6b8c', '#5f7a4a', '#80527a', '#3f7088', '#655f90', '#86603c'], survey: '#e8d9a0', next: ['#6f7f4f', '#9a6a5a', '#8a7f5c', '#54786a'], shape: null },
}[STYLE];

// ---------- landmarks: name, lat, lng, label side, exact?, where the point comes from ----------
const MP = 'Placed from the temple master plan, traced to within about 10 m.', CP = 'Approximate, it may be 50 m or more off. Placed from the marker on the Concept Plan landmarks slide.';
const MARKS = [['Sri Gnana Saraswathi Temple', 18.87802, 77.9561, 'left', 1, MP], ['Godavari Pushkar Ghat', 18.86848, 77.96127, 'left', 1, 'Placed from the ghat image in the zones plan, traced to within about 20 m.'],
['Basara bus stand', 18.88072, 77.95278, 'left', 0, CP + ' Another slide puts it about 120 m further north.'], ['Basar Railway Station', 18.8658, 77.9389, 'bottom', 1, 'Position from Overture Maps.'],
['Maharshi Vyas Cave', 18.87895, 77.95554, 'right', 1, MP], ['Haritha Hotel', 18.87965, 77.95598, 'top', 1, MP], ['Post office', 18.87894, 77.95338, 'left', 0, CP],
['Dattatreya Swami Temple', 18.88374, 77.95654, 'right', 0, CP], ['Paapahareshwara Temple', 18.8875, 77.95688, 'right', 0, CP],
['Godavari road bridge', 18.86305, 77.95895, 'right', 1, 'Mid-point of the bridge in Overture Maps.'], ['Godavari railway bridge', 18.86025, 77.95765, 'left', 1, 'Mid-point of the bridge in Overture Maps.'],
['RGUKT Basara (IIIT)', 18.8819, 77.9212, 'top', 1, 'Middle of the campus as seen on the satellite image.']];
let routes = null;
const ROUTE_AT = { nh: [[18.86675, 77.9442], [18.87773, 77.9283], [18.8518, 77.96657]], rail: [[18.86409, 77.9464], [18.85908, 77.9604], [18.8689, 77.922]] };
const line = (k, g, title, note) => { g.clearLayers(); if (!routes) return; const pts = routes[k].map(ll), color = C[k];
  C[k + 'Line'].forEach(([c, weight, opacity, dashArray]) => L.polyline(pts, { pane: k, interactive: false, color: c, weight, opacity, dashArray, lineCap: dashArray ? 'butt' : 'round' }).addTo(g));
  ROUTE_AT[k].forEach((at, n) => tag(g, at, k === 'nh' ? 'NH 161BB' : 'Railway line', 'route', 1 + n, { color }));
  L.polyline(pts, { pane: k, color, weight: 18, opacity: 0 }).bindTooltip(title, { sticky: true }).on('click', e => { if (tool) return; L.DomEvent.stop(e); card(el('h3', {}, title), el('p', { className: 'hint' }, note)); }).addTo(g); };
const drawMarks = () => { G.marks.clearLayers(); MARKS.forEach(([n, a, o, side, exact, note], i) => { L.circleMarker([a, o], { pane: 'marks', radius: 6.5, color: C.ring, weight: 2, fillColor: C.mark, fillOpacity: 1, dashArray: exact ? null : '3 3' })
  .bindTooltip(n).on('click', e => { if (tool) return; L.DomEvent.stop(e); card(el('h3', {}, n), el('p', { className: 'hint' }, note), gmap({ lat: a, lng: o })); }).addTo(G.marks); tag(G.marks, [a, o], n, 'mark', i < 4 ? 10 + i : 40 + i, { side }); }); };
// roads, river banks and building outlines from the base data, drawn over the satellite image
const ncv = L.canvas({ pane: 'net', padding: .3 }), EDGE = [77.9001, 77.9899, 18.8451, 18.9049];
const cut = ([x, y]) => x < EDGE[0] || x > EDGE[1] || y < EDGE[2] || y > EDGE[3];
const drawNet = () => { G.net.clearLayers(); drawNet.b = null; if (!base) return; const o = { renderer: ncv, interactive: false };
  base.water.flat().forEach(ring => ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; if (!(cut(p) && cut(q))) (drawNet.w ||= []).push(ll([p, q])); }));
  L.polyline(drawNet.w || [], { ...o, color: C.bank, weight: 2 }).addTo(G.net); drawNet.w = null;
  const by = [0, 1, 2, 3].map(c => base.roads.filter(r => r[0] === c).map(r => ll(r[1])));
  by.forEach((g, c) => L.polyline(g, { ...o, color: C.casing, weight: [2.2, 3, 4.2, 5.4][c], opacity: .75 }).addTo(G.net));
  by.forEach((g, c) => L.polyline(g, { ...o, color: C.road, weight: [1, 1.6, 2.6, 3.4][c] }).addTo(G.net)); netBuildings(); };
// Building outlines are no longer drawn over the map (taken off at Sanketh's request, 23 December 2026).
const netBuildings = () => { G.netb.clearLayers(); drawNet.b = false; };
// ---------- contour lines every 5 m, from the Copernicus 30 m elevation model; every 25 m is drawn thicker and named ----------
let contours = null; const ccv = L.canvas({ pane: 'contour', padding: .3 }), CONT = '#d07a34';
const drawContours = () => { G.cont.clearLayers(); if (!contours) return; const o = { renderer: ccv, interactive: false }, idx = lev => lev % 25 === 0;
  [false, true].forEach(big => { const g = contours.lines.filter(([lev]) => idx(lev) === big).map(([, c]) => ll(c)); L.polyline(g, { ...o, color: '#2a1606', weight: big ? 3.6 : 2.4, opacity: .3 }).addTo(G.cont); L.polyline(g, { ...o, color: CONT, weight: big ? 2.2 : 1.4, opacity: 1 }).addTo(G.cont); });
  contours.lines.filter(([lev, c]) => idx(lev) && c.length > 30).forEach(([lev, c]) => tag(G.cont, ll([c[c.length >> 1]])[0], lev + ' m', 'contour', 75)); };
// ---------- old survey map: one sub-layer per kind of feature, named after the signs in the map's own key ----------
const OLD = 'From the old Kasba Basar survey map (about 1925-26, with corrections up to the 1980s).', OFF = 'Lined up with roads, the railway, rivers and the tank. Usually within about 45 m in the south and 60 m in the north. Not proof of present boundaries or ownership.';
const oldNote = (...t) => [...t, OLD, OFF].filter(Boolean).map(x => el('p', { className: 'hint', style: 'margin-top:8px' }, x));
let survey = null; const sv = {}, svg = k => sv[k] ||= L.layerGroup().addTo(map);
const scv = L.canvas({ pane: 'survey', padding: .3 });
const oldCard = (title, note, at) => e => { if (tool) return; L.DomEvent.stop(e); card(el('h3', {}, title), ...oldNote(note), ...(at ? [gmap(at)] : [])); };
const oldLine = (g, pts, o, title, note, area) => { const f = area ? L.polygon : L.polyline; f(pts, { renderer: scv, interactive: false, fill: false, color: C.casing, weight: o.weight + 2.5, opacity: .6 }).addTo(g);
  f(pts, { renderer: scv, fill: false, ...o }).bindTooltip(title, { sticky: true }).on('click', oldCard(title, note)).addTo(g); };
const oldLines = (g, kind, o, note, title) => (survey.lines[kind] || []).forEach(([n, pts]) => oldLine(g, ll(pts), o, title || n, note));
const centre = r => L.latLngBounds(ll(r)).getCenter(), half = r => ll([r[r.length >> 1]])[0];
const W = { tank: '#1f6fd6', river: '#0b4fa8', stream: '#35c7f0', hill: '#b5793a', track: '#ffd9a0', village: '#ff8a3d' };
const NALA = 'A stream or small tributary, joined up as the old map shows it.';
const OLDF = {
  oldedge: ['Village boundary', C.survey, g => { survey.edge.forEach(([out, ...inner]) => { oldLine(g, ll(out), { color: C.survey, weight: 3.5 }, 'Basar village boundary', 'The outer edge of the surveyed land of Kasba Basar, one continuous line.', true);
    inner.forEach(r => { oldLine(g, ll(r), { color: '#ffffff', weight: 2.5, dashArray: '6 6' }, 'Rankapur village land', 'Not part of Basar. The map writes "land of mouza Rankapur" here, in Marathi and Urdu. This is probably the present Renukapur. Basar surrounds it.', true); tag(g, centre(r), 'Rankapur village land (not Basar)', 'plot', 49); }); }); }],
  oldsite: ['Old village site', W.village, g => { oldLine(g, ll(survey.village), { color: W.village, weight: 2.5, fill: true, fillColor: W.village, fillOpacity: .2 }, 'Old village site', 'Marked gaothan on the map: the built-up village at the time.', true); tag(g, centre(survey.village), 'Old village site', 'plot', 51); }],
  oldtank: ['Tanks and ponds', W.tank, g => { survey.tanks.forEach(([n, p], i) => { oldLine(g, ll(p), { color: '#ffffff', weight: 1.5, fill: true, fillColor: W.tank, fillOpacity: .65 }, n, n === 'Tank' ? 'Shown with the sign for a tank (talav).' : n === 'Pond' ? 'A small walled pond with water lines inside.' : 'Marked kunta on the map.', true); tag(g, centre(p), n, 'water', 50 + i); }); oldLines(g, 'bund', { color: C.bld, weight: 3 }, 'The raised bank that holds the main tank.'); }],
  oldriver: ['River Godavari', W.river, g => { oldLine(g, ll(survey.river), { color: W.river, weight: 2, fill: true, fillColor: W.river, fillOpacity: .3 }, 'River Godavari', 'The outline is the present river, from Overture Maps and, towards the edges of the map, the satellite image. The bank drawn on the old map is typically within about 40 m of it.', true); }],
  oldstream: ['Streams (nala)', W.stream, g => { oldLines(g, 'stream', { color: W.stream, weight: 2.5 }, NALA); survey.lines.stream.filter(l => l[1].length > 25).forEach(l => tag(g, half(l[1]), 'Stream', 'water', 60)); }],
  oldrail: ['Railway', C.rail, g => oldLines(g, 'rail', { color: C.rail, weight: 3.5 }, 'Shown with the sign for a railway. Between the two halves of the sheet the old line is missing for about 1.5 km, so that part follows the present track.', 'Railway on the old map')],
  oldroad: ['Roads', '#ffffff', g => oldLines(g, 'road', { color: '#ffffff', weight: 3 }, 'Shown with two solid lines, the sign for a road. Drawn only where the map shows it.')],
  oldtrack: ['Cart tracks and footpaths', W.track, g => { oldLines(g, 'track', { color: W.track, weight: 2.5, dashArray: '9 6' }, 'Shown with two dashed lines, the sign for a cart track.'); oldLines(g, 'path', { color: W.track, weight: 2, dashArray: '2 6' }, 'Shown with one dashed line, the sign for a footpath.'); }],
  oldhill: ['Hills', W.hill, g => survey.hills.forEach(h => oldLine(g, ll(h), { color: W.hill, weight: 1.5, dashArray: '4 4', fill: true, fillColor: W.hill, fillOpacity: .35 }, 'Hill', 'Shown with the sign for a hill (dongar). The outline is only a rough extent.', true))],
  oldtemple: ['Shiva temple', '#e23b3b', g => { const [x, y] = survey.temple; L.circleMarker([y, x], { pane: 'marks', radius: 6.5, color: '#ffffff', weight: 2, fillColor: '#e23b3b', fillOpacity: 1 }).bindTooltip('Shiva temple').on('click', oldCard('Shiva temple', 'The old map has a temple sign here by the river, in survey number 309, without a name. It is not the Gnana Saraswathi Temple, which stands about 1.1 km away.', { lat: y, lng: x })).addTo(g); tag(g, [y, x], 'Shiva temple', 'mark', 55, { side: 'right' }); }],
};
const oldSub = k => [k, OLDF[k][0], OLDF[k][1], true, () => { const g = svg(k); g.clearLayers(); if (survey) OLDF[k][2](g); }, () => svg(k).clearLayers()];
svg('plots'); svg('nums');
const drawPlots = () => { sv.plots.clearLayers(); sv.nums.clearLayers(); if (!survey) return;
  survey.plots.forEach(p => L.polygon(ll(p.r), { renderer: scv, color: C.survey, weight: 1.1, opacity: .9, fillColor: C.survey, fillOpacity: .05 }).on('click', e => { if (tool) return; L.DomEvent.stop(e); const [x, y] = p.c;
    card(el('h3', {}, p.n ? 'Survey number ' + p.n : 'Survey plot'), ...oldNote(p.n ? `The number is read from the handwriting on the scan. About ${p.a} acres as traced.` : 'The number could not be read with confidence.' + ` About ${p.a} acres as traced.`), gmap({ lat: y, lng: x })); }).addTo(sv.plots)); plotNums(); };
// plot numbers: only those in view, and only close enough to read
const plotNums = () => { sv.nums.clearLayers(); if (!survey || !live2.oldplots || map.getZoom() < 15.5) return; const b = map.getBounds();
  survey.plots.forEach(p => { if (p.n && b.contains([p.c[1], p.c[0]])) tag(sv.nums, [p.c[1], p.c[0]], p.n, 'plot', 70); }); };
map.on('zoomend moveend', plotNums);
// Main layers. Add another { id, name, layers: [...] } here for the next one; layers people add join one by its name.
// A sub-layer is [key, name, colour, on at start, show, hide]. A branch is { name, colour, layers: [...] }, folded at start.
const SECTORS = [['Basara Temple', [['1A', 'Main Temple'], ['1B', 'Temple outside premises'], ['1C', 'Guest Houses']]],
  ['Godavari Ghat', [['2A', 'Main Ghat'], ['2B', 'Public Ghats'], ['2C', 'VIP Ghat (new)']]],
  ['Road Network', [['3A', 'Ghat to Temple Road, with helipad'], ['3B', 'Other connecting roads'], ['3C', 'National Highway 161BB']]],
  ['Parking Areas', [['4A', 'VIP parking'], ['4B', 'Temple side parking'], ['4C', 'Railway station side parking'], ['4D', 'Buffer parking area']]]];
let sectors = null; const secG = {};
const drawSector = (z, code, title) => { const g = secG[code] ||= L.layerGroup().addTo(map), color = code === '3C' ? C.nh : C.sectors[z]; g.clearLayers(); if (!sectors) return;
  sectors.features.filter(f => f.properties.code === code).forEach(f => { const p = f.properties, road = f.geometry.type.includes('Line');
    const pane = road ? 'secroad' : 'sec'; // zone roads: one thin line, the same width everywhere, on top of the town roads and the highway they follow
    L.geoJSON(f, { pane, interactive: false, smoothFactor: .5, style: road ? { color, weight: 2.5, opacity: 1 } : { color: STYLE === 'vivid' ? '#ffffff' : C.casing, weight: 4.5, opacity: .9, fill: false } }).addTo(g);
    L.geoJSON(f, { pane, style: road ? { color, weight: 16, opacity: 0 } : { color, weight: 2.5, fillColor: color, fillOpacity: .3 } }).addTo(g) // for a road, an unseen wider line that is easy to click
      .on('click', e => { if (tool) return; L.DomEvent.stop(e); card(el('h3', {}, code + ' ' + title), el('p', { className: 'hint' }, [p.name !== title && p.name + '.', p.stated ? `${p.stated} in the zones plan.` : p.ac ? `About ${p.ac} acres as traced.` : p.m ? `About ${(p.m / 1000).toFixed(1)} km.` : '', p.conflict].filter(Boolean).join(' ')), el('p', { className: 'hint', style: 'margin-top:8px' }, road ? 'Route from the zones plan of 7 October 2026, drawn on the map\'s own road line. Not a survey.' : 'Traced from the zones plan of 7 October 2026, to about 10 to 20 m. Not a survey.')); });
    tag(g, mid(f), code + ' ' + (p.name.startsWith('Helipad') ? 'Helipad' : title.split(',')[0]), 'zone', 30 + z, { short: code, color }); }); };
// Temporary works: one empty layer per department, ready for KML, coordinates or drawing. Their ids stay the same, so saved items stay attached.
const WORKS = 'Temporary works by departments', DEPTS = [['fire', 'Fire and Disaster Management'], ['rtc', 'Road Transport Corporation'], ['cdpo', 'Child Development Project Office'], ['rws', 'Rural Water Supply'], ['pre', 'Panchayat Raj Engineering'],
  ['revenue', 'Revenue'], ['rb', 'Roads and Buildings'], ['endowments', 'Endowments'], ['irrigation', 'Irrigation'], ['medical', 'Medical and Health'], ['police', 'Police'],
  ['dpo', 'District Panchayat Office'], ['transport', 'Transport Department'], ['fisheries', 'Fisheries'], ['tfiber', 'T-Fiber'], ['veterinary', 'Veterinary and Animal Husbandry']];
const FIXED = Object.fromEntries(DEPTS.map(([k, name], i) => ['dept-' + k, { name, group: WORKS, color: C.depts[i], at: String(i).padStart(2, '0'), fixed: true }]));
const GROUPS = [{ id: 'existing', name: 'Core geographical features', layers: [
['nh', 'National Highway 161BB', C.nh, true, () => line('nh', G.nh, 'National Highway 161BB', 'Line from Overture Maps road data, usually within about 10 m of the road. The number NH-161BB is from your zones plan; the Concept Plan writes it as NH161B.'), () => G.nh.clearLayers()],
['rail', 'Railway line', C.rail, true, () => line('rail', G.rail2, 'Railway line', 'Line from Overture Maps, usually within about 10 m of the track. It is a single centre line, not each track.'), () => G.rail2.clearLayers()],
['contours', 'Contours every 5 m', CONT, false, () => drawContours(), () => G.cont.clearLayers()],
['net', 'Roads and boundaries', '#9aa2a6', true, () => drawNet(), () => { G.net.clearLayers(); G.netb.clearLayers(); drawNet.b = null; }],
['marks', 'Landmarks', C.mark, true, () => drawMarks(), () => G.marks.clearLayers()]] },
{ id: 'survey', name: 'Survey map layer', layers: [
  oldSub('oldedge'),
  ['oldplots', 'Survey plots and numbers', C.survey, true, () => drawPlots(), () => { sv.plots.clearLayers(); sv.nums.clearLayers(); }],
  ...Object.keys(OLDF).slice(1).map(oldSub)] },
{ id: 'sectors', name: 'Sectors for interdepartmental coordination', layers: SECTORS.map(([name, zones], z) => ({ name: `${z + 1}. ${name}`, color: C.sectors[z], layers: zones.map(([code, t]) => [code, code + ' ' + t, null, true, () => drawSector(z, code, t), () => secG[code]?.clearLayers()]) })) },
{ id: 'works', name: 'Temporary works by departments', layers: [] }];
const leaves = l => Array.isArray(l) ? [l] : l.layers.flatMap(leaves);
const BUILT = GROUPS.flatMap(leaves), live2 = {}; // live2: which built-in layers are showing now
map.on('zoomend', netBuildings);

// ---------- detail card ----------
const card = (...k) => { $('card').replaceChildren(el('button', { className: 'x', type: 'button', ariaLabel: 'Close', onclick: () => $('card').hidden = true }, '×'), ...k); $('card').hidden = false; $('card').scrollTop = 0; };
const svLink = c => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${(+c.lat).toFixed(6)}%2C${(+c.lng).toFixed(6)}`;
const gmap = c => el('a', { href: `https://www.google.com/maps?q=${(+c.lat).toFixed(6)},${(+c.lng).toFixed(6)}`, target: '_blank', rel: 'noopener', style: 'color:var(--act);font-size:15px' }, 'Open this spot in Google Maps');

// ---------- layers and saved data ----------
const on = { mine: new Set() }, seen = new Set(Object.keys(FIXED)); let target = null, layers = { ...FIXED }, parts = {}, feats = {}, db = null, live = false, open = null;
const BAG = { layers: () => layers, parts: () => parts, features: () => feats };
const local = (c, id, v) => { const b = BAG[c](); v ? b[id] = v : delete b[id]; minePanel(); drawMine(); };
const store = { async set(c, id, v) { if (db) await db.doc(c + '/' + id).set(v); else local(c, id, v); }, async del(c, id) { if (db) await db.doc(c + '/' + id).delete(); else local(c, id, null); } };
const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fail = e => say(e?.code === 'quota_exceeded' ? 'Storage for this map is full. Delete a layer and try again.' : e?.code === 'invalid_argument' ? 'Not saved. You may only have view access to this map.' : 'Not saved. Check your connection and try again.');
const featuresOf = id => { const a = Object.entries(feats).filter(([, f]) => f.layer === id).map(([k, f]) => ({ type: 'Feature', id: k, properties: { name: f.name, note: f.note }, geometry: f.geometry }));
  Object.values(parts).filter(p => p.layer === id).sort((x, y) => x.i - y.i).forEach(p => { try { a.push(...JSON.parse(p.json)); } catch {} }); return a; };
const paneOf = id => { const k = 'u_' + id; if (!map.getPane(k)) { map.createPane(k).style.zIndex = 430; setO(k, getO(k)); } return k; };
function drawMine() { G.mine.clearLayers(); for (const id in layers) { if (!on.mine.has(id)) continue; const l = layers[id];
  for (const f of featuresOf(id)) { try { if (C.shape) L.geoJSON(f, { pane: paneOf(id), interactive: false, filter: x => !/Point/.test(x.geometry?.type), style: { color: C.shape, weight: 5.5, opacity: .8, fill: false } }).addTo(G.mine);
    L.geoJSON(f, { pane: paneOf(id), style: x => /Point/.test(x.geometry?.type) ? {} : { color: l.color, weight: 3, fillColor: l.color, fillOpacity: .4 }, pointToLayer: (_, c) => L.circleMarker(c, { pane: paneOf(id), radius: 6.5, color: C.ring, weight: 2, fillColor: l.color, fillOpacity: 1 }) })
    .on('click', e => { if (tool) return; L.DomEvent.stop(e); showMine(id, f); }).bindTooltip(el('span', {}, f.properties?.name || l.name), { sticky: true }).addTo(G.mine); } catch {} } } }
function showMine(id, f) { const l = layers[id]; let del = null;
  if (f.id && feats[f.id]) { let a = 0; del = el('button', { type: 'button', className: 'bad', onclick: async () => { if (!a) { a = 1; del.textContent = 'Confirm delete'; return; } try { await store.del('features', f.id); $('card').hidden = true; } catch (e) { fail(e); } } }, 'Delete item'); }
  card(el('h3', {}, f.properties?.name || l.name), el('p', { className: 'hint' }, l.name), f.properties?.note ? el('p', { style: 'white-space:pre-wrap' }, String(f.properties.note)) : null, gmap(mid(f)), del ? el('div', { style: 'margin-top:10px' }, del) : null); }
async function dropLayer(id) { try { for (const [k, f] of Object.entries(feats)) if (f.layer === id) await store.del('features', k); for (const [k, p] of Object.entries(parts)) if (p.layer === id) await store.del('parts', k); await store.del('layers', id); say('Layer deleted.'); } catch (e) { fail(e); } }
async function newLayer(name) { const id = nid(); seen.add(id); on.mine.add(id); open = id; const g = groupName(); layers[id] = { name, group: g, color: $('lcol').value }; await store.set('layers', id, { name: name.slice(0, 80), group: g, color: $('lcol').value, at: new Date().toISOString() }); reveal(id); return id; }
const row = (name, color, checked, change, cls = '') => { const i = el('input', { type: 'checkbox', role: 'switch', checked, onchange: () => change(i.checked) }); return el('label', { className: 'row ' + cls }, color ? el('span', { className: 'sw', style: 'background:' + color }) : null, el('span', { className: 'n' }, name), i); };

// ---------- the panel: main layers, each with its sub-layers ----------
// A main switch turns everything under it on or off together. Each sub-layer can also be switched by itself, whatever its main switch says.
const panel = new Map();
// One foldable switch with things under it. ids() names the layers people added to it; changed() tells the switch above.
function branch(name, color, kids, cls, isOpen, changed, start = true) { const b = { on: start, open: isOpen, kids: [], ids: () => [] };
  const subs = el('div', { className: 'subs' }), fold = el('button', { type: 'button', className: 'fold', ariaLabel: 'Show or hide the list under ' + name, onclick: () => { b.open = !b.open; paint(); } });
  const sw = row(name, color, start, v => { if (v && cls === 'main') b.open = true; $('card').hidden = true; b.set(v); minePanel(); drawMine(); changed(); }, cls), paint = () => { subs.hidden = !b.open; fold.setAttribute('aria-expanded', b.open); sw.querySelector('input').checked = b.on; };
  b.show = () => { b.open = true; paint(); };
  b.set = v => { b.on = v; b.kids.forEach(k => k.set(v)); b.ids().forEach(id => v ? on.mine.add(id) : on.mine.delete(id)); paint(); };
  b.sync = () => { const a = [...b.kids.map(k => k.on), ...b.ids().map(id => on.mine.has(id))]; if (a.every(Boolean)) b.on = true; else if (!a.some(Boolean)) b.on = false; paint(); changed(); }; // all on or all off shows on the switch above
  for (const l of kids) { if (!Array.isArray(l)) { const k = branch(l.name, l.color, l.layers, 'sector', false, () => b.sync(), start); b.kids.push(k); subs.append(k.node); continue; }
    const [k, n, c, first, show, hide] = l, op = slider(k, n), begin = first && start, leaf = LEAF[k] = { on: false, set(v) { leaf.on = v; box.querySelector('input').checked = v; if (op) op.hidden = !v; if (v === !!live2[k]) return; live2[k] = v; v ? show() : hide(); tidy(); }, turn(v) { leaf.set(v); b.sync(); } };
    const box = row(n, c, begin, v => { $('card').hidden = true; leaf.turn(v); }); b.kids.push(leaf); if (op) op.hidden = !begin; subs.append(el('div', { className: 'item' }, box, op)); if (begin) leaf.set(true); }
  b.subs = subs; b.node = el('section', { className: cls }, el('div', { className: 'head' }, fold, sw), subs); paint(); return b; }
const LEAF = {}, START = 'Core geographical features'; // START is the only main layer that is on when the map opens; the others start off and folded
function group(name, kids = []) { if (panel.has(name)) return panel.get(name);
  const first = name === START, g = branch(name, null, kids, 'main', first, () => {}, first); g.name = name; g.ids = () => Object.keys(layers).filter(id => groupFor(id) === g); g.mine = el('div'); g.subs.append(g.mine); panel.set(name, g); $('groups').append(g.node); return g; }
// adding something to a layer switches that layer on and unfolds its list
const reveal = id => { on.mine.add(id); const g = groupFor(id); g.show(); g.sync(); minePanel(); drawMine(); };
const RENAMED = { 'Existing features': 'Core geographical features' }; // items saved under an old main layer name follow the new one
const groupFor = id => { const g = layers[id].group || 'Added layers'; return group(RENAMED[g] || g); };
GROUPS.forEach(g => group(g.name, g.layers));
$('satop').append(slider('sat', 'Base map'));
function minePanel() { const ids = Object.keys(layers).sort((a, b) => (layers[a].at || '') < (layers[b].at || '') ? -1 : 1), by = new Map([...panel.values()].map(g => [g, []]));
  for (const id of ids) { const l = layers[id], g = groupFor(id); if (!by.has(g)) by.set(g, []); let armed = 0;
    const del = el('button', { type: 'button', className: 'bad', onclick: () => { if (!armed) { armed = 1; del.textContent = 'Confirm'; setTimeout(() => { armed = 0; del.textContent = 'Delete'; }, 4000); } else dropLayer(id); } }, 'Delete');
    const file = el('button', { type: 'button', onclick: () => { target = id; $('file').click(); } }, 'File');
    const edit = el('div', { className: 'acts', hidden: open !== id }, ...[['Point', 'Point'], ['Line', 'LineString'], ['Area', 'Polygon']].map(([t, k]) => el('button', { type: 'button', onclick: () => drawInto(id, k) }, t)), l.fixed ? file : del);
    by.get(g).push(el('div', { className: 'item' }, row(l.name, l.color, on.mine.has(id), v => { v ? on.mine.add(id) : on.mine.delete(id); g.sync(); drawMine(); minePanel(); }), on.mine.has(id) ? slider(paneOf(id), l.name) : null, l.fixed ? el('button', { type: 'button', className: 'plus', ariaLabel: 'Add to ' + l.name, title: 'Add to ' + l.name, ariaExpanded: String(open === id), onclick: () => { open = open === id ? null : id; minePanel(); } }, open === id ? '−' : '+') : el('button', { type: 'button', className: 'more', onclick: () => { open = open === id ? null : id; minePanel(); } }, open === id ? 'Close' : 'Edit'), edit)); }
  for (const [g, rows] of by) { g.mine.replaceChildren(...rows); if (!rows.length && !GROUPS.some(x => x.name === g.name)) { g.node.remove(); panel.delete(g.name); } } }
const groupName = () => ($('lgroup').value || $('lnew').value.trim().slice(0, 60) || 'Added layers');
const groupPick = () => { $('lnewf').hidden = !!$('lgroup').value; };
async function connect() { db = window.claude?.use ? await window.claude.use('db').catch(() => null) : null;
  if (!db) { $('dbmsg').textContent = 'Layers you add here stay only until you close the page.'; return; }
  const late = setTimeout(() => { if (!live) $('dbmsg').textContent = 'Saved layers are slow to load. They will appear when the connection returns.'; }, 10000);
  for (const c of ['layers', 'parts', 'features']) db.collection(c).limit(1000).onSnapshot(s => { const b = BAG[c](); for (const k in b) delete b[k]; if (c === 'layers') Object.assign(b, FIXED); s.docs.forEach(d => { b[d.id] = { ...d.data() }; if (c === 'layers' && !seen.has(d.id)) { seen.add(d.id); if (groupFor(d.id).name === START) on.mine.add(d.id); } });
    if (!s.metadata.fromCache) { live = true; clearTimeout(late); $('dbmsg').textContent = ''; } minePanel(); drawMine(); }, () => { clearTimeout(late); $('dbmsg').textContent = 'Saved layers could not be loaded. Reopen the page to try again.'; }); }

// ---------- drawing ----------
let tool = null; // {type, pts, done}
const stop = () => { tool?.end?.(); tool = null; G.sketch.clearLayers(); $('draw').hidden = true; map.doubleClickZoom.enable(); $('map').style.cursor = ''; };
const start = (type, text, done, meas) => { stop(); tool = { type, pts: [], done, text, meas }; map.doubleClickZoom.disable(); $('map').style.cursor = 'crosshair'; $('draw').hidden = false; $('card').hidden = true; sketch(); };
const areaOf = p => { const R = 6378137, r = Math.PI / 180, c = Math.cos(p[0].lat * r); let a = 0; p.forEach((q, i) => { const n = p[(i + 1) % p.length]; a += q.lng * n.lat - n.lng * q.lat; }); return Math.abs(a / 2) * (R * r) ** 2 * c; };
const lenOf = p => p.slice(1).reduce((s, q, i) => s + p[i].distanceTo(q), 0);
function sketch() { G.sketch.clearLayers(); const { type, pts, text, meas } = tool; const o = { pane: 'sketch', color: C.sketch, weight: 3, interactive: false };
  if (pts.length > 1) (type === 'Polygon' ? L.polygon(pts, { ...o, fillOpacity: .15 }) : L.polyline(pts, o)).addTo(G.sketch); pts.forEach(p => L.circleMarker(p, { ...o, radius: 5, fillColor: '#fff', fillOpacity: 1 }).addTo(G.sketch));
  let t = text; if (pts.length > 1 && type !== 'Point') { const l = lenOf(pts), a = pts.length > 2 ? areaOf(pts) : 0; t = l >= 1000 ? (l / 1000).toFixed(2) + ' km' : Math.round(l) + ' m'; if (a && (meas || type === 'Polygon')) t = (meas ? t + ' along, ' : '') + (a / 4046.86).toFixed(2) + ' ac enclosed'; }
  $('dtxt').textContent = t; $('dok').hidden = type === 'Point' || meas; $('dundo').hidden = type === 'Point'; $('dno').textContent = meas ? 'Close' : 'Cancel'; }
map.on('click', e => { if (!tool) { $('card').hidden = true; return; } if (tool.click) return tool.click(e); const last = tool.pts.at(-1); if (last && map.latLngToContainerPoint(last).distanceTo(e.containerPoint) < 4) return; tool.pts.push(e.latlng); if (tool.type === 'Point') { const d = tool.done; stop(); d([e.latlng]); } else sketch(); });
map.on('dblclick', () => { if (tool?.ok) return tool.ok(); if (tool && !tool.meas) $('dok').click(); });
map.on('mousemove', e => tool?.move?.(e));
$('dundo').onclick = () => { if (tool?.undo) return tool.undo(); tool.pts.pop(); sketch(); }; $('dno').onclick = stop;
$('dok').onclick = () => { if (tool?.ok) return tool.ok(); const { type, pts, done } = tool; if (pts.length < (type === 'Polygon' ? 3 : 2)) return say(type === 'Polygon' ? 'An area needs at least 3 points.' : 'A line needs at least 2 points.'); stop(); done(pts); };
const r6 = n => Math.round(n * 1e6) / 1e6;
function drawInto(id, type) { if (!layers[id]) return say('Create a layer first.'); reveal(id);
  start(type, { Point: 'Tap the map to place a point', LineString: 'Tap along the line, then Finish', Polygon: 'Tap the corners, then Finish' }[type], pts => { const c = pts.map(p => [r6(p.lng), r6(p.lat)]); const geometry = type === 'Point' ? { type, coordinates: c[0] } : type === 'LineString' ? { type, coordinates: c } : { type, coordinates: [[...c, c[0]]] };
    const n = el('input', { type: 'text', id: 'iname', maxLength: 120 }), t = el('textarea', { id: 'inote', rows: 2, maxLength: 1000 });
    L.geoJSON({ type: 'Feature', geometry, properties: {} }, { pane: 'sketch', style: { color: C.sketch }, pointToLayer: (_, q) => L.circleMarker(q, { pane: 'sketch', color: C.sketch }) }).addTo(G.sketch);
    card(el('h3', {}, 'New item on ' + layers[id].name), el('form', { onsubmit: async e => { e.preventDefault(); try { await store.set('features', nid(), { layer: id, name: n.value.trim(), note: t.value.trim(), geometry, at: new Date().toISOString() }); G.sketch.clearLayers(); $('card').hidden = true; minePanel(); say('Item saved.'); } catch (x) { fail(x); } } }, el('label', { className: 'f' }, 'Name', n), el('label', { className: 'f' }, 'Details', t), el('div', { className: 'seg' }, el('button', { className: 'go' }, 'Save item'), el('button', { type: 'button', onclick: () => { G.sketch.clearLayers(); $('card').hidden = true; } }, 'Discard')))); n.focus(); }); }

// ---------- folding menus in the panel (Map view, Measure): closed at first, then as the person left them ----------
const openSec = id => { const b = $(id), body = $(b.getAttribute('aria-controls')); return o => { b.setAttribute('aria-expanded', o); body.hidden = !o; try { localStorage.setItem('basara-open-' + id, o ? '1' : ''); } catch {} }; };
for (const id of ['fview', 'fmeasure']) { const set = openSec(id); let o = false; try { o = !!localStorage.getItem('basara-open-' + id); } catch {} set(o); $(id).onclick = () => set($(id).getAttribute('aria-expanded') !== 'true'); }

// ---------- measuring: true ground distances, areas and positions ----------
// Everything is worked out on the WGS84 ellipsoid, the earth model GPS uses, not on the screen, so a figure is the same at every zoom.
// Distances: Vincenty's formulae. Areas: an equal-area projection of the ellipsoid. Positions: latitude and longitude, and UTM.
const RAD = Math.PI / 180, WA = 6378137, WF = 1 / 298.257223563, WB = WA * (1 - WF), WE2 = WF * (2 - WF);
const geo = (p, q) => { // metres over the ground from p to q, and the bearing to set off on
  const L0 = (q.lng - p.lng) * RAD, U1 = Math.atan((1 - WF) * Math.tan(p.lat * RAD)), U2 = Math.atan((1 - WF) * Math.tan(q.lat * RAD));
  const sU1 = Math.sin(U1), cU1 = Math.cos(U1), sU2 = Math.sin(U2), cU2 = Math.cos(U2);
  let l = L0, it = 0, lp, sS, cS, S, c2A, c2M;
  do { const sl = Math.sin(l), cl = Math.cos(l); sS = Math.hypot(cU2 * sl, cU1 * sU2 - sU1 * cU2 * cl); if (!sS) return { m: 0, deg: 0 };
    cS = sU1 * sU2 + cU1 * cU2 * cl; S = Math.atan2(sS, cS); const sA = cU1 * cU2 * sl / sS; c2A = 1 - sA * sA; c2M = c2A ? cS - 2 * sU1 * sU2 / c2A : 0;
    const k = WF / 16 * c2A * (4 + WF * (4 - 3 * c2A)); lp = l; l = L0 + (1 - k) * WF * sA * (S + k * sS * (c2M + k * cS * (2 * c2M * c2M - 1))); } while (Math.abs(l - lp) > 1e-12 && ++it < 200);
  const u2 = c2A * (WA * WA - WB * WB) / (WB * WB), A = 1 + u2 / 16384 * (4096 + u2 * (-768 + u2 * (320 - 175 * u2))), B = u2 / 1024 * (256 + u2 * (-128 + u2 * (74 - 47 * u2)));
  const dS = B * sS * (c2M + B / 4 * (cS * (2 * c2M * c2M - 1) - B / 6 * c2M * (4 * sS * sS - 3) * (4 * c2M * c2M - 3)));
  return { m: WB * A * (S - dS), deg: (Math.atan2(cU2 * Math.sin(l), cU1 * sU2 - sU1 * cU2 * Math.cos(l)) / RAD + 360) % 360 }; };
// distance along the meridian from the equator, for the equal-area projection
const arc = f => { const e4 = WE2 * WE2, e6 = e4 * WE2; return WA * (1 - WE2) * ((1 + 3 / 4 * WE2 + 45 / 64 * e4 + 175 / 256 * e6) * f - (3 / 8 * WE2 + 15 / 32 * e4 + 525 / 1024 * e6) * Math.sin(2 * f) + (15 / 256 * e4 + 105 / 1024 * e6) * Math.sin(4 * f) - 35 / 3072 * e6 * Math.sin(6 * f)); };
// square metres inside a ring of points: each side is cut into pieces of about 20 m, then laid flat without changing any area
const areaGeo = pts => { const o = pts[0], y0 = arc(o.lat * RAD), xy = [];
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], n = Math.max(1, Math.ceil(Math.max(Math.abs(q.lat - p.lat), Math.abs(q.lng - p.lng)) / 2e-4));
    for (let k = 0; k < n; k++) { const f = (p.lat + (q.lat - p.lat) * k / n) * RAD, g = (p.lng + (q.lng - p.lng) * k / n - o.lng) * RAD; xy.push([g * WA * Math.cos(f) / Math.sqrt(1 - WE2 * Math.sin(f) ** 2), arc(f) - y0]); } });
  let s = 0; xy.forEach(([x, y], i) => { const [u, v] = xy[(i + 1) % xy.length]; s += x * v - u * y; }); return Math.abs(s) / 2; };
// UTM grid reference (Krüger's series, good to a millimetre)
const utm = p => { const zone = Math.floor((p.lng + 180) / 6) + 1, n = WF / (2 - WF), n2 = n * n, n3 = n2 * n, n4 = n3 * n, e = Math.sqrt(WE2);
  const A = WA / (1 + n) * (1 + n2 / 4 + n4 / 64), al = [n / 2 - 2 / 3 * n2 + 5 / 16 * n3 + 41 / 180 * n4, 13 / 48 * n2 - 3 / 5 * n3 + 557 / 1440 * n4, 61 / 240 * n3 - 103 / 140 * n4, 49561 / 161280 * n4];
  const f = p.lat * RAD, l = (p.lng - (zone * 6 - 183)) * RAD, t = Math.sinh(Math.atanh(Math.sin(f)) - e * Math.atanh(e * Math.sin(f)));
  const xi = Math.atan2(t, Math.cos(l)), eta = Math.atanh(Math.sin(l) / Math.sqrt(1 + t * t)); let X = xi, Y = eta;
  al.forEach((a, j) => { const k = 2 * j + 2; X += a * Math.sin(k * xi) * Math.cosh(k * eta); Y += a * Math.cos(k * xi) * Math.sinh(k * eta); });
  return { zone: zone + (p.lat < 0 ? 'S' : 'N'), e: 500000 + .9996 * A * Y, n: (p.lat < 0 ? 1e7 : 0) + .9996 * A * X }; };

const fx = (v, d) => v.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtLen = m => m >= 1000 ? fx(m / 1000, m >= 1e4 ? 2 : 3) + ' km' : fx(m, m < 100 ? 2 : 1) + ' m';
const AC = 4046.8564224, GT = AC / 40; // 1 acre = 40 guntas
const acGt = a => { let ac = Math.floor(a / AC), gt = Math.round((a - ac * AC) / GT * 100) / 100; if (gt >= 40) { ac++; gt -= 40; } return (ac ? fx(ac, 0) + (ac === 1 ? ' acre ' : ' acres ') : '') + fx(gt, 2) + (gt === 1 ? ' gunta' : ' guntas'); };
const UNITS = { acgt: ['Acres and guntas', acGt], ac: ['Acres', a => fx(a / AC, a < 10 * AC ? 3 : 2) + ' acres'], ha: ['Hectares', a => fx(a / 1e4, a < 1e5 ? 3 : 2) + ' ha'], sqm: ['Square metres', a => fx(a, a < 1000 ? 1 : 0) + ' sq m'] };
const fmtArea = a => UNITS[munit][1](a);
const dms = (v, pos, neg) => { const t = Math.round(Math.abs(v) * 36e4) / 100, d = Math.floor(t / 3600), m = Math.floor(t / 60) % 60; return `${d}° ${String(m).padStart(2, '0')}′ ${(t % 60).toFixed(2).padStart(5, '0')}″ ${v < 0 ? neg : pos}`; };
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], bearing = d => `${Math.round(d) % 360}° ${COMPASS[Math.round(d / 45) % 8]}`;
const latlng = p => `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`;

const MKEY = 'basara-measure', MS = { line: 'Distance', area: 'Area and perimeter', point: 'Point', circle: 'Circle' };
let munit = 'acgt'; try { const u = localStorage.getItem(MKEY + '-unit'); if (UNITS[u]) munit = u; } catch {}
map.createPane('meas').style.zIndex = 645; const MG = L.layerGroup().addTo(map);
let meas = [], mt = null; // finished measurements, and the one being drawn
const r7 = n => Math.round(n * 1e9) / 1e9;
const mSave = () => { try { localStorage.setItem(MKEY, JSON.stringify(meas.map(({ kind, n, pts }) => ({ kind, n, pts: pts.map(p => [r7(p.lat), r7(p.lng)]) })))); } catch {} };
const facts = m => { const p = m.pts; if (m.kind === 'point') return { at: p[0] };
  if (m.kind === 'circle') { const r = geo(p[0], p[1]).m; return { r, area: Math.PI * r * r, len: 2 * Math.PI * r, at: p[0] }; }
  const segs = p.slice(1).map((q, i) => geo(p[i], q)), ring = m.kind === 'area' && p.length > 2; if (ring) segs.push(geo(p.at(-1), p[0]));
  return { segs, len: segs.reduce((s, x) => s + x.m, 0), area: ring ? areaGeo(p) : 0 }; };
const short = m => { const f = m.f; return m.kind === 'point' ? latlng(f.at) : m.kind === 'line' ? fmtLen(f.len) : m.kind === 'area' ? fmtArea(f.area) : 'Radius ' + fmtLen(f.r); };
const mTag = (g, at, html, cls, onclick) => { const mk = L.marker(at, { pane: 'meas', keyboard: false, interactive: !!onclick, icon: L.divIcon({ className: 'mlab', iconSize: [0, 0], html: `<span class="mtag ${cls}">${html}</span>` }) }).addTo(g); if (onclick) mk.on('click', onclick); };
const halo = (f, pts, o) => f(pts, { pane: 'meas', interactive: false, color: '#23303a', weight: 6, opacity: .55, fill: false, ...o });
function mDraw(m) { m.g?.remove(); const g = m.g = L.layerGroup().addTo(MG), f = m.f = facts(m), col = C.sketch, o = { pane: 'meas' }, open = e => { if (tool) return; L.DomEvent.stop(e); mCard(m); };
  const dot = (p, big) => L.circleMarker(p, { ...o, interactive: false, radius: big ? 6 : 4, color: big ? '#23303a' : col, weight: 2, fillColor: big ? col : '#fff', fillOpacity: 1 }).addTo(g);
  if (m.kind === 'point') { L.circleMarker(f.at, { ...o, radius: 7, color: '#fff', weight: 2.5, fillColor: col, fillOpacity: 1 }).on('click', open).addTo(g); mTag(g, f.at, `Point ${m.n}<small>${latlng(f.at)}</small>`, '', open); return; }
  if (m.kind === 'circle') { halo(L.circle, f.at, { radius: f.r, weight: 5 }).addTo(g); L.circle(f.at, { ...o, radius: f.r, color: col, weight: 2.5, fillColor: col, fillOpacity: .12 }).on('click', open).addTo(g);
    L.polyline(m.pts, { ...o, interactive: false, color: col, weight: 2, dashArray: '6 5' }).addTo(g); dot(m.pts[0], 1); dot(m.pts[1]);
    mTag(g, m.pts[0], `Radius ${fmtLen(f.r)}<small>${fmtArea(f.area)}</small>`, 'c', open); return; }
  const shape = m.kind === 'area' ? L.polygon : L.polyline; halo(shape, m.pts).addTo(g); shape(m.pts, { ...o, color: col, weight: 3, fillColor: col, fillOpacity: .15 }).on('click', open).addTo(g); m.pts.forEach(p => dot(p));
  if (f.segs.length > 1 && f.segs.length <= 24) f.segs.forEach((s, i) => { const a = m.pts[i], b = m.pts[(i + 1) % m.pts.length]; mTag(g, [(a.lat + b.lat) / 2, (a.lng + b.lng) / 2], fmtLen(s.m), 'seg c'); });
  if (m.kind === 'line') mTag(g, m.pts.at(-1), fmtLen(f.len), '', open);
  else mTag(g, L.latLngBounds(m.pts).getCenter(), `${fmtArea(f.area)}<small>Perimeter ${fmtLen(f.len)}</small>`, 'c', open); }
// how far one screen pixel reaches on the ground at this zoom, in the middle of the map
const pixel = () => { const c = map.getSize().divideBy(2); return geo(map.containerPointToLatLng(c), map.containerPointToLatLng(c.add([1, 0]))).m; };
function mCard(m) { const f = m.f, rows = [], add = (k, v) => rows.push(el('tr', {}, el('td', {}, k), el('td', {}, v)));
  let copy = null;
  if (m.kind === 'point') { const u = utm(f.at); add('Latitude', Math.abs(f.at.lat).toFixed(6) + (f.at.lat < 0 ? '° S' : '° N')); add('Longitude', Math.abs(f.at.lng).toFixed(6) + (f.at.lng < 0 ? '° W' : '° E')); add('', dms(f.at.lat, 'N', 'S')); add('', dms(f.at.lng, 'E', 'W'));
    add('UTM zone ' + u.zone, `${Math.round(u.e)} E, ${Math.round(u.n)} N`);
    copy = el('button', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(latlng(f.at)); say('Copied ' + latlng(f.at)); } catch { say(latlng(f.at)); } } }, 'Copy coordinates'); }
  else { if (f.area) { add('Area', fmtArea(f.area)); for (const k in UNITS) if (k !== munit) add('', UNITS[k][1](f.area)); }
    if (m.kind === 'circle') { add('Radius', fmtLen(f.r)); add('Diameter', fmtLen(2 * f.r)); add('Circumference', fmtLen(f.len)); add('Centre', latlng(f.at)); }
    else { add(m.kind === 'area' ? 'Perimeter' : 'Length', fmtLen(f.len)); if (f.len >= 1000) add('', fx(f.len, 1) + ' m'); add('', fx(f.len / .3048, 0) + ' ft');
      const side = m.kind === 'area' ? 'Side ' : 'Part '; if (f.segs.length > 1) f.segs.slice(0, 12).forEach((s, i) => add(side + (i + 1), `${fmtLen(s.m)}, ${bearing(s.deg)}`)); else add('Bearing', bearing(f.segs[0].deg));
      if (f.segs.length > 12) add('', `and ${f.segs.length - 12} more`); } }
  let armed = 0; const del = el('button', { type: 'button', className: 'bad', onclick: () => { if (!armed) { armed = 1; del.textContent = 'Confirm'; return; } mDel(m); } }, 'Remove');
  card(...[el('h3', {}, m.kind === 'point' ? 'Point ' + m.n : MS[m.kind]), el('table', { className: 'mt' }, ...rows),
    el('p', { className: 'hint', style: 'margin-top:8px' }, `Measured on the ground (WGS84, the GPS earth model), so it does not change with zoom. It is as exact as the points you tapped: at this zoom one screen pixel is about ${fmtLen(pixel())}, and traced layers can be 10 to 20 m off.`),
    m.kind === 'point' ? gmap(f.at) : null, m.kind === 'point' ? el('a', { href: svLink(f.at), target: '_blank', rel: 'noopener', style: 'display:block;margin-top:6px;color:var(--act);font-size:15px' }, 'Open Street View here') : null, el('div', { className: 'seg' }, ...[copy, del].filter(Boolean))].filter(Boolean)); }
function mList() { $('mlist').replaceChildren(...meas.map(m => el('li', {}, el('button', { type: 'button', className: 'mgo', onclick: () => mFocus(m) }, el('span', { className: 'mk' }, m.kind === 'point' ? 'Point ' + m.n : MS[m.kind]), el('span', { className: 'mv' }, short(m))),
  el('button', { type: 'button', className: 'mx', ariaLabel: 'Remove ' + MS[m.kind].toLowerCase() + ' ' + short(m), title: 'Remove', onclick: () => mDel(m) }, '×'))));
  $('macts').hidden = !meas.length; $('mclear').textContent = 'Clear all'; mClearArmed = 0; }
const mFocus = m => { const b = m.kind === 'circle' ? m.g.getLayers()[1].getBounds() : L.latLngBounds(m.pts); if (m.kind === 'point') map.setView(m.pts[0], Math.max(map.getZoom(), 17)); else map.fitBounds(b, { padding: [60, 60], maxZoom: 19 }); mCard(m); };
const mAdd = (kind, pts) => { const m = { kind, pts: pts.map(p => L.latLng(p)), n: meas.reduce((a, x) => Math.max(a, x.n), 0) + 1 }; meas.push(m); mDraw(m); mSave(); mList(); mCard(m); return m; };
const mDel = m => { m.g?.remove(); meas = meas.filter(x => x !== m); mSave(); mList(); $('card').hidden = true; };
let mClearArmed = 0;
// the tools: one tap places a point, Finish or a double tap ends a line or an area, the second tap of a circle is its edge
const NEED = { line: 2, area: 3, circle: 2 };
function mStart(kind) { const same = mt?.kind === kind; stop(); if (same) return; // pressing the lit tool again puts it away
  mt = tool = { kind, pts: [], meas: true, click: mClick, move: e => mt.pts.length && mPaint(e.latlng), undo: mUndo, ok: mOk, end: () => { mt = null; $('dok').disabled = false; mButtons(); } };
  map.doubleClickZoom.disable(); $('map').style.cursor = 'crosshair'; $('draw').hidden = false; $('card').hidden = true; mPaint(); mButtons(); }
const mButtons = () => document.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', mt?.kind === b.dataset.m));
function mClick(e) { const t = mt, near = (p, d) => p && map.latLngToContainerPoint(p).distanceTo(e.containerPoint) < d;
  if (t.kind === 'point') { stop(); mAdd('point', [e.latlng]); return; } // one tap, one point, then the map works as usual again
  if (near(t.pts.at(-1), 4)) return; if (t.kind === 'area' && t.pts.length > 2 && near(t.pts[0], 12)) return mOk(); // tapping the first corner closes the area
  t.pts.push(e.latlng); if (t.kind === 'circle' && t.pts.length === 2) return mOk(); mPaint(); }
function mOk() { const t = mt; if (!NEED[t.kind]) return stop(); if (t.pts.length < NEED[t.kind]) return say({ line: 'Tap at least two points to measure a distance.', area: 'An area needs at least three corners.', circle: 'Tap the centre, then a point on the edge.' }[t.kind]);
  const { kind, pts } = t; stop(); mAdd(kind, pts); }
function mUndo() { if (mt?.pts.length) { mt.pts.pop(); return mPaint(); } const m = meas.at(-1); if (!m) return say('Nothing to undo.'); mDel(m); say((m.kind === 'point' ? 'Point ' + m.n : MS[m.kind]) + ' removed.'); if (mt) mPaint(); }
function mPaint(cur) { const t = mt; if (!t) return; G.sketch.clearLayers(); const col = C.sketch, o = { pane: 'meas', interactive: false }, p = t.pts, all = cur ? [...p, cur] : p;
  if (t.kind === 'circle' && all.length > 1) { L.circle(all[0], { ...o, radius: geo(all[0], all[1]).m, color: col, weight: 2.5, fillColor: col, fillOpacity: .1 }).addTo(G.sketch); L.polyline(all, { ...o, color: col, weight: 2, dashArray: '6 5' }).addTo(G.sketch); }
  if (t.kind === 'line' || t.kind === 'area') { if (p.length > 1) (t.kind === 'area' && p.length > 2 ? L.polygon : L.polyline)(p, { ...o, color: col, weight: 3, fillColor: col, fillOpacity: .12 }).addTo(G.sketch);
    if (cur && p.length) L.polyline(t.kind === 'area' && p.length > 1 ? [p.at(-1), cur, p[0]] : [p.at(-1), cur], { ...o, color: col, weight: 2, dashArray: '6 6' }).addTo(G.sketch); }
  p.forEach((q, i) => L.circleMarker(q, { ...o, radius: i || t.kind !== 'circle' ? 4.5 : 6, color: col, weight: 2, fillColor: '#fff', fillOpacity: 1 }).addTo(G.sketch));
  const n = all.length, f = n >= (NEED[t.kind] || 9) ? facts({ kind: t.kind, pts: all }) : null; let txt;
  if (t.kind === 'point') txt = 'Tap the map to mark a point.';
  else if (t.kind === 'line') txt = n < 2 ? (p.length ? 'Tap the next point.' : 'Tap where the distance starts.') : `Distance ${fmtLen(f.len)}${f.segs.length > 1 ? ` (last part ${fmtLen(f.segs.at(-1).m)})` : ''}`;
  else if (t.kind === 'area') txt = n < 3 ? (p.length ? 'Tap the next corner.' : 'Tap the corners of the area.') : `${fmtArea(f.area)}, perimeter ${fmtLen(f.len)}`;
  else txt = n < 2 ? 'Tap the centre of the circle.' : `Radius ${fmtLen(f.r)}, ${fmtArea(f.area)}`;
  $('dtxt').textContent = txt; $('dok').hidden = !(t.kind === 'line' || t.kind === 'area'); $('dok').disabled = p.length < (NEED[t.kind] || 0);
  $('dundo').hidden = !p.length; $('dno').textContent = 'Cancel'; }
document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => mStart(b.dataset.m));
$('mundo').onclick = mUndo;
$('mclear').onclick = () => { if (!mClearArmed) { mClearArmed = 1; $('mclear').textContent = 'Confirm clear'; setTimeout(() => { if (mClearArmed) { mClearArmed = 0; $('mclear').textContent = 'Clear all'; } }, 8000); return; } meas.forEach(m => m.g?.remove()); meas = []; mSave(); mList(); $('card').hidden = true; if (mt) mPaint(); say('All measurements cleared.'); };
$('munit').replaceChildren(...Object.entries(UNITS).map(([k, [n]]) => el('option', { value: k, selected: k === munit }, n)));
$('munit').onchange = () => { munit = $('munit').value; try { localStorage.setItem(MKEY + '-unit', munit); } catch {} meas.forEach(mDraw); mList(); if (mt) mPaint(); $('card').hidden = true; };
addEventListener('keydown', e => { if (!mt || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === 'Escape') stop(); else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') mOk(); else if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); mUndo(); } });
// measurements stay in this browser until cleared
try { (JSON.parse(localStorage.getItem(MKEY)) || []).forEach(x => { if (!MS[x.kind] || !Array.isArray(x.pts) || x.pts.length < (NEED[x.kind] || 1)) return; const m = { kind: x.kind, n: +x.n || meas.length + 1, pts: x.pts.map(([a, o]) => L.latLng(a, o)) }; meas.push(m); mDraw(m); }); } catch {}
mList();

// ---------- import ----------
const coords = t => (t || '').trim().split(/\s+/).map(s => s.split(',').slice(0, 2).map(Number)).filter(c => c.length === 2 && c.every(isFinite)).map(c => c.map(r6));
function kml(text) { const x = new DOMParser().parseFromString(text, 'application/xml'); if (x.querySelector('parsererror')) throw 0; const g = (n, t) => [...n.getElementsByTagNameNS('*', t)], out = [];
  for (const p of g(x, 'Placemark')) { const name = g(p, 'name')[0]?.textContent.trim() || '', html = g(p, 'description')[0]?.textContent || '', note = new DOMParser().parseFromString(html, 'text/html').body.textContent.trim().slice(0, 1000);
    const push = geometry => out.push({ type: 'Feature', properties: { name, note }, geometry }); const cs = n => coords(g(n, 'coordinates')[0]?.textContent);
    g(p, 'Point').forEach(n => { const c = cs(n)[0]; if (c) push({ type: 'Point', coordinates: c }); }); g(p, 'LineString').forEach(n => { const c = cs(n); if (c.length > 1) push({ type: 'LineString', coordinates: c }); });
    g(p, 'Polygon').forEach(n => { const o = g(n, 'outerBoundaryIs')[0]; const r = [cs(o || n), ...g(n, 'innerBoundaryIs').map(cs)].filter(c => c.length > 3); if (r.length) push({ type: 'Polygon', coordinates: r }); }); } return out; }
function csv(t) { const rows = []; let r = [], c = '', q = false; for (let i = 0; i < t.length; i++) { const h = t[i]; if (q) { if (h === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += h; } else if (h === '"') q = true; else if (h === ',') { r.push(c); c = ''; } else if (h === '\n') { r.push(c); rows.push(r); r = []; c = ''; } else if (h !== '\r') c += h; } if (c || r.length) { r.push(c); rows.push(r); }
  const H = (rows.shift() || []).map(h => h.trim().toLowerCase().replace(/^\ufeff/, '')), f = re => H.findIndex(h => re.test(h)), a = f(/^lat/), o = f(/^(lon|lng|long)/), n = f(/name|work|location|title/); if (a < 0 || o < 0) throw 'csv';
  return rows.filter(v => v[a] && v[o] && isFinite(v[a]) && isFinite(v[o])).map(v => ({ type: 'Feature', properties: { name: n < 0 ? '' : v[n] || '', note: H.map((h, i) => i !== a && i !== o && i !== n && v[i] ? `${h}: ${v[i]}` : '').filter(Boolean).join('\n').slice(0, 1000) }, geometry: { type: 'Point', coordinates: [r6(+v[o]), r6(+v[a])] } })); }
const zipLib = () => window.JSZip ? Promise.resolve() : new Promise((ok, no) => document.head.append(el('script', { src: 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', onload: ok, onerror: no })));
const GEO = ['Point', 'MultiPoint', 'LineString', 'MultiLineString', 'Polygon', 'MultiPolygon'];
$('file').onchange = async e => { const f = e.target.files[0]; if (!f) return; const ext = f.name.split('.').pop().toLowerCase();
  try { if (f.size > 8e6) return say('This file is over 8 MB. Split it into smaller files.'); let a;
    if (ext === 'kmz') { await zipLib(); const z = await JSZip.loadAsync(f), k = Object.keys(z.files).find(n => /\.kml$/i.test(n)); a = kml(await z.files[k].async('string')); } else if (ext === 'kml') a = kml(await f.text()); else if (ext === 'csv') a = csv(await f.text());
    else { const j = JSON.parse(await f.text()); a = (j.type === 'FeatureCollection' ? j.features : j.type === 'Feature' ? [j] : [{ type: 'Feature', properties: {}, geometry: j }]).map(x => ({ type: 'Feature', properties: { name: String(x.properties?.name ?? x.properties?.Name ?? ''), note: Object.entries(x.properties || {}).filter(([k, v]) => !/^name$/i.test(k) && v != null && typeof v !== 'object').map(([k, v]) => `${k}: ${v}`).join('\n').slice(0, 1000) }, geometry: x.geometry })); }
    a = a.filter(x => GEO.includes(x.geometry?.type)); if (!a.length) return say('No points, lines or areas were found in this file.');
    const bb = L.geoJSON({ type: 'FeatureCollection', features: a }).getBounds(); const chunks = [[]]; let n = 0; for (const x of a) { const s = new Blob([JSON.stringify(x)]).size; if (s > 180000) return say('One shape in this file is too detailed to save. Simplify it and try again.'); if (n + s > 180000) { chunks.push([]); n = 0; } chunks.at(-1).push(x); n += s; }
    const id = target || await newLayer($('lname').value.trim() || f.name.replace(/\.[^.]+$/, '')); for (let i = 0; i < chunks.length; i++) await store.set('parts', nid(), { layer: id, i, json: JSON.stringify(chunks[i]) });
    if (target) reveal(target); $('lname').value = ''; const near = bb.intersects([[18.80, 77.86], [18.95, 78.03]]); if (near) map.fitBounds(bb, { maxZoom: 17, padding: [30, 30] }); closeForm(); say(`${num(a.length)} item${a.length === 1 ? '' : 's'} added.` + (near ? '' : ' They lie outside the Basara map area.'));
  } catch (x) { x?.code ? fail(x) : say(x === 'csv' ? 'The CSV needs latitude and longitude columns.' : 'This file could not be read. Try saving it again as KML or GeoJSON.'); } finally { e.target.value = ''; target = null; } };


// ---------- controls ----------
const closeForm = () => { $('form').hidden = true; $('add').hidden = false; };
$('add').onclick = () => { target = null; $('form').hidden = false; $('add').hidden = true; $('lgroup').replaceChildren(...[...panel.keys()].map(n => el('option', { value: n }, n)), el('option', { value: '' }, 'New main layer')); $('lnew').value = ''; groupPick(); $('lcol').value = C.next[Object.keys(layers).length % C.next.length]; $('lname').focus(); }; $('lcancel').onclick = closeForm; $('lgroup').onchange = groupPick;
$('form').onsubmit = async e => { e.preventDefault(); const n = $('lname').value.trim(); if (!n) return $('lname').focus(); if (!$('lgroup').value && !$('lnew').value.trim()) return $('lnew').focus(); try { await newLayer(n); $('lname').value = ''; closeForm(); minePanel(); say('Layer added. Choose Point, Line or Area to draw on it.'); } catch (x) { fail(x); } };
// Everything in one frame: the zones, the landmarks and any items people added near Basara.
const everything = () => { const b = L.latLngBounds(AREA); MARKS.forEach(m => b.extend([m[1], m[2]])); (sectors?.features || []).filter(f => f.geometry.type === 'Polygon').forEach(f => b.extend(L.geoJSON(f).getBounds()));
  const near = L.latLngBounds([[18.80, 77.86], [18.95, 78.03]]); for (const id in layers) for (const f of featuresOf(id)) { try { const x = L.geoJSON(f).getBounds(); if (near.contains(x)) b.extend(x); } catch {} } return b; };
const go = (b, pad = 24, maxZoom = 20) => { $('card').hidden = true; if (b?.isValid()) map.fitBounds(b, { paddingTopLeft: [pad, pad + 32], paddingBottomRight: [pad, pad], maxZoom }); else say('Still loading. Try again in a moment.'); };
const zone = z => { const b = L.latLngBounds([]); (sectors?.features || []).filter(f => f.properties.code[0] === z).forEach(f => b.extend(L.geoJSON(f).getBounds())); return b; };
// Village view is also the way back to the whole area: zones, landmarks, the old village boundary and added items.
$('vvillage').onclick = () => { ['oldedge', 'net', 'nh'].forEach(k => LEAF[k].on || LEAF[k].turn(true)); const b = everything(); if (survey) b.extend(L.latLngBounds(ll(survey.edge[0][0]))); go(b); };
// Temple view: centred on the main temple, halfway between a tight fit of sector 1 and the wide fit that Ghat view uses.
$('vtemple').onclick = () => { const b = zone('1'), pad = L.point(48, 80); if (!b.isValid()) return go(b); $('card').hidden = true;
  const tight = map.getBoundsZoom(b, false, pad), wide = Math.min(16, map.getBoundsZoom(b.pad(.45), false, pad)); map.setView([MARKS[0][1], MARKS[0][2]], g.state === 'on' ? (tight * 3 + wide) / 4 : (tight + wide) / 2); };
// a little wider than sector 2 itself, so the satellite image does not break up
$('vghat').onclick = () => go(zone('2').pad(.45), 24, 16);
// Folding the panel away only gives the map more room; every layer stays as it was.
const side = open => { document.body.classList.toggle('slim', !open); $('hide').setAttribute('aria-expanded', open); $('unhide').setAttribute('aria-expanded', open); (open ? $('hide') : $('unhide')).focus({ preventScroll: true }); };
$('hide').onclick = () => side(false); $('unhide').onclick = () => side(true);
new ResizeObserver(() => map.invalidateSize()).observe($('map'));
fetch('data/routes.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => { routes = d; ['nh', 'rail'].forEach(k => live2[k] && BUILT.find(l => l[0] === k)[4]()); }).catch(() => say('The highway and railway lines did not load. Reopen the page to try again.'));
fetch('data/sectors.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => { sectors = d; BUILT.forEach(l => /^\d/.test(l[0]) && live2[l[0]] && l[4]()); }).catch(() => say('The sectors did not load. Reopen the page to try again.'));
fetch('data/survey.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => { survey = d; BUILT.forEach(l => l[0].startsWith('old') && live2[l[0]] && l[4]()); }).catch(() => say('The survey map layer did not load. Reopen the page to try again.'));
fetch('data/contours.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => { contours = d; if (live2.contours) drawContours(); }).catch(() => say('The contour lines did not load. Reopen the page to try again.'));
fetch('data/base.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(b => { base = b; drawBase(); if (live2.net) drawNet(); }).catch(() => say('The base map did not load. Reopen the page to try again.'));
minePanel(); connect();
// ---------- Google Maps: Map Tiles API, 2D tiles (satellite, hybrid, road map, terrain) ----------
// All three views are the same 2D Map Tiles product, so they share Google's free monthly allowance. Street View opens in Google Maps by link, which Google does not charge for.
// The key is typed in by the person, kept in this browser's storage only, and sent to nobody but Google.
const GKEY = 'basara-google-key', HOST = 'https://tile.googleapis.com';
const g = { key: '', session: '', layer: null, bad: 0, good: 0, renew: 0, ask: 0, state: 'none', type: 'satellite', sv: false };
// The views, as in the Google Maps app.
const VIEWS = { satellite: ['Satellite', { mapType: 'satellite' }], roadmap: ['Road map', { mapType: 'roadmap' }], terrain: ['Terrain', { mapType: 'terrain', layerTypes: ['layerRoadmap'] }] }; // Hybrid taken off: it looked the same as Road map
try { const t = localStorage.getItem('basara-google-view'); if (VIEWS[t]) g.type = t; localStorage.removeItem('basara-google-sv'); } catch {} // the Street View roads always start off
try { g.key = localStorage.getItem(GKEY) || ''; } catch {}
// Each refusal: what to change, and where in Google Cloud.
const CLOUD = 'https://console.cloud.google.com/', AT = { api: CLOUD + 'apis/library/tile.googleapis.com', keys: CLOUD + 'apis/credentials', bill: CLOUD + 'billing', quota: CLOUD + 'google/maps-apis/quotas' };
const WHY = { API_KEY_INVALID: ['Google does not recognise this key. Copy the whole key again and paste it.', AT.keys],
  SERVICE_DISABLED: ['The Map Tiles API is not switched on for this key’s Google project. Enable it, wait about five minutes, then try again.', AT.api],
  API_KEY_SERVICE_BLOCKED: ['This key is not allowed to use the Map Tiles API. Open the key, and under API restrictions add Map Tiles API.', AT.keys],
  API_KEY_HTTP_REFERRER_BLOCKED: [location.protocol === 'file:' ? 'This key only works on certain websites, not on a page opened as a file. Use the website instead.' : 'This key does not allow this website. Open the key, and under website restrictions add ' + location.origin + '/*', AT.keys],
  API_KEY_IP_ADDRESS_BLOCKED: ['This key only allows certain internet addresses. Open the key and change its restriction to websites.', AT.keys],
  API_KEY_ANDROID_APP_BLOCKED: ['This key is limited to an Android app. Make a key for websites.', AT.keys], API_KEY_IOS_APP_BLOCKED: ['This key is limited to an iPhone app. Make a key for websites.', AT.keys],
  BILLING_DISABLED: ['Billing is not switched on for this key’s Google project. Google needs it even for free use.', AT.bill],
  QUOTA: ['The daily limit for Google pictures has been reached. It starts again the next day, or you can raise it.', AT.quota] };
const reason = async r => { let e = {}; try { e = (await r.json()).error || {}; } catch {} const said = String(e.message || '').split(g.key || '\0').join('(key)').slice(0, 260), code = (e.details || []).map(d => d.reason).find(x => WHY[x]);
  const w = WHY[code] || (r.status === 429 ? WHY.QUOTA : /billing/i.test(said) ? WHY.BILLING_DISABLED : /has not been used|is disabled/i.test(said) ? WHY.SERVICE_DISABLED : /referer/i.test(said) ? WHY.API_KEY_HTTP_REFERRER_BLOCKED : ['Google refused the request.', AT.keys]);
  return { text: w[0], href: w[1], said: said || 'error ' + r.status }; };
const OFFLINE = { text: 'Google could not be reached. Check the internet connection, or whether an ad blocker or office network is stopping it.' };

const credit = el('div', { id: 'gcredit', hidden: true }), brand = el('span', { className: 'gm', translate: false, role: 'img', ariaLabel: 'Google Maps' }, 'Google Maps'), rights = el('span', { className: 'gc' });
credit.append(brand, rights); $('map').parentNode.append(credit);
const link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text);
const note = (w, bad = false) => { const n = $('gmsg'); w = typeof w === 'string' ? { text: w } : w; n.classList.toggle('warn', bad); n.replaceChildren(...[w.text, w.href ? link(w.href, 'Open this in Google Cloud') : null, w.said ? el('small', {}, 'Google says: ' + w.said) : null].filter(Boolean)); };
const OWN = [...document.querySelector('.src').childNodes].map(n => n.cloneNode(true));

// Google's terms do not allow its imagery with or near another base map, so the two are never shown together.
function present(on) { document.body.classList.toggle('google', on); credit.hidden = !on; lightBase = on && (g.type === 'roadmap' || g.type === 'terrain'); setO('sat', getO('sat'));
  if (on) { map.removeLayer(ownImage); map.getPane('base').style.display = 'none'; } else { if (g.layer) { map.removeLayer(g.layer); g.layer = null; } clearTimeout(g.renew); g.session = ''; ownImage.addTo(map); map.getPane('base').style.display = ''; }
  document.querySelector('.src').replaceChildren(...(on ? ['Base map: Google Maps, under the ', link('https://maps.google.com/help/terms_maps/', 'Google Maps terms'), ' and ', link('https://policies.google.com/privacy', 'privacy policy'), '. Layers on top are our own and do not come from Google: Overture Maps, © OpenStreetMap contributors, old Kasba Basar survey map, contours from Copernicus DEM GLO-30 (© DLR e.V. and © Airbus, provided under COPERNICUS by the European Union and ESA).'] : OWN)); box(); }
function giveUp(w) { g.state = 'refused'; present(false); note(w, true); openSec('fview')(true); panelOpen(true); $('gpanel').scrollIntoView({ block: 'nearest' }); say('Google Maps is not working. ' + w.text); }
// The button in the panel, under the satellite slider: opens the key box first, and is an on and off switch once Google has accepted a key.
const NAMES = { none: 'Use Google Maps', wait: 'Connecting to Google…', on: 'Google Maps: on', off: 'Google Maps: off', refused: 'Google Maps: not working' };
const panelOpen = open => { $('gpanel').hidden = !open; $('gkeybtn').setAttribute('aria-expanded', open); $('gbtn').setAttribute('aria-expanded', open); };
function box() { const has = !!g.key; $('gtext').textContent = NAMES[g.state]; $('gbar').dataset.state = g.state; $('gbtn').setAttribute('aria-pressed', g.state === 'on'); $('gkeybtn').hidden = !has; $('gform').hidden = has; $('gsaved').hidden = !has; $('gretry').hidden = g.state !== 'refused'; $('gviews').hidden = !has;
  document.querySelectorAll('#gtypes button').forEach(b => b.setAttribute('aria-pressed', g.state === 'on' || g.state === 'wait' ? b.dataset.v === g.type : false)); $('gsv').checked = g.sv; }

// the session asks for the chosen view, with the blue Street View roads on top if they are switched on
const view = () => { const v = VIEWS[g.type][1], layers = [...(v.layerTypes || []), ...(g.sv ? ['layerStreetview'] : [])];
  return { mapType: v.mapType, ...(layers.length ? { layerTypes: layers, overlay: false } : {}), language: 'en-IN', region: 'IN', ...(devicePixelRatio > 1 ? { scale: 'scaleFactor2x', highDpi: true } : {}) }; };
async function session() { let r;
  try { r = await fetch(HOST + '/v1/createSession?key=' + encodeURIComponent(g.key), { method: 'POST', signal: AbortSignal.timeout(20000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(view()) }); } catch { throw OFFLINE; }
  if (!r.ok) throw await reason(r); const s = await r.json(); if (!s.session) throw { text: 'Google answered, but did not start. Try again in a minute.' }; return s; }

async function startGoogle() { const turn = ++g.ask; if (!g.key) { g.state = 'none'; present(false); note(''); return; }
  g.state = 'wait'; note('Connecting to Google…'); box(); let s; try { s = await session(); } catch (e) { if (turn === g.ask) giveUp(e?.text ? e : OFFLINE); return; }
  if (turn !== g.ask) return; if (g.layer) map.removeLayer(g.layer); Object.assign(g, { session: s.session, bad: 0, good: 0 });
  g.layer = L.tileLayer(HOST + '/v1/2dtiles/{z}/{x}/{y}?session={session}&key={key}', { session: encodeURIComponent(s.session), key: encodeURIComponent(g.key), pane: 'sat', maxZoom: 20, maxNativeZoom: 20, keepBuffer: 1, updateWhenZooming: false });
  g.layer.on('tileload', () => { if (turn === g.ask && !g.good++) { g.state = 'on'; box(); note('Google accepted the key. Its picture is now behind the map.'); panelOpen(false); say('Google ' + VIEWS[g.type][0].toLowerCase() + ' is on.'); } });
  g.layer.on('tileerror', () => { g.bad++; if (turn === g.ask && !g.checking && g.bad >= 3) check(turn); });
  present(true); g.layer.addTo(map); rightsNow();
  const left = +s.expiry * 1000 - Date.now(); if (left > 0) g.renew = setTimeout(startGoogle, Math.min(left - 6e4, 2e9)); }
// Several tiles failed: ask Google why, and only fall back if the service itself is refusing us.
async function check(turn) { g.checking = true; const at = map.getCenter(), z = 15, n = 2 ** z, x = Math.floor((at.lng + 180) / 360 * n), y = Math.floor((1 - Math.asinh(Math.tan(at.lat * Math.PI / 180)) / Math.PI) / 2 * n); let why = '';
  try { const r = await fetch(`${HOST}/v1/2dtiles/${z}/${x}/${y}?session=${encodeURIComponent(g.session)}&key=${encodeURIComponent(g.key)}`, { cache: 'no-store' }); if (!r.ok) why = await reason(r); } catch { why = OFFLINE; }
  g.checking = false; g.bad = 0; if (turn !== g.ask || !g.layer) return; if (why) giveUp(why); else if (!g.good) giveUp({ text: 'Google accepted the key, but its pictures did not load. An ad blocker or office network may be stopping them.' }); }
// The copyright line must match what is on screen. The same answer says how far in the picture is sharp here.
let asked = 0;
async function rightsNow() { if (!g.layer) return; const turn = ++asked, b = map.getBounds(), q = new URLSearchParams({ session: g.session, key: g.key, zoom: Math.round(map.getZoom()), north: b.getNorth(), south: b.getSouth(), east: b.getEast(), west: b.getWest() });
  try { const r = await fetch(HOST + '/tile/v1/viewport?' + q); if (!r.ok) return; const v = await r.json(); if (turn !== asked || !g.layer) return; rights.textContent = v.copyright || '';
    const c = map.getCenter(), top = Math.max(0, ...(v.maxZoomRects || []).filter(m => c.lat <= m.north && c.lat >= m.south && c.lng <= m.east && c.lng >= m.west).map(m => m.maxZoom)), nz = Math.min(20, top || 20);
    if (top && nz !== g.layer.options.maxNativeZoom) { const deep = Math.round(map.getZoom()) > Math.min(nz, g.layer.options.maxNativeZoom); g.layer.options.maxNativeZoom = nz; if (deep) g.layer.remove().addTo(map); /* not redraw(): Leaflet then asks for tiles at quarter zooms */ } } catch {} }
map.on('moveend', () => { clearTimeout(rightsNow.t); rightsNow.t = setTimeout(rightsNow, 300); });

const remember = on => { try { localStorage.setItem('basara-google-off', on ? '' : '1'); } catch {} };
const useKey = () => { const k = $('gkey').value.replace(/\s+/g, ''); if (!k) return $('gkey').focus(); if (!/^[\w-]{20,}$/.test(k)) { note('That does not look like a whole key. It is one long run of letters and numbers, usually starting with AIza.', true); return; }
  g.key = k; $('gkey').value = ''; remember(true); try { localStorage.setItem(GKEY, k); } catch { say('This browser does not keep data for this page. You will need to paste the key each time.'); } startGoogle(); };
$('gform').onsubmit = e => { e.preventDefault(); useKey(); };
$('gkey').addEventListener('paste', () => setTimeout(useKey)); // pasting is enough
$('gbtn').onclick = () => { if (g.state === 'on' || g.state === 'wait') { g.ask++; g.state = 'off'; remember(false); present(false); note(''); panelOpen(false); } else if (g.state === 'off') { remember(true); startGoogle(); } else { panelOpen($('gpanel').hidden); if (!$('gpanel').hidden && !g.key) $('gkey').focus(); } };
$('gkeybtn').onclick = () => panelOpen($('gpanel').hidden); $('gclose').onclick = () => { panelOpen(false); $('gbtn').focus(); };
$('gpanel').addEventListener('keydown', e => { if (e.key === 'Escape') $('gclose').click(); });
$('gclear').onclick = () => { try { localStorage.removeItem(GKEY); } catch {} g.key = ''; g.ask++; g.state = 'none'; present(false); note('The key has been removed from this browser.'); };
// picking a view also switches Google on
$('gtypes').replaceChildren(...Object.entries(VIEWS).map(([k, [n]]) => el('button', { type: 'button', onclick: () => { g.type = k; try { localStorage.setItem('basara-google-view', k); } catch {} remember(true); startGoogle(); } }, n)));
document.querySelectorAll('#gtypes button').forEach((b, i) => b.dataset.v = Object.keys(VIEWS)[i]);
$('gsv').onchange = () => { g.sv = $('gsv').checked; if (g.state === 'on' || g.state === 'wait') startGoogle(); else box(); };
$('gstreet').onclick = () => { const c = map.getCenter(); window.open(svLink(c), '_blank', 'noopener'); };
$('gretry').onclick = startGoogle; addEventListener('online', () => { if (g.state === 'refused') startGoogle(); });
let off = false; try { off = !!localStorage.getItem('basara-google-off'); } catch {}
if (g.key && off) { g.state = 'off'; box(); } else startGoogle();

// GitHub lets browsers keep an old copy of the page for ten minutes. If a newer one is up, load it.
if (location.protocol.startsWith('http')) window.fetch(location.pathname, { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => { const mine = [...document.scripts].map(x => x.src).find(x => /app\.js\?v=/.test(x))?.split('v=')[1], now = t.match(/app\.js\?v=(\w+)/)?.[1];
  if (mine && now && mine !== now && sessionStorage.getItem('basara-new') !== now) { sessionStorage.setItem('basara-new', now); location.reload(); } }).catch(() => {});
}
