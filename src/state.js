// Shared state, event bus and tiny DOM helpers.
export const S = { layout: null, project: null, map: null, status: {}, sides: {}, sheet: {}, sel: null, common: null, mode: 'size', view: '3d', geo: null };
const L = {};
export const on = (e, f) => { (L[e] ??= []).push(f); };
export const emit = (e, d) => { for (const f of L[e] || []) f(d); };
export const $ = q => document.querySelector(q);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const phone = () => innerWidth < 900;
export const LOW = matchMedia('(pointer: coarse)').matches || innerWidth < 900;
export const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const fill = (t, d = {}) => { const v = { layout: S.project.name, place: S.project.place, promoter: S.project.promoter, ...d }; return String(t || '').replace(/\{link\}/g, '').replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '').replace(/ {2,}/g, ' ').trim(); };
