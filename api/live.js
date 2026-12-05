// Vercel serverless function: one proxy for the app's live feeds, each cached at the edge.
//   /api/live?feed=dsn        NASA Deep Space Network: which dishes are talking to which spacecraft (eyes.nasa.gov)
//   /api/live?feed=aurora     NOAA Space Weather Prediction Center: Kp index, observed + 3-day forecast
//   /api/live?feed=launches   The Space Devs Launch Library 2: upcoming rocket launches
//   /api/live?feed=neo        NASA JPL CNEOS: asteroids passing within 10 lunar distances in the next 60 days
//   /api/live?feed=mars       NASA: Perseverance's latest raw images
//   /api/live?feed=exo        NASA Exoplanet Archive: planets around naked-eye stars + small temperate planets
//   /api/live?feed=planes&lat=39.7&lon=-105.0   ADS-B Exchange-style community feeds (adsb.lol, airplanes.live)
//   /api/live?feed=arecibo    the 1974 Arecibo message's bits (OEIS A248747)
const UA = { 'User-Agent': 'stargaze.observer (https://stargaze.observer)' };
const get = async (url, type = 'json', ms = 12000) => {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { headers: UA, signal: ctl.signal });
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return type === 'json' ? await r.json() : await r.text();
  } finally { clearTimeout(t); }
};

