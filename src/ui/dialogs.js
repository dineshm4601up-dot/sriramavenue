// One dialog at a time: Highlights and Locality share the #dlg panel.
import { S, $, on, emit, esc } from '../state.js'; import { I } from './icons.js'; import { swipeDown } from './swipe.js'; import { nearbyHtml } from './nearbyList.js';
let open = null, back = null; const B = document.body.classList;
export const isOpen = () => !!open;
export function hideDialog() { if (!open) return; open = null; $('#dlg').classList.remove('open'); B.remove('lead-open'); document.activeElement?.blur?.(); scrollTo(0, 0); back?.focus?.({ preventScroll: true }); emit('layout'); }
function show(name, title, html, cls = '') { const from = document.activeElement; emit('closePopups'); open = name; back = from; const d = $('#dlg'); d.className = 'panel ' + cls; d.setAttribute('aria-label', title); d.innerHTML = `<div class="grab"></div><div class="ph"><h2>${esc(title)}</h2><button class="x" aria-label="Close">${I.close}</button></div><div class="pb">${html}</div>`; d.querySelector('.x').onclick = hideDialog; void d.offsetWidth; d.classList.add('open'); B.add('lead-open'); emit('layout'); d.querySelector('.x').focus({ preventScroll: true }); return d; }
export function highlights() { const h = S.project.highlights; show('hl', h.title, `<div class="tiles">${h.items.map(i => `<div class="tile"><span>${I[i.icon] || I.star2}</span><b>${esc(i.text)}</b></div>`).join('')}</div>`); }
export function locality() { show('loc', S.project.locality.title, nearbyHtml(), 'loc'); }
on('closePopups', hideDialog); swipeDown($('#dlg'), hideDialog);
