// Project Intake Sheet -> project.json, map.json corners, reserved-site rows (section 9.2).
// Usage: npm run import -- <SHEET_ID | intake.xlsx>
// The Plots tab is written to tools/cad-import/work/plots.csv; run `npm run layout` first/after when plots change.
import fs from 'fs'; import { execFileSync } from 'child_process'; import { parseCsv } from './lib/csv.mjs';
const src = process.argv[2]; if (!src) { console.error('Give a Google Sheet ID or an .xlsx file.'); process.exit(1); }
const D = 'public/data/', rd = f => JSON.parse(fs.readFileSync(D + f, 'utf8')), wr = (f, o) => fs.writeFileSync(D + f, JSON.stringify(o, null, 2) + '\n');
let tab;
if (/\.xlsx$/i.test(src)) { const X = (await import('exceljs')).default, wb = new X.Workbook(); await wb.xlsx.readFile(src); tab = async n => { const ws = wb.getWorksheet(n), R = []; ws?.eachRow(r => R.push(Array.from({ length: ws.columnCount }, (_, i) => r.getCell(i + 1).text.trim()))); return R; }; }
else tab = async n => { const r = await fetch(`https://docs.google.com/spreadsheets/d/${src}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(n)}`); const t = await r.text(); if (!r.ok || t.startsWith('<')) throw Error(`Tab "${n}" could not be read. Is the sheet shared as "Anyone with the link: Viewer"?`); return parseCsv(t).map(r => r.map(v => v.trim())); };
const names = ['Project', 'Brand', 'Contact', 'Peek', 'Plots', 'CommonUse', 'Corners', 'Details', 'Highlights', 'Locality', 'Messages', 'Offers', 'Surroundings', 'Landmarks'];
const T = Object.fromEntries(await Promise.all(names.map(async n => [n, await tab(n)])));
const kv = n => Object.fromEntries(T[n].slice(1).map(r => [r[0], r[1] ?? ''])), body = n => T[n].slice(1).filter(r => r[0]);
const P = kv('Project'), B = kv('Brand'), C = kv('Contact'), SU = kv('Surroundings');
for (const k of ['accent', 'accentSoft', 'highlight', 'loading']) if (!/^#[0-9a-f]{6}$/i.test(B[k])) throw Error(`Brand ${k} is not a 6-digit hex colour: "${B[k]}"`);
if (!/^\d{11,15}$/.test(C.whatsapp)) throw Error('Contact whatsapp needs 11-15 digits with the country code');
const tabs = []; for (const [t, h, type, a, b] of body('Details')) { let q = tabs.find(x => x.name === t); if (!q) tabs.push(q = { name: t, sections: [] }); let s = q.sections.find(x => x.h === h && x[type]); if (!s) q.sections.push(s = { h, [type]: type === 'text' || type === 'note' ? a : [] }); if (type === 'table') s.table.push([a, b]); if (type === 'list') s.list.push(a); }
const loc = { title: 'Locality', intro: '', note: '', showDistance: false, groups: [] };
for (const [i, h, p, d] of body('Locality')) { if (['title', 'intro', 'note'].includes(i)) { loc[i] = p; continue; } if (i === 'showDistance') { loc[i] = /^y/i.test(p); continue; } let g = loc.groups.find(g => g.h === h); if (!g) loc.groups.push(g = { icon: i, h, items: [] }); g.items.push([p, d]); }
// Landmarks: places without a position are not drawn; they are listed so the position can be asked for
const LH = (T.Landmarks[0] || []).map(h => h.toLowerCase()), cell = (r, h) => r[LH.indexOf(h)] || '', yes = v => !/^n/i.test(v), waiting = [], landmarks = { travel: { speedKmh: +SU.speedKmh || 35, roadFactor: +SU.roadFactor || 1.3 }, items: [] };
for (const r of body('Landmarks')) { const lat = +cell(r, 'lat'), lng = +cell(r, 'lng'); if (!lat || !lng) { waiting.push(r[0]); continue; } landmarks.items.push({ name: r[0], icon: cell(r, 'type'), lat, lng, ...(+cell(r, 'road km') ? { roadKm: +cell(r, 'road km') } : {}), ...(+cell(r, 'fixed mins') ? { mins: +cell(r, 'fixed mins') } : {}), major: yes(cell(r, 'major (y/n)')), arrow: yes(cell(r, 'arrow (y/n)')), arrowName: cell(r, 'arrow name'), phoneName: cell(r, 'phone name') }); }
if (waiting.length) console.log('Landmarks without a position (not drawn):', waiting.join('; '));
const of = body('Offers'), oget = k => of.find(r => r[0] === k)?.[1] ?? '';
// Price badge: Offers rows "price | value | unit | note". Without such rows the prices already in project.json are kept.
const rates = of.filter(r => r[0] === 'price').map(([, value, unit, note]) => ({ value, unit, ...(note ? { note } : {}) })), price = rates.length ? { show: true, title: 'Plot Pricing', rows: rates } : fs.existsSync(D + 'project.json') ? rd('project.json').price : undefined;
// Google Maps address of the location button: Project row "mapLink", else the one already in project.json
const mapLink = P.mapLink || (fs.existsSync(D + 'project.json') && rd('project.json').mapLink);
const layout = rd('layout.json'), project = {
  ...P, ...(mapLink ? { mapLink } : {}), logo: B.logo || false, peek: body('Peek').map(([value, label]) => ({ value, label })), contact: C, locality: loc, landmarks,
  highlights: { title: 'Highlights', items: body('Highlights').map(([icon, text]) => ({ icon, text })) },
  messages: kv('Messages'),
  sizeBands: P.sizeBand1 ? [+P.sizeBand1, +P.sizeBand2] : [],
  colors: { accent: B.accent, accentSoft: B.accentSoft, highlight: B.highlight, loading: B.loading, status: { available: '#2fa866', booked: '#f2a71b', sold: '#d8433b' }, facing: { North: '#3f7fd6', South: '#e8803a', East: '#38a86b', West: '#9b62c9' }, size: ['#9fd0f5', '#4a97dc', '#1f5da8'], commonUse: { park: '#7cc36a', temple: '#e2a04a', shop: '#b88ad6', open: '#c9c3a5', transformer: '#b9b2a3' } },
  scene: { arch: { text: B.archText, pillar: B.archPillar, beam: B.archBeam, trim: B.archTrim, sign: B.archSign }, wall: { color: B.wallColor, cap: B.wallCap } },
  offer: { badges: of.filter(r => !['show', 'text', 'button', 'price'].includes(r[0])).map(([icon, text]) => ({ icon, text })), show: /^y/i.test(oget('show')), text: oget('text'), button: oget('button') || 'Offers' }, price, tabs,
};
wr('project.json', project);
const map = fs.existsSync(D + 'map.json') ? rd('map.json') : { groundAltitudeM: 0, areaRadiusM: 6000, mapType: 'HYBRID', renderer: '3d' };
const list = v => (v || '').split(',').map(s => s.trim()).filter(Boolean); map.startView = /^map/i.test(P.startView || '') ? 'map' : '3d'; map.surroundings = { detailRadiusM: +SU.detailRadiusM || 500, radiusKm: +SU.radiusKm || 2.5, buildingRadiusM: +SU.buildingRadiusM || 1500, skipLayers: list(SU.skipLayers), hide: list(SU.hide) }; map.corners = {}; map.cornerNames = {};
for (const [c, name, la, ln] of body('Corners')) { const i = /^\d+$/.test(c) ? +c : layout.corners[c.toLowerCase()]; if (i == null || !(+la) || !(+ln)) throw Error('Corners row not usable: ' + c); map.corners[i] = [+la, +ln]; map.cornerNames[i] = name; }
map.approxCenter = ['0', '1'].map(k => +(Object.values(map.corners).reduce((a, c) => a + c[k], 0) / Object.keys(map.corners).length).toFixed(6)); wr('map.json', map);
for (const [id, title, kind, use, shows] of body('CommonUse')) { const c = layout.commonUse.find(c => c.id === id); if (!c) throw Error('CommonUse: no such site on the drawing: ' + id); Object.assign(c, { title, kind, rows: [['Use', use], ['Model shows', shows]] }); }
fs.writeFileSync(D + 'layout.json', JSON.stringify(layout, null, 1).replace(/\[\s+(-?[\d.]+|null),\s+(-?[\d.]+|null)\s+\]/g, '[$1, $2]') + '\n');
// diff report: Plots tab against the drawing
const H = T.Plots[0].map(h => h.toLowerCase()), q = re => H.findIndex(h => re.test(h)), [iN, iA, iF] = [q(/plot no/), q(/sq/), q(/facing/)]; let diffs = 0;
for (const r of T.Plots.slice(1)) { if (!/^\d+$/.test(r[iN])) continue; const p = layout.plots.find(p => p.n === +r[iN]); if (!p) throw Error('Plots: unknown plot ' + r[iN]); const a = p.area * 10.7639; if (Math.abs(+r[iA] / a - 1) > .02 || p.facing[0] !== r[iF]) { diffs++; console.log(`plot ${p.n}: sheet ${r[iA]} sq.ft ${r[iF]}, drawing ${a.toFixed(0)} ${p.facing[0]}`); } }
fs.mkdirSync('tools/cad-import/work', { recursive: true }); fs.writeFileSync('tools/cad-import/work/plots.csv', T.Plots.map(r => r.map(v => /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v).join(',')).join('\n'));
console.log('imported', project.name, '| plot differences:', diffs); execFileSync(process.execPath, ['tools/validate-data.mjs'], { stdio: 'inherit' });