// ---------- Deep Space Network ----------
const attrs = (s) => Object.fromEntries([...s.matchAll(/(\w+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
async function dsn() {
  const xml = await get(`https://eyes.nasa.gov/dsn/data/dsn.xml?r=${Math.floor(Date.now() / 5000)}`, 'text');
  const out = { time: Date.now(), stations: [], dishes: [] };
  let station = null;
  for (const m of xml.matchAll(/<station\b([^>]*)\/?>|<dish\b([^>]*)>([\s\S]*?)<\/dish>/g)) {
    if (m[1] !== undefined) { const a = attrs(m[1]); station = a.friendlyName || a.name; out.stations.push({ name: a.name, friendly: a.friendlyName }); continue; }
    const a = attrs(m[2]), body = m[3];
    const down = [...body.matchAll(/<downSignal\b([^>]*)\/?>/g)].map(x => attrs(x[1]));
    const up = [...body.matchAll(/<upSignal\b([^>]*)\/?>/g)].map(x => attrs(x[1]));
    const targets = [...body.matchAll(/<target\b([^>]*)\/?>/g)].map(x => attrs(x[1]))
      .filter(t => t.name && !/^(DSN|DSS|TEST)/i.test(t.name))
      .map(t => ({ name: t.name, id: t.id, range: +t.downlegRange || +t.uplegRange || null, rtlt: +t.rtlt || null }));
    out.dishes.push({
      station, name: a.name, az: +a.azimuthAngle || 0, el: +a.elevationAngle || 0, activity: a.activity || '',
      down: down.filter(s => s.active === 'true' || (s.signalType && s.signalType !== 'none')).map(s => ({ type: s.signalType, rate: +s.dataRate || 0, craft: s.spacecraft })),
      up: up.filter(s => s.active === 'true' || (s.signalType && s.signalType !== 'none')).map(s => ({ type: s.signalType, rate: +s.dataRate || 0, power: +s.power || 0, craft: s.spacecraft })),
      targets,
    });
  }
  if (!out.dishes.length) throw new Error('no dishes');
  return [out, 'public, s-maxage=20, stale-while-revalidate=60'];
}

// ---------- aurora (Kp) ----------
async function aurora() {
  const raw = await get('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json');
  let rows;
  if (Array.isArray(raw) && Array.isArray(raw[0])) {
    const h = raw[0]; const it = h.indexOf('time_tag'), ik = h.indexOf('kp'), io = h.indexOf('observed');
    rows = raw.slice(1).map(r => ({ t: r[it], kp: +r[ik], kind: r[io] }));
  } else rows = (raw || []).map(r => ({ t: r.time_tag, kp: +r.kp, kind: r.observed }));
  rows = rows.filter(r => r.t && isFinite(r.kp)).map(r => ({ t: Date.parse(r.t.replace(' ', 'T') + (/Z$/.test(r.t) ? '' : 'Z')), kp: r.kp, kind: r.kind }));
  if (!rows.length) throw new Error('no kp');
  return [{ time: Date.now(), kp: rows }, 'public, s-maxage=900, stale-while-revalidate=3600'];
}

// ---------- rocket launches ----------
async function launches() {
  const j = await get('https://ll.thespacedevs.com/2.2.0/launch/upcoming/?limit=15&hide_recent_previous=true');
  const list = (j.results || []).map(l => ({
    id: l.id, name: l.name, net: l.net, status: l.status && l.status.abbrev, statusName: l.status && l.status.name,
    provider: l.launch_service_provider && l.launch_service_provider.name,
    rocket: l.rocket && l.rocket.configuration && l.rocket.configuration.full_name,
    mission: l.mission && l.mission.name, missionDesc: l.mission && l.mission.description, orbit: l.mission && l.mission.orbit && l.mission.orbit.name,
    pad: l.pad && l.pad.name, place: l.pad && l.pad.location && l.pad.location.name,
    lat: l.pad ? +l.pad.latitude : null, lon: l.pad ? +l.pad.longitude : null,
    image: l.image || null, webcast: l.webcast_live || false,
    video: (l.vidURLs && l.vidURLs[0] && l.vidURLs[0].url) || null,
  }));
  return [{ time: Date.now(), launches: list }, 'public, s-maxage=1800, stale-while-revalidate=7200'];
}

// ---------- near-Earth asteroids ----------
async function neo() {
  const j = await get('https://ssd-api.jpl.nasa.gov/cad.api?dist-max=10LD&date-min=now&date-max=%2B60&sort=date&fullname=true');
  const f = j.fields || [], ix = (k) => f.indexOf(k);
  const list = (j.data || []).map(r => ({ name: (r[ix('fullname')] || r[ix('des')] || '').trim(), des: r[ix('des')], cd: r[ix('cd')], au: +r[ix('dist')], v: +r[ix('v_rel')], h: +r[ix('h')] }));
  return [{ time: Date.now(), list }, 'public, s-maxage=21600, stale-while-revalidate=86400'];
}

// ---------- Perseverance ----------
async function mars() {
  const j = await get('https://mars.nasa.gov/rss/api/?feed=raw_images&category=mars2020&feedtype=json&num=60&page=0&order=sol+desc');
  const imgs = (j.images || []).filter(i => !/thumb/i.test(i.sample_type || '') && i.image_files);
  // prefer a color navigation or Mastcam-Z frame: they look most like "a photo"
  const score = (i) => { const c = ((i.camera && i.camera.instrument) || '').toUpperCase(); return /MCZ/.test(c) ? 3 : /NAVCAM/.test(c) ? 2 : /HAZ/.test(c) ? 1 : 0; };
  imgs.sort((a, b) => (b.sol - a.sol) || (score(b) - score(a)));
  const pick = imgs.slice(0, 40).sort((a, b) => score(b) - score(a) || b.sol - a.sol)[0];
  if (!pick) throw new Error('no images');
  return [{
    time: Date.now(), sol: pick.sol, taken: pick.date_taken_utc, camera: (pick.camera && (pick.camera.instrument || '')).replace(/_/g, ' '),
    img: pick.image_files.medium || pick.image_files.large || pick.image_files.full_res, full: pick.image_files.full_res || pick.image_files.large,
    link: pick.link || 'https://mars.nasa.gov/mars2020/multimedia/raw-images/',
  }, 'public, s-maxage=3600, stale-while-revalidate=21600'];
}

// ---------- exoplanets ----------
async function exo() {
  const cols = 'hostname,pl_name,ra,dec,sy_vmag,sy_dist,sy_pnum,pl_orbper,pl_rade,pl_bmasse,pl_eqt,disc_year,discoverymethod';
  const q = (where) => `https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=${encodeURIComponent(`select ${cols} from pscomppars where ${where}`)}&format=json`;
  const [bright, temperate] = await Promise.all([
    get(q('sy_vmag < 6.5'), 'json', 20000),
    get(q('pl_eqt between 175 and 320 and pl_rade < 2.5 and sy_dist < 200'), 'json', 20000).catch(() => []),
  ]);
  const seen = new Set(), planets = [];
  for (const p of [...bright, ...temperate]) { if (seen.has(p.pl_name)) continue; seen.add(p.pl_name); planets.push(p); }
  if (!planets.length) throw new Error('no planets');
  return [{ time: Date.now(), planets }, 'public, s-maxage=604800, stale-while-revalidate=604800'];
}

// ---------- planes ----------
async function planes(q) {
  const lat = Math.round(+q.lat * 10) / 10, lon = Math.round(+q.lon * 10) / 10; // ~10 km: no need for an exact location
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error('bad location');
  const sources = [
    `https://api.adsb.lol/v2/point/${lat}/${lon}/60`,
    `https://api.airplanes.live/v2/point/${lat}/${lon}/60`,
    `https://opendata.adsb.fi/api/v2/lat/${lat}/lon/${lon}/dist/60`,
  ];
  let j = null, src = null;
  for (const u of sources) { try { j = await get(u, 'json', 6000); src = new URL(u).hostname; if (j) break; } catch (e) { j = null; } }
  if (!j) throw new Error('no feed');
  const ac = (j.ac || j.aircraft || []).filter(a => isFinite(a.lat) && isFinite(a.lon)).map(a => ({
    hex: a.hex, flight: (a.flight || '').trim(), reg: a.r || '', type: a.t || '', desc: a.desc || '',
    alt: a.alt_geom != null ? a.alt_geom : a.alt_baro, gs: a.gs, track: a.track, lat: a.lat, lon: a.lon, cat: a.category || '', op: a.ownOp || '',
  }));
  return [{ time: Date.now(), src, ac }, 'public, s-maxage=8, stale-while-revalidate=10'];
}

// ---------- the Arecibo message's 1,679 bits (OEIS A248747) ----------
async function arecibo() {
  const t = await get('https://oeis.org/A248747/b248747.txt', 'text');
  const bits = t.split('\n').map(l => l.trim().split(/\s+/)).filter(p => p.length === 2 && /^\d+$/.test(p[0])).sort((a, b) => a[0] - b[0]).map(p => p[1]).join('');
  if (!/^[01]{1679}$/.test(bits)) throw new Error('bad message');
  return [{ bits, source: 'OEIS A248747' }, 'public, s-maxage=2592000, stale-while-revalidate=2592000'];
}

const FEEDS = { dsn, aurora, launches, neo, mars, exo, planes, arecibo };
export default async function handler(req, res) {
  const f = FEEDS[String(req.query.feed || '')];
  if (!f) { res.status(404).json({ error: 'unknown feed' }); return; }
  try {
    const [data, cache] = await f(req.query);
    res.setHeader('Cache-Control', cache);
    res.status(200).json(data);
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: String(e && e.message || e).slice(0, 200) });
  }
}
export const config = { maxDuration: 30 };
