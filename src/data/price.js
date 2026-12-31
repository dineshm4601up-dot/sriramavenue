// The one place where a plot's price is worked out. Rate: the "Cent" row of project.json price, the same figure the price badge shows.
import { S } from '../state.js'; import { statusOf } from './status.js'; import { cents } from './sides.js';
const inr = (v, d = 0) => '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const ratePerCent = () => { const r = S.project.price?.rows?.find(r => /^cents?$/i.test(r.unit)); return r ? +r.value.replace(/[^\d.]/g, '') || 0 : 0; };
/** Price of an available plot in whole rupees: the cents shown on the card x the rate. Null for sold, booked and reserved sites, or without a rate. */
export function priceOf(p) { const rate = ratePerCent(); if (!p?.n || !rate || statusOf(p) !== 'available') return null; return Math.round(+cents(p).toFixed(2) * rate); }
/** { full: "₹41,44,000", short: "₹41.44 Lakhs" }; from 1 crore: "₹1.088 Crore". */
export function priceText(v) { const big = v >= 1e7, x = +(v / (big ? 1e7 : 1e5)).toFixed(big ? 3 : 2), d = Number.isInteger(x) ? 0 : big && x * 100 % 1 > 1e-6 && x * 100 % 1 < 1 - 1e-6 ? 3 : 2; return { full: inr(v), short: `${inr(x, d)} ${big ? 'Crore' : 'Lakhs'}` }; }
