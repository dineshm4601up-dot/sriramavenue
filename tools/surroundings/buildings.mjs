// Real building outlines around the site -> public/data/buildings.json, in layout metres (section 7.1).
// Source: Overture Maps (Google Open Buildings, Microsoft, OpenStreetMap; ODbL) and Overture Places for a few names. Nothing is taken from Google Maps.
// Usage: node tools/surroundings/buildings.mjs [--cached]     Setting: buildingRadiusM in the Surroundings tab
import fs from 'fs'; import { asyncBufferFromUrl, cachedAsyncBuffer, parquetMetadataAsync, parquetReadObjects } from 'hyparquet'; import { compressors } from 'hyparquet-compressors'; import { fitGeo } from '../../src/map/geo.js';
const D = 'public/data/', WORK = 'tools/surroundings/work/buildings.json', rd = f => JSON.parse(fs.readFileSync(D + f, 'utf8')), L = rd('layout.json'), map = rd('map.json'), sur = rd('surroundings.json'), cfg = map.surroundings || {}, R = cfg.buildingRadiusM || 1500, hide = (cfg.hide || []).map(h => h.toLowerCase());
const geo = fitGeo(L.boundary, map.corners); if (!geo) { console.error('Needs at least 2 GPS corners in map.json'); process.exit(1); }
const NAMED = /learning|school|college|university|education|worship|hospital|event_or_party|place_of/;
async function download() {
  const c = geo.toLatLng(0, 0), dy = R / 110600 + .0005, dx = R / 109000 + .0005, box = [c.lng - dx, c.lat - dy, c.lng + dx, c.lat + dy], json = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw Error(`HTTP ${r.status} ${u}`); return r.json(); };
  const root = 'https://stac.overturemaps.org/', cat = await json(root + 'catalog.json'), release = cat.links.filter(l => l.rel === 'child').map(l => l.href.match(/\d{4}-\d\d-\d\d\.\d+/)?.[0]).filter(Boolean).sort().at(-1), touch = (a, b, c2, d) => a <= box[2] && b >= box[0] && c2 <= box[3] && d >= box[1];
  const read = async (theme, columns) => { // only the files and row groups that touch the box are read
    const base = `${root}${release}/${theme}/`, items = (await json(base + 'collection.json')).links.filter(l => l.rel === 'item'), urls = [], out = []; for (let i = 0; i < items.length; i += 32) await Promise.all(items.slice(i, i + 32).map(async l => { const d = await json(new URL(l.href, base)); if (touch(d.bbox[0], d.bbox[2], d.bbox[1], d.bbox[3])) urls.push(d.assets.aws.href); }));
    for (const url of urls) { const file = cachedAsyncBuffer(await asyncBufferFromUrl({ url })), metadata = await parquetMetadataAsync(file), G = []; let at = 0; for (const g of metadata.row_groups) { const n = Number(g.num_rows), s = k => g.columns.find(c => c.meta_data.path_in_schema.join('.') === 'bbox.' + k).meta_data.statistics; if (touch(s('xmin').min_value, s('xmax').max_value, s('ymin').min_value, s('ymax').max_value)) G.push([at, at + n]); at += n; }
      await Promise.all(G.map(async ([rowStart, rowEnd]) => { for (const r of await parquetReadObjects({ file, metadata, compressors, rowStart, rowEnd, columns: ['bbox', ...columns] })) if (touch(r.bbox.xmin, r.bbox.xmax, r.bbox.ymin, r.bbox.ymax)) out.push(r); })); }
    return out;
  };
  const [b, p] = await Promise.all([read('buildings/building', ['geometry', 'height', 'num_floors', 'sources']), read('places/place', ['names', 'basic_category', 'confidence'])]);
  const o = { release, buildings: b.map(r => ({ g: r.geometry, h: r.height, f: r.num_floors, s: r.sources?.[0]?.dataset, q: r.sources?.[0]?.confidence })), places: p.map(r => ({ n: r.names?.primary, c: r.basic_category, q: r.confidence, lng: r.bbox.xmin, lat: r.bbox.ymin })) }; fs.mkdirSync('tools/surroundings/work', { recursive: true }); fs.writeFileSync(WORK, JSON.stringify(o, (k, v) => typeof v === 'bigint' ? Number(v) : v)); return o;
}
let raw; try { raw = process.argv.includes('--cached') ? JSON.parse(fs.readFileSync(WORK, 'utf8')) : await download(); } catch (e) { console.error('Buildings could not be read:', e.message, fs.existsSync(D + 'buildings.json') ? '| the old buildings.json is kept' : ''); process.exit(1); }
const inside = (q, p) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > q[1]) !== (p[j][1] > q[1]) && q[0] < (p[j][0] - p[i][0]) * (q[1] - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; }, seg = (q, a, b) => { const x = b[0] - a[0], z = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * x + (q[1] - a[1]) * z) / (x * x + z * z || 1))); return Math.hypot(q[0] - a[0] - t * x, q[1] - a[1] - t * z); };
const ring = p => p.map((a, i) => [a, p[(i + 1) % p.length]]), roads = [...L.extRoads.map(r => ({ line: r.line, w: 7 })), ...(sur?.roads || [])], used = {}, list = []; let site = 0, road = 0, doubt = 0;
for (const b of raw.buildings) for (const poly of b.g.type === 'Polygon' ? [b.g.coordinates] : b.g.coordinates) {
  const p = poly[0].slice(0, -1).map(q => geo.toLocal(q[1], q[0])), c = [0, 1].map(k => p.reduce((s, a) => s + a[k], 0) / p.length), d = Math.hypot(...c); if (d > R || p.length < 3) continue;
  if (inside(c, L.boundary) || p.some(q => inside(q, L.boundary) || ring(L.boundary).some(e => seg(q, ...e) < 1.5))) { site++; continue; } if (roads.some(r => r.line.some((a, i) => i && seg(c, r.line[i - 1], a) < r.w / 2 + 1))) { road++; continue; }
  // large outlines with low confidence are mostly field strips seen from above, not sheds
  const area = Math.abs(ring(p).reduce((s, [a, e]) => s + a[0] * e[1] - e[0] * a[1], 0) / 2); if (b.q && b.q < .7 && area > 150) { doubt++; continue; }
  used[b.s] = (used[b.s] || 0) + 1; list.push({ d, v: [Math.round((b.h || (b.f || 0) * 3.2) * 10), ...p.flat().map(v => Math.round(v * 10))] });
}
list.sort((a, b) => a.d - b.d); const names = [], seen = new Set();
for (const p of raw.places.filter(p => p.n && p.q >= .85 && NAMED.test(p.c || '')).sort((a, b) => b.q - a.q)) { const q = geo.toLocal(p.lat, p.lng).map(Math.round), k = p.n.toLowerCase(); if (Math.hypot(...q) > 1200 || seen.has(k) || hide.includes(k)) continue; seen.add(k); names.push({ name: p.n, p: q }); }
fs.writeFileSync(D + 'buildings.json', JSON.stringify({ credit: '© OpenStreetMap contributors, Overture Maps, Google Open Buildings', release: raw.release, radiusM: R, names, list: list.map(b => b.v) }) + '\n');
console.log(`${list.length} buildings within ${R} m`, used, `| left out: ${site} on or against the site, ${road} on a road, ${doubt} doubtful | names: ${names.map(n => n.name).join(', ')} | ${(fs.statSync(D + 'buildings.json').size / 1024).toFixed(0)} KB`);
