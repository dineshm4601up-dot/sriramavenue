// Map View: 3D map first, 2D satellite map if that fails, readable message if the key has a problem.
import { S, on, emit, $, el, esc } from '../state.js'; import { I } from '../ui/icons.js'; import { loadGoogle, problem } from './google.js';
let R = null; const box = () => $('#viewmap');
export function message(t) { box().querySelector('.mapmsg')?.remove(); const m = el(`<div class="mapmsg" role="alert"><b>The map is not available</b><span>${esc(t)}</span><button class="main">Back to 3D view</button></div>`); m.querySelector('button').onclick = () => emit('to3d'); box().append(m); }
export async function open(key, o = {}) {
  if (!key) throw Error('Map View is not set up yet: the Google Maps key is missing.'); problem.cb = message; if (!R) { const maps = await loadGoogle(key); if (problem.text) throw Error(problem.text);
    if (o.calibrate || S.map.renderer === '2d') R = await (await import('./map2d.js')).create2d(maps, box()); else try { R = await (await import('./map3d.js')).create3d(maps, box()); } catch (e) { console.warn('3D map not available, using 2D:', e); box().replaceChildren(); R = await (await import('./map2d.js')).create2d(maps, box()); }
    if (problem.text) message(problem.text); bar(); on('recolor', () => R.recolor()); on('select', p => { if (S.view === 'map' || !p) R.select(p); }); if (o.calibrate) (await import('./calibrate.js')).calibrate(maps, R.raw, box()); }
  R.recolor(); R.home(0); if (R.kind === '2d') emit('mapHeading', 0);
}
function bar() { const b = $('#mapbar'), names = () => R.hasNames() ? 'Hide names' : 'Show names', add = (t, f, c = '') => { const e = el(`<button class="${c}">${t}</button>`); e.onclick = () => f(e); b.append(e); return e; }; add('Fit', () => R.fit()); add('Top', () => R.top()); if (R.kind === '3d') add('Rotate', () => R.rotate()); else document.body.classList.add('no-turn'); add(names(), e => { R.names(); e.textContent = names(); }); const back = add('◎ Back to site', () => R.fit(), 'back'); back.hidden = true; on('mapAway', v => { back.hidden = !v; }); }
export const flyTo = p => R?.flyTo(p), rotate = () => R?.rotate(), northUp = () => R?.northUp();
