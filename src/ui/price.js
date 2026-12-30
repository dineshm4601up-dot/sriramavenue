// Price badge: a floating rupee button, fixed to the screen in both views. A tap shows the prices in the middle of the screen for 3 seconds.
import '@fontsource/montserrat/latin-900.css'; import { S, el, esc } from '../state.js';
const SHOW_MS = 3000, path = '<path d="M6 3h12M6 8h12M6 13l8.500 8M6 13h3c6.667 0 6.667-10 0-10"/>', icon = (w, col = 'currentColor') => `<svg viewBox="0 0 24 24" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
// The web font has no rupee sign, so it is drawn, in the same gold as the digits
const money = v => `<span class="sr">${esc(v)}</span><span aria-hidden="true">${/^₹/.test(v) ? icon(4.2, 'url(#gold)') : ''}<em>${esc(v.replace(/^₹\s*/, ''))}</em></span>`;
const leaf = '<svg class="leaf" viewBox="0 0 30 64" aria-hidden="true"><path d="M25 61C11 50 6 30 13 4" fill="none" stroke="#f2bd35" stroke-width="1.800"/>' + [[12, 7, -8], [9, 17, -38], [15, 18, 28], [7, 28, -46], [14, 29, 22], [8, 39, -56], [15, 39, 12], [12, 49, -66], [19, 48, 2]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="2.700" ry="6" transform="rotate(${a} ${x} ${y})" fill="#f8cf55"/>`).join('') + '</svg>';
export function initPrice() {
  const P = S.project.price; if (!P?.show || !P.rows?.length) return; const [a, ...more] = P.rows, notes = P.rows.filter(r => r.note).map(r => r.note).join(' · ');
  const box = el(`<div id="price"><button type="button" aria-label="${esc(P.title)}: show prices" aria-expanded="false" aria-controls="pricePop"><span>${icon(2.7)}</span></button></div>`), btn = box.firstChild, pop = el('<div id="pricePop" role="status"></div>'); let timer = 0;
  // The text is put in on opening, so screen readers announce it and the opening animation starts afresh
  const html = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="0" y1="1" x2="0" y2="23"><stop offset="0" stop-color="#fff6bd"/><stop offset=".42" stop-color="#ffcf33"/><stop offset=".56" stop-color="#e79a06"/><stop offset="1" stop-color="#ffdf6b"/></linearGradient></svg><div class="rays"></div><div class="deal"><h2>${esc(P.title)}</h2><p class="hero">${money(a.value)}</p><div class="plate">${leaf}<div><p class="unit">/ ${esc(a.unit)}</p>${more.map(r => `<p class="more">${money(r.value)} <small>/ ${esc(r.unit)}</small></p>`).join('')}</div>${leaf}</div>${notes ? `<p class="fine">(${esc(notes)})</p>` : ''}</div>`;
  const close = () => { clearTimeout(timer); timer = 0; pop.classList.remove('on'); btn.setAttribute('aria-expanded', false); };
  btn.onclick = () => { clearTimeout(timer); pop.innerHTML = html; pop.classList.add('on'); btn.setAttribute('aria-expanded', true); timer = setTimeout(close, SHOW_MS); };
  // The popup never blocks the map: a tap or scroll anywhere else closes it early and still does its normal job
  const away = e => { if (timer && !btn.contains(e.target)) close(); }, key = e => { if (timer && e.key === 'Escape') { e.stopPropagation(); close(); } };
  addEventListener('pointerdown', away, true); addEventListener('wheel', away, { capture: true, passive: true }); addEventListener('keydown', key, true);
  document.body.append(box, pop); document.fonts?.load('900 40px Montserrat', '0123456789').catch(() => {});
  if (import.meta.hot) import.meta.hot.dispose(() => { close(); box.remove(); pop.remove(); removeEventListener('pointerdown', away, true); removeEventListener('wheel', away, true); removeEventListener('keydown', key, true); });
}
