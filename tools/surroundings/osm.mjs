// OpenStreetMap -> public/data/surroundings.json, in layout metres (section 7.1).
// Near zone (detailRadiusM from the site boundary): every layer. Far zone (to radiusKm): main roads, railway, place names.
// Usage: node tools/surroundings/osm.mjs [--cached]     Settings: Surroundings tab -> map.json "surroundings"
import fs from 'fs'; import { fitGeo } from '../../src/map/geo.js';
const D = 'public/data/', OUT = D + 'surroundings.json', WORK = 'tools/surroundings/work/osm.json', rd = f => JSON.parse(fs.readFileSync(D + f, 'utf8'));
const L = rd('layout.json'), map = rd('map.json'), cfg = { detailRadiusM: 500, radiusKm: 2.5, skipLayers: [], hide: [], ...map.surroundings }, NEAR = +cfg.detailRadiusM, FAR = cfg.radiusKm * 1000;
if (!(NEAR > 0 && NEAR <= FAR)) { console.error(`detailRadiusM (${NEAR}) must be above 0 and not larger than radiusKm (${cfg.radiusKm} km)`); process.exit(1); }
const geo = fitGeo(L.boundary, map.corners); if (!geo) { console.error('Needs at least 2 GPS corners in map.json'); process.exit(1); }
const xs = L.boundary.map(p => p[0]), zs = L.boundary.map(p => p[1]), mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2], R0 = Math.max(...L.boundary.map(p => Math.hypot(p[0] - mid[0], p[1] - mid[1]))), c = geo.toLatLng(...mid), at = r => `(around:${Math.ceil(r + R0)},${c.lat.toFixed(6)},${c.lng.toFixed(6)})`;
const MAIN = /^(motorway|trunk|primary|secondary)(_link)?$/, RAIL = /^(rail|light_rail|narrow_gauge|subway|tram|construction)$/, KEYS = '^(highway|railway|waterway|power|building|landuse|natural|leisure|amenity|man_made|barrier|aeroway|tourism|historic|shop|office|place)$';
const query = `[out:json][timeout:50];(nwr${at(NEAR)}[~"${KEYS}"~"."];way${at(FAR)}[highway~"${MAIN.source}"];way${at(FAR)}[railway~"^(rail|light_rail|narrow_gauge)$"];node${at(FAR)}[place][name];);out geom;`;
async function fetchOsm() { // mirrors one after another, so no server gets needless load
  for (const u of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter']) try { const r = await fetch(u, { method: 'POST', headers: { 'User-Agent': 'site-map-tool/1.0' }, body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(55000) }); if (!r.ok) throw Error('HTTP ' + r.status); const j = await r.json(); if (j.remark && /error|timed out/i.test(j.remark)) throw Error(j.remark); fs.mkdirSync('tools/surroundings/work', { recursive: true }); fs.writeFileSync(WORK, JSON.stringify(j)); return j; } catch (e) { console.warn(new URL(u).host, 'failed:', e.message); }
  return null;
}
const osm = process.argv.includes('--cached') ? JSON.parse(fs.readFileSync(WORK, 'utf8')) : await fetchOsm();
if (!osm) { console.error(fs.existsSync(OUT) ? 'No OpenStreetMap server answered. The old surroundings.json is kept.' : 'No OpenStreetMap server answered. The site will use generic countryside.'); process.exit(1); }

// ---- geometry ----
const r1 = v => Math.round(v * 10) / 10, P = g => { const p = geo.toLocal(g.lat, g.lon); return [r1(p[0]), r1(p[1])]; };
const inside = (q, p) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > q[1]) !== (p[j][1] > q[1]) && q[0] < (p[j][0] - p[i][0]) * (q[1] - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
const seg = (q, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dz); };
const cross = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
const edges = L.boundary.map((a, i) => [a, L.boundary[(i + 1) % L.boundary.length]]), dPoint = q => inside(q, L.boundary) ? 0 : Math.min(...edges.map(e => seg(q, ...e)));
const dLine = (l, closed) => { let d = closed && inside(L.boundary[0], l) ? 0 : dPoint(l[0]); for (let i = 1; i < l.length; i++) for (const [a, b] of edges) d = cross(l[i - 1], l[i], a, b) ? 0 : Math.min(d, seg(a, l[i - 1], l[i]), seg(l[i - 1], a, b), seg(l[i], a, b)); return d; };
/** Convex outline lying r metres outside the site boundary, as half planes [nx, nz, limit]. */
const zone = r => Array.from({ length: 72 }, (_, i) => { const t = i * Math.PI / 36, n = [Math.cos(t), Math.sin(t)]; return [...n, Math.max(...L.boundary.map(p => p[0] * n[0] + p[1] * n[1])) + r]; });
const lerp = (a, b, t) => [r1(a[0] + (b[0] - a[0]) * t), r1(a[1] + (b[1] - a[1]) * t)], side = (h, p) => h[0] * p[0] + h[1] * p[1] - h[2];
function clipLine(l, Z) { const out = []; let cur = null; for (let i = 1; i < l.length; i++) { let t0 = 0, t1 = 1; for (const h of Z) { const a = side(h, l[i - 1]), b = side(h, l[i]); if (a > 0 && b > 0) { t0 = 2; break; } if (a > 0) t0 = Math.max(t0, a / (a - b)); else if (b > 0) t1 = Math.min(t1, a / (a - b)); } if (t0 >= t1) { cur = null; continue; } if (!cur || t0 > 0) out.push(cur = [t0 ? lerp(l[i - 1], l[i], t0) : l[i - 1]]); cur.push(t1 < 1 ? lerp(l[i - 1], l[i], t1) : l[i]); if (t1 < 1) cur = null; } return out; }
const clipPoly = (p, Z) => { for (const h of Z) { const o = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], s = side(h, a), e = side(h, b); if (s <= 0) o.push(a); if ((s <= 0) !== (e <= 0)) o.push(lerp(a, b, s / (s - e))); }); p = o; if (p.length < 3) return null; } return p; };
const rings = e => { if (e.type === 'way') return [e.geometry.map(P)]; const w = (e.members || []).filter(m => m.type === 'way' && m.role !== 'inner' && m.geometry).map(m => m.geometry.map(P)), out = [], eq = (a, b) => a[0] === b[0] && a[1] === b[1]; while (w.length) { let r = w.shift(); for (let go = true; go && !eq(r[0], r.at(-1));) { go = false; for (let i = 0; i < w.length; i++) { const s = eq(w[i][0], r.at(-1)) ? w[i] : eq(w[i].at(-1), r.at(-1)) ? [...w[i]].reverse() : null; if (s) { r = r.concat(s.slice(1)); w.splice(i, 1); go = true; break; } } } if (r.length > 3 && eq(r[0], r.at(-1))) out.push(r); } return out; };

