// Vercel Web Analytics: production only, no query parameters except plot and utm_*.
import { inject } from '@vercel/analytics';
export const initAnalytics = () => { if (import.meta.env.PROD && !/^(localhost|127\.)/.test(location.hostname)) inject({ beforeSend: e => { const u = new URL(e.url); for (const k of [...u.searchParams.keys()]) if (k !== 'plot' && !k.startsWith('utm_')) u.searchParams.delete(k); u.hash = ''; return { ...e, url: u.href }; } }); };
