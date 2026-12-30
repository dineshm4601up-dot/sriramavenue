// Reserved sites as true-scale models: a transformer yard and a small park. Pure geometry (no page access), so the same code also makes the map models.
import * as T from 'three'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const V = T.Vector3, UP = new V(0, 1, 0), TOP = .32;
/** Collects coloured primitives; everything is merged into one mesh. */
class Kit {
  constructor() { this.g = []; }
  add(g, c, m) { g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); const k = new T.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); g.deleteAttribute('uv'); this.g.push(g); return this; }
  box(w, h, d, c, x, y, z, turn = 0) { return this.add(new T.BoxGeometry(w, h, d), c, new T.Matrix4().makeRotationY(turn).setPosition(x, y, z)); }
  cyl(r0, r1, h, c, x, y, z, n = 8) { return this.add(new T.CylinderGeometry(r1, r0, h, n), c, new T.Matrix4().makeTranslation(x, y + h / 2, z)); }
  rod(a, b, r, c, n = 5) { const A = new V(...a), B = new V(...b), l = A.distanceTo(B); return this.add(new T.CylinderGeometry(r, r, l, n), c, new T.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(UP, B.sub(A).normalize()), new V(1, 1, 1))); }
  ball(r, c, x, y, z, d = 1, s = [1, 1, 1]) { return this.add(new T.IcosahedronGeometry(r, d).scale(...s), c, new T.Matrix4().makeTranslation(x, y, z)); }
  flat(pts, y, c) { const p = T.ShapeUtils.area(pts.map(q => new T.Vector2(...q))) < 0 ? [...pts].reverse() : pts, o = []; for (const [i, j, k] of T.ShapeUtils.triangulateShape(p.map(q => new T.Vector2(...q)), [])) for (const v of [i, k, j]) o.push(p[v][0], y, p[v][1]); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o, 3)); g.computeVertexNormals(); return this.add(g, c); }
  build() { return mergeGeometries(this.g); }
}
/** Frame of a four-sided site: at(t, s) with t 0..1 from the road end to the far end, s -1..1 across. Relative to the site centre. */
function frame(site) {
  let p = site.poly.map(q => [q[0] - site.c[0], q[1] - site.c[1]]); const len = i => Math.hypot(p[(i + 1) % 4][0] - p[i][0], p[(i + 1) % 4][1] - p[i][1]); if (len(0) > len(1)) p = [p[1], p[2], p[3], p[0]]; if (p[0][1] + p[1][1] > p[2][1] + p[3][1]) p = [p[2], p[3], p[0], p[1]];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], at = (t, s) => mix(mix(p[0], p[3], t), mix(p[1], p[2], t), (s + 1) / 2), a = at(0, 0), b = at(1, 0), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { p, at, L, dir: [(b[0] - a[0]) / L, (b[1] - a[1]) / L], half: t => { const l = at(t, -1), r = at(t, 1); return Math.hypot(r[0] - l[0], r[1] - l[1]) / 2; } };
}
const POLE = '#b9b8b0', STEEL = '#8b959b', BROWN = '#7a3f28', WIRE = '#2b3034';
function transformer(site) {
  const k = new Kit(), f = frame(site), { at, dir: u } = f, n = [-u[1], u[0]], turn = Math.atan2(-u[1], u[0]), y0 = TOP, off = (q, a, b) => [q[0] + u[0] * a + n[0] * b, q[1] + u[1] * a + n[1] * b], ins = .32 / f.half(.5), e = .3 / f.L;
  k.flat([at(e, -1 + ins), at(e, 1 - ins), at(1 - e, 1 - ins), at(1 - e, -1 + ins)], y0 + .03, '#b8b1a2'); // gravel yard
  // fence with a gate on the road side
  const C = [at(e, -1 + ins), at(1 - e, -1 + ins), at(1 - e, 1 - ins), at(e, 1 - ins)];
  C.forEach((a, i) => { const b = C[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(2, Math.round(l / 2)), gate = i === 3, col = gate ? '#c8442f' : '#5f7f6a'; for (let j = 0; j < m; j++) k.cyl(.04, .04, 1.5, col, a[0] + (b[0] - a[0]) * j / m, y0, a[1] + (b[1] - a[1]) * j / m, 5); for (const h of [.15, .5, .85, 1.2, 1.45]) k.rod([a[0], y0 + h, a[1]], [b[0], y0 + h, b[1]], .018, col, 4); });
  // two-pole structure
  const m = at(.4, 0), A = off(m, -1.25, 0), B = off(m, 1.25, 0), arm = (c, h, l) => k.box(l, .1, .1, STEEL, c[0], y0 + h, c[1], turn);
  for (const q of [A, B]) { k.cyl(.17, .11, 8.6, POLE, q[0], y0, q[1]); k.cyl(.3, .3, .25, '#a7a398', q[0], y0, q[1]); }
  arm(m, 8.35, 3.5); arm(m, 7.1, 3); arm(m, 5.6, 2.9); const ph = [-1.45, 0, 1.45].map(a => off(m, a, 0)), hv = [-.36, 0, .36].map(a => off(m, a, 0));
  ph.forEach((q, i) => { k.cyl(.07, .05, .3, BROWN, q[0], y0 + 8.4, q[1], 6); const s = off(q, 0, .22); k.cyl(.05, .05, .5, BROWN, s[0], y0 + 6.85, s[1], 6); k.rod([q[0], y0 + 8.65, q[1]], [s[0], y0 + 7.35, s[1]], .014, WIRE, 4); k.rod([s[0], y0 + 6.85, s[1]], [hv[i][0], y0 + 4.52, hv[i][1]], .014, WIRE, 4); });
  // platform and transformer tank with cooling fins, oil drum and bushings
  for (const b of [-.42, .42]) { const q = off(m, 0, b); k.box(3, .16, .1, STEEL, q[0], y0 + 2.62, q[1], turn); } k.box(1.5, .06, 1, '#737d83', m[0], y0 + 2.73, m[1], turn);
  k.box(1.25, 1.1, .66, '#5e7f8c', m[0], y0 + 3.32, m[1], turn); k.box(1.36, .07, .76, '#4c6975', m[0], y0 + 3.9, m[1], turn);
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const q = off(m, -.48 + i * .16, s * .43); k.box(.05, .86, .2, '#6f919e', q[0], y0 + 3.3, q[1], turn); }
  { const a = off(m, -.5, .3), b = off(m, .5, .3); k.rod([a[0], y0 + 4.22, a[1]], [b[0], y0 + 4.22, b[1]], .15, '#5e7f8c', 10); } for (const q of hv) { k.cyl(.07, .04, .5, BROWN, q[0], y0 + 3.94, q[1], 6); k.cyl(.1, .1, .05, '#8f4d33', q[0], y0 + 4.12, q[1], 6); k.cyl(.1, .1, .05, '#8f4d33', q[0], y0 + 4.27, q[1], 6); }
  // switch box on a plinth, danger board
  const d = off(m, 3.4, 0); k.box(1.1, .3, .7, '#a7a398', d[0], y0 + .15, d[1], turn); k.box(.95, 1.3, .5, '#8fa39a', d[0], y0 + .95, d[1], turn); k.box(1.05, .07, .62, '#6f837a', d[0], y0 + 1.63, d[1], turn); for (const s of [-1, 1]) { const q = off(d, 0, s * .26); k.box(.3, .3, .03, '#f5c21b', q[0], y0 + 1.1, q[1], turn); } { const q = off(m, 0, .52); k.rod([q[0], y0 + 2.6, q[1]], [d[0], y0 + 1.6, d[1]], .03, WIRE); const b = off(A, 0, .19); k.box(.45, .45, .03, '#f5c21b', b[0], y0 + 2, b[1], turn); k.box(.2, .26, .04, '#b3261e', b[0], y0 + 2, b[1], turn); }
  // service pole at the far end and the three line wires, slightly sagging
  const s = at(.9, 0), sp = [-1, 0, 1].map(b => off(s, 0, b * .8)); k.cyl(.16, .1, 8.2, POLE, s[0], y0, s[1]); k.box(.1, .1, 1.9, STEEL, s[0], y0 + 7.8, s[1], turn); sp.forEach((q, i) => { k.cyl(.06, .05, .28, BROWN, q[0], y0 + 7.85, q[1], 6); const a = [ph[i][0], y0 + 8.68, ph[i][1]], b = [q[0], y0 + 8.12, q[1]], c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - .28, (a[2] + b[2]) / 2]; k.rod(a, c, .016, WIRE, 4); k.rod(c, b, .016, WIRE, 4); });
  return k.build();
}
function park(site) {
  const k = new Kit(), f = frame(site), { at, dir: u } = f, turn = Math.atan2(-u[1], u[0]), y0 = TOP, m = (t, metres) => at(t, metres / f.half(t)), wave = t => Math.sin((t - .24) * 8.5) * .28 * f.half(t) * (t < .28 ? (t - .2) / .08 : 1), e = .28 / f.L, rim = t => 1 - .28 / f.half(t);
  k.flat([at(e, -rim(0)), at(e, rim(0)), at(1 - e, rim(1)), at(1 - e, -rim(1))], y0 + .03, '#63a344');
  // paved walk from the road, round the gazebo, to a small round end
  const N = 26, L = [], R = []; for (let i = 0; i <= N; i++) { const t = .2 + (.86 - .2) * i / N, c = Math.max(-1, Math.min(1, wave(t))); L.push(m(t, c - .42)); R.push(m(t, c + .42)); } for (let i = 0; i < N; i++) k.flat([L[i], L[i + 1], R[i + 1], R[i]], y0 + .055, i % 2 ? '#dcc9a3' : '#d3be95'); const G = at(.15, 0), E = m(.88, wave(.86)); k.cyl(1.62, 1.62, .05, '#d8c49c', G[0], y0 + .02, G[1], 20); k.cyl(.62, .62, .04, '#d8c49c', E[0], y0 + .02, E[1], 16);
  { const a = at(e, -.16), b = at(e, .16), c = at(.09, .16), d = at(.09, -.16); k.flat([a, b, c, d], y0 + .055, '#d3be95'); }
  // gazebo
  k.cyl(1.25, 1.2, .16, '#efe6d2', G[0], y0 + .05, G[1], 6); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = G[0] + Math.sin(a) * 1.05, z = G[1] + Math.cos(a) * 1.05; k.cyl(.06, .06, 2.1, '#fffaf0', x, y0 + .2, z, 6); } k.cyl(1.5, 1.45, .1, '#fffaf0', G[0], y0 + 2.28, G[1], 6); k.add(new T.ConeGeometry(1.55, .95, 6), '#b5533a', new T.Matrix4().makeTranslation(G[0], y0 + 2.85, G[1])); k.ball(.11, '#f3d27a', G[0], y0 + 3.38, G[1], 0);
  // clipped hedge and flowers along both long sides
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const t = .06 + i * .103, q = at(t, s * (1 - .5 / f.half(t))), side = Math.atan2(-(at(1, s)[1] - at(0, s)[1]), at(1, s)[0] - at(0, s)[0]); if (i % 3 === 1) { for (let j = 0; j < 5; j++) { const w = at(t + (j - 2) * .016, s * (1 - .5 / f.half(t))); k.ball(.13, ['#e8486b', '#f6c544', '#ffffff', '#c65fd0', '#f08a35'][(i + j) % 5], w[0], y0 + .2, w[1], 0); } continue; } k.box(1.25, .42, .36, i % 2 ? '#3f7d33' : '#478a39', q[0], y0 + .22, q[1], side); }
  // small trees, kept inside the site
  const tree = (t, b, r, h, c) => { const q = m(t, b); k.cyl(.09, .06, h * .5, '#76573a', q[0], y0, q[1], 6); k.ball(r, c[0], q[0], y0 + h * .66, q[1], 1, [1, .95, 1]); k.ball(r * .7, c[1], q[0] + r * .22, y0 + h * .66 + r * .55, q[1] - r * .18, 1); k.ball(r * .62, c[2], q[0] - r * .3, y0 + h * .6, q[1] + r * .28, 1); }, G1 = ['#3f8a35', '#55a344', '#357a2e'], G2 = ['#5d9c3a', '#77b54c', '#4c8a31'];
  tree(.36, f.half(.36) - 1.05, .78, 3.3, G1); tree(.53, 1.02 - f.half(.53), .74, 3, G2); tree(.7, f.half(.7) - .92, .66, 2.9, G1); { const t = .955, r = Math.min(.62, f.half(t) - .3); tree(t, 0, r, 2.7, G2); }
  // benches, lamps, see-saw
  const bench = (t, b, s) => { const q = m(t, b), z = m(t, b + s * .2); k.box(1.2, .06, .38, '#a9713f', q[0], y0 + .43, q[1], turn); k.box(1.2, .36, .05, '#a9713f', z[0], y0 + .68, z[1], turn); for (const a of [-.48, .48]) k.box(.07, .42, .34, '#3c4348', q[0] + u[0] * a, y0 + .21, q[1] + u[1] * a, turn); }; bench(.34, .95 - f.half(.34), -1); bench(.66, .85 - f.half(.66), -1);
  for (const [t, s] of [[.27, 1], [.79, -1]]) { const q = m(t, s * (f.half(t) - .5)); k.cyl(.045, .03, 2.7, '#2f3a40', q[0], y0, q[1], 6); k.ball(.15, '#fff3c9', q[0], y0 + 2.8, q[1], 1); }
  { const q = m(.525, f.half(.525) - .85), a = [q[0] - u[0] * .85, y0 + .28, q[1] - u[1] * .85], b = [q[0] + u[0] * .85, y0 + .62, q[1] + u[1] * .85]; k.rod(a, b, .06, '#e2453a', 6); k.cyl(.2, .05, .45, '#f5c21b', q[0], y0, q[1], 6); for (const w of [a, b]) k.rod([w[0], w[1], w[2]], [w[0], w[1] + .28, w[2]], .025, '#2866b8'); }
  return k.build();
}
/** Model for a reserved site, relative to its centre, or null when its kind has none. */
export const reservedModel = site => site.poly.length !== 4 ? null : site.kind === 'transformer' ? transformer(site) : site.kind === 'park' ? park(site) : null;
export function buildReserved(scene, sites) { for (const c of sites) { const g = reservedModel(c); if (!g) continue; const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .78 })); m.position.set(c.c[0], 0, c.c[1]); m.castShadow = m.receiveShadow = true; scene.add(m); } }
