// npm run validate: exit code 1 on anything that would break the site.
import fs from 'fs'; import { validate } from '../src/data/validate.js'; import { fitGeo } from '../src/map/geo.js';
const rd = f => JSON.parse(fs.readFileSync('public/data/' + f, 'utf8')), d = { layout: rd('layout.json'), project: rd('project.json'), map: rd('map.json'), status: rd('plot-status.json') };
const { errors, warnings } = validate(d), g = fitGeo(d.layout.boundary, d.map.corners);
if (g) console.log(`GPS fit: turned ${g.rotationDeg.toFixed(2)} deg, scale check ${(g.scale * 100 - 100).toFixed(2)}%, corner errors ${g.errors.map(e => e.toFixed(1)).join(', ')} m`);
warnings.forEach(w => console.warn('warning:', w)); errors.forEach(e => console.error('ERROR:', e)); console.log(errors.length ? 'Not valid' : 'Data is valid'); process.exit(errors.length ? 1 : 0);
