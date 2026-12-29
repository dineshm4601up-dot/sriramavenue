// Small geometry kit: coloured prisms, polygon inset, flat strips. Everything ends up in merged buffers.
import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2, Color } from 'three';
export const signed = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
export const inPoly = (q, p) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > q[1]) !== (p[j][1] > q[1]) && q[0] < (p[j][0] - p[i][0]) * (q[1] - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
export const segDist = (q, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dz); };
export function inset(poly, d) {
  const p = signed(poly) < 0 ? [...poly].reverse() : poly, n = p.length;
  const L = p.map((a, i) => { const b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; return { x: a[0] + nx * d, z: a[1] + nz * d, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l }; });
  return L.map((b, i) => { const a = L[(i - 1 + n) % n], c = a.dx * b.dz - a.dz * b.dx; if (Math.abs(c) < .02) return [b.x, b.z]; const t = ((b.x - a.x) * b.dz - (b.z - a.z) * b.dx) / c; return [a.x + a.dx * t, a.z + a.dz * t]; });
}
export class Mesher {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; }
  get tris() { return this.p.length / 9; }
  tri(a, b, c, n, col) { for (const v of [a, b, c]) { this.p.push(...v); this.n.push(...n); this.c.push(col.r, col.g, col.b); this.uv.push(v[0], v[2]); } }
  prism(poly, y0, y1, top, side = top) {
    const p = signed(poly) < 0 ? [...poly].reverse() : poly, T = new Color(top), D = new Color(side), n = p.length; // p is clockwise seen from above (z is south)
    for (const [a, b, c] of ShapeUtils.triangulateShape(p.map(v => new Vector2(v[0], v[1])), [])) this.tri([p[a][0], y1, p[a][1]], [p[c][0], y1, p[c][1]], [p[b][0], y1, p[b][1]], [0, 1, 0], T);
    if (y1 > y0) p.forEach((a, i) => { const b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, N = [(b[1] - a[1]) / l, 0, -(b[0] - a[0]) / l]; this.tri([a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], N, D); this.tri([a[0], y0, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], N, D); });
    return this;
  }
  strip(a, b, w, y0, y1, top, side) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / l * w / 2, z = (b[0] - a[0]) / l * w / 2; return this.prism([[a[0] + x, a[1] + z], [b[0] + x, b[1] + z], [b[0] - x, b[1] - z], [a[0] - x, a[1] - z]], y0, y1, top, side); }
  build() { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2)); return g; }
}
