// The layout itself: road slab, plots (one merged mesh), reserved sites, wall, arch, street lights.
import * as T from 'three'; import { S } from '../state.js'; import { colorOf } from '../data/status.js'; import { Mesher, inset, inPoly } from './geom.js'; import { noise, canvasTex } from './textures.js';
const vc = (o = {}) => new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, ...o });
export let plotMesh, ranges = [], commonMesh, commonRanges = [], numbers;
const rot = { value: 0 };
export function buildSite(scene) {
  const { layout: L, project: P } = S, add = (m, o = {}) => { m.receiveShadow = true; m.castShadow = !!o.cast; scene.add(m); return m; };
  // roads: the whole site as asphalt, then the roads outside
  add(new T.Mesh(new Mesher().prism(L.boundary, -.5, .06, '#5d6268', '#4e5358').build(), vc({ map: noise('#ffffff', 26, 10), roughness: .97 })));
  const ext = new Mesher(); for (const r of L.extRoads) ext.prism(r.poly, -.5, r.surface === 'mud' ? .03 : .045, r.surface === 'mud' ? '#a98457' : '#666b70'); add(new T.Mesh(ext.build(), vc({ map: noise('#ffffff', 22, 10) })));
  const paint = new Mesher(), dash = (a, b, w, on, off) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; for (let d = 2; d + on < l - 1; d += on + off) paint.strip([a[0] + u[0] * d, a[1] + u[1] * d], [a[0] + u[0] * (d + on), a[1] + u[1] * (d + on)], w, .05, .085, '#f5f3ea'); };
  for (const r of L.roads) dash(...r.line, .16, 2, 2.6); for (const r of L.extRoads) if (r.surface !== 'mud') for (let i = 1; i < r.line.length; i++) dash(r.line[i - 1], r.line[i], .26, 3, 4);
  add(new T.Mesh(paint.build(), vc()));
  // plots: pale kerb base and the coloured top
  const base = new Mesher(), top = new Mesher(); ranges = [];
  for (const p of L.plots) { base.prism(p.poly, .05, .26, '#f4f1e8', '#d8d4c8'); const a = top.tris; top.prism(inset(p.poly, .2), .2, .32, colorOf(p)); ranges.push([a, top.tris, p]); }
  commonRanges = []; const cm = new Mesher(); for (const c of L.commonUse) { base.prism(c.poly, .05, .26, '#f4f1e8', '#d8d4c8'); const a = cm.tris; cm.prism(inset(c.poly, .2), .2, .32, P.colors.commonUse[c.kind] || '#c9c3a5'); commonRanges.push([a, cm.tris, c]); }
  add(new T.Mesh(base.build(), vc())); plotMesh = add(new T.Mesh(top.build(), vc({ map: noise('#ffffff', 14, 6) }))); commonMesh = add(new T.Mesh(cm.build(), vc({ map: noise('#ffffff', 40, 6) })));
  numbers = plotNumbers(L.plots); scene.add(numbers); if (P.scene?.wall) wall(add); if (P.scene?.arch) arch(scene); lights(scene);
}
export function recolor() { const c = plotMesh.geometry.attributes.color, k = new T.Color(); for (const [a, b, p] of ranges) { k.set(colorOf(p)); for (let i = a * 3; i < b * 3; i++) c.setXYZ(i, k.r, k.g, k.b); } c.needsUpdate = true; }
// numbers: one quad per plot from a canvas atlas, all turned together so they read upright
function plotNumbers(plots) {
  const cols = 8, rows = Math.ceil(plots.length / cols), W = 256, H = 160, tex = canvasTex(cols * W, rows * H, x => { x.font = '700 92px Montserrat,"Segoe UI",Roboto,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; plots.forEach((p, i) => { const cx = (i % cols + .5) * W, cy = (Math.floor(i / cols) + .53) * H; x.strokeStyle = 'rgba(12,28,20,.55)'; x.lineWidth = 9; x.strokeText(p.n, cx, cy); x.fillStyle = '#fff'; x.fillText(p.n, cx, cy); }); });
  tex.anisotropy = 16; const pos = [], uv = [], ctr = [], idx = [], ax = S.layout.axis, h = 2, w = h * W / H;
  plots.forEach((p, i) => { const u0 = (i % cols) / cols, v1 = 1 - Math.floor(i / cols) / rows; [[-w, -h, 0, 0], [w, -h, 1, 0], [w, h, 1, 1], [-w, h, 0, 1]].forEach(([a, b, u, v]) => { pos.push(p.c[0] + ax[0] * a + ax[1] * b, .36, p.c[1] + ax[1] * a - ax[0] * b); ctr.push(p.c[0], p.c[1]); uv.push(u0 + u / cols, v1 - (1 - v) / rows); }); const k = i * 4; idx.push(k, k + 1, k + 2, k, k + 2, k + 3); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('ctr', new T.Float32BufferAttribute(ctr, 2)); g.setIndex(idx);
  const m = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, toneMapped: false });
  m.onBeforeCompile = s => { s.uniforms.uRot = rot; s.vertexShader = 'attribute vec2 ctr; uniform float uRot;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; { vec2 d = position.xz - ctr; float c = cos(uRot), s = sin(uRot); transformed.xz = ctr + vec2(c*d.x - s*d.y, s*d.x + c*d.y); }'); };
  const mesh = new T.Mesh(g, m); mesh.renderOrder = 3; mesh.frustumCulled = false; return mesh;
}
/** Quarter turns so numbers face the viewer; switches only when more than 55 degrees off. heading: radians clockwise from north. */
let quarter = 0; export function turnNumbers(heading) { const rel = heading - Math.atan2(S.layout.axis[1], S.layout.axis[0]), q = Math.PI / 2, off = Math.atan2(Math.sin(rel - quarter * q), Math.cos(rel - quarter * q)); if (Math.abs(off) > 55 * Math.PI / 180) { quarter = Math.round(rel / q); rot.value = quarter * q; return true; } return false; }
function wall(add) {
  const { boundary: B, corners: C } = S.layout, w = S.project.scene.wall, m = new Mesher(), n = B.length, west = i => (i === C.nw && (i + 1) % n === C.sw) || (i === C.sw && (i + 1) % n === C.nw);
  B.forEach((a, i) => { if (west(i)) return; const b = B[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); m.strip(a, b, .22, 0, 1.5, w.color); m.strip(a, b, .34, 1.5, 1.62, w.cap); const k = Math.max(1, Math.round(l / 5)); for (let j = 0; j <= k; j++) { const x = a[0] + (b[0] - a[0]) * j / k, z = a[1] + (b[1] - a[1]) * j / k, q = [[x - .22, z - .22], [x + .22, z - .22], [x + .22, z + .22], [x - .22, z + .22]]; m.prism(q, 0, 1.85, w.cap, w.color); } });
  add(new T.Mesh(m.build(), vc()), { cast: true });
}
function arch(scene) {
  const a = S.project.scene.arch, L = S.layout, g = new T.Group(), W = L.entranceWidth, col = c => new T.MeshStandardMaterial({ color: c, roughness: .6 }), box = (w, h, d, c, x, y, z = 0) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), col(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  for (const s of [-1, 1]) { const x = s * (W / 2 + .1); box(1.3, 6.2, 1.3, a.pillar, x, 3.1); box(1.55, .5, 1.55, a.beam, x, .25); box(1.55, .3, 1.55, a.trim, x, 5); box(1.6, .3, 1.6, a.trim, x, 6.3); const r = new T.Mesh(new T.ConeGeometry(1.05, .9, 4), col(a.beam)); r.rotation.y = Math.PI / 4; r.position.set(x, 6.9, 0); r.castShadow = true; g.add(r); }
  box(W + 1.4, 1.75, .7, a.beam, 0, 5.35); box(W + 1.8, .18, .95, a.trim, 0, 6.28); box(W + 1.8, .14, .95, a.trim, 0, 4.45);
  const tex = canvasTex(1024, 160, x => { x.fillStyle = a.beam; x.fillRect(0, 0, 1024, 160); x.fillStyle = a.sign; x.textAlign = 'center'; x.textBaseline = 'middle'; let f = 112; do { x.font = `800 ${f}px "Segoe UI",Roboto,sans-serif`; f -= 4; } while (x.measureText(a.text).width > 960); x.fillText(a.text, 512, 84); });
  for (const s of [-1, 1]) { const m = new T.Mesh(new T.PlaneGeometry(W - .4, 1.55), new T.MeshBasicMaterial({ map: tex })); m.position.set(0, 5.36, s * .37); if (s < 0) m.rotation.y = Math.PI; g.add(m); }
  g.position.set(L.entrance[0], 0, L.entrance[1]); g.rotation.y = Math.atan2(L.entranceDir[0], L.entranceDir[1]); scene.add(g);
}
function lights(scene) {
  const spots = []; for (const r of S.layout.roads) { const [a, b] = r.line, l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], k = r.w / 2 - .7; let s = 1; for (let d = r.id === 'main' ? 12 : 11; d < l - 3; d += 24) { spots.push([a[0] + u[0] * d - u[1] * k * s, a[1] + u[1] * d + u[0] * k * s, Math.atan2(u[1] * s, -u[0] * s) + Math.PI / 2]); s = -s; } }
  const ok = spots.filter(s => ![...S.layout.plots].some(p => inPoly(s, p.poly))), pole = new T.InstancedMesh(new T.CylinderGeometry(.07, .1, 6, 6), new T.MeshStandardMaterial({ color: '#59636b' }), ok.length), lamp = new T.InstancedMesh(new T.BoxGeometry(.9, .1, .35), new T.MeshStandardMaterial({ color: '#fff6d8', emissive: '#ffe9a8', emissiveIntensity: .5 }), ok.length), M = new T.Matrix4();
  ok.forEach(([x, z], i) => { pole.setMatrixAt(i, M.makeTranslation(x, 3, z)); lamp.setMatrixAt(i, M.makeTranslation(x, 6, z)); }); pole.castShadow = true; scene.add(pole, lamp);
}
