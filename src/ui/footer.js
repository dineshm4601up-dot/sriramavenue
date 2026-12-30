// The footer's one selected button. It stays selected while the camera moves, until another footer button is
// pressed or the view changes (then the button for that view's opening position is selected).
import { on } from '../state.js';
let picked = 'c:home';
const all = () => document.querySelectorAll('[data-f]');
function paint(scroll) { for (const b of all()) { const sel = b.dataset.f === picked; if (sel) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); if (sel && scroll) reveal(b); } }
// On a phone the row scrolls sideways: bring the selected button fully into it.
function reveal(b) { const r = b.parentNode, x = b.offsetLeft - r.offsetLeft * (b.offsetParent !== r), pad = 12; if (r.scrollWidth <= r.clientWidth) return; const to = x < r.scrollLeft + pad ? x - pad : x + b.offsetWidth > r.scrollLeft + r.clientWidth - pad ? x + b.offsetWidth + pad - r.clientWidth : null; if (to !== null) r.scrollTo({ left: to, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
export function pick(id) { picked = id; paint(true); }
export function footButton(b, id, run) { b.dataset.f = id; b.onclick = e => { pick(id); run(e); }; if (id === picked) b.setAttribute('aria-current', 'true'); return b; }
on('view', v => pick(v === 'map' ? 'm:home' : 'c:home'));
