// Opens WhatsApp inside the tap: straight into the app on phones, wa.me on computers.
import { S, fill } from '../state.js'; import { statusOf } from '../data/status.js';
export function openWhatsApp(text) {
  const n = S.project.contact.whatsapp, q = encodeURIComponent(text), web = `https://wa.me/${n}?text=${q}`, ua = navigator.userAgent;
  if (/Android/i.test(ua)) location.href = `intent://send?phone=${n}&text=${q}#Intent;scheme=whatsapp;S.browser_fallback_url=${encodeURIComponent(web)};end`;
  else if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) { location.href = `whatsapp://send?phone=${n}&text=${q}`; setTimeout(() => { if (!document.hidden) location.href = web; }, 1600); }
  else if (!window.open(web, '_blank')) location.href = web;
}
export function enquire(p) { const m = S.project.messages; if (!p) return openWhatsApp(fill(m.general)); openWhatsApp(fill(statusOf(p) === 'sold' ? m.soldSkip || m.skip : m.skip, { n: p.n })); }
