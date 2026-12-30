// Boot order, selection, view switch, URL parameters.
import '@fontsource/montserrat/latin-700.css'; import './styles/base.css'; import './styles/panels.css';
import { S, on, emit, $, esc } from './state.js'; import { loadData } from './data/load.js'; import { initShell } from './ui/shell.js'; import { plotCard, commonCard, closeCard } from './ui/card.js'; import { tapHint } from './ui/tapHint.js'; import * as V from './scene/index.js'; import { initAnalytics } from './analytics/vercel.js';
const q = new URLSearchParams(location.search), KEY = import.meta.env.VITE_GMAPS_KEY || ''; let map = null, tick;
const wait = (on, text) => { $('#wait').classList.toggle('off', !on); if (text) $('#waitText').textContent = text; clearInterval(tick); const b = S.project?.offer?.badges || []; if (on && b.length) { let i = 0; const f = () => { const x = b[i++ % b.length]; $('#ticker').innerHTML = `<img src="/brand/offers/${esc(x.icon || 'gift')}.svg" width="24" height="24" alt="" style="animation:none"> ${esc(x.text)}`; }; f(); tick = setInterval(f, 2200); } };
const url = n => { const u = new URL(location.href); n ? u.searchParams.set('plot', n) : u.searchParams.delete('plot'); history.replaceState(null, '', u); };
function select(p, fly, now) { emit('closePopups'); S.sel = p; plotCard(p); url(p.n); emit('select', p); if (S.view === 'map') map?.flyTo(p); else if (fly || hidden(p)) V.flyTo(p, now); else emit('layout'); }
function hidden(p) { return Math.min(...p.poly.map(a => { const s = V.toScreen(a), t = V.toScreen(p.c); return Math.hypot(s.x - t.x, s.y - t.y); })) < 26 || covered(p); }
function covered(p) { const s = V.toScreen(p.c), c = $('#card'), t = $('#tools'); return innerWidth < 900 ? s.y > innerHeight - c.offsetHeight - 30 || s.y < t.offsetTop + t.offsetHeight + 10 : s.x > innerWidth - 390; }
function deselect() { closeCard(); if (S.sel || S.common) { S.sel = S.common = null; url(); emit('select', null); emit('layout'); } }
async function view(v, first) {
  if (v === S.view) return; emit('closePopups'); deselect(); const box3 = $('#view3d'), boxM = $('#viewmap'); if (v === '3d') { S.view = '3d'; box3.hidden = false; boxM.hidden = true; document.body.classList.remove('map-mode'); $('#mapbar').hidden = true; emit('view', v); V.goPreset('home', true); V.redraw(); return; }
  S.view = 'map'; emit('view', v); document.body.classList.add('map-mode'); boxM.hidden = false; $('#mapbar').hidden = false; wait(true, 'Loading map…'); try { map ??= await import('./map/index.js'); await map.open(KEY, { calibrate: first === 'calibrate' }); } catch (e) { console.error(e); map?.message?.(String(e.message || e)); } if (S.view === 'map') box3.hidden = true; wait(false);
}
on('tapPlot', p => S.sel === p ? deselect() : select(p)); on('tapEmpty', deselect); on('deselect', deselect); on('tapCommon', c => { if (S.common === c) return deselect(); emit('closePopups'); S.sel = null; S.common = c; url(); commonCard(c); emit('select', c); if (S.view === 'map') map?.flyTo(c); else V.flyTo(c); }); on('closePopups', () => { if (S.sel || S.common) { closeCard(); S.sel = S.common = null; url(); emit('select', null); } }); on('to3d', () => view('3d'));
on('no3d', () => { $('#toast').textContent = 'The 3D view stopped. Please reload the page.'; $('#toast').classList.add('on'); });
(async () => {
  try {
    await Promise.all([loadData(), Promise.race([document.fonts.load('700 40px Montserrat', '0123456789'), new Promise(r => setTimeout(r, 1500))]).catch(() => {})]); initShell({ select, view, mapReady: !!KEY && !!S.geo, map: () => map }); initAnalytics();
    try { V.initScene(); } catch (e) { console.error(e); document.body.classList.add('no-3d'); if (!KEY) throw Error('This device cannot show the 3D view. Please try another browser.'); return view('map'); }
    const p = S.byN.get(+q.get('plot')); requestAnimationFrame(() => requestAnimationFrame(async () => { wait(false); if (q.has('calibrate') && KEY) return view('map', 'calibrate'); if (q.get('view') === 'map' && KEY && S.geo) { await view('map'); if (p) select(p, true); return; } if (S.map?.startView === 'map' && KEY && S.geo && !p) return view('map'); if (p) select(p, true, true); else V.intro(() => { if (S.view === '3d' && !S.sel) tapHint(); }); }));
  } catch (e) { console.error(e); $('#waitText').textContent = e.message; document.querySelector('#wait .ring')?.remove(); }
})();
if (import.meta.env.DEV || q.has('test')) window.__app = { S, V, emit };
