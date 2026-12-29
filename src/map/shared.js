// What both map renderers draw, in latitude/longitude.
import { S } from '../state.js'; import { inset } from '../scene/geom.js'; import { freeRect } from '../ui/free.js';
export const ll = p => S.geo.toLatLng(p[0], p[1]);
export const outline = () => S.layout.boundary.map(ll);
export const shape = i => inset(i.poly, .2).map(ll);
export const axisDeg = () => Math.atan2(S.layout.axis[1], S.layout.axis[0]) * 180 / Math.PI - (S.geo.rotationDeg || 0);
/** Middle of the free screen area against the middle of the screen, in pixels. */
export const shift = () => { const f = freeRect(); return { x: (f.l + f.r) / 2 - innerWidth / 2, y: (f.t + f.b) / 2 - innerHeight / 2 }; };
