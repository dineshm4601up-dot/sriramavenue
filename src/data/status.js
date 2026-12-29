// Colour modes and legend rows.
import { S } from '../state.js'; import { sqft } from './sides.js';
export const statusOf = p => S.status[p.n] || 'available';
export function sizeBands(plots) { const a = plots.map(p => p.areaSqft || p.area * 10.7639).sort((x, y) => x - y), q = f => Math.round(a[Math.floor(a.length * f)] / 5) * 5; return [q(1 / 3), q(2 / 3)]; }
const band = p => { const a = sqft(p); return a < S.bands[0] ? 0 : a <= S.bands[1] ? 1 : 2; };
export const colorOf = p => { const c = S.project.colors; return S.mode === 'status' ? c.status[statusOf(p)] : S.mode === 'facing' ? c.facing[p.facing[0]] : c.size[band(p)]; };
export function legend() {
  const c = S.project.colors, P = S.layout.plots, n = f => P.filter(f).length;
  if (S.mode === 'status') return ['Status', [['available', 'Available'], ['booked', 'Booked'], ['sold', 'Sold']].map(([k, t]) => [c.status[k], `${t} (${n(p => statusOf(p) === k)})`])];
  if (S.mode === 'facing') return ['Facing', ['North', 'South', 'East', 'West'].filter(f => n(p => p.facing[0] === f)).map(f => [c.facing[f], f])];
  const [a, b] = S.bands.map(v => v.toLocaleString('en-IN')); return ['Size (sq.ft)', [[c.size[0], `< ${a}`], [c.size[1], `${a}–${b}`], [c.size[2], `> ${b}`]]];
}
