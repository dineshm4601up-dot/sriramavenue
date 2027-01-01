// Data checks shared by the site and `npm run validate`. Returns { errors, warnings }.
import { fitGeo } from '../map/geo.js';
export function validate({ layout, project, map, status = {} }) {
  const errors = [], warnings = [], E = m => errors.push(m), W = m => warnings.push(m), hex = v => /^#[0-9a-f]{6}$/i.test(v || '');
  const seen = new Set();
  for (const p of layout?.plots || []) {
    if (!(Number.isInteger(p.n) && p.n > 0)) E(`Bad plot number: ${p.n}`); if (seen.has(p.n)) E(`Plot ${p.n} appears twice`); seen.add(p.n);
    if (!(p.poly?.length >= 3)) E(`Plot ${p.n} has no outline`); if (!(p.area > 0)) E(`Plot ${p.n} has no area`);
  }
  if (!seen.size) E('No plots in layout.json'); if (!layout?.cameras?.aerial) E('cameras.aerial is missing');
  if (!project?.name) E('project.name is missing');
  if (!/^\d{11,15}$/.test(project?.contact?.whatsapp || '')) E('WhatsApp number needs 11-15 digits with the country code');
  for (const k of ['skip', 'general']) if (!project?.messages?.[k]) E(`messages.${k} is missing`);
  for (const k of ['accent', 'accentSoft', 'highlight', 'loading']) if (!hex(project?.colors?.[k])) E(`colors.${k} must be a 6-digit hex colour`);
  const b = project?.sizeBands || []; if (b.length && !(b[0] < b[1])) E('sizeBands must rise');
  for (const [n, s] of Object.entries(status)) { if (n[0] === '_') continue; if (!seen.has(+n)) W(`Status for unknown plot ${n} ignored`); if (!['available', 'booked', 'sold'].includes(s)) W(`Status "${s}" of plot ${n} ignored`); }
  for (const i of project?.landmarks?.items || []) { if (!i.name || !Number.isFinite(i.lat) || !Number.isFinite(i.lng)) E(`Landmark without a name or position: ${i.name || '?'}`); else if (map?.approxCenter && Math.hypot((i.lat - map.approxCenter[0]) * 110.6, (i.lng - map.approxCenter[1]) * 109) > 60) E(`Landmark ${i.name} is more than 60 km away: check Lat and Lng`); else if (!(project.locality?.groups || []).some(g => g.items.some(([n]) => n === i.name))) W(`Landmark ${i.name} is not in the Locality list`); }
  if (project?.mapLink && !/^https:\/\/\S+$/.test(project.mapLink)) E('mapLink must be a full https:// address');
  if (project?.draft) W(`Preview note is on: ${project.draft}`);
  const su = map?.surroundings; if (su && !(su.detailRadiusM > 0 && su.detailRadiusM <= su.radiusKm * 1000)) E('Surroundings: detailRadiusM must not be larger than radiusKm');
  if (map) { for (const i of Object.keys(map.corners || {})) if (!layout.boundary[i]) E(`map corner ${i} is not a boundary point`); const f = fitGeo(layout.boundary, map.corners); if (f) { if (Math.abs(f.scale - 1) > .03) W(`GPS scale check ${(f.scale * 100 - 100).toFixed(1)}%: a corner may be on the wrong point`); if (Math.max(...f.errors) > 5) W(`GPS corner error up to ${Math.max(...f.errors).toFixed(1)} m`); } else W('Fewer than 2 GPS corners: Map View is off'); }
  return { errors, warnings };
}
