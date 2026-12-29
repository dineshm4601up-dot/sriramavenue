// The part of the screen not covered by bars and panels; cameras centre the site or plot in it.
import { $, phone } from '../state.js';
const B = document.body.classList;
export function freeRect() {
  const w = innerWidth, h = innerHeight, t = $('#tools'), toolsB = t ? t.offsetTop + t.offsetHeight : 60, f = { l: 0, r: w, t: toolsB, b: h };
  if (phone()) { const p = B.contains('card-open') ? $('#card') : null; f.b = h - (p ? p.offsetHeight : $('#footbar').offsetHeight); if (f.b - f.t < 120) f.t = Math.max(0, f.b - 120); }
  else { if (!B.contains('side-hidden')) f.l = 404; f.r = w - (B.contains('card-open') || B.contains('lead-open') ? 372 : 160); f.b = h - 72; f.t = toolsB; }
  return f;
}
