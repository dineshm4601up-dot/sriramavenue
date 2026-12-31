// Plot card and reserved-site card.
import { S, $, on, emit, esc, fill } from '../state.js'; import { I } from './icons.js'; import { statusOf } from '../data/status.js'; import { sqft, cents, sidesText, frontage, sheetOf } from '../data/sides.js'; import { priceOf, priceText } from '../data/price.js'; import { enquire } from './whatsapp.js'; import { swipeDown } from './swipe.js';
const B = document.body.classList, row = (a, b) => `<tr><th>${a}</th><td>${b}</td></tr>`, num = (v, d = 0) => v.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const put = html => { const c = $('#card'); c.innerHTML = `<div class="grab"></div>${html}`; c.querySelector('.x').onclick = () => emit('deselect'); c.classList.add('open'); B.add('card-open'); };
export function closeCard() { $('#card').classList.remove('open'); B.remove('card-open'); }
export function plotCard(p) {
  const st = statusOf(p), sold = st === 'sold', road = S.layout.roads.find(r => r.id === p.road) || S.layout.extRoads.find(r => r.id === p.road), c = S.project.contact, col = S.project.colors.status[st], price = priceOf(p), cost = price && priceText(price);
  put(`<div class="ph"><div><h2>Plot No. ${p.n}</h2><p>${esc([`${p.facing[0]} facing`, p.corner && 'Corner plot', S.project.approvalShort].filter(Boolean).join(' · '))}</p></div><button class="x" aria-label="Close">${I.close}</button></div>
<div class="pb">${S.hasStatus ? `<span class="pill" style="--c:${col}">${st[0].toUpperCase() + st.slice(1)}</span>` : ''}<table>${row('Area (approx.)', `<b>${num(sqft(p))} sq.ft</b> · ${cents(p).toFixed(2)} cents`)}${cost ? `<tr class="cost"><th>Price</th><td><b>${cost.full}</b> <span>(${cost.short})</span></td></tr>` : ''}${row('Sides', esc(sidesText(p)))}${row('Facing', p.facing.join(', '))}${row('Main frontage', esc(frontage(p)))}${row('Abutting road', esc(road?.name || `${p.roadFt} ft road`))}</table>
<div class="btns"><button class="main wa">${I.wa}${sold ? 'Ask about similar plots' : 'Enquire on WhatsApp'}</button><button class="sub share">${I.share}Share this plot</button></div><p class="note">WhatsApp ${esc(c.whatsappDisplay)} · Areas are approximate.</p></div>`);
  $('#card .wa').onclick = () => enquire(p); $('#card .share').onclick = () => share(p);
}
export function commonCard(c) { const f = c.area * 10.7639; put(`<div class="ph"><div><h2>${esc(c.title)}</h2><p>Common use · ${esc(S.project.name)}</p></div><button class="x" aria-label="Close">${I.close}</button></div><div class="pb"><table>${row('Area (approx.)', `${num(c.area, 1)} m² · ${num(f)} sq.ft · ${(f / 435.6).toFixed(2)} cents`)}${(c.rows || []).map(r => row(esc(r[0]), esc(r[1]))).join('')}</table></div>`); }
async function share(p) {
  const url = `${location.origin}${location.pathname}?plot=${p.n}`, m = S.project.messages, d = { title: fill(m.shareTitle, { n: p.n }), text: fill(m.shareText, { n: p.n }), url }, b = $('#card .share');
  if (navigator.share) { try { await navigator.share(d); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); b.textContent = 'Link copied ✓'; } catch { prompt('Copy this link:', url); }
}
swipeDown($('#card'), () => emit('deselect'));
