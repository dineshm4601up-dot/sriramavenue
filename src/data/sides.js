// Which numbers a buyer sees: the client's sheet (available plots), else the plan's figures, else the drawn length.
import { S } from '../state.js';
export const M2FT = 3.28084;
const isFree = p => (S.status[p.n] || 'available') === 'available';
export const ftin = v => { const i = Math.round(v * 12); return `${Math.floor(i / 12)}'` + (i % 12 ? `-${i % 12}"` : ''); };
export const sheetOf = p => isFree(p) ? S.sheet[p.n] : null;
export const sqft = p => sheetOf(p)?.sqft ?? p.areaSqft ?? p.area * 10.7639;
export const cents = p => sheetOf(p)?.cent ?? sqft(p) / 435.6;
export const drawn = p => p.poly.map((a, i) => { const b = p.poly[(i + 1) % p.poly.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]) * M2FT; });
/** Figure for each drawn side, in the order of poly. */
export const edgeLabels = p => { const cad = S.sides[p.n]; return drawn(p).map((d, i) => cad ? (cad[i] != null ? ftin(cad[i]) : `≈${ftin(Math.round(d * 2) / 2)}`) : d.toFixed(1) + ' ft'); };
export const sidesText = p => (sheetOf(p)?.labels || edgeLabels(p)).join(' × ');
export const frontage = p => p.frontSide >= 0 ? edgeLabels(p)[p.frontSide] : `≈ ${ftin(p.front[0] * M2FT)}`;
