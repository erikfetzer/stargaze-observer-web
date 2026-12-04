// Vercel serverless function: positions of deep-space probes from NASA JPL Horizons.
// Returns position vectors (AU, ICRF/J2000 equatorial) sampled over the next ~60 days,
// cached at the edge for a day. The app interpolates and works out where each one is in your sky.
const PROBES = [
  { id: 'voyager1', cmd: '-31', center: 'sun', step: 5 },
  { id: 'voyager2', cmd: '-32', center: 'sun', step: 5 },
  { id: 'newhorizons', cmd: '-98', center: 'sun', step: 5 },
  { id: 'pioneer10', cmd: '-23', center: 'sun', step: 5 },
  { id: 'pioneer11', cmd: '-24', center: 'sun', step: 5 },
  { id: 'jwst', cmd: '-170', center: 'earth', step: 1 },
  { id: 'parker', cmd: '-96', center: 'sun', step: 0.5 },
  { id: 'clipper', cmd: '-159', center: 'sun', step: 2 },
  { id: 'juice', cmd: '-28', center: 'sun', step: 2 },
  { id: 'lucy', cmd: '-49', center: 'sun', step: 2 },
  { id: 'psyche', cmd: '-255', center: 'sun', step: 2 },
  // comets, asteroids and interstellar visitors (several lookup spellings tried in order)
  { id: 'oumuamua', cmds: ["DES=1I;", "1I;", "DES=A/2017 U1;"], center: 'sun', step: 5 },
  { id: 'borisov', cmds: ["DES=2I; CAP;", "2I; CAP;", "DES=C/2019 Q4; CAP;"], center: 'sun', step: 5 },
  { id: 'atlas3i', cmds: ["DES=3I; CAP;", "3I; CAP;", "DES=C/2025 N1; CAP;"], center: 'sun', step: 2 },
  { id: 'halley', cmds: ["DES=1P; CAP;", "1P; CAP;"], center: 'sun', step: 5 },
  { id: 'apophis', cmds: ["DES=99942;", "99942;"], center: 'sun', step: 1 },
  { id: 'bennu', cmds: ["DES=101955;", "101955;"], center: 'sun', step: 1 },
  { id: 'yr4', cmds: ["DES=2024 YR4;"], center: 'sun', step: 1 },
  { id: 'ceres', cmds: ["1;"], center: 'sun', step: 2 },
  { id: 'vesta', cmds: ["4;"], center: 'sun', step: 2 },
];

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

async function fetchProbe(p, start, stop) {
  for (const cmd of (p.cmds || [p.cmd])) {
    const got = await fetchOne(p, cmd, start, stop).catch(() => null);
    if (got) return got;
  }
  return null;
}

async function fetchOne(p, cmd, start, stop) {
  const q = new URLSearchParams({
    format: 'json', COMMAND: `'${cmd}'`, OBJ_DATA: 'NO', MAKE_EPHEM: 'YES', EPHEM_TYPE: 'VECTORS',
    CENTER: p.center === 'earth' ? "'500@399'" : "'500@10'", REF_PLANE: 'FRAME', VEC_TABLE: '1', OUT_UNITS: 'AU-D', CSV_FORMAT: 'YES',
    START_TIME: `'${ymd(start)}'`, STOP_TIME: `'${ymd(stop)}'`, STEP_SIZE: `'${Math.round(p.step * 24 * 60)} min'`,
  });
  const r = await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${q}`, { headers: { 'User-Agent': 'stargaze.observer' } });
  if (!r.ok) return null;
  const j = await r.json();
  const txt = j.result || '';
  const a = txt.indexOf('$$SOE'), b = txt.indexOf('$$EOE');
  if (a < 0 || b < 0) return null;
  const rows = txt.slice(a + 5, b).trim().split('\n').map(l => l.split(',').map(s => s.trim()));
  const pts = rows.filter(r => r.length >= 5).map(r => [+r[0], +(+r[2]).toFixed(7), +(+r[3]).toFixed(7), +(+r[4]).toFixed(7)]);
  if (!pts.length) return null;
  return { id: p.id, center: p.center, jd0: pts[0][0], step: p.step, xyz: pts.map(x => x.slice(1)) };
}

export const config = { maxDuration: 60 };

// JPL Horizons only allows a few requests at a time, so go 2 at a time with a retry.
async function fetchAll(list, start, stop) {
  const out = new Array(list.length).fill(null);
  let next = 0;
  async function worker() {
    while (next < list.length) {
      const i = next++;
      for (let attempt = 0; attempt < 3 && !out[i]; attempt++) {
        out[i] = await fetchProbe(list[i], start, stop).catch(() => null);
        if (!out[i]) await new Promise(r => setTimeout(r, 600 * (attempt + 1)));
      }
    }
  }
  await Promise.all([worker(), worker()]);
  return out;
}

export default async function handler(req, res) {
  const now = new Date();
  const start = new Date(now.getTime() - 2 * 86400000), stop = new Date(now.getTime() + 60 * 86400000);
  const probes = (await fetchAll(PROBES, start, stop)).filter(Boolean);
  if (!probes.length) { res.setHeader('Cache-Control', 'no-store'); res.status(502).json({ error: 'Horizons unavailable' }); return; }
  const complete = probes.length >= PROBES.length - 2;
  // a full set is cached for a day; a partial one only briefly, so the next visitor retries
  res.setHeader('Cache-Control', complete ? 'public, s-maxage=86400, stale-while-revalidate=172800' : 'public, s-maxage=300');
  res.status(200).json({ generated: now.toISOString(), source: 'NASA JPL Horizons', complete, count: probes.length, of: PROBES.length, probes });
}
