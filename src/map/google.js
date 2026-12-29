// Loads the Google Maps API the first time Map View opens, and turns key problems into plain words.
let p; export const problem = { text: '', cb: null };
const WHY = { InvalidKeyMapError: 'The Google Maps key is not valid. Check the key in the site settings.', ApiNotActivatedMapError: 'The Maps JavaScript API is not switched on for this Google project.', RefererNotAllowedMapError: 'This web address is not on the allowed list of the Google Maps key.', BillingNotEnabledMapError: 'Billing is not switched on for this Google project.', ExpiredKeyMapError: 'The Google Maps key has expired.', ApiProjectMapError: 'The Google project of this key has a problem. Check it in Google Cloud.' };
const fail = t => { problem.text = t; problem.cb?.(t); };
export function loadGoogle(key) {
  return p ??= new Promise((ok, no) => {
    const old = console.error; console.error = (...a) => { old.apply(console, a); const k = Object.keys(WHY).find(k => a.some(x => String(x).includes(k))); if (k) fail(WHY[k]); };
    window.gm_authFailure = () => { if (!problem.text) fail('Google did not accept the map key for this site.'); }; window.__gm = () => ok(window.google.maps);
    const s = document.createElement('script'), bad = () => { p = null; no(Error('Google Maps could not be reached. Check the internet connection and try again.')); }; s.async = true; s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&callback=__gm`; s.onerror = bad; document.head.append(s); setTimeout(bad, 20000);
  });
}
