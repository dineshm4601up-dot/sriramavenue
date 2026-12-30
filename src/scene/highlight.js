// The selected plot: raised in yellow, orange outline, its number and side lengths, always reading upright.
import * as T from 'three'; import { S } from '../state.js'; import { edgeLabels } from '../data/sides.js'; import { Mesher, inset, signed } from './geom.js'; import { canvasTex } from './textures.js';
let group, flats = [];
const label = (text, h, style) => { const t = canvasTex(512, 144, x => { x.scale(2, 2); x.font = `700 ${style === 'n' ? 62 : 46}px Montserrat,"Segoe UI",Roboto,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 10; x.strokeStyle = 'rgba(255,255,255,.95)'; x.strokeText(text, 128, 38); x.fillStyle = style === 'n' ? '#7a3200' : '#1d2430'; x.fillText(text, 128, 38); }); t.anisotropy = 8; const m = new T.Mesh(new T.PlaneGeometry(h * 256 / 72, h).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.renderOrder = 6; return m; };
export function clear(scene) { if (!group) return; scene.remove(group); group.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); group = null; flats = []; }
export function show(scene, item, heading) {
  clear(scene); group = new T.Group(); const y = 1.07, p = item.poly, m = new Mesher(); if (item.n) { m.prism(p, .3, y - .02, '#f06a1f', '#d88f12'); m.prism(inset(p, .38), y - .02, y + .01, '#ffd52e'); } else p.forEach((a, i) => m.strip(a, p[(i + 1) % p.length], .3, .3, .62, '#f06a1f')); // a reserved site keeps its model in view
  const mesh = new T.Mesh(m.build(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 })); mesh.castShadow = true; group.add(mesh);
  if (item.n) {
    const L = edgeLabels(item), s = Math.sign(signed(p)); const n = label(String(item.n), 2.3, 'n'); n.position.set(item.c[0], y + .06, item.c[1]); n.userData.base = Math.atan2(S.layout.axis[1], S.layout.axis[0]); n.userData.quarter = true; flats.push(n); group.add(n);
    p.forEach((a, i) => { const b = p[(i + 1) % p.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), t = label(L[i], l < 4 ? 1.15 : 1.55); const k = 1.15 * s; t.position.set((a[0] + b[0]) / 2 - dz / l * k, y + .05, (a[1] + b[1]) / 2 + dx / l * k); t.userData.base = Math.atan2(dz, dx); flats.push(t); group.add(t); });
  }
  scene.add(group); turn(heading, true);
}
/** Half turns for side lengths, quarter turns for the number, with a margin so they do not flicker. */
export function turn(heading, now) { for (const f of flats) { const step = f.userData.quarter ? Math.PI / 2 : Math.PI, cur = f.userData.a ?? f.userData.base, off = Math.atan2(Math.sin(heading - cur), Math.cos(heading - cur)); if (now || Math.abs(off) > step / 2 + .17) { f.userData.a = f.userData.base + Math.round((heading - f.userData.base) / step) * step; f.rotation.y = -f.userData.a; } } }