// ---- sort into layers ----
const Zn = zone(NEAR), Zf = zone(FAR), S = { roads: [], rail: [], water: [], waterAreas: [], power: [], towers: [], buildings: [], landuse: [], places: [], features: [] }, found = {}, hidden = n => n && cfg.hide.some(h => h.toLowerCase() === n.toLowerCase());
const note = (zoneName, layer, kind, d, name) => { const f = found[`${zoneName}|${layer}|${kind}`] ??= { n: 0, d: Infinity, names: new Set() }; f.n++; f.d = Math.min(f.d, d); if (name) f.names.add(name); };
const W = { motorway: 14, trunk: 12, primary: 10, secondary: 8, tertiary: 7, unclassified: 5.5, residential: 5, living_street: 5, service: 4, track: 3.2, path: 1.6, footway: 1.6, cycleway: 2, pedestrian: 4 };
const seen = new Set(), on = l => !cfg.skipLayers.includes(l);
for (const e of osm.elements) {
  if (seen.has(e.type + e.id)) continue; seen.add(e.type + e.id); const t = e.tags || {}, name = t['name:en'] || t.name || '';
  if (hidden(name) || hidden(t.name)) continue;
  if (e.type === 'node') { const p = P(e), d = dPoint(p), zn = d <= NEAR ? 'near' : 'far'; if (d > FAR) continue; if (t.place) { if (name && on('places')) { S.places.push({ name, kind: t.place, p, d: Math.round(d) }); note(zn, 'places', t.place, d, name); } } else if (d <= NEAR) { if (/^(tower|pole)$/.test(t.power || '')) { if (on('power')) { S.towers.push({ p, kind: t.power }); note(zn, 'power', t.power, d); } } else { const k = ['amenity', 'shop', 'tourism', 'historic', 'office', 'leisure', 'natural', 'man_made'].find(k => t[k]); if (k && on('features')) { if (name || t.natural === 'tree') S.features.push({ name, kind: t[k], p, d: Math.round(d) }); note(zn, 'features', t[k], d, name); } } } continue; }
  if (e.type === 'way' && !e.geometry) continue; const main = MAIN.test(t.highway || ''), rail = RAIL.test(t.railway || ''), line = e.type === 'way' ? e.geometry.map(P) : null;
  const run = (layer, kind, whole, extra) => { if (!on(layer) || !line) return; const d = dLine(line); let any = false; for (const l of clipLine(line, whole ? Zf : Zn)) if (l.length > 1) { S[layer].push({ ...(name && { name }), kind, line: l, ...extra }); any = true; } if (any) note(d <= NEAR ? 'near' : 'far', layer, kind, d, name); };
  const flat = (layer, kind, extra) => { if (!on(layer)) return; for (const r of rings(e)) { const d = dLine(r, true), q = clipPoly(r.slice(0, -1), Zn); if (q) { S[layer].push({ ...(name && { name }), kind, poly: q, ...extra }); note('near', layer, kind, d, name); } } };
  if (t.highway) { if (!/^(proposed|construction|razed|abandoned)$/.test(t.highway) && t.area !== 'yes') run('roads', t.highway, main, { w: parseFloat(t.width) || W[t.highway.replace('_link', '')] || 4, ...(main && { main: true }), ...(/unpaved|dirt|ground|earth|mud|gravel|sand/.test(t.surface || '') || (t.highway === 'track' && !t.surface) ? { mud: true } : {}) }); }
  else if (rail) run('rail', t.railway, true); else if (/^(line|minor_line)$/.test(t.power || '')) run('power', t.power, false);
  else if (t.natural === 'water' || t.waterway === 'riverbank' || t.landuse === 'reservoir' || t.landuse === 'basin') flat('waterAreas', t.water || t.landuse || 'water');
  else if (t.waterway) run('water', t.waterway, false, { w: parseFloat(t.width) || { river: 14, canal: 7, stream: 2.5 }[t.waterway] || 1.5 });
  else if (t.building) flat('buildings', t.building, { h: parseFloat(t.height) || (parseFloat(t['building:levels']) || 1) * 3.3 });
  else if (t.landuse || t.natural || t.leisure || t.amenity) { flat('landuse', t.landuse || t.natural || t.leisure || t.amenity); }
  else if (t.man_made || t.barrier || t.aeroway) { const d = dLine(line || rings(e)[0] || [[1e9, 1e9]]), k = t.man_made || t.barrier || t.aeroway; if (d <= NEAR && line && on('features')) { for (const l of clipLine(line, Zn)) S.features.push({ name, kind: k, line: l, d: Math.round(d), underground: k === 'pipeline' && !/overground|overhead/.test(t.location || '') }); note('near', 'features', k, d, name); } }
}
S.places.sort((a, b) => a.d - b.d); for (const k of Object.keys(S)) if (!S[k].length) delete S[k];
fs.writeFileSync(OUT, JSON.stringify({ credit: '© OpenStreetMap contributors', date: osm.osm3s?.timestamp_osm_base || '', detailRadiusM: NEAR, radiusKm: +cfg.radiusKm, ...S }) + '\n');
console.log(`Near = within ${NEAR} m, far = to ${cfg.radiusKm} km, from the site boundary\nzone  layer       kind             count  nearest  names`); for (const [k, f] of Object.entries(found).sort()) { const [z, l, d] = k.split('|'); console.log(z.padEnd(6) + l.padEnd(12) + d.padEnd(17) + String(f.n).padEnd(7) + (Math.round(f.d) + ' m').padEnd(9) + [...f.names].join(', ')); }
