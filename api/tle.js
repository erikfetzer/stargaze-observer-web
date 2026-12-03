// Vercel serverless function: fetches orbital elements (TLEs) from CelesTrak
// so the app doesn't depend on CelesTrak's CORS settings, and caches them at the edge.
export default async function handler(req, res) {
  const ids = String(req.query.ids || '25544').split(',').map(s => s.trim()).filter(s => /^\d{1,6}$/.test(s)).slice(0, 10);
  try {
    const parts = await Promise.all(ids.map(async (id) => {
      const r = await fetch(`https://celestrak.org/NORAD/elements/gp.php?CATNR=${id}&FORMAT=TLE`, { headers: { 'User-Agent': 'stargaze.observer' } });
      return r.ok ? (await r.text()).trim() : '';
    }));
    const text = parts.filter(Boolean).join('\n');
    if (!text) { res.status(502).send('No data'); return; }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=86400');
    res.status(200).send(text);
  } catch (e) {
    res.status(502).send('Upstream error');
  }
}
