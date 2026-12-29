# Sri Ram Avenue: 3D site map

Run it: `npm install`, then `npm run dev` (http://localhost:5173). Full spec and open items: `SPEC.md`.

| To change | Do this |
|---|---|
| A plot's status | edit `public/data/plot-status.json` (`"12": "sold"` or `"booked"`; no entry = available), `npm run validate`, deploy |
| Names, contacts, texts, colours, GPS | edit the Intake Sheet, then `npm run import -- <SHEET_ID>` (or `review/sriram-avenue-intake.xlsx` until the Google Sheet exists) |
| Plot sizes or facing | change the Plots tab, run the import, then `npm run layout` |
| Real surroundings | set `detailRadiusM`, `radiusKm`, `skipLayers`, `hide` in the Surroundings tab, run the import, then `node tools/surroundings/osm.mjs` |
| Real buildings in the 3D view | set `buildingRadiusM` in the Surroundings tab, run the import, then `node tools/surroundings/buildings.mjs` (run it after `osm.mjs`). Put a name in `hide` to drop its label |
| Nearby places: direction and minutes | `Landmarks` tab: fill `Lat` and `Lng` (and `Road km` if known), run the import. A place without a position stays in the Locality list but gets no arrow. Minutes = road distance at `speedKmh` (Surroundings tab), or `Fixed mins` |
| Remove the yellow "Preview" note | clear `draft` in the Project tab and import again |

**Before launch**
1. The Google Maps key is in `.env.local` (private, not committed). Add the same `VITE_GMAPS_KEY` in Vercel, and restrict the key to the live address, `localhost:5173` and `localhost:4173` in Google Cloud.
2. Import the repo in Vercel (Pro team), add the variable, deploy, switch on Web Analytics.

`tools/cad-import/work/` and `review/` hold client files and are not committed. Keep a copy: `npm run layout` needs `plan.pdf` and `plots.csv`.
