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
const ymdhm = (d) => `${ymd(d)} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
const fetchProbeAt = (p, start, stop) => fetchProbe({ ...p, hm: true }, start, stop);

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
    START_TIME: `'${p.hm ? ymdhm(start) : ymd(start)}'`, STOP_TIME: `'${p.hm ? ymdhm(stop) : ymd(stop)}'`, STEP_SIZE: `'${Math.max(1, Math.round(p.step * 24 * 60))} min'`,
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

// Whole journeys, for "Follow the journey": where each one has been (and, for missions under way, where it's headed).
// start/stop are dates, or numbers = days from today.
const TRACKS = {
  voyager1: ['1977-10-05', 0, 10], voyager2: ['1977-09-25', 0, 10], newhorizons: ['2006-02-20', 0, 10],
  pioneer10: ['1972-04-01', 0, 10], pioneer11: ['1973-05-05', 0, 10], jwst: ['2021-12-27', 0, 2],
  parker: ['2018-08-20', 0, 1], clipper: ['2024-10-20', '2030-04-11', 3], juice: ['2023-04-20', '2031-07-20', 3],
  lucy: ['2021-10-20', '2027-09-01', 3], psyche: ['2023-10-20', '2029-08-10', 3],
  oumuamua: ['2017-07-01', '2018-03-01', 1], borisov: ['2019-07-01', '2020-06-01', 2], atlas3i: ['2025-06-01', '2026-06-01', 2],
  halley: ['1985-08-01', '1986-08-01', 2], apophis: ['2029-04-13T06:00', '2029-04-14T12:00', 0.01], yr4: ['2024-12-01', '2025-06-01', 2],
  bennu: [-365, 365, 4], ceres: [-200, 200, 2], vesta: [-200, 200, 2],
};
async function trackHandler(id, res) {
  const t = TRACKS[id], p = PROBES.find(x => x.id === id);
  if (!t || !p) { res.status(404).json({ error: 'unknown' }); return; }
  const day = (v) => typeof v === 'number' ? new Date(Date.now() + v * 86400000) : new Date(v + (v.length > 10 ? ':00Z' : 'T00:00:00Z'));
  const spec = { ...p, step: t[2] };
  let got = null;
  for (const stop of [day(t[1]), day(0)]) { // future legs may be past the end of the predicted trajectory; fall back to today
    for (let attempt = 0; attempt < 3 && !got; attempt++) {
      got = await fetchProbeAt(spec, day(t[0]), stop).catch(() => null);
      if (!got) await new Promise(r => setTimeout(r, 700 * (attempt + 1)));
    }
    if (got) break;
  }
  if (!got) { res.setHeader('Cache-Control', 'no-store'); res.status(502).json({ error: 'Horizons unavailable' }); return; }
  res.setHeader('Cache-Control', 'public, s-maxage=604800, stale-while-revalidate=604800');
  res.status(200).json(got);
}

export default async function handler(req, res) {
  if (req.query.track) return trackHandler(String(req.query.track), res);
  const now = new Date();
  const start = new Date(now.getTime() - 2 * 86400000), stop = new Date(now.getTime() + 60 * 86400000);
  const probes = (await fetchAll(PROBES, start, stop)).filter(Boolean);
  if (!probes.length) { res.setHeader('Cache-Control', 'no-store'); res.status(502).json({ error: 'Horizons unavailable' }); return; }
  const complete = probes.length >= PROBES.length - 2;
  // a full set is cached for a day; a partial one only briefly, so the next visitor retries
  res.setHeader('Cache-Control', complete ? 'public, s-maxage=86400, stale-while-revalidate=172800' : 'public, s-maxage=300');
  res.status(200).json({ generated: now.toISOString(), source: 'NASA JPL Horizons', complete, count: probes.length, of: PROBES.length, probes });
}
