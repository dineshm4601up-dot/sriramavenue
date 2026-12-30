// Real buildings from buildings.json: true outline, place and size. Heights, colours and roof shapes are not in the data; they are chosen from the size of the outline.
import * as T from 'three'; import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js'; import { S, el, esc, LOW } from '../state.js'; import { Mesher, inset, signed } from './geom.js';
const WALL = ['#f1e9da', '#e9dfcd', '#f4f0e8', '#e6d3bd', '#dfe5e4', '#efd9c4', '#d9e0d0'], FLAT = ['#bcb6aa', '#a9a498', '#cec9be', '#b6a896', '#c2b8a8'], SHEET = ['#7196bd', '#a4adb2', '#b56f58', '#86a6a3', '#c2c7c9'], TILE = ['#b5654a', '#a8583f', '#bd7857'], Y = -.5;
let boxes = [];
/** Is a point inside or within m metres of a building? (used to keep trees out) */
export const onBuilding = (q, m) => boxes.some(b => q[0] > b[0] - m && q[0] < b[2] + m && q[1] > b[1] - m && q[1] < b[3] + m);
const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }, pick = (a, i, k) => a[Math.floor(rnd(i, k) * a.length)];
const quad = (m, a, b, c, d, col) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, k = n[1] < 0 ? -1 : 1, N = n.map(t => t / l * k); m.tri(a, b, c, N, col); m.tri(a, c, d, N, col); };
/** Pitched roof on a four-sided outline, ridge along the long side; the two gable ends are closed. */
function gable(m, p, h, rise, top, side) {
  const len = i => Math.hypot(p[(i + 1) % 4][0] - p[i][0], p[(i + 1) % 4][1] - p[i][1]), q = len(0) + len(2) >= len(1) + len(3) ? p : [p[1], p[2], p[3], p[0]], mid = (a, b) => [(a[0] + b[0]) / 2, h + rise, (a[1] + b[1]) / 2], at = a => [a[0], h, a[1]], [a, b, c, d] = q.map(at), r1 = mid(q[0], q[3]), r2 = mid(q[1], q[2]), C = new T.Color(top), W = new T.Color(side);
  quad(m, a, b, r2, r1, C); quad(m, c, d, r1, r2, C.clone().multiplyScalar(.93)); for (const [x, y, z] of [[d, a, r1], [b, c, r2]]) { const l = Math.hypot(y[0] - x[0], y[2] - x[2]) || 1; m.tri(x, y, z, [(y[2] - x[2]) / l, 0, -(y[0] - x[0]) / l], W); }
}
function windows(m, p, h, i, shed) {
  const G = new T.Color('#566b7a'), D = new T.Color(shed ? '#7d8a92' : '#7a5436'), floors = shed ? 1 : Math.max(1, Math.round(h / 3.2)); let door = false;
  p.forEach((a, k) => { const b = p[(k + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 2.8) return; const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [u[1] * .05, -u[0] * .05], c = Math.min(14, Math.max(1, Math.floor(l / (shed ? 6 : 3.4)))), put = (s, w, y0, y1, col) => { const x = a[0] + u[0] * s + n[0], z = a[1] + u[1] * s + n[1]; const e = [x + u[0] * w, z + u[1] * w]; m.tri([x, y0, z], [x, y1, z], [e[0], y1, e[1]], [n[0] * 20, 0, n[1] * 20], col); m.tri([x, y0, z], [e[0], y1, e[1]], [e[0], y0, e[1]], [n[0] * 20, 0, n[1] * 20], col); };
    for (let f = 0; f < floors; f++) for (let j = 0; j < c; j++) { const s = l * (j + .5) / c, y = Y + f * 3.2; if (!f && !door && j === Math.floor(c / 2) && l > 4) { door = true; put(s - (shed ? 1.8 : .55), shed ? 3.6 : 1.1, Y, Y + (shed ? 3.6 : 2.1), D); continue; } if (shed) put(s - 1.2, 2.4, Y + h * .68, Y + h * .82, G); else put(s - .65, 1.3, y + 1, y + 2.2, G); } });
}
export function buildBuildings(scene) {
  boxes = []; const B = S.buildings; if (!B?.list?.length) return; const solid = new Mesher(), shade = new Mesher(), dark = new T.Color('#fff'), far = LOW ? 900 : 1e9, detail = LOW ? 260 : 620, live = LOW ? 115 : 300;
  B.list.forEach((v, i) => {
    let p = []; for (let k = 1; k < v.length; k += 2) p.push([v[k] / 10, v[k + 1] / 10]); const c = [0, 1].map(k => p.reduce((s, a) => s + a[k], 0) / p.length), d = Math.hypot(...c); if (d > far) return; const area = signed(p); if (area < 0) p.reverse(); const A = Math.abs(area), four = p.length === 4;
    if (d < 760) boxes.push([Math.min(...p.map(a => a[0])), Math.min(...p.map(a => a[1])), Math.max(...p.map(a => a[0])), Math.max(...p.map(a => a[1]))]);
    const e = p.map((a, k) => Math.hypot(p[(k + 1) % p.length][0] - a[0], p[(k + 1) % p.length][1] - a[1])), short = four ? Math.min(e[0] + e[2], e[1] + e[3]) / 2 : Math.sqrt(A), long = A / Math.max(1, short), row = four && long / short > 3.2, shed = A > 260 || (row && A > 120), r = rnd(i, 1);
    const h = v[0] ? v[0] / 10 : shed ? (row ? 3.8 : Math.min(8.5, 5.2 + A / 900)) : A < 28 ? 2.6 : A < 75 ? 3.3 : r < .52 ? 3.4 : r < .92 ? 6.6 : 9.8, pitched = four && (shed || A < 28 ? true : A < 75 ? r < .45 : r < .12), wall = shed ? pick(['#dcdcd6', '#e6e2d8', '#cfd6d8'], i, 2) : pick(WALL, i, 2);
    solid.prism(p, Y, Y + h, pitched ? wall : '#e2dccf', wall); if (pitched) gable(solid, p, Y + h + .02, Math.min(short * (shed ? .13 : .24), 3.2), pick(shed || r < .2 ? SHEET : TILE, i, 3), wall);
    else { const q = short > 3 ? inset(p, .3) : null; if (q && q.every(a => Number.isFinite(a[0])) && signed(q) > 0) { solid.prism(q, Y + h + .04, Y + h + .04, pick(FLAT, i, 3)); if (d < detail * 1.6 && short > 6) { const s = (x, w) => [c[0] + (p[0][0] - c[0]) * x + w[0], c[1] + (p[0][1] - c[1]) * x + w[1]], z = shed ? 0 : 1; if (z) { solid.prism([s(.42, [-1.2, -1.4]), s(.42, [1.2, -1.4]), s(.42, [1.2, 1.4]), s(.42, [-1.2, 1.4])], Y + h, Y + h + 2.3, '#ddd6c8', wall); solid.prism([s(-.4, [-.6, -.6]), s(-.4, [.6, -.6]), s(-.4, [.6, .6]), s(-.4, [-.6, .6])], Y + h, Y + h + 1.2, '#2f3437'); } } } }
    if (d < detail) windows(solid, p, h, i, shed);
    // soft ground shadow, so far buildings stand on the ground too (the live shadow covers only the site)
    if (d < live) return; const o = [h * .6, -h * .467], y = Y + .07 + (i % 5) * .004, g = a => [a[0], y, a[1]], t = p.map(a => [a[0] + o[0], a[1] + o[1]]); shade.prism(t, y, y, dark); p.forEach((a, k) => { const n = (k + 1) % p.length; quad(shade, g(a), g(p[n]), g(t[n]), g(t[k]), dark); });
  });
  for (let i = 0; i < solid.p.length; i += 3) if (solid.p[i + 1] < Y + .05) for (let k = 0; k < 3; k++) solid.c[i + k] *= .66; // darker towards the ground, like real corner shade
  const s = new T.Mesh(shade.build(), new T.MeshBasicMaterial({ color: '#3d3a26', side: T.DoubleSide, transparent: true, opacity: .3, depthWrite: false })); s.material.fog = true; scene.add(s);
  const m = new T.Mesh(solid.build(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, side: T.DoubleSide })); m.castShadow = m.receiveShadow = true; scene.add(m);
  for (const n of B.names || []) { const o = new CSS2DObject(el(`<div class="lb place bld">${esc(n.name)}</div>`)); o.position.set(n.p[0], 14, n.p[1]); o.userData.far = 1300; scene.add(o); }
}
