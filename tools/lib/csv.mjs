// Small CSV reader (quoted fields, doubled quotes, CRLF).
export function parseCsv(t) {
  const R = [[]]; let c = '', q = false;
  for (let i = 0; i < t.length; i++) { const a = t[i]; if (q) { if (a === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += a; } else if (a === '"') q = true; else if (a === ',') { R.at(-1).push(c); c = ''; } else if (a === '\n') { R.at(-1).push(c.replace(/\r$/, '')); c = ''; R.push([]); } else c += a; }
  R.at(-1).push(c); return R.filter(r => r.some(v => v.trim()));
}
