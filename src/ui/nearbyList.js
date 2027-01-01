// The nearby places as HTML: one list for the Site details tab and the Locality popup, so they always match.
import { S, esc } from '../state.js'; import { I } from './icons.js'; import { find, nearby } from '../data/nearby.js';
/** The groups of project.locality, plus every landmark that is not in them: in the group of its own type, else under "More places". */
function groups() {
  const G = (S.project.locality?.groups || []).map(g => ({ ...g, items: [...g.items] })), named = new Set(G.flatMap(g => g.items.map(i => i[0])));
  for (const i of nearby()) { if (!i.own || named.has(i.name)) continue; const type = String(i.icon || '').toLowerCase(); let g = G.find(g => g.icon === type) || G.find(g => g.icon === 'pin'); if (!g) G.push(g = { icon: 'pin', h: 'More places', items: [] }); g.items.push([i.name]); }
  return G.filter(g => g.items.length);
}
export const hasNearby = () => groups().length > 0;
export function nearbyHtml() {
  const l = S.project.locality || {}, G = groups();
  return `${l.intro ? `<p>${esc(l.intro)}</p>` : ''}${G.map(g => `<div class="topic t-${esc(g.icon)}"><h3>${I[g.icon] || I.pin}${esc(g.h)}</h3><div class="tags">${g.items.map(([n, d]) => { const f = find(n); return `<span>${esc(n)}${f ? `<em><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="transform:rotate(${Math.round(f.deg)}deg)"><path d="M12 3l7 16-7-4-7 4z"/></svg>${f.way} · ${f.mins} min</em>` : l.showDistance && d ? ` · ${esc(d)}` : ''}</span>`; }).join('')}</div></div>`).join('')}${G.some(g => g.items.some(([n]) => find(n))) ? '<p class="note">Direction from the site. Times are approximate, by road.</p>' : ''}${l.note ? `<p class="note">${esc(l.note)}</p>` : ''}`;
}
