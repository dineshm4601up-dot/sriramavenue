// Procedural canvas textures: nothing is downloaded.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
export const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t; }
/** Speckled tile; size = metres covered by one repeat (uv is in metres). */
export function noise(base, amount, size) { const r = rng(7), t = canvasTex(256, 256, x => { x.fillStyle = base; x.fillRect(0, 0, 256, 256); const d = x.getImageData(0, 0, 256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = (r() - .5) * amount - amount / 2; d.data[i] += v; d.data[i + 1] += v; d.data[i + 2] += v; } x.putImageData(d, 0, 0); }); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(1 / size, 1 / size); t.anisotropy = 4; return t; }
