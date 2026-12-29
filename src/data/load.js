// Loads every data file in parallel; fatal problems throw one readable message.
import { S } from '../state.js'; import { validate } from './validate.js'; import { fitGeo } from '../map/geo.js'; import { sizeBands } from './status.js';
const get = async (f, need, opt) => { try { const r = await fetch('/data/' + f, opt); if (!r.ok) throw 0; return await r.json(); } catch { if (need) throw Error(`The file ${f} could not be loaded. Please check your connection and try again.`); return null; } };
export async function loadData() {
  const [layout, project, map, status, sides, sheet, sur, bld] = await Promise.all([get('layout.json', 1), get('project.json', 1), get('map.json'), get('plot-status.json', 0, { cache: 'no-store' }), get('plot-sides.json'), get('plot-sheet.json'), get('surroundings.json'), get('buildings.json')]);
  const v = validate({ layout, project, map, status: status || {} }); v.warnings.forEach(w => console.warn(w)); if (v.errors.length) throw Error('The site data has a problem: ' + v.errors[0]);
  const known = new Set(layout.plots.map(p => String(p.n)));
  Object.assign(S, { layout, project, map, sides: sides?.sides || {}, sheet: sheet?.plots || {}, geo: map && fitGeo(layout.boundary, map.corners) });
  S.status = Object.fromEntries(Object.entries(status || {}).filter(([n, s]) => known.has(n) && ['available', 'booked', 'sold'].includes(s)));
  S.hasStatus = Object.values(S.status).some(s => s !== 'available'); S.mode = S.hasStatus ? 'status' : 'size'; S.bands = project.sizeBands?.length ? project.sizeBands : sizeBands(layout.plots);
  S.surroundings = sur; S.buildings = bld; S.byN = new Map(layout.plots.map(p => [p.n, p]));
}
