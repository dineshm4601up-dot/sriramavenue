// Text painted on the ground: real-size digit outlines in layout metres, so it scales and turns with the plots.
import { Font } from 'three/addons/loaders/FontLoader.js'; import digits from './digits.json'; import { S } from '../state.js';
const font = new Font(digits), cache = new Map();
/** Drops doubled, closing and in-line points: Google's map draws stray slivers when points nearly coincide. */
function tidy(r, gap) { let p = r.filter((q, i) => i === 0 || Math.hypot(q[0] - r[i - 1][0], q[1] - r[i - 1][1]) > gap); while (p.length > 3 && Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) <= gap) p = p.slice(0, -1); return p.filter((b, i) => { const a = p.at(i - 1), c = p[(i + 1) % p.length]; return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / (Math.hypot(c[0] - a[0], c[1] - a[1]) || 1) > gap / 8; }); }
/** Outlines of a text, centred on 0,0, with digits h metres high. */
function shapes(text, h) { const k = text + '|' + h; if (cache.has(k)) return cache.get(k); let x0 = 1e9, x1 = -1e9; const s = font.generateShapes(text.replace('≈', '~'), h / .72, 3).map(s => { const p = s.extractPoints(3); for (const q of p.shape) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); } return p; }), cx = (x0 + x1) / 2, mv = r => tidy(r.map(q => [q.x - cx, q.y - h / 2]), h * .03), out = s.map(p => ({ outer: mv(p.shape), holes: p.holes.map(mv) })); out.width = x1 - x0; cache.set(k, out); return out; }
export const widthOf = (text, h) => shapes(text, h).width;
/** Same outlines as latitude/longitude, at layout point c. turn: radians clockwise from "reads towards north". */
export function place(text, h, c, turn) { const a = Math.cos(turn), b = Math.sin(turn), ll = r => r.map(([x, y]) => S.geo.toLatLng(c[0] + a * x + b * y, c[1] + b * x - a * y)); return shapes(text, h).map(s => ({ outer: ll(s.outer), holes: s.holes.map(ll) })); }
