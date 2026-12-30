// Plan PDF + client's plot table -> layout.json, plot-sides.json, plot-sheet.json (section 9.1).
// Usage: npm run layout   (needs work/plan.pdf and work/plots.csv, neither is committed)
import fs from 'fs';
import { trace, feet } from './trace.mjs';
import { parseCsv } from '../lib/csv.mjs';
const W = 'tools/cad-import/work/', OUT = 'public/data/';
const T = await trace(W + 'plan.pdf'), k = T.ftPerPt * 0.3048;
const xs = T.ring.map(p => p[0]), ys = T.ring.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
const r3 = v => +v.toFixed(3), M = ([x, y]) => [r3((x - cx) * k), r3(-(y - cy) * k)];
const PX = pts => pts.map(([x, y]) => M([x / 2.4, 842 - y / 2.4]));      // points read off a 2.4x render of the page

// ---- per-drawing constants (page points) ----
const ROADS = [
  { id: 'main', name: "33' Layout Road", ft: 33, line: [[156.2, 282.2], [453.5, 171.3]] },
  { id: 'r24', name: "24' Layout Road", ft: 24, line: [[234.3, 268.5], [252.5, 317.8]] },
  { id: 'r30', name: "30' Layout Road", ft: 30, line: [[314.7, 238], [335.7, 294.3]] },
  { id: 'r23', name: "23' Layout Road", ft: 23, line: [[392.6, 208.7], [416.2, 271.3]] },
  { id: 'r30s', name: 'Layout road', ft: 30, line: [[305.1, 212.5], [294, 183.1]] },
];
const EXT = [
  { id: 'west', name: 'Existing bitumen road', surface: 'tar', poly: PX([[272, 1415], [340, 1190], [372, 1112], [418, 1010], [452, 920], [470, 845], [484, 735], [498, 590], [516, 415], [510, 385], [495, 372], [470, 368], [590, 362], [565, 368], [550, 385], [530, 560], [514, 720], [497, 850], [483, 930], [455, 1005], [412, 1100], [367, 1200], [417, 1208], [341, 1440]]), line: PX([[306, 1428], [365, 1200], [440, 1010], [484, 850], [505, 640], [531, 385]]) },
  { id: 'bitumen', name: 'Bitumen road', surface: 'tar', poly: PX([[80, 303], [1010, 279], [1010, 355], [80, 380]]), line: PX([[80, 341], [1010, 317]]) },
];
// The plan's short mud road is left out on the developer's request (2026-12-28). The bitumen road runs on instead, narrowing to the real road going south (OpenStreetMap, layout metres).
const west = EXT[0]; west.poly.push([-107.7, 35.7], [-112.5, 34.3]); west.line.unshift([-110.1, 35]);
const GPS_CORNERS = { nw: [175.3, 338.4], ne: [496.1, 248.2], se: [431.2, 131.7], sw: [141.6, 239.6] };

// ---- boundary: ring without the points that sit on straight runs ----
let ring = T.ring; for (let go = true; go;) { go = false; for (let i = 0; i < ring.length; i++) { const a = ring.at(i - 1), b = ring[i], c = ring[(i + 1) % ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / L < 0.5) { ring = ring.filter((_, j) => j !== i); go = true; break; } } }
const boundary = ring.map(M), near = q => ring.reduce((b, p, i) => Math.hypot(p[0] - q[0], p[1] - q[1]) < Math.hypot(ring[b][0] - q[0], ring[b][1] - q[1]) ? i : b, 0);
const corners = Object.fromEntries(Object.entries(GPS_CORNERS).map(([n, q]) => [n, near(q)]));

