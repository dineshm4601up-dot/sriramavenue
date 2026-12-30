// What both map renderers draw, in latitude/longitude.
import { S } from '../state.js'; import { inset } from '../scene/geom.js'; import { freeRect } from '../ui/free.js';
export const ll = p => S.geo.toLatLng(p[0], p[1]);
export const outline = () => S.layout.boundary.map(ll);
export const shape = i => inset(i.poly, .2).map(ll);
/** The road beside the layout, as drawn in the 3D view. The main road further north is left to the satellite picture. */
const beside = () => S.layout.extRoads.filter(r => r.id === 'west');
export const sideRoads = () => beside().map(r => r.poly.map(ll));
/** Dashed centre lines of the layout roads and the road beside it, one small outline per dash (same sizes as in the 3D view). */
export function dashes() {
  const out = [], add = (a, b, w, on, off) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], at = (d, s) => ll([a[0] + u[0] * d - u[1] * s, a[1] + u[1] * d + u[0] * s]); for (let d = 2; d + on < l - 1; d += on + off) out.push([at(d, w / 2), at(d + on, w / 2), at(d + on, -w / 2), at(d, -w / 2)]); };
  for (const r of S.layout.roads) add(...r.line, .2, 2, 2.6); for (const r of beside()) for (let i = 1; i < r.line.length; i++) add(r.line[i - 1], r.line[i], .28, 3, 4); return out;
}
export const axisDeg = () => Math.atan2(S.layout.axis[1], S.layout.axis[0]) * 180 / Math.PI - (S.geo.rotationDeg || 0);
/** Middle of the free screen area against the middle of the screen, in pixels. */
export const shift = () => { const f = freeRect(); return { x: (f.l + f.r) / 2 - innerWidth / 2, y: (f.t + f.b) / 2 - innerHeight / 2 }; };
