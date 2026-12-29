// Layout metres (x east, z south) <-> latitude/longitude, fitted on the GPS corners with the scale fixed at 1.
const RAD = Math.PI / 180;
export function fitGeo(boundary, corners) {
  const ids = Object.keys(corners || {}); if (ids.length < 2) return null;
  const n = ids.length, la0 = ids.reduce((s, i) => s + corners[i][0], 0) / n, ln0 = ids.reduce((s, i) => s + corners[i][1], 0) / n;
  const kLa = 111132.95 - 559.85 * Math.cos(2 * la0 * RAD), kLn = 111412.88 * Math.cos(la0 * RAD) - 93.5 * Math.cos(3 * la0 * RAD);
  const A = ids.map(i => [boundary[i][0], -boundary[i][1]]), B = ids.map(i => [(corners[i][1] - ln0) * kLn, (corners[i][0] - la0) * kLa]);
  const mean = P => [P.reduce((s, p) => s + p[0], 0) / n, P.reduce((s, p) => s + p[1], 0) / n], ma = mean(A), mb = mean(B);
  let c = 0, s = 0, aa = 0, bb = 0; A.forEach((a, i) => { const [x, y] = [a[0] - ma[0], a[1] - ma[1]], [u, v] = [B[i][0] - mb[0], B[i][1] - mb[1]]; c += x * u + y * v; s += x * v - y * u; aa += x * x + y * y; bb += u * u + v * v; });
  const rot = Math.atan2(s, c), C = Math.cos(rot), S = Math.sin(rot);
  const toEN = (x, z) => { const a = x - ma[0], b = -z - ma[1]; return [C * a - S * b + mb[0], S * a + C * b + mb[1]]; };
  return { rotationDeg: rot / RAD, scale: Math.sqrt(bb / aa), errors: ids.map((id, i) => { const e = toEN(...boundary[id]); return Math.hypot(e[0] - B[i][0], e[1] - B[i][1]); }),
    toLatLng(x, z) { const [e, nn] = toEN(x, z); return { lat: la0 + nn / kLa, lng: ln0 + e / kLn }; },
    toLocal(lat, lng) { const e = (lng - ln0) * kLn - mb[0], nn = (lat - la0) * kLa - mb[1]; return [C * e + S * nn + ma[0], -(-S * e + C * nn + ma[1])]; } };
}