// ---- plots ----
const rows = parseCsv(fs.readFileSync(W + 'plots.csv', 'utf8')), H = rows[0].map(h => h.toLowerCase()), at = re => H.findIndex(h => re.test(h));
const C = { n: at(/plot no/), dim: at(/dimension/), sqft: at(/sq/), cent: at(/cent/), face: at(/facing/), corner: at(/corner/), road: at(/road/), st: at(/status/), rem: at(/remark/) };
const norm = s => s.replace(/\s/g, '').toUpperCase(), sheet = new Map(rows.slice(1).map(r => [norm(r[C.n]), Object.fromEntries(Object.entries(C).map(([a, i]) => [a, (r[i] ?? '').trim()]))]));
const cen = p => { let A = 0, x = 0, z = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length], c = a[0] * b[1] - b[0] * a[1]; A += c; x += (a[0] + b[0]) * c; z += (a[1] + b[1]) * c; }); return [r3(x / A / 3), r3(z / A / 3)]; };
const plots = [], common = [], sides = {}, sheetOut = {}, report = [];
for (const p of T.plots) {
  const poly = p.corners.map(M), s = sheet.get(norm(p.id)), sqm = +(p.areaFt / 10.7639).toFixed(2);
  if (!/^\d+$/.test(p.id)) { common.push({ id: p.id, poly, area: sqm, c: cen(poly), note: s?.rem || '' }); continue; }
  const n = +p.id, corner = /^y/i.test(s.corner), fr = p.roads.find(r => r.face === s.face) || p.roads[0];
  if (corner !== new Set(p.roads.map(r => r.road)).size > 1) report.push(`plot ${n}: sheet corner=${s.corner}, drawing has ${p.roads.map(r => r.face)}; sheet used`);
  const rs = [fr, ...(corner ? p.roads.filter(r => r !== fr) : [])];
  const road = fr.road === 'Bitumen' ? 'west' : fr.road === 33 ? 'main' : 'r' + fr.road;
  plots.push({ n, poly, area: sqm, c: cen(poly), facing: rs.map(r => r.face), front: rs.map(r => +(r.ft * .3048).toFixed(2)), frontSide: fr.side, road, roadFt: +s.road || null, corner, dims: p.drawn.map(v => v.toFixed(1)).join(' / '), areaSqft: +s.sqft });
  sides[n] = p.cad.map(v => v == null ? null : +v.toFixed(3));
  if (/avail/i.test(s.st)) sheetOut[n] = { labels: s.dim.split('/').map(t => t.trim()), sides: s.dim.split('/').map(t => +t.split('+').reduce((a, b) => a + feet(b), 0).toFixed(3)), sqft: +s.sqft, cent: +s.cent };
}
plots.sort((a, b) => a.n - b.n);
// ---- cameras: direction from pos to target; "fit" ones are pulled back until the site fits the free screen ----
const m0 = M(ROADS[0].line[0]), m1 = M(ROADS[0].line[1]), L = Math.hypot(m1[0] - m0[0], m1[1] - m0[1]), u = [(m1[0] - m0[0]) / L, (m1[1] - m0[1]) / L], s = [-u[1], u[0]];
const go = (a, b, d) => [r3(a[0] + b[0] * d), r3(a[1] + b[1] * d)], v3 = (p, y) => [p[0], y, p[1]], cc = common[0].c;
// home: the first view, 300 m above the ground and 300 m away. The road along the north is in the picture; portrait keeps the same direction so it stays there.
const cameras = {
  home: { label: 'Overview', pos: v3(go([0, -36], s, 300), 300), target: [0, 0, -36], portrait: { pos: v3(go([0, -30], s, 300), 300), target: [0, 0, -30] } },
  aerial: { label: 'Aerial 3D', fit: true, pos: v3(go([0, 0], s, 110), 110), target: [0, 0, 0], portrait: { pos: v3(go([0, 0], u, -105), 125), target: [0, 0, 0] } },
  top: { label: 'Top plan', fit: true, pos: [0, 200, .2], target: [0, 0, 0], portrait: { pos: v3(go([0, 0], u, -.2), 200), target: [0, 0, 0] } },
  entrance: { label: 'Entrance', pos: v3(go(go(m0, u, -34), s, 7), 10), target: v3(go(m0, u, 16), 2) },
  common: { label: 'Reserved sites', pos: v3(go(go(cc, u, 21), s, -23), 19), target: v3(go(cc, u, 1), 1.5) },
  wide: { label: 'Surroundings', pos: v3(go([0, 0], s, 540), 330), target: [0, 0, 0], portrait: { pos: v3(go([0, 0], u, -540), 330), target: [0, 0, 0] } },
  north: { label: 'From north', fit: true, pos: v3(go([0, 0], s, -110), 100), target: [0, 0, 0] },
};
fs.mkdirSync(OUT, { recursive: true }); const w = (f, o) => fs.writeFileSync(OUT + f, JSON.stringify(o, null, 1).replace(/\[\s+(-?[\d.]+|null),\s+(-?[\d.]+|null)\s+\]/g, '[$1, $2]') + '\n');
const old = fs.existsSync(OUT + 'layout.json') ? JSON.parse(fs.readFileSync(OUT + 'layout.json', 'utf8')).commonUse : [];
for (const c of common) { const o = old.find(o => o.id === c.id); if (o) Object.assign(c, { title: o.title, kind: o.kind, rows: o.rows }); }
w('layout.json', { units: 'm', source: 'CAD plan PDF, traced by tools/cad-import', boundary, corners, axis: u.map(r3), entrance: m0, entranceWidth: 10.4, entranceDir: u.map(r3), plots, roads: ROADS.map(r => ({ ...r, w: r3(r.ft * .3048), line: r.line.map(M) })), extRoads: EXT, commonUse: common, cameras });
w('plot-sides.json', { sides }); w('plot-sheet.json', { plots: sheetOut });
if (!fs.existsSync(OUT + 'plot-status.json') || process.argv.includes('--status')) w('plot-status.json', { _note: 'available plots need no entry; values: booked, sold', ...Object.fromEntries([...sheet].filter(([n, r]) => /^\d+$/.test(n) && /sold|booked/i.test(r.st)).map(([n, r]) => [n, r.st.toLowerCase()])) });
console.log(plots.length, 'plots,', common.length, 'reserved sites, boundary', boundary.length, 'points, corners', corners); console.log(report.join('\n'));
