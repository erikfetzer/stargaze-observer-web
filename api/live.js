// Vercel serverless function: one proxy for the app's live feeds, each cached at the edge.
//   /api/live?feed=dsn        NASA Deep Space Network: which dishes are talking to which spacecraft (eyes.nasa.gov)
//   /api/live?feed=aurora     NOAA Space Weather Prediction Center: Kp index, observed + 3-day forecast
//   /api/live?feed=launches   The Space Devs Launch Library 2: upcoming rocket launches
//   /api/live?feed=neo        NASA JPL CNEOS: asteroids passing within 10 lunar distances in the next 60 days
//   /api/live?feed=mars       NASA: Perseverance's latest raw images
//   /api/live?feed=exo        NASA Exoplanet Archive: planets around naked-eye stars + small temperate planets
//   /api/live?feed=planes&lat=39.7&lon=-105.0   ADS-B Exchange-style community feeds (adsb.lol, airplanes.live)
//   /api/live?feed=news       latest discoveries: ESO, Hubble, Webb, NOIRLab, NASA JPL & Science feeds + newly confirmed exoplanets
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

// ---------- latest discoveries: press releases from observatories and space agencies ----------
const NEWS_SOURCES = [
  { name: 'ESO', url: 'https://www.eso.org/public/news/feed/', filter: true },
  { name: 'Hubble (ESA/NASA)', url: 'https://esahubble.org/news/feed/' },
  { name: 'Webb (ESA/NASA)', url: 'https://esawebb.org/news/feed/' },
  { name: 'NOIRLab', url: 'https://noirlab.edu/public/news/feed/' },
  { name: 'NASA JPL', url: 'https://www.jpl.nasa.gov/feeds/news/', filter: true },
  { name: 'NASA Science', url: 'https://science.nasa.gov/feed/', filter: true, strict: true },
];
// only space discoveries (agency feeds also carry Earth science, budgets, events…)
const ASTRO = /\b(star|stars|stellar|planet|planets|exoplanet|galax|black hole|nebula|supernova|nova|comet|asteroid|meteor|moon|moons|lunar|mars|martian|jupiter|saturn|uranus|neptune|pluto|mercury|venus|sun|solar|universe|cosmic|cosmos|telescope|webb|hubble|roman|chandra|euclid|gaia|dark matter|dark energy|quasar|pulsar|magnetar|neutron|radio burst|gravitational|interstellar|milky way|cluster|dwarf|orbit|crater|ring)/i;
const NOT_DISCOVERY = /\b(partner|partners|partnership|habitat|astronaut|astronauts|crew|space station|research schedule|wound|health|students|stem|contract|industry|commercial|artemis|launch|hearing|budget|earth science|climate|wildfire|fires|ocean|farm|agricultur)/i;
const NOT_NEWS = /\b(statement|budget|hiring|job|webinar|media accreditation|briefing|event|conference|award|anniversary|announcement of opportunity|apod)\b/i;
const unesc = (t) => t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;|&#8217;|&rsquo;/g, '\u2019').replace(/&#8216;|&lsquo;/g, '\u2018').replace(/&#8220;|&ldquo;/g, '\u201c').replace(/&#8221;|&rdquo;/g, '\u201d').replace(/&#8211;|&ndash;/g, '\u2013').replace(/&#8212;|&mdash;/g, '\u2014').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&');
const tag = (x, t) => { const m = x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, 'i')); return m ? unesc(m[1]).trim() : ''; };
function summarize(html) {
  const text = unesc(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const first = (text.match(/^.{20,}?[.!?](\s|$)/) || [text])[0].trim();
  const words = first.split(' ');
  return words.length > 28 ? words.slice(0, 26).join(' ') + '\u2026' : first;
}
async function news() {
  const got = await Promise.all(NEWS_SOURCES.map(async (src) => {
    try {
      const xml = await get(src.url, 'text', 14000);
      return [...xml.matchAll(/<item\b[\s\S]*?<\/item>/g)].slice(0, 15).map(([it]) => {
        let title = tag(it, 'title').replace(/^(Science|Photo|Organisation|Picture of the Month|Announcement) Release:\s*/i, '');
        const link = tag(it, 'link') || ((it.match(/<guid[^>]*>([^<]+)</) || [])[1] || '');
        const date = Date.parse(tag(it, 'pubDate') || tag(it, 'dc:date')) || 0;
        const desc = tag(it, 'description');
        const img = (it.match(/<enclosure[^>]+url="([^"]+)"[^>]*type="image/) || it.match(/<media:(?:content|thumbnail)[^>]+url="([^"]+\.(?:jpe?g|png|webp)[^"]*)"/i) || unesc(desc).match(/<img[^>]+src="([^"]+)"/i) || [])[1] || null;
        return { source: src.name, title, link, date, summary: summarize(desc), img, filter: !!src.filter, strict: !!src.strict };
      }).filter(x => x.title && /^https:\/\//.test(x.link) && !NOT_NEWS.test(x.title) && (!x.filter || (ASTRO.test(x.strict ? x.title : x.title + ' ' + x.summary) && !NOT_DISCOVERY.test(x.title))));
    } catch (e) { return []; }
  }));
  const seen = new Set(), items = [];
  for (const x of got.flat().sort((a, b) => b.date - a.date)) {
    const k = x.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').slice(0, 6).join(' ');
    if (seen.has(k)) continue; seen.add(k); delete x.filter; delete x.strict; items.push(x);
  }
  if (!items.length) throw new Error('no news');
  // planets confirmed in the last ~2 months (NASA Exoplanet Archive)
  // planets whose discovery was published in the last two months, newest first (YYYY-MM compares as text)
  let planets = [], planetsNote = null;
  try {
    const q = `select top 300 pl_name,hostname,ra,dec,sy_dist,pl_rade,pl_bmasse,pl_orbper,pl_eqt,discoverymethod,disc_facility,disc_pubdate from pscomppars order by disc_pubdate desc`;
    const rows = await get(`https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=${encodeURIComponent(q)}&format=json`, 'json', 15000);
    const since = new Date(Date.now() - 62 * 86400000).toISOString().slice(0, 7); // discovery papers published since then (YYYY-MM)
    planets = (Array.isArray(rows) ? rows : []).filter(p => String(p.disc_pubdate || '').slice(0, 7) >= since);
  } catch (e) { planets = []; planetsNote = String(e && e.message || e).slice(0, 120); }
  return [{ time: Date.now(), items: items.slice(0, 24), planets: (Array.isArray(planets) ? planets : []).slice(0, 200), planetsNote }, 'public, s-maxage=10800, stale-while-revalidate=43200'];
}

