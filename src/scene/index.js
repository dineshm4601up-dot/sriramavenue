// 3D view: renderer, camera moves, gestures, picking. Renders only when something changes.
import * as T from 'three'; import { OrbitControls } from 'three/addons/controls/OrbitControls.js'; import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { S, on, emit, $, el, LOW, CALM, esc } from '../state.js'; import { buildSite, recolor, turnNumbers, plotMesh, ranges, commonMesh, commonRanges } from './site.js'; import { buildCountryside } from './countryside.js'; import { buildSurroundings } from './surroundings.js'; import { buildBuildings } from './buildings.js'; import { updatePointers } from '../ui/pointers.js'; import * as HL from './highlight.js'; import { freeRect } from '../ui/free.js';
let R, R2, scene, cam, ctl, dirty = true, anim = null, off = { x: 0, y: 0 }, radius = 90, lastH = null; const V = T.Vector3;
export const redraw = () => { dirty = true; };
export const heading = () => { const d = new V().subVectors(ctl.target, cam.position), m = cam.matrixWorld.elements; return Math.hypot(d.x, d.z) < .01 * cam.position.y ? Math.atan2(m[4], -m[6]) : Math.atan2(d.x, -d.z); };
export function initScene() {
  const box = $('#view3d'); R = new T.WebGLRenderer({ antialias: !LOW || devicePixelRatio < 2, powerPreference: 'high-performance' }); R.setPixelRatio(Math.min(devicePixelRatio, LOW ? 1.75 : 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.NoToneMapping; box.append(R.domElement);
  R2 = new CSS2DRenderer(); R2.domElement.className = 'labels'; box.append(R2.domElement);
  scene = new T.Scene(); scene.background = new T.Color('#cfe6f5'); scene.fog = new T.Fog('#cfe6f5', 700, 3200); cam = new T.PerspectiveCamera(42, 1, 1, 7000);
  scene.add(new T.HemisphereLight('#eef7ff', '#a9b58a', 2.35)); const sun = new T.DirectionalLight('#fff3dc', 2.6); sun.position.set(-90, 150, 70); sun.castShadow = true; sun.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 110, bottom: -110, near: 20, far: 420 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; scene.add(sun);
  radius = Math.max(...S.layout.boundary.map(p => Math.hypot(...p))); buildSurroundings(scene); buildBuildings(scene); buildCountryside(scene); buildSite(scene); labels(); R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = true;
  ctl = new OrbitControls(cam, R.domElement); Object.assign(ctl, { enableDamping: !CALM, dampingFactor: .12, screenSpacePanning: false, maxPolarAngle: 88 * Math.PI / 180, minDistance: 10, maxDistance: radius * 9, zoomToCursor: true }); ctl.mouseButtons = { LEFT: T.MOUSE.PAN, MIDDLE: T.MOUSE.DOLLY, RIGHT: T.MOUSE.ROTATE }; ctl.touches = { ONE: T.TOUCH.PAN, TWO: T.TOUCH.DOLLY_PAN };
  ctl.addEventListener('change', redraw); ctl.addEventListener('start', () => { anim = null; emit('interact'); }); gestures(R.domElement);
  new ResizeObserver(size).observe(box); size(); on('recolor', () => { recolor(); redraw(); }); on('select', p => { p ? HL.show(scene, p, heading()) : HL.clear(scene); R.shadowMap.needsUpdate = true; redraw(); }); on('layout', () => reframe());
  R.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); emit('no3d'); }); goPreset('aerial', true); R.setAnimationLoop(frame);
}
function labels() {
  const add = (t, cls, x, y, z, far) => { const o = new CSS2DObject(el(`<div class="${cls}">${esc(t)}</div>`)); o.position.set(x, y, z); o.userData.far = far; scene.add(o); return o; }, L = S.layout;
  for (const r of L.roads) add(r.name, 'lb road', (r.line[0][0] + r.line[1][0]) / 2, .5, (r.line[0][1] + r.line[1][1]) / 2, 150); for (const e of L.extRoads) { const [a, b] = e.line, t = e.id === 'bitumen' ? .5 : .75; add(e.name, 'lb road ext', a[0] + (b[0] - a[0]) * t, .5, a[1] + (b[1] - a[1]) * t, 420); }
  for (const c of L.commonUse) add(c.title.replace(/ site$/, ''), 'lb common', ...[c.c[0], .8, c.c[1]], 75); const d = radius + 26; for (const [t, x, z] of [['N', 0, -d], ['S', 0, d], ['E', d, 0], ['W', -d, 0]]) add(t, 'lb card' + (t === 'N' ? ' n' : ''), x, .5, z, 420);
}
function size() { const b = $('#view3d'), w = b.clientWidth, h = b.clientHeight; if (!w || !h) return; R.setSize(w, h); R2.setSize(w, h); cam.aspect = w / h; applyOffset(); reframe(true); redraw(); }
function applyOffset() { const w = R.domElement.clientWidth || innerWidth, h = R.domElement.clientHeight || innerHeight; cam.setViewOffset(w, h, -off.x, -off.y, w, h); cam.updateProjectionMatrix(); }
const wantOffset = () => { const f = freeRect(), w = innerWidth, h = innerHeight; return { x: (f.l + f.r) / 2 - w / 2, y: (f.t + f.b) / 2 - h / 2 }; };
/** Distance along dir at which every boundary point falls inside the free part of the screen. */
function fitDistance(target, dir) {
  const f = freeRect(), w = innerWidth, h = innerHeight, c = new T.PerspectiveCamera(cam.fov, w / h, 1, 5000), W = (f.r - f.l) / w * .95, H = (f.b - f.t) / h * .93, pts = S.layout.boundary.map(p => new V(p[0], 0, p[1])), v = new V(); let lo = 20, hi = radius * 6;
  for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2; c.position.copy(target).addScaledVector(dir, d); c.lookAt(target); c.updateMatrixWorld(); const ok = pts.every(p => { v.copy(p).project(c); return v.z < 1 && Math.abs(v.x) < W && Math.abs(v.y) < H; }); ok ? hi = d : lo = d; } return hi;
}
let preset = null;
export function goPreset(key, now) { let c = S.layout.cameras[key]; if (!c) return; preset = key; const f = freeRect(), tall = (f.b - f.t) > (f.r - f.l) * 1.05; const q = tall && c.portrait ? c.portrait : c; const t = new V(...q.target), p = new V(...q.pos); if (c.fit) { const d = p.clone().sub(t).normalize(); p.copy(t).addScaledVector(d, fitDistance(t, d)); } else if (tall && !c.portrait) p.sub(t).multiplyScalar(key === 'entrance' ? 1.35 : 1.5).add(t); move(p, t, now); emit('camera', key); }
export function northUp() { const t = new V(0, 0, 0), d = new V(0, 1, .002).normalize(); preset = null; move(t.clone().addScaledVector(d, fitDistance(t, d)), t); emit('camera', null); }
export function flyTo(p, now) { preset = null; const h = heading(), t = new V(p.c[0], 0, p.c[1]), f = freeRect(), dist = Math.max(46, 34 * innerWidth / Math.max(260, f.r - f.l), 34 * innerHeight / Math.max(200, f.b - f.t)), pol = 38 * Math.PI / 180; move(t.clone().add(new V(-Math.sin(h) * Math.sin(pol), Math.cos(pol), Math.cos(h) * Math.sin(pol)).multiplyScalar(dist)), t, now); emit('camera', null); }
export function rotate(deg = 45) { spin(deg * Math.PI / 180); }
function spin(a, now) { const d = cam.position.clone().sub(ctl.target).applyAxisAngle(new V(0, 1, 0), -a); move(ctl.target.clone().add(d), ctl.target.clone(), now, a); }
function move(p, t, now, turnBy) {
  const s = new T.Spherical().setFromVector3(cam.position.clone().sub(ctl.target)), e = new T.Spherical().setFromVector3(p.clone().sub(t)), o0 = { ...off }, o1 = wantOffset(), t0 = ctl.target.clone(); let dth = e.theta - s.theta; dth = turnBy ? -turnBy : Math.atan2(Math.sin(dth), Math.cos(dth)); s.makeSafe(); e.makeSafe();
  const set = k => { const sp = new T.Spherical(Math.exp(Math.log(s.radius || 1) * (1 - k) + Math.log(e.radius) * k), s.phi + (e.phi - s.phi) * k, s.theta + dth * k); ctl.target.lerpVectors(t0, t, k); cam.position.setFromSpherical(sp).add(ctl.target); cam.lookAt(ctl.target); off = { x: o0.x + (o1.x - o0.x) * k, y: o0.y + (o1.y - o0.y) * k }; applyOffset(); };
  if (now || CALM) { anim = null; set(1); ctl.update(); redraw(); return; } anim = { t0: performance.now(), ms: turnBy ? 600 : 1300, set };
}
/** Panels opened or closed: slide the picture so the middle of the free area stays the middle. */
function reframe(now) { if (!ctl || S.view !== '3d') return; if (preset && !S.sel) return goPreset(preset, now); const o1 = wantOffset(), o0 = { ...off }; if (Math.hypot(o1.x - o0.x, o1.y - o0.y) < 2 || (anim && !now)) return; const set = k => { off = { x: o0.x + (o1.x - o0.x) * k, y: o0.y + (o1.y - o0.y) * k }; applyOffset(); }; if (now) set(1); else anim = { t0: performance.now(), ms: 350, set }; }
on('interact', () => { preset = null; emit('camera', null); });
function frame(now) {
  if (S.view !== '3d') return; if (anim) { const k = Math.min(1, Math.max(0, (now - anim.t0) / anim.ms)), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, a = anim; a.set(e); if (k === 1 && anim === a) { anim = null; ctl.update(); } dirty = true; } else ctl.update();
  if (!dirty) return; dirty = false; ctl.target.y = Math.max(0, Math.min(6, ctl.target.y)); const lim = radius * 2.2, l = Math.hypot(ctl.target.x, ctl.target.z); if (l > lim) { const k = lim / l, dx = ctl.target.x * (k - 1), dz = ctl.target.z * (k - 1); ctl.target.x += dx; ctl.target.z += dz; cam.position.x += dx; cam.position.z += dz; }
  cam.updateMatrixWorld(); const h = heading(); if (h !== lastH) { lastH = h; turnNumbers(h); HL.turn(h); emit('heading', h); } const d = cam.position.distanceTo(ctl.target); scene.fog.near = 700 + d; scene.fog.far = 3000 + d * 2; const near = Math.min(15, Math.max(1, d * .04)); if (Math.abs(near - cam.near) > .2) { cam.near = near; cam.updateProjectionMatrix(); } const low = (cam.position.y - ctl.target.y) / d < .35; for (const o of scene.children) if (o.isCSS2DObject) { o.visible = true; o.element.classList.toggle('far', (low && o.element.classList.contains('road')) || cam.position.distanceTo(o.position) > o.userData.far * (innerWidth < 900 ? 1.5 : 1.15)); }
  R.render(scene, cam); R2.render(scene, cam); updatePointers(p => { const v = new V(p[0], 0, p[1]).applyMatrix4(cam.matrixWorldInverse), behind = v.z > 0; return { ...toScreen(p), behind }; }, d < 110);
}
function gestures(c) {
  const pts = new Map(); let down = null, twist = null; const ang = () => { const [a, b] = [...pts.values()]; return Math.atan2(b.y - a.y, b.x - a.x); };
  c.addEventListener('pointerdown', e => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); down = pts.size === 1 && e.button === 0 ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; if (pts.size === 2) twist = { last: ang(), sum: 0, on: false }; });
  addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down = null; if (pts.size === 2 && twist) { const a = ang(), d = Math.atan2(Math.sin(a - twist.last), Math.cos(a - twist.last)); twist.last = a; twist.sum += d; if (!twist.on && Math.abs(twist.sum) > 7 * Math.PI / 180) twist.on = true; else if (twist.on) { cam.position.sub(ctl.target).applyAxisAngle(new V(0, 1, 0), d).add(ctl.target); cam.lookAt(ctl.target); redraw(); } } });
  const up = e => { if (!pts.delete(e.pointerId)) return; twist = null; if (e.type === 'pointerup' && down && e.timeStamp - down.t < 700) pick(e.clientX, e.clientY); down = null; }; addEventListener('pointerup', up); addEventListener('pointercancel', up); c.addEventListener('contextmenu', e => e.preventDefault());
}
const ray = new T.Raycaster();
function pick(x, y) { const b = R.domElement.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((x - b.left) / b.width * 2 - 1, -(y - b.top) / b.height * 2 + 1), cam); const h = ray.intersectObjects([plotMesh, commonMesh])[0]; if (!h) return emit('tapEmpty'); const r = (h.object === plotMesh ? ranges : commonRanges).find(([a, z]) => h.faceIndex >= a && h.faceIndex < z)[2]; emit(r.n ? 'tapPlot' : 'tapCommon', r); }
/** Screen position of a layout point (used by the tap hint and tests). */
export function toScreen(c) { cam.updateMatrixWorld(); const v = new V(c[0], .3, c[1]).project(cam); return { x: (v.x + 1) / 2 * R.domElement.clientWidth, y: (1 - v.y) / 2 * R.domElement.clientHeight }; }
export const busy = () => !!anim;
