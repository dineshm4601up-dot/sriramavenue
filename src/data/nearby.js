// Nearby places with their real direction and travel time: the client's landmarks first, then OpenStreetMap places.
import { S } from '../state.js';
let list = null;
const WAY = ['North', 'North-east', 'East', 'South-east', 'South', 'South-west', 'West', 'North-west'];
/** Whole minutes, rounded up: a fixed time, or the road distance (else straight line x road factor) at the set speed. */
export function minutes(i, straightKm, travel = {}) { return i.mins || Math.max(1, Math.ceil((i.roadKm || straightKm * (travel.roadFactor || 1.3)) / (travel.speedKmh || 35) * 60)); }
export function nearby() {
  if (list) return list; const L = S.project.landmarks || {}, make = (i, p, own) => { const km = Math.hypot(...p) / 1000, g = S.geo ? S.geo.rotationDeg || 0 : 0, deg = (Math.atan2(p[0], -p[1]) * 180 / Math.PI - g + 360) % 360; return { ...i, p, own, km: i.roadKm || km, mins: minutes(i, km, L.travel), deg, way: WAY[Math.round(deg / 45) % 8] }; };
  const own = S.geo ? (L.items || []).map(i => make(i, S.geo.toLocal(i.lat, i.lng), true)) : [], names = new Set(own.map(i => i.name));
  return list = [...own, ...(S.surroundings?.places || []).filter(p => !names.has(p.name)).slice(0, 3).map(p => make({ name: p.name, icon: 'pin', arrow: true }, p.p, false))];
}
export const find = name => nearby().find(i => i.name === name);
