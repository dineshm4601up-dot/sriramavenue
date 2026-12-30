// Nearby places over both views: an arrow at the edge with name and travel time while a place is off screen, a pin at its real spot when it is in view.
import { S, el, esc, phone, on } from '../state.js'; import { freeRect } from './free.js'; import { nearby } from '../data/nearby.js'; import { I } from './icons.js';
let tags = null, box, last = null;
const AVOID = ['.map-mode .mapname', '#compass', '#rotate', '#actions', '#osm', '#mapbar .back', '#price>button'];
const short = i => phone() ? (i.major === false ? '' : i.phoneName || i.arrowName || i.name) : i.arrowName || i.name, text = (i, full) => { const n = full ? i.name : short(i); return `${n ? `<span class="n">${esc(n)}</span>` : ''}<span class="m">${i.mins} min${full ? ` (${i.km.toFixed(1)} km)` : ''}</span>`; };
function build() {
  box = el('<div id="pointers"></div>'); document.body.append(box); tags = nearby().filter(i => i.arrow !== false).map(i => {
    const e = el(`<button class="ptr t-${esc(i.icon)}" aria-label="${esc(`${i.name}, ${i.way}, about ${i.mins} minutes`)}"><svg class="dir" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3l7 16-7-4-7 4z"/></svg>${I[i.icon === 'pin' ? 'road' : i.icon] || I.road}<b></b></button>`), t = { i, e, w: 0 }; t.put = full => { e.querySelector('b').innerHTML = text(i, full); t.w = 0; if (last) updatePointers(...last); };
    e.onclick = () => { clearTimeout(t.timer); t.put(true); t.timer = setTimeout(() => t.put(false), 2500); }; e.querySelector('b').innerHTML = text(i); box.append(e); return t;
  }); addEventListener('resize', () => tags.forEach(t => t.put(false)));
}
const rect = q => { const e = document.querySelector(q), r = e?.checkVisibility?.({ visibilityProperty: true }) !== false && e?.getBoundingClientRect(); return r && r.width ? [r.left, r.top, r.right, r.bottom] : null; };
/** Does an upright box touch a convex polygon? (separating axis) */
function touches([l, t, r, b], P) { const Q = [[l, t], [r, t], [r, b], [l, b]], apart = (nx, ny) => { const f = L => L.map(p => p[0] * nx + p[1] * ny), x = f(P), y = f(Q); return Math.max(...x) < Math.min(...y) || Math.max(...y) < Math.min(...x); }; return !(apart(1, 0) || apart(0, 1) || P.some((p, i) => { const q = P[(i + 1) % P.length]; return apart(p[1] - q[1], q[0] - p[0]); })); }
/** Point at distance s around a rectangle centred on 0,0 (clockwise from the top left corner), and back. */
const around = (s, W, H) => { const n = 4 * (W + H); s = ((s % n) + n) % n; return s < 2 * W ? [s - W, -H] : s < 2 * W + 2 * H ? [W, s - 2 * W - H] : s < 4 * W + 2 * H ? [W - (s - 2 * W - 2 * H), H] : [-W, H - (s - 4 * W - 2 * H)]; }, along = (x, y, W, H) => Math.abs(y + H) < .5 ? x + W : Math.abs(x - W) < .5 ? 2 * W + y + H : Math.abs(y - H) < .5 ? 2 * W + 2 * H + W - x : 4 * W + 2 * H + H - y;
/** project: layout point -> { x, y, behind }; close: zoomed in on the plots, so the arrows fade out. */
export function updatePointers(project, close) {
  last = [project, close]; if (!tags) build(); box.classList.toggle('off', close); if (close) return; const map = S.view === 'map', f = freeRect(), used = []; if (!phone()) f.r = innerWidth - 6; if (map) f.b = Math.min(f.b, (rect('#mapbar')?.[1] ?? innerHeight) - 4);
  // keep clear of the plots, the name banner and the buttons
  const block = [...AVOID.map(rect), ...(map ? [] : [...document.querySelectorAll('.lb.common:not(.far)')].map(e => { const r = e.getBoundingClientRect(); return r.width ? [r.left, r.top, r.right, r.bottom] : null; }))].filter(Boolean), out = S.layout.boundary.map(project), site = out.some(p => p.behind) ? null : out.map(p => [p.x, p.y]), over = (x, y, t, g = 3) => { const b = [x - t.w / 2 - g, y - t.h / 2 - g, x + t.w / 2 + g, y + t.h / 2 + g]; return [...used, ...block].some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]) ? 2 : site && touches(b, site) ? 1 : 0; };
  const cx = (f.l + f.r) / 2, cy = (f.t + f.b) / 2, all = tags.map(t => { const s = project(t.i.p), k = s.behind ? -1 : 1; return { t, s, dx: (s.x - cx) * k, dy: (s.y - cy) * k, seen: !s.behind && s.x > f.l + 20 && s.x < f.r - 20 && s.y > f.t + 34 && s.y < f.b - 5 }; });
  // places in view first: they keep their real spot; arrows then take the nearest free place along the edge
  for (const { t, s, dx, dy, seen } of all.sort((a, b) => b.seen - a.seen || a.dy - b.dy)) {
    const e = t.e; if (seen && !map && !t.i.own) { e.style.display = 'none'; continue; } e.style.display = ''; if (e.classList.contains('at') !== seen) { e.classList.toggle('at', seen); t.w = 0; } if (!t.w) { t.w = e.offsetWidth; t.h = e.offsetHeight; } const w = t.w / 2, h = t.h / 2; let x, y, bad = 0;
    if (seen) { x = Math.max(f.l + w + 4, Math.min(f.r - w - 4, s.x)); y = s.y - h - 12; while (over(x, y, t) === 2 && y > f.t + h + 8) y -= 8; e.style.setProperty('--stem', Math.max(0, s.y - y - h) + 'px'); e.style.setProperty('--off', s.x - x + 'px'); }
    else {
      const W = (f.r - f.l) / 2 - w - (phone() ? 3 : 8), H = (f.b - f.t) / 2 - h - 6, k = Math.min(W / Math.max(1e-6, Math.abs(dx)), H / Math.max(1e-6, Math.abs(dy))), s0 = along(dx * k, dy * k, W, H), reach = (W + H) * 1.4; let p = [dx * k, dy * k], best = 9; bad = 1;
      for (let d = 0; d < reach && best; d += 8) for (const q of d ? [d, -d] : [0]) { const c = around(s0 + q, W, H), o = over(cx + c[0], cy + c[1], t); if (o < best) { best = o; p = c; } if (!o) break; } bad = best; x = cx + p[0]; y = cy + p[1]; if (best === 2) { e.style.display = 'none'; continue; } e.querySelector('.dir').style.transform = `rotate(${Math.atan2(dx, -dy)}rad)`;
    }
    e.style.pointerEvents = bad ? 'none' : ''; used.push([x - w, y - h, x + w, y + h]); e.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px)`;
  }
}
on('layout', () => { if (S.view === 'map' && last) updatePointers(...last); });
let away = false; on('mapAway', v => { if (v !== away) { away = v; requestAnimationFrame(() => S.view === 'map' && last && updatePointers(...last)); } });
