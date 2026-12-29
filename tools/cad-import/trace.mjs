// Reads the CAD plan PDF: plot outlines, plot numbers, side figures, area table.
// Usage: node tools/cad-import/trace.mjs <plan.pdf> [out.json]
// The CFG block is per drawing (layer colours, page region, wall corners, common-use divider).
import fs from 'fs';
import * as P from 'pdfjs-dist/legacy/build/pdf.mjs';

const CFG = {
  plotColour: '#00ff00',
  region: { x0: 130, x1: 500, y0: 125, y1: 342 },      // layout area on the page, in points
  extra: [[438.8, 166.0, 426.8, 133.3]],               // TANGEDCO / Local Body divider (thin cyan strip on the plan)
  corners: [[496.1, 248.2], [431.2, 131.7]],           // compound-wall corners that no plot line touches
  common: ['TANGEDCO', 'LOCALBODY'],
};
export const feet = s => { const m = /^(\d+)'(?:-(\d+)")?$/.exec(s.trim()); return m ? +m[1] + (+m[2] || 0) / 12 : null; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const areaOf = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const inside = (q, p) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > q[1]) !== (p[j][1] > q[1]) && q[0] < (p[j][0] - p[i][0]) * (q[1] - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };

async function readPdf(file) {
  const doc = await P.getDocument({ data: new Uint8Array(fs.readFileSync(file)), verbosity: 0 }).promise;
  const page = await doc.getPage(1), ol = await page.getOperatorList(), O = P.OPS;
  let m = [1, 0, 0, 1, 0, 0], col = '#000', w = 1, cur, start, pend = []; const st = [], segs = [];
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const T = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  ol.fnArray.forEach((f, i) => {
    const a = ol.argsArray[i];
    if (f === O.save) st.push([m, col, w]); else if (f === O.restore) [m, col, w] = st.pop();
    else if (f === O.transform) m = mul(m, a); else if (f === O.setLineWidth) w = a[0];
    else if (f === O.setStrokeRGBColor) col = typeof a[0] === 'string' ? a[0] : '#' + [...a].map(v => v.toString(16).padStart(2, '0')).join('');
    else if (f === O.constructPath) {
      const [ops, c] = a; let k = 0;
      for (const q of ops) {
        if (q === O.moveTo) { cur = start = T(c[k], c[k + 1]); k += 2; }
        else if (q === O.lineTo) { const n = T(c[k], c[k + 1]); k += 2; pend.push([cur, n]); cur = n; }
        else if (q === O.curveTo) { cur = T(c[k + 4], c[k + 5]); k += 6; }
        else if (q === O.closePath) { pend.push([cur, start]); cur = start; } else k += 4;
      }
    } else if (f === O.stroke || f === O.closeFillStroke) { for (const [a, b] of pend) segs.push({ col, w, a, b }); pend = []; }
    else if (f === O.endPath || f === O.fill) pend = [];
  });
  const text = (await page.getTextContent()).items.filter(t => t.str.trim()).map(t => {
    const r = Math.atan2(t.transform[1], t.transform[0]), h = Math.hypot(t.transform[0], t.transform[1]);
    return { s: t.str.trim(), x: t.transform[4], y: t.transform[5], r, c: [t.transform[4] + Math.cos(r) * t.width / 2 - Math.sin(r) * h * .35, t.transform[5] + Math.sin(r) * t.width / 2 + Math.cos(r) * h * .35] };
  });
  return { segs, text };
}

export async function trace(file) {
  const { segs, text } = await readPdf(file), R = CFG.region;
  const V = [], node = p => { let i = V.findIndex(q => dist(p, q) < 0.8); if (i < 0) { V.push(p); i = V.length - 1; } return i; };
  const E = new Set(), key = (a, b) => a < b ? a + '_' + b : b + '_' + a;
  for (const s of [...segs.filter(s => s.col === CFG.plotColour && s.w > 0), ...CFG.extra.map(e => ({ a: e.slice(0, 2), b: e.slice(2) }))]) { const a = node(s.a), b = node(s.b); if (a !== b) E.add(key(a, b)); }
  // compound wall ring: the outermost line ends (each lies on the wall) in order around the hull
  const wall = CFG.corners.map(node), all = V.map((_, i) => i);
  const hull = (() => { const s = [...all].sort((a, b) => V[a][0] - V[b][0] || V[a][1] - V[b][1]), x = (o, a, b) => (V[a][0] - V[o][0]) * (V[b][1] - V[o][1]) - (V[a][1] - V[o][1]) * (V[b][0] - V[o][0]); const h = l => { const r = []; for (const p of l) { while (r.length > 1 && x(r.at(-2), r.at(-1), p) <= 0) r.pop(); r.push(p); } r.pop(); return r; }; return [...h(s), ...h(s.reverse())]; })();
  const ring = []; hull.forEach((a, i) => { const b = hull[(i + 1) % hull.length], L = dist(V[a], V[b]); const on = all.map(k => { const t = ((V[k][0] - V[a][0]) * (V[b][0] - V[a][0]) + (V[k][1] - V[a][1]) * (V[b][1] - V[a][1])) / L / L; const q = [V[a][0] + t * (V[b][0] - V[a][0]), V[a][1] + t * (V[b][1] - V[a][1])]; return { k, t, d: dist(q, V[k]) }; }).filter(o => o.t >= 0 && o.t < 1 && o.d < 2 && o.k !== b).sort((p, q) => p.t - q.t); ring.push(...on.map(o => o.k)); });
  const uniq = [...new Set(ring)]; uniq.forEach((a, i) => { const b = uniq[(i + 1) % uniq.length]; E.add(key(a, b)); });
  // split edges at any node lying on them
  let again = true; while (again) { again = false; for (const e of [...E]) { const [a, b] = e.split('_').map(Number), L = dist(V[a], V[b]); const k = all.find(k => { if (k === a || k === b) return false; const t = ((V[k][0] - V[a][0]) * (V[b][0] - V[a][0]) + (V[k][1] - V[a][1]) * (V[b][1] - V[a][1])) / L / L; if (t <= 0 || t >= 1) return false; return Math.abs((V[k][0] - V[a][0]) * (V[b][1] - V[a][1]) - (V[k][1] - V[a][1]) * (V[b][0] - V[a][0])) / L < 0.6; }); if (k !== undefined) { E.delete(e); E.add(key(a, k)); E.add(key(k, b)); again = true; } } }
  // faces
  const adj = V.map(() => []); for (const e of E) { const [a, b] = e.split('_').map(Number); adj[a].push(b); adj[b].push(a); }
  adj.forEach((l, i) => l.sort((p, q) => Math.atan2(V[p][1] - V[i][1], V[p][0] - V[i][0]) - Math.atan2(V[q][1] - V[i][1], V[q][0] - V[i][0])));
  const seen = new Set(), faces = [];
  for (let a = 0; a < V.length; a++) for (const b of adj[a]) { if (seen.has(a + '>' + b)) continue; const f = []; let u = a, v = b; while (!seen.has(u + '>' + v)) { seen.add(u + '>' + v); f.push(u); const l = adj[v], n = l[(l.indexOf(u) - 1 + l.length) % l.length]; u = v; v = n; } if (areaOf(f.map(i => V[i])) > 5) faces.push(f); }
  const inR = t => t.x > R.x0 && t.x < R.x1 && t.y > R.y0 && t.y < R.y1;
  const plots = [];
  for (const t of text.filter(inR)) if ((/^\d{1,3}$/.test(t.s) && t.x < 470) || CFG.common.includes(t.s)) { const f = faces.filter(f => inside(t.c, f.map(i => V[i]))).sort((a, b) => areaOf(a.map(i => V[i])) - areaOf(b.map(i => V[i])))[0]; if (f) plots.push({ id: t.s, f }); }
  // printed side figures → runs of straight edges
  const chains = new Map(); const unit = (a, b) => { const L = dist(V[a], V[b]); return [(V[b][0] - V[a][0]) / L, (V[b][1] - V[a][1]) / L]; };
  for (const p of plots) { // sides = corners with a turn of more than 4 degrees
    const n = p.f.length, turn = p.f.map((v, i) => { const u = unit(p.f[(i - 1 + n) % n], v), w = unit(v, p.f[(i + 1) % n]); return Math.abs(Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1])) > 4 * Math.PI / 180; });
    const s0 = turn.indexOf(true); p.sides = []; for (let k = 0; k < n; k++) { const i = (s0 + k) % n; if (turn[i]) p.sides.push([p.f[i]]); p.sides.at(-1).push(p.f[(i + 1) % n]); }
    for (const s of p.sides) for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) chains.set(key(s[i], s[j]), [s[i], s[j]]);
  }
  const figs = text.filter(t => inR(t) && feet(t.s) !== null).map(t => ({ ...t, ft: feet(t.s) }));
  // scale: least squares of printed figure against the closest parallel edge
  let K = 1.577; const pick = () => { const c = []; for (const t of figs) for (const [k, [a, b]] of chains) { const L = dist(V[a], V[b]), u = unit(a, b), par = Math.abs(Math.sin(Math.atan2(u[1], u[0]) - t.r)); if (par > .3) continue; const M = [(V[a][0] + V[b][0]) / 2, (V[a][1] + V[b][1]) / 2], dx = [t.c[0] - M[0], t.c[1] - M[1]], along = Math.abs(dx[0] * u[0] + dx[1] * u[1]), off = Math.abs(dx[0] * u[1] - dx[1] * u[0]); if (off < 7 && along < Math.max(6, L * .3)) c.push({ t, k, L, score: off / 3 + along / 6 + Math.abs(L * K - t.ft) * 1.2 }); } c.sort((p, q) => p.score - q.score); const ut = new Set(), uk = new Map(); for (const o of c) if (!ut.has(o.t) && !uk.has(o.k)) { ut.add(o.t); uk.set(o.k, o); } return { ut, uk }; };
  let A = pick(); const good = [...A.uk.values()].filter(o => Math.abs(o.L * K - o.t.ft) < 1); K = good.reduce((s, o) => s + o.L * o.t.ft, 0) / good.reduce((s, o) => s + o.L * o.L, 0); A = pick();
  const cadOf = s => { const w = A.uk.get(key(s[0], s.at(-1))); if (w) return w.t.ft; const best = i => { if (i === s.length - 1) return 0; for (let j = s.length - 1; j > i; j--) { if (i === 0 && j === s.length - 1) continue; const o = A.uk.get(key(s[i], s[j])); if (o) { const r = best(j); if (r !== null) return o.t.ft + r; } } return null; }; return best(0); };
  // road edges: a side piece used by one plot only that is not on the compound wall (the west side is the bitumen road)
  const use = {}; for (const p of plots) p.f.forEach((v, i) => { const k = key(v, p.f[(i + 1) % p.f.length]); use[k] = (use[k] || 0) + 1; });
  const roadsL = text.filter(t => /Layout Road/.test(t.s)).map(t => ({ ft: parseInt(t.s), c: t.c, r: t.r })), ringE = new Set(uniq.map((a, i) => key(a, uniq[(i + 1) % uniq.length])));
  const west = k => { const [a, b] = k.split('_').map(Number); return Math.max(V[a][0], V[b][0]) < 176 && Math.abs(V[a][1] - V[b][1]) > Math.abs(V[a][0] - V[b][0]) && !(V[a][0] > 149 && V[a][0] < 163 && V[b][0] > 149 && V[b][0] < 163 && Math.abs(V[a][1] - V[b][1]) < 11); };
  for (const p of plots) {
    const pts = p.f.map(i => V[i]); p.areaFt = areaOf(pts) * K * K; p.poly = pts.map(q => [+q[0].toFixed(2), +q[1].toFixed(2)]);
    p.corners = p.sides.map(s => V[s[0]]); p.drawn = p.sides.map(s => dist(V[s[0]], V[s.at(-1)]) * K); p.cad = p.sides.map(cadOf); p.roads = [];
    p.f.forEach((v, i) => { const b = p.f[(i + 1) % p.f.length], k = key(v, b), L = dist(V[v], V[b]) * K; if (use[k] > 1 || L < 9.84) return; const isW = west(k); if (ringE.has(k) && !isW) return; const u = unit(v, b), deg = ((Math.atan2(u[1], u[0]) * 180 / Math.PI) + 180) % 180, along = deg > 145 && deg < 175, across = deg > 60 && deg < 85; if (!along && !across) return; const nx = u[1], ny = -u[0], face = Math.abs(nx) > Math.abs(ny) ? (nx > 0 ? 'East' : 'West') : (ny > 0 ? 'North' : 'South'); let road; if (isW) road = 'Bitumen'; else if (along) road = 33; else { const M = [(V[v][0] + V[b][0]) / 2, (V[v][1] + V[b][1]) / 2], ux = q => q[0] * Math.cos(-.358) + q[1] * Math.sin(-.358); road = roadsL.filter(r => r.r > 0).sort((g, h) => Math.abs(ux(g.c) - ux(M)) - Math.abs(ux(h.c) - ux(M)))[0].ft; } const side = p.sides.findIndex(q => { const i = q.indexOf(v); return i >= 0 && q[i + 1] === b; }); p.roads.push({ face, road, ft: L, side }); });
  }
  // area table printed on the plan
  const table = {}; for (const [xn, xc, xs] of [[435, 456, 482], [515, 536, 560]]) for (const t of text.filter(t => /^\d{1,2}$/.test(t.s) && Math.abs(t.x - xn) < 9 && t.y > 300)) { const near = x => text.filter(q => Math.abs(q.x - x) < 9 && Math.abs(q.y - t.y) < 4 && q !== t && /^[\d.]+$/.test(q.s)).sort((a, b) => Math.abs(a.y - t.y) - Math.abs(b.y - t.y))[0]; table[t.s] = { cent: near(xc)?.s, sqft: near(xs)?.s }; }
  return { ring: uniq.map(i => V[i]), ftPerPt: K, plots, table, unplaced: figs.filter(t => !A.ut.has(t)).map(t => t.s), placed: A.ut.size, layoutSqft: areaOf(uniq.map(i => V[i])) * K * K };
}
if (process.argv[1]?.replace(/\\/g, '/').endsWith('cad-import/trace.mjs')) {
  const t = await trace(process.argv[2]); fs.writeFileSync(process.argv[3] || 'tools/cad-import/work/trace.json', JSON.stringify(t));
  console.log('ft/pt', t.ftPerPt.toFixed(4), 'plots', t.plots.length, 'layout sqft', t.layoutSqft.toFixed(0), 'figures placed', t.placed, 'unplaced', t.unplaced.join(' '), 'table rows', Object.keys(t.table).length);
  const r = v => v === null ? '-' : v.toFixed(1);
  for (const p of t.plots) console.log(p.id.padEnd(9), p.areaFt.toFixed(0).padStart(5), JSON.stringify(t.table[p.id]) || '', '| drawn', p.drawn.map(r).join(' / '), '| cad', p.cad.map(r).join(' / '), '|', p.roads.map(x => `${x.face}:${x.road}`).join(' '));
}