// which news sources answer, and how (for checking feeds; not used by the app)
const NEWS_CANDIDATES = [
  ...NEWS_SOURCES.map(s => [s.name, s.url]),
  ['NOIRLab (alt)', 'https://noirlab.edu/public/news/feed'], ['NOIRLab rss', 'https://noirlab.edu/public/rss/news/'],
  ['JPL (alt)', 'https://www.jpl.nasa.gov/feeds/news'], ['JPL multimedia', 'https://www.jpl.nasa.gov/multimedia/rss/news'],
  ['Chandra', 'https://chandra.harvard.edu/press/press_rss.xml'], ['Chandra alt', 'https://chandra.si.edu/press/press_release.rss'],
  ['NRAO', 'https://public.nrao.edu/feed/'], ['ALMA', 'https://www.almaobservatory.org/en/feed/'], ['Rubin', 'https://rubinobservatory.org/news/rss.xml'],
  ['Keck', 'https://keckobservatory.org/feed/'], ['CfA', 'https://www.cfa.harvard.edu/news/rss.xml'], ['ESA Science', 'https://www.esa.int/rssfeed/Science_Exploration/Space_Science'],
  ['AAS Nova', 'https://aasnova.org/feed/'], ['NASA Webb blog', 'https://science.nasa.gov/blogs/webb/feed/'], ['NASA Hubble', 'https://science.nasa.gov/mission/hubble/feed/'],
  ['STScI', 'https://www.stsci.edu/contents/newsletters/rss'], ['Gemini', 'https://noirlab.edu/public/news/feed/?q=gemini'], ['SETI', 'https://www.seti.org/rss.xml'],
  ['Carnegie Science', 'https://carnegiescience.edu/rss.xml'], ['MPIA', 'https://www.mpia.de/rss/news_en.xml'], ['Royal Astronomical Society', 'https://ras.ac.uk/rss.xml'],
];
async function newscheck() {
  const out = await Promise.all(NEWS_CANDIDATES.map(async ([name, url]) => {
    const t0 = Date.now();
    try {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 15000);
      const r = await fetch(url, { headers: UA, signal: ctl.signal, redirect: 'follow' }); const txt = await r.text(); clearTimeout(tm);
      const n = (txt.match(/<item\b|<entry\b/g) || []).length;
      const first = (txt.match(/<item\b[\s\S]*?<title[^>]*>([\s\S]*?)<\/title>/) || txt.match(/<entry\b[\s\S]*?<title[^>]*>([\s\S]*?)<\/title>/) || [])[1] || '';
      return { name, url, status: r.status, final: r.url, ms: Date.now() - t0, bytes: txt.length, items: n, first: first.replace(/<!\[CDATA\[|\]\]>/g, '').slice(0, 90) };
    } catch (e) { return { name, url, error: String(e && e.message || e).slice(0, 100), ms: Date.now() - t0 }; }
  }));
  return [{ out }, 'no-store'];
}

const FEEDS = { dsn, aurora, launches, neo, mars, exo, planes, arecibo, news, newscheck };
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
